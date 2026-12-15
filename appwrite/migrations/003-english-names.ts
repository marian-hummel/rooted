// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Migration 003: move the data in Appwrite from the old German names to the English names
// (docs/renaming-plan.md, "Final mapping"; docs/contract-mapping.md).
//
// Appwrite cannot rename tables, columns or buckets. So this migration creates the new tables and
// buckets (exactly as in appwrite.config.json) and COPIES the data over, with renamed column keys
// and translated stored values:
//   • tables  einrichtungen → organizations, stellen → positions, … (10 tables)
//   • values  data source manuell/synchronisiert → manual/synced, change types, change results,
//             change sources, icon names, keys inside theme_json, fields_json and change details
//   • permissions inside rows and files: team roles such as `team:fes/struktur_bearbeiten`
//             → `team:fes/edit_structure`, department roles `abt_…` → `dept_…`
//   • team memberships get the new role names; users with the label `betreiber` also get `operator`
//   • buckets fotos → photos, erscheinungsbild → appearance (files are copied with the same IDs)
//
// Two steps, so that the running app never breaks ("expand, then contract"):
//   --step=expand     create new tables/buckets, copy rows and files, add new role names and labels.
//                     Nothing is deleted. Rows and files that already exist in the new place are
//                     NOT overwritten (the new app may already have changed them).
//   --step=contract   only if every old row and file exists in the new place (count + IDs):
//                     delete the old tables and buckets, remove the old role names from the
//                     memberships and the label `betreiber`.
// Every step can be repeated: what is already done is skipped.
//
// No extra library (only fetch). Safety checks like the test data upload: ROOTED_ENVIRONMENT=test,
// without --write only a dry run, the project ID must be confirmed with --project=<ID>, and the
// target project may only contain the made-up test organizations.
// The key needs the scopes: tables.read, tables.write, columns.read, columns.write, indexes.read,
// indexes.write, rows.read, rows.write, teams.read, teams.write, users.read, users.write,
// buckets.read, buckets.write, files.read, files.write.
//
// Run it (in the project root, variables as in .env.example):
//   ROOTED_ENVIRONMENT=test bun appwrite/migrations/003-english-names.ts --step=expand
//   ROOTED_ENVIRONMENT=test bun appwrite/migrations/003-english-names.ts --step=expand --write --project=<ID>
//   (deploy the English app and Function, check them, then:)
//   ROOTED_ENVIRONMENT=test bun appwrite/migrations/003-english-names.ts --step=contract --write --project=<ID>

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { Abort, checkEnvironment, checkTargetProject } from "../../scripts/upload-test-data.ts";
import type { Config } from "../../scripts/upload-test-data.ts";

export const STEPS = ["expand", "contract"];

/** Text → text. */
type Names = Readonly<Record<string, string>>;

/**
 * ALL old → new names and values of this migration, as pure data.
 * Source: docs/renaming-plan.md ("Final mapping") and docs/contract-mapping.md.
 */
