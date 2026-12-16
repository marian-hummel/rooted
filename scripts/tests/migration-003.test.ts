// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Tests for appwrite/migrations/003-english-names.ts: the pure mapping functions for every
// table, and the two steps against a fake Appwrite in memory (like the test of migration 002).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Abort } from "../upload-test-data.ts";
import {
  MAPPING, contractLabels, contractRoles, expandLabels, expandRoles, mapDetails, mapEnum, mapFieldsJson,
  mapPermission, mapRole, mapRow, mapThemeJson, missingIds, runStep,
} from "../../appwrite/migrations/003-english-names.ts";
import type { Api, AppwriteConfig, FileTransfer, Row } from "../../appwrite/migrations/003-english-names.ts";

const config: AppwriteConfig = JSON.parse(readFileSync(new URL("../../appwrite.config.json", import.meta.url), "utf8"));
const permissionTemplate: Record<string, string[]> = JSON.parse(readFileSync(new URL("../row-permissions.json", import.meta.url), "utf8"));

// ---------------------------------------------------------------- mapping data

test("mapping: every new table and column matches appwrite.config.json exactly", () => {
  const newTables = Object.values(MAPPING.tables).map((t) => t.table).sort();
  assert.deepEqual(newTables, config.tables.map((t) => t.$id).sort());
  for (const { table, columns } of Object.values(MAPPING.tables)) {
    const schema = config.tables.find((t) => t.$id === table);
    assert.deepEqual(Object.values(columns).sort(), schema?.columns.map((c) => String(c.key)).sort(), table);
  }
  assert.deepEqual(Object.values(MAPPING.buckets).sort(), config.buckets.map((b) => b.$id).sort());
});

test("mapping: new enum values are exactly the values in appwrite.config.json", () => {
  const elements = (table: string, column: string) =>
    config.tables.find((t) => t.$id === table)?.columns.find((c) => c.key === column)?.elements as string[];
  assert.deepEqual(Object.values(MAPPING.dataSource), elements("organizations", "data_source"));
  assert.deepEqual(Object.values(MAPPING.dataSource), elements("positions", "source"));
  assert.deepEqual(Object.values(MAPPING.changeSource), elements("change_log", "source"));
  assert.deepEqual(Object.values(MAPPING.changeResult), elements("change_log", "result"));
});

