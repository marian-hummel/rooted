// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks the database schema (appwrite.config.json, format of the Appwrite CLI) and
// the test data for mistakes, BEFORE anything is created in Appwrite. Runs without
// an extra library:
//   bun test scripts/tests/
// That core and configuration know the same tables is checked by `cargo test`.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
// The configuration is typed only roughly here ("any" for the single fields):
// this test checks exactly whether it has the right shape.
type Column = Record<string, any> & { key: string; type: string };
type Index = Record<string, any> & { key: string; type: string; columns: string[]; orders: string[] };
interface Table {
  $id: string;
  databaseId: string;
  columns: Column[];
  indexes: Index[];
}
interface Configuration {
  projectId: string;
  tablesDB: { $id: string }[];
  tables: Table[];
}

const load = (...parts: string[]): any => JSON.parse(readFileSync(resolve(root, ...parts), "utf8"));
const configuration: Configuration = load("appwrite.config.json");

const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;
const TYPES = new Set(["varchar", "string", "integer", "boolean", "datetime"]);
const FORMATS = new Set(["email", "enum"]);
// The row ID of an organization IS its ID. All other tables have
// the column organization_id.
const WITHOUT_ORGANIZATION_ID = new Set(["organizations"]);

const columnsOf = (tableId: string): Map<string, Column> =>
  new Map((configuration.tables.find((t) => t.$id === tableId)?.columns ?? []).map((c) => [c.key, c]));

test("configuration: one database, test project as default", () => {
  assert.equal(configuration.tablesDB.length, 1);
  assert.match(configuration.projectId, /-test$/);
  for (const t of configuration.tables) assert.equal(t.databaseId, configuration.tablesDB[0]?.$id);
});

test("tables and columns are consistent (Appwrite rules)", () => {
  const tableIds = new Set<string>();
  for (const t of configuration.tables) {
    assert.match(t.$id, ID_PATTERN, `table ID ${t.$id}`);
    assert.ok(!tableIds.has(t.$id), `table ${t.$id} twice`);
    tableIds.add(t.$id);

    const columns = new Map<string, Column>();
    for (const c of t.columns) {
      const where = `${t.$id}.${c.key}`;
      assert.ok(TYPES.has(c.type), `${where}: type ${c.type}`);
      assert.match(c.key, /^[a-z][a-z0-9_]{0,63}$/, `${where}: name`);
      assert.ok(!columns.has(c.key), `${where} twice`);
      assert.equal(typeof c.array, "boolean", `${where}: array is missing`);
      columns.set(c.key, c);
      // Appwrite allows no default value for required and list columns.
      assert.ok(!((c.required || c.array) && "default" in c), `${where}: default value not allowed`);
      // Plain text: "varchar" (new) or "string" without format (that is how the test project creates them).
      if (c.type === "varchar" || (c.type === "string" && !("format" in c))) {
        assert.ok(Number.isInteger(c.size) && c.size >= 1 && c.size <= 16383, `${where}: size`);
        if (typeof c.default === "string") assert.ok(c.default.length <= c.size, `${where}: default value too long`);
        if (c.type === "varchar") assert.ok(!("format" in c), `${where}: format only with type "string"`);
      }
      if ("format" in c) assert.ok(FORMATS.has(c.format), `${where}: unknown format ${c.format}`);
      if (c.format === "enum") {
        assert.ok(Array.isArray(c.elements) && c.elements.length >= 2, `${where}: values`);
        if ("default" in c) assert.ok(c.elements.includes(c.default), `${where}: default value not in the list`);
      }
      if (c.type === "integer" && "default" in c) {
        if ("min" in c) assert.ok(c.default >= c.min, `${where}: default value < min`);
        if ("max" in c) assert.ok(c.default <= c.max, `${where}: default value > max`);
      }
      // Multi-language columns: JSON text, the default value must be valid JSON.
      if (c.key.endsWith("_i18n") && typeof c.default === "string") {
        assert.doesNotThrow(() => JSON.parse(c.default), `${where}: default value is not JSON`);
      }
      // Colors: "#rrggbb" or "#rrggbbaa".
      if (c.key === "color" || c.key.startsWith("color_")) assert.ok(c.size >= 7 && c.size <= 9, `${where}: color size`);
    }

    const indexNames = new Set<string>();
    for (const ix of t.indexes) {
      assert.ok(!indexNames.has(ix.key), `${t.$id}: index ${ix.key} twice`);
      indexNames.add(ix.key);
      assert.ok(["key", "unique", "fulltext"].includes(ix.type));
      assert.ok(ix.columns.length >= 1);
      assert.equal(ix.orders.length, ix.columns.length, `${t.$id}.${ix.key}: orders`);
      for (const col of ix.columns) assert.ok(columns.has(col), `${t.$id}: index ${ix.key} names unknown column ${col}`);
    }
  }
});