export const MAPPING = {
  /** Old table → new table and old column → new column. */
  tables: {
    einrichtungen: {
      table: "organizations",
      columns: {
        name: "name", datenquelle: "data_source", fotos_manuell_ueberschreibbar: "photos_manual_override",
        sprachen: "languages", standardsprache: "default_language", wurzel_beschriftung_i18n: "root_label_i18n",
      },
    },
    erscheinungsbild: {
      table: "appearance",
      columns: {
        einrichtung_id: "organization_id", schrift_ueberschrift_datei: "heading_font_file",
        schrift_text_datei: "body_font_file", farben_json: "theme_json", logo_datei: "logo_file",
      },
    },
    abteilungen: {
      table: "departments",
      columns: { einrichtung_id: "organization_id", name_i18n: "name_i18n", farbe: "color", reihenfolge: "sort_order", externe_id: "external_id" },
    },
    stellen: {
      table: "positions",
      columns: {
        einrichtung_id: "organization_id", titel_i18n: "title_i18n", geleitet_von: "led_by", abteilung_id: "department_id",
        standort: "location", sortierung: "sort_order", quelle: "source", externe_id: "external_id",
        aufgaben_i18n: "tasks_i18n", symbole: "symbols", markierung_id: "marker_id",
      },
    },
    personen: {
      table: "people",
      columns: {
        einrichtung_id: "organization_id", vorname: "first_name", nachname: "last_name", foto_datei: "photo_file",
        foto_manuell: "photo_manual", email: "email", externe_id: "external_id", aktiv: "active",
        oeffentlich_erlaubt: "public_allowed",
      },
    },
    besetzungen: {
      table: "assignments",
      columns: { einrichtung_id: "organization_id", stelle_id: "position_id", person_id: "person_id", anteil_prozent: "percentage" },
    },
    freigaben: {
      table: "shares",
      columns: {
        einrichtung_id: "organization_id", bezeichnung: "label", code_hash: "code_hash", abteilungen: "departments",
        felder_json: "fields_json", sprachen: "languages", ablauf: "expires_at", widerrufen: "revoked",
      },
    },
    aenderungen: {
      table: "change_log",
      columns: {
        einrichtung_id: "organization_id", art: "type", objekt_id: "object_id", akteur: "actor", quelle: "source",
        einzelheiten: "details", geraet: "device", ergebnis: "result",
      },
    },
    symbole: {
      table: "symbols",
      columns: {
        einrichtung_id: "organization_id", bezeichnung_i18n: "label_i18n", form: "shape", pfad: "path",
        farbe: "color", reihenfolge: "sort_order",
      },
    },
    markierungen: {
      table: "markers",
      columns: { einrichtung_id: "organization_id", bezeichnung_i18n: "label_i18n", farbe: "color", reihenfolge: "sort_order" },
    },
  } as Readonly<Record<string, { table: string; columns: Names }>>,

  /** Old bucket → new bucket. */
  buckets: { fotos: "photos", erscheinungsbild: "appearance" } as Names,

  /** `organizations.data_source` and `positions.source`. */
  dataSource: { manuell: "manual", synchronisiert: "synced" } as Names,
  /** `change_log.source`. */
  changeSource: { manuell: "manual", synchronisiert: "synced", offline_abgleich: "offline_sync" } as Names,
  /** `change_log.result`. */
  changeResult: { uebernommen: "applied", abgelehnt: "rejected" } as Names,
  /** `change_log.type` and `type` inside `change_log.details`. */
  changeTypes: {
    stelle_anlegen: "create_position", stelle_verschieben: "move_position", stelle_zuordnen: "assign_department",
    stelle_entfernen: "remove_position", stelle_inhalt: "position_content", stelle_person: "position_person",
    unbekannt: "unknown",
  } as Names,
  /** Keys inside `change_log.details` (the change as JSON, including the position inside it). */
  changeDetailKeys: {
    art: "type", stelle: "position", neue_leitung: "new_leader", abteilung: "department", titel: "title",
    aufgaben: "tasks", symbole: "symbols", markierung: "marker", vorname: "first_name", nachname: "last_name",
    geleitet_von: "led_by", sortierung: "sort_order", gekuerzt: "truncated",
  } as Names,

  /** Icon names in `symbols.shape` (names that did not change are not listed). */
  icons: {
    schild: "shield", schluessel: "key", telefon: "phone", gruppe: "group", erste_hilfe: "first_aid",
    auge: "eye", geld: "money", herz: "heart", buch: "book",
  } as Names,

  /** Team roles (= permissions). Appwrite's own role `owner` stays. */
  roles: {
    lesen: "read", struktur_bearbeiten: "edit_structure", abteilungen_verwalten: "manage_departments",
    fotos_bearbeiten: "edit_photos", links_verwalten: "manage_links", nutzer_verwalten: "manage_users",
    datenquelle_umschalten: "switch_data_source", erscheinungsbild_bearbeiten: "edit_appearance",
    uebersetzungen_bearbeiten: "edit_translations",
  } as Names,
  /** Department roles: `abt_<department-id>` → `dept_<department-id>`. */
  departmentRolePrefix: { old: "abt_", new: "dept_" },
  /** User label of the people who run rooted. */
  operatorLabel: { old: "betreiber", new: "operator" },

  /** Keys inside `appearance.theme_json` (top level; app/src/lib/settings.ts). */
  themeKeys: { schriftTitel: "title_font", schriftNamen: "name_font", farben: "colors", sprachen: "languages" } as Names,
  /** Keys inside `theme_json.colors` (color roles). */
  themeColorKeys: { akzent: "accent", hintergrund: "background", linien: "lines", text: "text", knopf_schrift: "button_text" } as Names,
  /** Font IDs inside `theme_json` (fonts that kept their ID are not listed). */
  fontIds: { rund: "rounded", schmal: "narrow", hand: "handwriting" } as Names,

  /** Keys inside `shares.fields_json`. */
  shareFieldKeys: {
    namen: "names", positionen: "position_titles", bilder: "photos", abteilungsnamen: "department_names",
    unbesetzte_stellen: "empty_positions",
  } as Names,
  /** Values of `fields_json.names`. */
  nameDisplay: { voll: "full", nur_vorname: "first_name_only", aus: "hidden" } as Names,
};

