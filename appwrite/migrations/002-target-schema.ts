// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Migration 002: bring the test project to the target schema (issue #11, docs/architecture.md).
//
// HISTORICAL: this migration works on the OLD German schema (tables `einrichtungen`, `stellen` …),
// so the table and column names below stay German on purpose – they are the names of the old
// data. It was already run on the test project. After it, run migration 003
// (appwrite/migrations/003-english-names.ts), which moves everything to the English names.
//
//   • Lists as real Appwrite list columns instead of JSON text:
//       einrichtungen.sprachen_json → sprachen,  stellen.symbole_json → symbole,
//       freigaben.abteilungen_json → abteilungen,  freigaben.sprachen_json → sprachen
//   • The change log `aenderungen` gets `geraet` (device) and `ergebnis` (result).
//   • One Appwrite team per organization with the SAME ID (team ID = organization ID).
//   • Every row gets the row permissions from the Rust core (scripts/row-permissions.json).
//     Note: that file now uses the English table and role names. The permissions written here
//     therefore already carry the English role names; migration 003 keeps them as they are.
//   • Permissions only through teams: the (empty) table `rollen` is removed.
//
// Two steps, so that the running app never breaks ("expand, then contract"):
//   --step=expand     new columns, copy data, teams, row permissions (nothing is deleted)
//   --step=contract   delete old columns and the table `rollen` – only once the app reads the
//                     new columns
// Every step can be repeated: what is already done is skipped.
//
// No extra library (only fetch). Safety checks like the test data upload: ROOTED_ENVIRONMENT=test,
// without --write only a dry run, the project ID must be confirmed, and the target project may
// only contain the made-up test organizations. The key needs the scopes
// tables.read, tables.write, columns.read, columns.write, rows.read, rows.write, teams.read, teams.write.
//
// Run it (in the project root, variables as in .env.example):
//   ROOTED_ENVIRONMENT=test bun appwrite/migrations/002-target-schema.ts --step=expand
//   ROOTED_ENVIRONMENT=test bun appwrite/migrations/002-target-schema.ts --step=expand --write --project=<ID>

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { Abort, ID_PATTERN, PLACEHOLDER, checkEnvironment, checkTargetProject } from "../../scripts/upload-test-data.ts";
import type { Config } from "../../scripts/upload-test-data.ts";

export const STEPS = ["expand", "contract"];

/** A row as Appwrite returns it (columns depend on the table). */
export type Row = { $id: string; $permissions?: string[]; [column: string]: unknown };

/** Row permissions per table from the core (scripts/row-permissions.json). */
export type Template = Record<string, unknown>;

/**
 * Call of the REST interface: returns JSON, `null` for 404, or throws.
 * The answers differ per path, so they are typed openly (`any`) on purpose.
 */
export type Api = (method: string, path: string, body?: unknown) => Promise<any>;

/** New column in the format of the Appwrite REST interface (plus table and column kind). */
export interface NewColumn {
  table: string;
  kind: "string" | "enum";
  key: string;
  size?: number;
  elements?: string[];
  required: boolean;
  array: boolean;
}

export type ListKind = "language" | "id";

/** New columns (format of the Appwrite REST interface). Old German names: see the note at the top. */
export const NEW_COLUMNS: NewColumn[] = [
  { table: "einrichtungen", kind: "string", key: "sprachen", size: 10, required: false, array: true },
  { table: "stellen", kind: "string", key: "symbole", size: 36, required: false, array: true },
  { table: "freigaben", kind: "string", key: "abteilungen", size: 36, required: false, array: true },
  { table: "freigaben", kind: "string", key: "sprachen", size: 10, required: false, array: true },
  { table: "aenderungen", kind: "string", key: "geraet", size: 64, required: false, array: false },
  { table: "aenderungen", kind: "enum", key: "ergebnis", elements: ["uebernommen", "abgelehnt"], required: false, array: false },
];

/** Old JSON column → new list column. */
export const MOVES: { table: string; old: string; new: string; kind: ListKind }[] = [
  { table: "einrichtungen", old: "sprachen_json", new: "sprachen", kind: "language" },
  { table: "stellen", old: "symbole_json", new: "symbole", kind: "id" },
  { table: "freigaben", old: "abteilungen_json", new: "abteilungen", kind: "id" },
  { table: "freigaben", old: "sprachen_json", new: "sprachen", kind: "language" },
];

export const OUTDATED_TABLE = "rollen";