test("tenant separation: every row belongs to exactly one organization", () => {
  for (const t of configuration.tables) {
    if (WITHOUT_ORGANIZATION_ID.has(t.$id)) continue;
    const col = t.columns.find((c) => c.key === "organization_id");
    assert.ok(col, `${t.$id}: column organization_id is missing`);
    assert.equal(col.required, true, `${t.$id}.organization_id must be required`);
    assert.ok(t.indexes.some((ix) => ix.columns[0] === "organization_id"), `${t.$id}: index on organization_id is missing`);
  }
});

test("external IDs (SCIM/import) are unique per organization", () => {
  for (const t of configuration.tables) {
    if (!t.columns.some((c) => c.key === "external_id")) continue;
    assert.ok(
      t.indexes.some((ix) => ix.type === "unique" && ix.columns.join() === "organization_id,external_id"),
      `${t.$id}: unique index (organization_id, external_id) is missing`,
    );
  }
});

test("share codes are only stored as a hash", () => {
  const columns = columnsOf("shares");
  assert.ok(columns.has("code_hash"));
  assert.ok(![...columns.keys()].some((k) => k === "code" || k === "link"), "plain-text code in the schema");
});

test("test data: only made-up content, no e-mail addresses, matching IDs", () => {
  const t = load("scripts", "test-data", "sample-school.json");
  assert.match(t.note, /made up/);
  const text = JSON.stringify(t);
  assert.ok(!/@/.test(text), "test data contains an @ (e-mail address?)");
  assert.ok(!/\+?\d[\d ()/-]{7,}\d/.test(text), "test data contains something like a phone number");
  for (const list of [t.departments, t.positions, t.people]) {
    for (const x of list) assert.match(x.id, ID_PATTERN, `ID ${x.id}`);
  }
  // Multi-language texts: every active language must be there.
  for (const p of t.positions) {
    for (const language of t.organization.languages) assert.ok(p.title[language], `${p.id}: title in ${language} is missing`);
  }
  for (const d of t.departments) {
    for (const language of t.organization.languages) assert.ok(d.name[language], `${d.id}: name in ${language} is missing`);
    assert.match(d.color, /^#[0-9a-f]{6}$/i);
  }
  // Field lengths must fit the schema.
  const p = columnsOf("people");
  for (const person of t.people) {
    assert.ok(person.first_name.length <= p.get("first_name")?.size && person.last_name.length <= p.get("last_name")?.size);
  }
});

test("Large sample data: made up, no e-mail addresses, fits the schema", () => {
  const t = load("scripts", "test-data", "sample-org.json");
  const text = JSON.stringify(t);
  assert.ok(!/@/.test(text), "sample data contains an @ (e-mail address?)");
  for (const [table, rows] of Object.entries(t)) {
    if (!Array.isArray(rows)) continue;
    const columns = columnsOf(table === "organization" ? "organizations" : table);
    assert.ok(columns.size > 0, `${table}: no such table in the schema`);
    for (const r of rows) {
      assert.match(r.$id, ID_PATTERN, `${table}: ID ${r.$id}`);
      for (const [k, v] of Object.entries(r)) {
        if (k === "$id") continue;
        assert.ok(columns.has(k), `${table}.${k} does not exist in the schema`);
        const col = columns.get(k);
        if (typeof v === "string" && col?.size) assert.ok(v.length <= col.size, `${table}.${k} too long`);
      }
    }
  }
});