/** The longest text that fits into `change_log.details` (see appwrite.config.json). */
const MAX_DETAILS_CHARS = 4000;

// ---------------------------------------------------------------- pure functions (tested)

const lookup = (names: Names, value: string): string => (Object.hasOwn(names, value) ? (names[value] ?? value) : value);

/**
 * Translates a value of an enum column. Old values are translated, new values stay.
 * Anything else stops the migration (Appwrite would refuse it, and we do not guess).
 */
export function mapEnum(names: Names, value: unknown, where: string): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    if (Object.hasOwn(names, value)) return names[value];
    if (Object.values(names).includes(value)) return value;
  }
  throw new Abort(`${where}: unknown value ${JSON.stringify(value)}.`);
}

/** Old team role → new team role (unknown roles such as `owner` stay as they are). */
export function mapRole(role: string): string {
  const { old, new: next } = MAPPING.departmentRolePrefix;
  if (role.startsWith(old)) return next + role.slice(old.length);
  return lookup(MAPPING.roles, role);
}

/** True for role names that only the old German app used. */
export function isOldRole(role: string): boolean {
  return Object.hasOwn(MAPPING.roles, role) || role.startsWith(MAPPING.departmentRolePrefix.old);
}

/**
 * Translates the roles and labels inside one Appwrite permission text,
 * e.g. `update("team:fes/struktur_bearbeiten")` → `update("team:fes/edit_structure")`.
 */
export function mapPermission(permission: string): string {
  const { old, new: next } = MAPPING.operatorLabel;
  return permission
    .replace(/(team:[^/"]+\/)([^")]+)/g, (_all, team: string, role: string) => team + mapRole(role))
    .replace(new RegExp(`label:${old}(?=[")])`, "g"), `label:${next}`);
}

/** Parses a JSON object text; `null` if it is not one. */
function parseObject(text: unknown): Record<string, unknown> | null {
  if (typeof text !== "string") return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Renames the keys of an object (keeps the order; unknown keys stay). */
function renameKeys(o: Record<string, unknown>, names: Names): Record<string, unknown> {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [lookup(names, k), v]));
}

/** `appearance.theme_json`: German keys and font IDs → English. Not a JSON object: unchanged. */
export function mapThemeJson(text: unknown): unknown {
  const theme = parseObject(text);
  if (!theme) return text;
  const result = renameKeys(theme, MAPPING.themeKeys);
  for (const key of ["title_font", "name_font"]) {
    if (typeof result[key] === "string") result[key] = lookup(MAPPING.fontIds, result[key]);
  }
  const colors = result.colors;
  if (colors && typeof colors === "object" && !Array.isArray(colors)) {
    result.colors = renameKeys(colors as Record<string, unknown>, MAPPING.themeColorKeys);
  }
  return JSON.stringify(result);
}

