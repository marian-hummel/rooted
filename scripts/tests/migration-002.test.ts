// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Tests for appwrite/migrations/002-target-schema.ts against a fake Appwrite in memory.
// Migration 002 works on the OLD German schema, so the table and column names here stay German.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Abort } from "../upload-test-data.ts";
import { convertList, planRow, runStep } from "../../appwrite/migrations/002-target-schema.ts";
import type { Api, Row } from "../../appwrite/migrations/002-target-schema.ts";

const template = JSON.parse(readFileSync(new URL("../row-permissions.json", import.meta.url), "utf8"));

/** A fake table: existing columns and rows. */
interface FakeTable {
  columns: Set<string>;
  rows: Row[];
}

/** A very small Appwrite: tables with columns and rows, teams. */
function fakeAppwrite({ organizations = [{ $id: "fes", name: "FES Example", sprachen_json: '["de","en"]' }] as Row[] } = {}) {
  const tables: Record<string, FakeTable> = {
    einrichtungen: { columns: new Set(["name", "sprachen_json"]), rows: organizations },
    stellen: { columns: new Set(["symbole_json"]), rows: [{ $id: "s1", einrichtung_id: "fes", symbole_json: '["kreuz","x y"]' }] },
    freigaben: { columns: new Set(["abteilungen_json", "sprachen_json"]), rows: [] },
    aenderungen: { columns: new Set<string>(), rows: [] },
    rollen: { columns: new Set<string>(), rows: [] },
  };
  for (const t of ["erscheinungsbild", "abteilungen", "symbole", "markierungen", "personen", "besetzungen"]) {
    tables[t] = { columns: new Set<string>(), rows: [] };
  }
  const teams = new Map<string, { $id: string; name: string }>();
  const calls: string[] = [];
  // In the test a loose body type is enough; the migration checks the real calls itself.
  const api: Api = async (method, path, rawBody) => {
    const body = rawBody as any;
    if (method !== "GET") calls.push(`${method} ${path}`);
    const parts = (path.split("?")[0] ?? "").split("/").filter(Boolean);
    if (parts[0] === "teams") {
      if (method === "GET") return teams.get(parts[1] ?? "") ?? null;
      teams.set(body.teamId, { $id: body.teamId, name: body.name });
      return {};
    }
    const t = tables[parts[3] ?? ""];
    if (!t) return null;
    if (parts.length === 4 && method === "DELETE") {
      delete tables[parts[3] ?? ""];
      return {};
    }
    if (parts[4] === "columns") {
      if (method === "GET") return t.columns.has(parts[5] ?? "") ? { key: parts[5], status: "available" } : null;
      if (method === "POST") t.columns.add(body.key);
      if (method === "DELETE") {
        t.columns.delete(parts[5] ?? "");
        for (const r of t.rows) delete r[parts[5] ?? ""];
      }
      return {};
    }
    if (parts[4] === "rows") {
      if (method === "GET") {
        // Pages like in Appwrite: read cursorAfter
        const cursor = /"cursorAfter","values":\["([^"]+)"/.exec(decodeURIComponent(path))?.[1];
        const start = cursor ? t.rows.findIndex((r) => r.$id === cursor) + 1 : 0;
        const rows = t.rows.slice(start, start + 100).map((r) => ({ $permissions: [], ...r }));
        return { total: t.rows.length, rows };
      }
      const row = t.rows.find((r) => r.$id === parts[5]);
      for (const k of Object.keys(body.data)) assert.ok(t.columns.has(k), `column ${k} is missing`);
      Object.assign(row ?? {}, body.data, { $permissions: body.permissions });
      return {};
    }
    throw new Error(`unexpected: ${method} ${path}`);
  };
  return { api, tables, teams, calls };
}

test("convertList takes over only valid values", () => {
  assert.deepEqual(convertList('["de","en","de","<b>"]', "language"), ["de", "en"]);
  assert.deepEqual(convertList('["kreuz","x y",3]', "id"), ["kreuz"]);
  assert.deepEqual(convertList("broken", "id"), []);
  assert.deepEqual(convertList(null, "id"), []);
});

test("planRow sets permissions with the organization as team", () => {
  const plan = planRow("stellen", { $id: "s1", einrichtung_id: "fes", symbole_json: '["kreuz"]' }, template, "einrichtung_id");
  assert.deepEqual(plan?.data, { symbole: ["kreuz"] });
  assert.ok(plan && plan.permissions.length > 0 && plan.permissions.every((p) => !p.includes("TEAM__PLACEHOLDER")));
  assert.ok(plan.permissions.some((p) => p.includes("team:fes")));
  assert.throws(() => planRow("stellen", { $id: "s2", einrichtung_id: "../x" }, template, "einrichtung_id"), Abort);
});

test("dry run writes nothing", async () => {
  const f = fakeAppwrite();
  const log = await runStep(f.api, { db: "rooted", step: "expand", write: false, template });
  assert.ok(log.length > 0);
  assert.deepEqual(f.calls, []);
});

test("expand, then contract – and both can be repeated", async () => {
  const f = fakeAppwrite();
  await runStep(f.api, { db: "rooted", step: "expand", write: true, template, pause: 0 });
  assert.deepEqual(f.tables.einrichtungen!.rows[0]?.sprachen, ["de", "en"]);
  assert.deepEqual(f.tables.stellen!.rows[0]?.symbole, ["kreuz"]);
  assert.ok(f.tables.aenderungen!.columns.has("ergebnis"));
  assert.equal(f.teams.get("fes")?.name, "FES Example");
  assert.ok(f.tables.einrichtungen!.rows[0]?.$permissions?.some((p) => p.includes("team:fes")));
  assert.deepEqual(await runStep(f.api, { db: "rooted", step: "expand", write: true, template }), []);

  await runStep(f.api, { db: "rooted", step: "contract", write: true, template });
  assert.ok(!f.tables.einrichtungen!.columns.has("sprachen_json"));
  assert.equal(f.tables.rollen, undefined);
  assert.deepEqual(f.tables.einrichtungen!.rows[0]?.sprachen, ["de", "en"]);
  assert.deepEqual(await runStep(f.api, { db: "rooted", step: "contract", write: true, template }), []);
});

test("contract before expand stops without deleting", async () => {
  const f = fakeAppwrite();
  await assert.rejects(runStep(f.api, { db: "rooted", step: "contract", write: true, template }), Abort);
  assert.deepEqual(f.calls, []);
});

test("foreign organization in the target project: stop before any write", async () => {
  const f = fakeAppwrite({ organizations: [{ $id: "real-school", name: "x" }] });
  await assert.rejects(runStep(f.api, { db: "rooted", step: "expand", write: true, template }), Abort);
  assert.deepEqual(f.calls, []);
});

test("unknown step", async () => {
  const f = fakeAppwrite();
  await assert.rejects(runStep(f.api, { db: "rooted", step: "all", write: true, template }), Abort);
  // The old German step names are unknown now.
  await assert.rejects(runStep(f.api, { db: "rooted", step: "erweitern", write: true, template }), Abort);
});