test("mapping: new role names are the ones the core uses in row-permissions.json", () => {
  const used = new Set(Object.values(permissionTemplate).flat().flatMap((p) => /\/([a-z_]+)"/.exec(p)?.[1] ?? []));
  for (const role of used) assert.ok(role === "owner" || Object.values(MAPPING.roles).includes(role), `unknown role ${role}`);
  // The template only uses new names, so mapping it changes nothing.
  for (const p of Object.values(permissionTemplate).flat()) assert.equal(mapPermission(p), p);
});

// ---------------------------------------------------------------- pure functions

test("mapRole and mapPermission: permissions, department prefix, owner and label", () => {
  assert.equal(mapRole("struktur_bearbeiten"), "edit_structure");
  assert.equal(mapRole("lesen"), "read");
  assert.equal(mapRole("abt_kita"), "dept_kita");
  assert.equal(mapRole("owner"), "owner");
  assert.equal(mapRole("edit_structure"), "edit_structure", "new names stay (repeatable)");
  assert.equal(mapPermission('update("team:fes/erscheinungsbild_bearbeiten")'), 'update("team:fes/edit_appearance")');
  assert.equal(mapPermission('read("team:fes/abt_fes_kita")'), 'read("team:fes/dept_fes_kita")');
  assert.equal(mapPermission('read("team:fes")'), 'read("team:fes")');
  assert.equal(mapPermission('delete("team:fes/owner")'), 'delete("team:fes/owner")');
  assert.equal(mapPermission('read("label:betreiber")'), 'read("label:operator")');
  assert.equal(mapPermission('read("label:betreiber2")'), 'read("label:betreiber2")');
  assert.equal(mapPermission('read("any")'), 'read("any")');
});

test("mapEnum: old values translated, new values kept, anything else stops", () => {
  assert.equal(mapEnum(MAPPING.dataSource, "manuell", "x"), "manual");
  assert.equal(mapEnum(MAPPING.dataSource, "synced", "x"), "synced");
  assert.equal(mapEnum(MAPPING.dataSource, null, "x"), null);
  assert.throws(() => mapEnum(MAPPING.dataSource, "irgendwas", "x"), Abort);
});

test("mapThemeJson: keys, color roles and font IDs", () => {
  const old = JSON.stringify({
    schriftTitel: "rund", schriftNamen: "serif",
    farben: { akzent: "#4f46e5", hintergrund: "#fafafa", linien: "#9ca3af", text: "#000000", knopf_schrift: "#ffffff" },
    sprachen: ["de"],
  });
  const expected = {
    title_font: "rounded", name_font: "serif",
    colors: { accent: "#4f46e5", background: "#fafafa", lines: "#9ca3af", text: "#000000", button_text: "#ffffff" },
    languages: ["de"],
  };
  const result = mapThemeJson(old);
  assert.deepEqual(JSON.parse(String(result)), expected);
  assert.equal(mapThemeJson(result), result, "repeatable");
  assert.equal(mapThemeJson(null), null);
  assert.equal(mapThemeJson("not json"), "not json");
});

test("mapFieldsJson: keys and name display", () => {
  const old = JSON.stringify({ namen: "nur_vorname", positionen: true, bilder: false, abteilungsnamen: true, unbesetzte_stellen: false });
  const result = mapFieldsJson(old);
  assert.deepEqual(JSON.parse(String(result)), { names: "first_name_only", position_titles: true, photos: false, department_names: true, empty_positions: false });
  assert.equal(mapFieldsJson(result), result, "repeatable");
  assert.equal(JSON.parse(String(mapFieldsJson('{"namen":"aus"}'))).names, "hidden");
  assert.equal(JSON.parse(String(mapFieldsJson('{"namen":"voll"}'))).names, "full");
});

test("mapDetails: the logged change gets English keys and type", () => {
  const moved = mapDetails(JSON.stringify({ art: "stelle_verschieben", id: "rs_stv", neue_leitung: "gf" }));
  assert.deepEqual(JSON.parse(String(moved)), { type: "move_position", id: "rs_stv", new_leader: "gf" });
  const created = mapDetails(JSON.stringify({ art: "stelle_anlegen", stelle: { id: "x", geleitet_von: "gf", abteilung: "kita", sortierung: 2 } }));
  assert.deepEqual(JSON.parse(String(created)), { type: "create_position", position: { id: "x", led_by: "gf", department: "kita", sort_order: 2 } });
  const content = mapDetails(JSON.stringify({ art: "stelle_inhalt", id: "x", titel: { de: "Titel" }, aufgaben: null, symbole: ["a"], markierung: null }));
  assert.deepEqual(JSON.parse(String(content)), { type: "position_content", id: "x", title: { de: "Titel" }, tasks: null, symbols: ["a"], marker: null });
  const person = mapDetails(JSON.stringify({ art: "stelle_person", id: "x", vorname: "Anna", nachname: "Ahorn" }));
  assert.deepEqual(JSON.parse(String(person)), { type: "position_person", id: "x", first_name: "Anna", last_name: "Ahorn" });
  assert.deepEqual(JSON.parse(String(mapDetails('{"gekuerzt":true}'))), { truncated: true });
  assert.equal(mapDetails(moved), moved, "repeatable");
  // Too long after translating: shortened like the Function does.
  const long = JSON.stringify({ art: "stelle_inhalt", titel: { de: "x".repeat(3990) } });
  assert.equal(mapDetails(long), '{"truncated":true}');
});

/** One old row per table with every old column, and the expected new data. */
const OLD_ROWS: Record<string, { row: Row; data: Record<string, unknown> }> = {
  einrichtungen: {
    row: { $id: "fes", $createdAt: "2026-12-01T00:00:00.000+00:00", $permissions: ['read("team:fes")'], name: "FES", datenquelle: "synchronisiert", fotos_manuell_ueberschreibbar: true, sprachen: ["de", "en"], standardsprache: "de", wurzel_beschriftung_i18n: '{"de":"Jesus"}' },
    data: { name: "FES", data_source: "synced", photos_manual_override: true, languages: ["de", "en"], default_language: "de", root_label_i18n: '{"de":"Jesus"}' },
  },
  erscheinungsbild: {
    row: { $id: "fes", einrichtung_id: "fes", schrift_ueberschrift_datei: null, schrift_text_datei: "f1", farben_json: '{"schriftTitel":"hand","farben":{"akzent":"#000000"}}', logo_datei: "l1" },
    data: { organization_id: "fes", heading_font_file: null, body_font_file: "f1", theme_json: '{"title_font":"handwriting","colors":{"accent":"#000000"}}', logo_file: "l1" },
  },
  abteilungen: {
    row: { $id: "fes_kita", einrichtung_id: "fes", name_i18n: '{"de":"Kita"}', farbe: "#c2185b", reihenfolge: 6, externe_id: null },
    data: { organization_id: "fes", name_i18n: '{"de":"Kita"}', color: "#c2185b", sort_order: 6, external_id: null },
  },
  stellen: {
    row: { $id: "fes_gf", einrichtung_id: "fes", titel_i18n: '{"de":"GF"}', geleitet_von: null, abteilung_id: "fes_kita", standort: "Haus A", sortierung: 0, quelle: "manuell", externe_id: "e1", aufgaben_i18n: null, symbole: ["fes_mail"], markierung_id: "fes_neu" },
    data: { organization_id: "fes", title_i18n: '{"de":"GF"}', led_by: null, department_id: "fes_kita", location: "Haus A", sort_order: 0, source: "manual", external_id: "e1", tasks_i18n: null, symbols: ["fes_mail"], marker_id: "fes_neu" },
  },
  personen: {
    row: { $id: "fes_p1", einrichtung_id: "fes", vorname: "Anna", nachname: "Ahorn", foto_datei: null, foto_manuell: false, email: null, externe_id: null, aktiv: true, oeffentlich_erlaubt: true },
    data: { organization_id: "fes", first_name: "Anna", last_name: "Ahorn", photo_file: null, photo_manual: false, email: null, external_id: null, active: true, public_allowed: true },
  },
  besetzungen: {
    row: { $id: "fes_b1", einrichtung_id: "fes", stelle_id: "fes_gf", person_id: "fes_p1", anteil_prozent: 50 },
    data: { organization_id: "fes", position_id: "fes_gf", person_id: "fes_p1", percentage: 50 },
  },
  freigaben: {
    row: { $id: "f1", einrichtung_id: "fes", bezeichnung: "Eltern", code_hash: "abc", abteilungen: ["fes_kita"], felder_json: '{"namen":"aus"}', sprachen: ["de"], ablauf: null, widerrufen: false },
    data: { organization_id: "fes", label: "Eltern", code_hash: "abc", departments: ["fes_kita"], fields_json: '{"names":"hidden"}', languages: ["de"], expires_at: null, revoked: false },
  },
  aenderungen: {
    row: { $id: "c1", einrichtung_id: "fes", art: "stelle_entfernen", objekt_id: "fes_gf", akteur: "user:u1", quelle: "offline_abgleich", einzelheiten: '{"art":"stelle_entfernen","id":"fes_gf"}', geraet: "tablet", ergebnis: "uebernommen" },
    data: { organization_id: "fes", type: "remove_position", object_id: "fes_gf", actor: "user:u1", source: "offline_sync", details: '{"type":"remove_position","id":"fes_gf"}', device: "tablet", result: "applied" },
  },
  symbole: {
    row: { $id: "fes_schutz", einrichtung_id: "fes", bezeichnung_i18n: '{"de":"Schutz"}', form: "schild", pfad: null, farbe: "#2e7d32", reihenfolge: 4 },
    data: { organization_id: "fes", label_i18n: '{"de":"Schutz"}', shape: "shield", path: null, color: "#2e7d32", sort_order: 4 },
  },
  markierungen: {
    row: { $id: "fes_neu", einrichtung_id: "fes", bezeichnung_i18n: '{"de":"neu"}', farbe: "#2e7d32", reihenfolge: 1 },
    data: { organization_id: "fes", label_i18n: '{"de":"neu"}', color: "#2e7d32", sort_order: 1 },
  },
};

test("mapRow: every table – keys renamed, values translated, same $id, no system fields", () => {
  assert.deepEqual(Object.keys(OLD_ROWS).sort(), Object.keys(MAPPING.tables).sort());
  for (const [table, { row, data }] of Object.entries(OLD_ROWS)) {
    const result = mapRow(table, row);
    assert.equal(result.id, row.$id, table);
    assert.deepEqual(result.data, data, table);
  }
  assert.deepEqual(mapRow("einrichtungen", OLD_ROWS.einrichtungen!.row).permissions, ['read("team:fes")']);
  const withRoles = mapRow("stellen", { ...OLD_ROWS.stellen!.row, $permissions: ['update("team:fes/struktur_bearbeiten")', 'read("team:fes/abt_fes_kita")'] });
  assert.deepEqual(withRoles.permissions, ['update("team:fes/edit_structure")', 'read("team:fes/dept_fes_kita")']);
});

test("mapRow: unknown columns, unknown tables and unknown enum values stop the migration", () => {
  assert.throws(() => mapRow("einrichtungen", { $id: "fes", sprachen_json: "[]" }), /migration 002/);
  assert.throws(() => mapRow("rollen", { $id: "x" }), Abort);
  assert.throws(() => mapRow("stellen", { $id: "x", quelle: "geraten" }), Abort);
  assert.throws(() => mapRow("aenderungen", { $id: "x", ergebnis: "vielleicht" }), Abort);
});

test("roles and labels: expand adds, contract removes – and both are repeatable", () => {
  const old = ["owner", "struktur_bearbeiten", "abt_kita"];
  const expanded = expandRoles(old);
  assert.deepEqual(expanded, ["owner", "struktur_bearbeiten", "abt_kita", "edit_structure", "dept_kita"]);
  assert.deepEqual(expandRoles(expanded), expanded);
  assert.deepEqual(contractRoles(expanded, "m"), ["owner", "edit_structure", "dept_kita"]);
  assert.deepEqual(contractRoles(["owner", "read"], "m"), ["owner", "read"]);
  assert.throws(() => contractRoles(old, "m"), Abort, "contract before expand");

  assert.deepEqual(expandLabels(["betreiber"]), ["betreiber", "operator"]);
  assert.deepEqual(expandLabels(["betreiber", "operator"]), ["betreiber", "operator"]);
  assert.deepEqual(expandLabels(["x"]), ["x"]);
  assert.deepEqual(contractLabels(["betreiber", "operator"], "u"), ["operator"]);
  assert.throws(() => contractLabels(["betreiber"], "u"), Abort);
});

test("missingIds", () => {
  assert.deepEqual(missingIds(["a", "b"], ["b", "c"]), ["a"]);
  assert.deepEqual(missingIds([], []), []);
});

// ---------------------------------------------------------------- fake Appwrite

interface FakeTable {
  columns: Set<string>;
  indexes: Set<string>;
  rows: Row[];
}

/** A very small Appwrite: tables (columns, indexes, rows), buckets with files, teams, users. */
function fakeAppwrite({ organizations = [OLD_ROWS.einrichtungen!.row] as Row[] } = {}) {
  const tables: Record<string, FakeTable> = {};
  for (const [name, { row }] of Object.entries(OLD_ROWS)) {
    const rows = name === "einrichtungen" ? organizations.map((r) => ({ ...r })) : [{ ...row }];
    tables[name] = { columns: new Set(Object.keys(row).filter((k) => !k.startsWith("$"))), indexes: new Set(), rows };
  }
  // A second page of rows (more than 100), to test reading page by page.
  for (let i = 0; i < 120; i++) tables.personen!.rows.push({ ...OLD_ROWS.personen!.row, $id: `fes_p_extra_${i}`, $permissions: ['read("team:fes")'] });
  const buckets: Record<string, Map<string, { $id: string; name: string; $permissions: string[]; content: string }>> = {
    fotos: new Map([["foto1", { $id: "foto1", name: "anna.jpg", $permissions: ['read("team:fes")', 'update("team:fes/fotos_bearbeiten")'], content: "JPEG" }]]),
  };
  const memberships = new Map([["fes", [{ $id: "m1", roles: ["owner", "struktur_bearbeiten", "abt_fes_kita"] }, { $id: "m2", roles: ["lesen"] }]]]);
  const users = [{ $id: "u1", labels: ["betreiber"] }, { $id: "u2", labels: [] as string[] }];
  const calls: string[] = [];

  const page = (list: { $id: string }[], path: string) => {
    const cursor = /"cursorAfter","values":\["([^"]+)"/.exec(decodeURIComponent(path))?.[1];
    const start = cursor ? list.findIndex((x) => x.$id === cursor) + 1 : 0;
    return list.slice(start, start + 100);
  };

  const api: Api = async (method, path, rawBody) => {
    // In the test a loose body type is enough; the migration builds the real bodies.
    const body = rawBody as any;
    if (method !== "GET") calls.push(`${method} ${path.split("?")[0]}`);
    const parts = (path.split("?")[0] ?? "").split("/").filter(Boolean);
    if (parts[0] === "users") {
      if (parts.length === 1) return { total: users.length, users: page(users, path) };
      const user = users.find((u) => u.$id === parts[1]);
      if (user) user.labels = body.labels;
      return {};
    }
    if (parts[0] === "teams") {
      const list = memberships.get(parts[1] ?? "");
      if (!list) return null;
      if (method === "GET") return { total: list.length, memberships: page(list, path) };
      const m = list.find((x) => x.$id === parts[3]);
      if (m) m.roles = body.roles;
      return {};
    }
    if (parts[0] === "storage") {
      if (parts.length === 2 && method === "POST") {
        buckets[body.bucketId] = new Map();
        return {};
      }
      const bucket = buckets[parts[2] ?? ""];
      if (!bucket) return null;
      if (parts.length === 3) {
        if (method === "DELETE") delete buckets[parts[2] ?? ""];
        return {};
      }
      return { total: bucket.size, files: page([...bucket.values()], path) };
    }
    // tablesdb/<db>/tables/<table>/…
    if (parts.length === 3 && method === "POST") {
      tables[body.tableId] = { columns: new Set(), indexes: new Set(), rows: [] };
      return {};
    }
    const t = tables[parts[3] ?? ""];
    if (!t) return null;
    if (parts.length === 4) {
      if (method === "DELETE") delete tables[parts[3] ?? ""];
      return {};
    }
    if (parts[4] === "columns") {
      if (method === "GET") return t.columns.has(parts[5] ?? "") ? { key: parts[5], status: "available" } : null;
      t.columns.add(body.key);
      return {};
    }
    if (parts[4] === "indexes") {
      if (method === "GET") return t.indexes.has(parts[5] ?? "") ? { key: parts[5], status: "available" } : null;
      for (const c of body.columns) assert.ok(t.columns.has(c), `index on missing column ${c}`);
      t.indexes.add(body.key);
      return {};
    }
    if (parts[4] === "rows") {
      if (method === "GET") return { total: t.rows.length, rows: page(t.rows, path).map((r) => ({ $permissions: [], ...r })) };
      for (const k of Object.keys(body.data)) assert.ok(t.columns.has(k), `column ${k} is missing`);
      const others = t.rows.filter((r) => r.$id !== parts[5]);
      t.rows = [...others, { $id: parts[5] ?? "", $permissions: body.permissions, ...body.data }];
      return {};
    }
    throw new Error(`unexpected: ${method} ${path}`);
  };

  const files: FileTransfer = {
    async download(bucket, fileId) {
      return new Blob([buckets[bucket]?.get(fileId)?.content ?? ""]);
    },
    async upload(bucket, fileId, name, content, permissions) {
      calls.push(`UPLOAD ${bucket}/${fileId}`);
      buckets[bucket]?.set(fileId, { $id: fileId, name, $permissions: permissions, content: await content.text() });
    },
  };
  return { api, files, tables, buckets, memberships, users, calls };
}

const run = (f: ReturnType<typeof fakeAppwrite>, step: string, write = true) =>
  runStep(f.api, { db: "rooted", step, write, config, files: f.files, pause: 0 });

test("dry run writes nothing, but lists the planned work", async () => {
  const f = fakeAppwrite();
  const log = await run(f, "expand", false);
  assert.ok(log.includes("create table organizations"));
  assert.ok(log.includes("copy einrichtungen/fes → organizations"));
  assert.ok(log.some((l) => l.startsWith("copy file fotos/foto1")));
  assert.deepEqual(f.calls, []);
  assert.deepEqual(await run(f, "contract", false).catch((e) => e instanceof Abort), true, "contract dry run before expand stops");
});

test("expand creates and copies everything, contract cleans up – both repeatable", async () => {
  const f = fakeAppwrite();
  await run(f, "expand");
  // Tables: created with every column and index from appwrite.config.json, rows copied.
  for (const schema of config.tables) {
    const t = f.tables[schema.$id];
    assert.ok(t, `table ${schema.$id}`);
    assert.deepEqual([...t.columns].sort(), schema.columns.map((c) => String(c.key)).sort());
    assert.deepEqual([...t.indexes].sort(), schema.indexes.map((i) => String(i.key)).sort());
  }
  assert.equal(f.tables.people!.rows.length, 121, "all pages copied");
  const position = f.tables.positions!.rows[0];
  assert.equal(position?.source, "manual");
  assert.equal(f.tables.symbols!.rows[0]?.shape, "shield");
  assert.equal(f.tables.change_log!.rows[0]?.result, "applied");
  // Old tables stay in expand.
  assert.ok(f.tables.stellen);
  // Files copied with translated permissions.
  assert.deepEqual(f.buckets.photos?.get("foto1")?.$permissions, ['read("team:fes")', 'update("team:fes/edit_photos")']);
  assert.equal(f.buckets.photos?.get("foto1")?.content, "JPEG");
  // Memberships and labels: new names added, old ones still there.
  assert.deepEqual(f.memberships.get("fes")?.[0]?.roles, ["owner", "struktur_bearbeiten", "abt_fes_kita", "edit_structure", "dept_fes_kita"]);
  assert.deepEqual(f.users[0]?.labels, ["betreiber", "operator"]);
  assert.deepEqual(await run(f, "expand"), [], "second expand: nothing to do");

  await run(f, "contract");
  for (const old of Object.keys(MAPPING.tables)) assert.equal(f.tables[old], undefined, `${old} deleted`);
  assert.equal(f.buckets.fotos, undefined);
  assert.ok(f.buckets.photos);
  assert.deepEqual(f.memberships.get("fes")?.[0]?.roles, ["owner", "edit_structure", "dept_fes_kita"]);
  assert.deepEqual(f.memberships.get("fes")?.[1]?.roles, ["read"]);
  assert.deepEqual(f.users[0]?.labels, ["operator"]);
  assert.equal(f.tables.organizations!.rows.length, 1, "new data stays");
  assert.deepEqual(await run(f, "contract"), [], "second contract: nothing to do");
  assert.deepEqual(await run(f, "expand"), [], "expand after contract: nothing to do");
});

test("expand never overwrites rows that already exist in the new table", async () => {
  const f = fakeAppwrite();
  f.tables.positions = { columns: new Set(config.tables.find((t) => t.$id === "positions")!.columns.map((c) => String(c.key))), indexes: new Set(), rows: [{ $id: "fes_gf", title_i18n: '{"de":"Neu"}' }] };
  await run(f, "expand");
  assert.equal(f.tables.positions.rows.find((r) => r.$id === "fes_gf")?.title_i18n, '{"de":"Neu"}');
  assert.ok(!f.calls.includes("PUT /tablesdb/rooted/tables/positions/rows/fes_gf"));
});

test("contract stops without deleting anything if a row is missing in the new table", async () => {
  const f = fakeAppwrite();
  await run(f, "expand");
  f.tables.people!.rows = f.tables.people!.rows.filter((r) => r.$id !== "fes_p1");
  const before = f.calls.length;
  await assert.rejects(run(f, "contract"), Abort);
  assert.equal(f.calls.length, before, "no write at all");
  assert.ok(f.tables.personen && f.tables.einrichtungen && f.buckets.fotos);
});

test("contract before expand stops without deleting", async () => {
  const f = fakeAppwrite();
  await assert.rejects(run(f, "contract"), Abort);
  assert.deepEqual(f.calls, []);
});

test("a foreign organization in the target project: stop before any write", async () => {
  const f = fakeAppwrite({ organizations: [{ ...OLD_ROWS.einrichtungen!.row, $id: "real-school" }] });
  await assert.rejects(run(f, "expand"), Abort);
  assert.deepEqual(f.calls, []);
});

test("an old row with an unknown column: stop before any write", async () => {
  const f = fakeAppwrite();
  f.tables.einrichtungen!.rows[0]!.sprachen_json = '["de"]';
  await assert.rejects(run(f, "expand"), /migration 002/);
  assert.deepEqual(f.calls, []);
});

test("unknown step", async () => {
  const f = fakeAppwrite();
  await assert.rejects(run(f, "all"), Abort);
  await assert.rejects(run(f, "erweitern"), Abort);
});