/** `shares.fields_json`: German keys and name display values → English. Not a JSON object: unchanged. */
export function mapFieldsJson(text: unknown): unknown {
  const fields = parseObject(text);
  if (!fields) return text;
  const result = renameKeys(fields, MAPPING.shareFieldKeys);
  if (typeof result.names === "string") result.names = lookup(MAPPING.nameDisplay, result.names);
  return JSON.stringify(result);
}

/** Renames keys in a JSON value, at every depth (for `change_log.details`). */
function renameDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(renameDeep);
  if (!value || typeof value !== "object") return value;
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const key = lookup(MAPPING.changeDetailKeys, k);
    result[key] = key === "type" && typeof v === "string" ? lookup(MAPPING.changeTypes, v) : renameDeep(v);
  }
  return result;
}

/** `change_log.details`: the change as JSON with German keys → English. Not a JSON object: unchanged. */
export function mapDetails(text: unknown): unknown {
  const details = parseObject(text);
  if (!details) return text;
  const result = JSON.stringify(renameDeep(details));
  // Like the Function: shortened instead of rejected, the log must never block anything.
  return result.length > MAX_DETAILS_CHARS ? JSON.stringify({ truncated: true }) : result;
}

/** Translates the stored value of one (new) column of one (new) table. */
export function mapValue(table: string, column: string, value: unknown): unknown {
  const where = `${table}.${column}`;
  if (table === "organizations" && column === "data_source") return mapEnum(MAPPING.dataSource, value, where);
  if (table === "positions" && column === "source") return mapEnum(MAPPING.dataSource, value, where);
  if (table === "change_log" && column === "source") return mapEnum(MAPPING.changeSource, value, where);
  if (table === "change_log" && column === "result") return mapEnum(MAPPING.changeResult, value, where);
  if (table === "change_log" && column === "type" && typeof value === "string") return lookup(MAPPING.changeTypes, value);
  if (table === "change_log" && column === "details") return mapDetails(value);
  if (table === "symbols" && column === "shape" && typeof value === "string") return lookup(MAPPING.icons, value);
  if (table === "appearance" && column === "theme_json") return mapThemeJson(value);
  if (table === "shares" && column === "fields_json") return mapFieldsJson(value);
  return value;
}

/** A row as Appwrite returns it (columns depend on the table). */
export type Row = { $id: string; $permissions?: string[]; [column: string]: unknown };

/** A planned new row: ID, data (without $-fields) and permissions. */
export interface NewRow {
  id: string;
  data: Record<string, unknown>;
  permissions: string[];
}

/**
 * Turns one row of an old table into the row of the new table: same $id, column keys renamed,
 * values and permissions translated. Fields that Appwrite adds itself ($createdAt …) are left out.
 * An unknown column stops the migration, so that no data is lost without notice.
 */
export function mapRow(oldTable: string, row: Row): NewRow {
  const entry = MAPPING.tables[oldTable];
  if (!entry) throw new Abort(`Unknown old table "${oldTable}".`);
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (key.startsWith("$")) continue;
    const column = entry.columns[key];
    if (!column) {
      throw new Abort(`${oldTable}/${row.$id}: unknown column "${key}" – is migration 002 (--step=contract) done?`);
    }
    data[column] = mapValue(entry.table, column, value);
  }
  return { id: row.$id, data, permissions: (row.$permissions ?? []).map(mapPermission) };
}

/** New roles of a membership after expand: the old roles plus their new names (no duplicates). */
export function expandRoles(roles: string[]): string[] {
  return [...new Set([...roles, ...roles.map(mapRole)])];
}

/**
 * Roles of a membership after contract: without the old names. Stops if a new name is still
 * missing (then expand has not run).
 */