/** Tables whose rows get permissions, and the column that names the organization. */
export const PERMISSION_TABLES: [table: string, organizationColumn: string][] = [
  ["einrichtungen", "$id"],
  ["erscheinungsbild", "einrichtung_id"],
  ["abteilungen", "einrichtung_id"],
  ["symbole", "einrichtung_id"],
  ["markierungen", "einrichtung_id"],
  ["stellen", "einrichtung_id"],
  ["personen", "einrichtung_id"],
  ["besetzungen", "einrichtung_id"],
  ["freigaben", "einrichtung_id"],
  ["aenderungen", "einrichtung_id"],
];

/** Old German table → key in scripts/row-permissions.json (English table names since 15 Dec 2026). */
export const TEMPLATE_KEY: Record<string, string> = {
  einrichtungen: "organizations",
  erscheinungsbild: "appearance",
  abteilungen: "departments",
  symbole: "symbols",
  markierungen: "markers",
  stellen: "positions",
  personen: "people",
  besetzungen: "assignments",
  freigaben: "shares",
  aenderungen: "change_log",
};

const LANGUAGE = /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/;

/**
 * Reads an old JSON list. Anything invalid is skipped instead of taken over (safe default);
 * `null`/empty gives an empty list.
 */
export function convertList(text: unknown, kind: ListKind): string[] {
  let values: unknown;
  try {
    values = JSON.parse(typeof text === "string" ? text : "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(values)) return [];
  const isValid = kind === "language" ? (v: string) => LANGUAGE.test(v) : (v: string) => ID_PATTERN.test(v);
  return [...new Set(values.filter((v): v is string => typeof v === "string" && isValid(v)))];
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Permissions of a row from the core's template. */
export function permissionsFor(template: Template, table: string, team: unknown): string[] {
  const list = template[TEMPLATE_KEY[table] ?? table];
  if (!Array.isArray(list)) throw new Abort(`No row permissions for table "${table}" in the core.`);
  if (typeof team !== "string" || !ID_PATTERN.test(team)) throw new Abort(`${table}: invalid organization ${JSON.stringify(team)}.`);
  return list.map((p) => String(p).replaceAll(PLACEHOLDER, team));
}

/**
 * Plans the changes of one row: fill the new list columns (only if still empty or different)
 * and set the row permissions. Result `null` = nothing to do.
 */
export function planRow(
  table: string,
  row: Row,
  template: Template,
  organizationColumn: string,
): { table: string; id: string; data: Record<string, string[]>; permissions: string[] } | null {
  const data: Record<string, string[]> = {};
  for (const m of MOVES.filter((x) => x.table === table)) {
    if (!(m.old in row)) continue; // old column already deleted
    const converted = convertList(row[m.old], m.kind);
    if (!same(row[m.new] ?? [], converted)) data[m.new] = converted;
  }
  const team = organizationColumn === "$id" ? row.$id : row[organizationColumn];
  const permissions = permissionsFor(template, table, team);
  const changePermissions = !same([...(row.$permissions ?? [])].sort(), [...permissions].sort());
  if (!Object.keys(data).length && !changePermissions) return null;
  return { table, id: row.$id, data, permissions };
}

/** Small wrapper around the REST interface. `api(method, path, body)` returns JSON or throws. */
export function connect(config: Config): Api {
  return async (method, path, body) => {
    const response = await fetch(`${config.endpoint}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-appwrite-project": config.project ?? "", "x-appwrite-key": config.apiKey ?? "" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
    return response.status === 204 ? {} : response.json();
  };
}

const q = (o: unknown): string => `queries[]=${encodeURIComponent(JSON.stringify(o))}`;

/** All rows of a table (page by page). `null` if the table does not exist. */
export async function allRows(api: Api, db: string, table: string): Promise<Row[] | null> {
  const rows: Row[] = [];
  for (;;) {
    const after = rows.length ? [q({ method: "cursorAfter", values: [rows.at(-1)?.$id] })] : [];
    const page = await api("GET", `/tablesdb/${db}/tables/${table}/rows?${[q({ method: "limit", values: [100] }), ...after].join("&")}`);
    if (page === null) return rows.length ? rows : null;
    rows.push(...page.rows);
    if (page.rows.length < 100) return rows;
  }
}

/** Waits until newly created columns are ready (Appwrite creates them in the background). */
async function waitForColumns(
  api: Api,
  db: string,
  columns: NewColumn[],
  { tries = 60, pause = 1000 }: { tries?: number; pause?: number } = {},
): Promise<void> {
  for (const c of columns) {
    for (let i = 0; ; i++) {
      const info = await api("GET", `/tablesdb/${db}/tables/${c.table}/columns/${c.key}`);
      if (info?.status === "available") break;
      if (info?.status === "failed") throw new Error(`Column ${c.table}.${c.key} could not be created.`);
      if (i >= tries) throw new Error(`Column ${c.table}.${c.key} is not ready after ${tries} tries.`);
      await new Promise((r) => setTimeout(r, pause));
    }
  }
}

/**
 * Runs one step. Without `write`, it only reads and reports.
 * Returns the list of (planned or done) operations.
 */
export async function runStep(
  api: Api,
  { db, step, write, template, pause }: { db: string; step: string | undefined; write: boolean; template: Template; pause?: number },
): Promise<string[]> {
  if (!step || !STEPS.includes(step)) throw new Abort(`--step must be ${STEPS.join(" or ")}.`);
  checkTargetProject(await api("GET", `/tablesdb/${db}/tables/einrichtungen/rows`));
  const log: string[] = [];
  const act = async (text: string, call: () => Promise<unknown>): Promise<void> => {
    log.push(text);
    if (write) await call();
  };

  if (step === "expand") {
    const created: NewColumn[] = [];
    for (const c of NEW_COLUMNS) {
      if (await api("GET", `/tablesdb/${db}/tables/${c.table}/columns/${c.key}`)) continue;
      const { table, kind, ...body } = c;
      await act(`create column ${table}.${c.key}`, () => api("POST", `/tablesdb/${db}/tables/${table}/columns/${kind}`, body));
      created.push(c);
    }
    if (write) await waitForColumns(api, db, created, { pause });

    for (const o of (await allRows(api, db, "einrichtungen")) ?? []) {
      if (await api("GET", `/teams/${o.$id}`)) continue;
      await act(`create team ${o.$id}`, () => api("POST", "/teams", { teamId: o.$id, name: String(o.name ?? o.$id).slice(0, 128) }));
    }

    for (const [table, column] of PERMISSION_TABLES) {
      for (const row of (await allRows(api, db, table)) ?? []) {
        const plan = planRow(table, row, template, column);
        if (!plan) continue;
        const what = [...Object.keys(plan.data), "permissions"].join(", ");
        await act(`${table}/${plan.id}: ${what}`, () =>
          api("PATCH", `/tablesdb/${db}/tables/${table}/rows/${plan.id}`, { data: plan.data, permissions: plan.permissions }),
        );
      }
    }
  } else {
    // Contract only if the new columns are already filled – otherwise data would be lost.
    for (const m of MOVES) {
      const oldColumn = await api("GET", `/tablesdb/${db}/tables/${m.table}/columns/${m.old}`);
      if (!oldColumn) continue;
      for (const row of (await allRows(api, db, m.table)) ?? []) {
        if (!same(row[m.new] ?? [], convertList(row[m.old], m.kind))) {
          throw new Abort(`${m.table}/${row.$id}: ${m.new} is not filled yet – run --step=expand first.`);
        }
      }
      await act(`delete column ${m.table}.${m.old}`, () => api("DELETE", `/tablesdb/${db}/tables/${m.table}/columns/${m.old}`));
    }
    const roles = await allRows(api, db, OUTDATED_TABLE);
    if (roles !== null) {
      if (roles.length) throw new Abort(`Table ${OUTDATED_TABLE} is not empty (${roles.length} rows) – please check it first.`);
      await act(`delete table ${OUTDATED_TABLE}`, () => api("DELETE", `/tablesdb/${db}/tables/${OUTDATED_TABLE}`));
    }
  }
  return log;
}

async function main(): Promise<void> {
  const config = checkEnvironment(process.env, process.argv.slice(2), ["step"], { connectInDryRun: true });
  const template = JSON.parse(readFileSync(new URL("../../scripts/row-permissions.json", import.meta.url), "utf8"));
  const step = config.options.step;
  const log = await runStep(connect(config), { db: config.database, step, write: config.write, template });
  for (const line of log) console.log(`  ${line}`);
  console.log(
    log.length === 0
      ? "Nothing to do – this step is already done."
      : config.write
        ? `Done: ${log.length} operations.`
        : `Dry run – nothing written (${log.length} operations planned). To run it: --write --project=<ID of the test project>`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e instanceof Abort ? `Stopped: ${e.message}` : e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