export function contractRoles(roles: string[], where: string): string[] {
  for (const role of roles.filter(isOldRole)) {
    if (!roles.includes(mapRole(role))) throw new Abort(`${where}: role "${mapRole(role)}" is missing – run --step=expand first.`);
  }
  return roles.filter((r) => !isOldRole(r));
}

/** Labels of a user after expand: `betreiber` also gives `operator`. */
export function expandLabels(labels: string[]): string[] {
  const { old, new: next } = MAPPING.operatorLabel;
  return labels.includes(old) && !labels.includes(next) ? [...labels, next] : labels;
}

/** Labels of a user after contract: without `betreiber` (stops if `operator` is missing). */
export function contractLabels(labels: string[], where: string): string[] {
  const { old, new: next } = MAPPING.operatorLabel;
  if (labels.includes(old) && !labels.includes(next)) throw new Abort(`${where}: label "${next}" is missing – run --step=expand first.`);
  return labels.filter((l) => l !== old);
}

/** Which old IDs are missing in the new place (empty = all copied). */
export function missingIds(oldIds: string[], newIds: string[]): string[] {
  const present = new Set(newIds);
  return oldIds.filter((id) => !present.has(id));
}

// ---------------------------------------------------------------- Appwrite (input/output)

/** Part of appwrite.config.json that this migration reads. */
export interface AppwriteConfig {
  tables: { $id: string; name: string; $permissions: string[]; rowSecurity: boolean; enabled: boolean; columns: Record<string, unknown>[]; indexes: Record<string, unknown>[] }[];
  buckets: ({ $id: string; $permissions: string[] } & Record<string, unknown>)[];
}

/**
 * Call of the REST interface: returns JSON, `null` for 404, or throws.
 * The answers differ per path, so they are typed openly (`any`) on purpose.
 */
export type Api = (method: string, path: string, body?: unknown) => Promise<any>;

/** Download and upload of files (binary, so not through `Api`). */
export interface FileTransfer {
  download(bucket: string, fileId: string): Promise<Blob>;
  upload(bucket: string, fileId: string, name: string, content: Blob, permissions: string[]): Promise<void>;
}

/** Small wrapper around the REST interface. */
export function connect(config: Config): { api: Api; files: FileTransfer } {
  const headers = { "x-appwrite-project": config.project ?? "", "x-appwrite-key": config.apiKey ?? "" };
  const check = async (response: Response, what: string) => {
    if (!response.ok) throw new Error(`${what}: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
  };
  const api: Api = async (method, path, body) => {
    const response = await fetch(`${config.endpoint}${path}`, {
      method,
      headers: { ...headers, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 404) return null;
    await check(response, `${method} ${path}`);
    return response.status === 204 ? {} : response.json();
  };
  const files: FileTransfer = {
    async download(bucket, fileId) {
      const response = await fetch(`${config.endpoint}/storage/buckets/${bucket}/files/${fileId}/download`, { headers });
      await check(response, `download ${bucket}/${fileId}`);
      return response.blob();
    },
    async upload(bucket, fileId, name, content, permissions) {
      const form = new FormData();
      form.append("fileId", fileId);
      form.append("file", content, name);
      for (const p of permissions) form.append("permissions[]", p);
      const response = await fetch(`${config.endpoint}/storage/buckets/${bucket}/files`, { method: "POST", headers, body: form });
      await check(response, `upload ${bucket}/${fileId}`);
    },
  };
  return { api, files };
}

const q = (o: unknown): string => `queries[]=${encodeURIComponent(JSON.stringify(o))}`;
const PAGE_SIZE = 100;

/** All items of a list (page by page). `null` if the list does not exist (404). */
export async function listAll(api: Api, path: string, key: string): Promise<any[] | null> {
  const items: any[] = [];
  for (;;) {
    const after = items.length ? [q({ method: "cursorAfter", values: [items.at(-1)?.$id] })] : [];
    const page = await api("GET", `${path}?${[q({ method: "limit", values: [PAGE_SIZE] }), ...after].join("&")}`);
    if (page === null) return items.length ? items : null;
    const list: any[] = Array.isArray(page[key]) ? page[key] : [];
    items.push(...list);
    if (list.length < PAGE_SIZE) return items;
  }
}

/** Waits until new columns or indexes are ready (Appwrite creates them in the background). */
async function waitUntilAvailable(api: Api, paths: string[], pause: number, tries = 60): Promise<void> {
  for (const path of paths) {
    for (let i = 0; ; i++) {
      const info = await api("GET", path);
      if (info?.status === "available") break;
      if (info?.status === "failed") throw new Error(`${path} could not be created.`);
      if (i >= tries) throw new Error(`${path} is not ready after ${tries} tries.`);
      await new Promise((r) => setTimeout(r, pause));
    }
  }
}

/** REST path part for a column of appwrite.config.json (enum and email are formats of "string"). */
function columnKind(column: Record<string, unknown>): string {
  return typeof column.format === "string" ? column.format : String(column.type);
}

/** Body for "create column": everything except type and format. */
function columnBody(column: Record<string, unknown>): Record<string, unknown> {
  const { type: _type, format: _format, ...body } = column;
  return body;
}

/** Body for "create bucket" from appwrite.config.json. */
function bucketBody(bucket: AppwriteConfig["buckets"][number]): Record<string, unknown> {
  const { $id, $permissions, ...rest } = bucket;
  return { bucketId: $id, permissions: $permissions, ...rest };
}

/** Organization tables that exist (old and/or new); each must hold only made-up organizations. */
async function checkOrganizations(api: Api, db: string): Promise<string[]> {
  const ids: string[] = [];
  let found = false;
  for (const table of ["einrichtungen", "organizations"]) {
    const response = await api("GET", `/tablesdb/${db}/tables/${table}/rows?${q({ method: "limit", values: [PAGE_SIZE] })}`);
    if (response === null) continue;
    found = true;
    checkTargetProject(response);
    for (const r of response.rows as { $id: string }[]) if (!ids.includes(r.$id)) ids.push(r.$id);
  }
  if (!found) throw new Abort("Neither table einrichtungen nor organizations exists – wrong database or project?");
  return ids;
}

/**
 * Runs one step. Without `write`, it only reads and reports.
 * Returns the list of (planned or done) operations.
 */
export async function runStep(
  api: Api,
  options: { db: string; step: string | undefined; write: boolean; config: AppwriteConfig; files?: FileTransfer; pause?: number },
): Promise<string[]> {
  const { db, step, write, config, files, pause = 1000 } = options;
  if (!step || !STEPS.includes(step)) throw new Abort(`--step must be ${STEPS.join(" or ")}.`);
  const organizations = await checkOrganizations(api, db);
  const log: string[] = [];
  const act = async (text: string, call: () => Promise<unknown>): Promise<void> => {
    log.push(text);
    if (write) await call();
  };
  if (step === "expand") await expand(api, { db, config, files, pause, organizations, write, act });
  else await contract(api, { db, organizations, act });
  return log;
}

type Act = (text: string, call: () => Promise<unknown>) => Promise<void>;

async function expand(
  api: Api,
  o: { db: string; config: AppwriteConfig; files?: FileTransfer; pause: number; organizations: string[]; write: boolean; act: Act },
): Promise<void> {
  const { db, config, files, pause, organizations, write, act } = o;
  // 1. Tables: create (with columns and indexes) and copy missing rows.
  for (const [oldTable, { table }] of Object.entries(MAPPING.tables)) {
    const oldRows = await listAll(api, `/tablesdb/${db}/tables/${oldTable}/rows`, "rows");
    if (oldRows === null) continue; // nothing old to copy
    const schema = config.tables.find((t) => t.$id === table);
    if (!schema) throw new Abort(`Table ${table} is missing in appwrite.config.json.`);
    const planned = (oldRows as Row[]).map((r) => mapRow(oldTable, r)); // checks every row before anything is written

    if (!(await api("GET", `/tablesdb/${db}/tables/${table}`))) {
      await act(`create table ${table}`, () =>
        api("POST", `/tablesdb/${db}/tables`, { tableId: table, name: schema.name, permissions: schema.$permissions, rowSecurity: schema.rowSecurity, enabled: schema.enabled }),
      );
    }
    const waitFor: string[] = [];
    for (const column of schema.columns) {
      const path = `/tablesdb/${db}/tables/${table}/columns/${String(column.key)}`;
      if (await api("GET", path)) continue;
      await act(`create column ${table}.${String(column.key)}`, () => api("POST", `/tablesdb/${db}/tables/${table}/columns/${columnKind(column)}`, columnBody(column)));
      waitFor.push(path);
    }
    if (write) await waitUntilAvailable(api, waitFor, pause);
    const waitForIndexes: string[] = [];
    for (const index of schema.indexes) {
      const path = `/tablesdb/${db}/tables/${table}/indexes/${String(index.key)}`;
      if (await api("GET", path)) continue;
      await act(`create index ${table}.${String(index.key)}`, () => api("POST", `/tablesdb/${db}/tables/${table}/indexes`, index));
      waitForIndexes.push(path);
    }
    if (write) await waitUntilAvailable(api, waitForIndexes, pause);

    const existing = new Set(((await listAll(api, `/tablesdb/${db}/tables/${table}/rows`, "rows")) ?? []).map((r: Row) => r.$id));
    const missing = planned.filter((r) => !existing.has(r.id));
    for (const r of missing) {
      await act(`copy ${oldTable}/${r.id} → ${table}`, () =>
        api("PUT", `/tablesdb/${db}/tables/${table}/rows/${r.id}`, { data: r.data, permissions: r.permissions }),
      );
    }
  }

  // 2. Buckets: create and copy missing files (same ID, translated permissions).
  for (const [oldBucket, bucket] of Object.entries(MAPPING.buckets)) {
    const oldFiles = await listAll(api, `/storage/buckets/${oldBucket}/files`, "files");
    if (oldFiles === null) continue;
    const schema = config.buckets.find((b) => b.$id === bucket);
    if (!schema) throw new Abort(`Bucket ${bucket} is missing in appwrite.config.json.`);
    if (!(await api("GET", `/storage/buckets/${bucket}`))) {
      await act(`create bucket ${bucket}`, () => api("POST", "/storage/buckets", bucketBody(schema)));
    }
    const existing = new Set(((await listAll(api, `/storage/buckets/${bucket}/files`, "files")) ?? []).map((f: { $id: string }) => f.$id));
    for (const file of oldFiles.filter((f: { $id: string }) => !existing.has(f.$id))) {
      if (write && !files) throw new Error("No file transfer available.");
      await act(`copy file ${oldBucket}/${file.$id} → ${bucket}`, async () => {
        const content = await files!.download(oldBucket, file.$id);
        await files!.upload(bucket, file.$id, String(file.name ?? file.$id), content, ((file.$permissions ?? []) as string[]).map(mapPermission));
      });
    }
  }

  // 3. Team memberships: add the new role names (the old ones stay until contract).
  for (const team of organizations) {
    for (const m of (await listAll(api, `/teams/${team}/memberships`, "memberships")) ?? []) {
      const roles: string[] = m.roles ?? [];
      const next = expandRoles(roles);
      if (next.length === roles.length) continue;
      await act(`team ${team}: membership ${m.$id} roles ${next.join(", ")}`, () => api("PATCH", `/teams/${team}/memberships/${m.$id}`, { roles: next }));
    }
  }

  // 4. Users with the label "betreiber" also get "operator".
  for (const user of (await listAll(api, "/users", "users")) ?? []) {
    const labels: string[] = user.labels ?? [];
    const next = expandLabels(labels);
    if (next.length === labels.length) continue;
    await act(`user ${user.$id}: add label ${MAPPING.operatorLabel.new}`, () => api("PUT", `/users/${user.$id}/labels`, { labels: next }));
  }
}

async function contract(api: Api, o: { db: string; organizations: string[]; act: Act }): Promise<void> {
  const { db, organizations, act } = o;
  // First check EVERYTHING, then delete: if anything is missing, nothing is deleted at all.
  const tablesToDelete: string[] = [];
  for (const [oldTable, { table }] of Object.entries(MAPPING.tables)) {
    const oldRows = await listAll(api, `/tablesdb/${db}/tables/${oldTable}/rows`, "rows");
    if (oldRows === null) continue; // already deleted
    const newRows = await listAll(api, `/tablesdb/${db}/tables/${table}/rows`, "rows");
    const missing = missingIds(oldRows.map((r: Row) => r.$id), (newRows ?? []).map((r: Row) => r.$id));
    if (newRows === null || missing.length || newRows.length < oldRows.length) {
      throw new Abort(`${table}: ${missing.length || "some"} of ${oldRows.length} rows of ${oldTable} are not copied yet – run --step=expand first. Nothing deleted.`);
    }
    tablesToDelete.push(oldTable);
  }
  const bucketsToDelete: string[] = [];
  for (const [oldBucket, bucket] of Object.entries(MAPPING.buckets)) {
    const oldFiles = await listAll(api, `/storage/buckets/${oldBucket}/files`, "files");
    if (oldFiles === null) continue;
    const newFiles = await listAll(api, `/storage/buckets/${bucket}/files`, "files");
    const missing = missingIds(oldFiles.map((f: { $id: string }) => f.$id), (newFiles ?? []).map((f: { $id: string }) => f.$id));
    if (newFiles === null || missing.length) {
      throw new Abort(`${bucket}: ${missing.length || "some"} files of ${oldBucket} are not copied yet – run --step=expand first. Nothing deleted.`);
    }
    bucketsToDelete.push(oldBucket);
  }
  const memberships: { team: string; id: string; roles: string[] }[] = [];
  for (const team of organizations) {
    for (const m of (await listAll(api, `/teams/${team}/memberships`, "memberships")) ?? []) {
      const roles: string[] = m.roles ?? [];
      const next = contractRoles(roles, `team ${team}, membership ${m.$id}`);
      if (next.length !== roles.length) memberships.push({ team, id: m.$id, roles: next });
    }
  }
  const users: { id: string; labels: string[] }[] = [];
  for (const user of (await listAll(api, "/users", "users")) ?? []) {
    const labels: string[] = user.labels ?? [];
    const next = contractLabels(labels, `user ${user.$id}`);
    if (next.length !== labels.length) users.push({ id: user.$id, labels: next });
  }

  for (const table of tablesToDelete) await act(`delete table ${table}`, () => api("DELETE", `/tablesdb/${db}/tables/${table}`));
  for (const bucket of bucketsToDelete) await act(`delete bucket ${bucket}`, () => api("DELETE", `/storage/buckets/${bucket}`));
  for (const m of memberships) {
    await act(`team ${m.team}: membership ${m.id} roles ${m.roles.join(", ")}`, () => api("PATCH", `/teams/${m.team}/memberships/${m.id}`, { roles: m.roles }));
  }
  for (const u of users) {
    await act(`user ${u.id}: remove label ${MAPPING.operatorLabel.old}`, () => api("PUT", `/users/${u.id}/labels`, { labels: u.labels }));
  }
}

async function main(): Promise<void> {
  const settings = checkEnvironment(process.env, process.argv.slice(2), ["step"], { connectInDryRun: true });
  const config: AppwriteConfig = JSON.parse(readFileSync(new URL("../../appwrite.config.json", import.meta.url), "utf8"));
  const { api, files } = connect(settings);
  const log = await runStep(api, { db: settings.database, step: settings.options.step, write: settings.write, config, files });
  for (const line of log) console.log(`  ${line}`);
  console.log(
    log.length === 0
      ? "Nothing to do – this step is already done."
      : settings.write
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
