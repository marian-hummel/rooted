// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { activeLanguages, buildTree, chooseLanguage, readI18n, safeColor, pickText } from "../src/lib/tree-data";
import { symbolPath, readSymbolKeys, BUILT_IN_SHAPES } from "../src/lib/symbols";
import { textsFor, insertNumber } from "../src/lib/texts";
import type { TreeNode, Tables } from "../src/lib/types";

/** Shape of scripts/test-data/musterschule.json (only the fields used here). */
interface SampleSchool {
  departments: { id: string; name: object; color: string; sort_order: number }[];
  positions: { id: string; title: object; led_by: string | null; department: string; sort_order: number }[];
  people: { id: string; first_name: string; last_name: string }[];
  assignments: { position: string; person: string }[];
}

// Bring the made-up test data into the shape Appwrite returns.
const t: SampleSchool = JSON.parse(readFileSync(new URL("../../scripts/test-data/musterschule.json", import.meta.url), "utf8"));
const tables = (): Partial<Tables> => ({
  departments: t.departments.map((a) => ({ $id: a.id, name_i18n: JSON.stringify(a.name), color: a.color, sort_order: a.sort_order })),
  positions: t.positions.map((s) => ({ $id: s.id, title_i18n: JSON.stringify(s.title), led_by: s.led_by, department_id: s.department, sort_order: s.sort_order })),
  people: t.people.map((p) => ({ $id: p.id, first_name: p.first_name, last_name: p.last_name, active: true })),
  assignments: t.assignments.map((b) => ({ $id: `b_${b.position}`, position_id: b.position, person_id: b.person })),
});

const count = (k: TreeNode): number => 1 + k.children.reduce((n, c) => n + count(c), 0);

test("sample school: one tree with one top position and all 45 positions", () => {
  const b = buildTree(tables(), "de", "de");
  assert.equal(b.roots.length, 1);
  assert.equal(b.roots[0]?.title, "Geschäftsführung");
  assert.equal(count(b.roots[0]!), 45);
  assert.equal(b.positionCount, 45);
  assert.equal(b.peopleCount, 44);
  assert.equal(b.vacantCount, 1);
  assert.equal(b.unreachable, 0);
  assert.equal(b.departments.map((a) => a.name).join(","), "Grundschule,Realschule,Kita,Verwaltung");
});

test("several languages: requested language, fallback to the default language", () => {
  const en = buildTree(tables(), "en", "de");
  assert.equal(en.roots[0]?.title, "Managing director");
  const fr = buildTree(tables(), "fr", "de"); // there is no French → German
  assert.equal(fr.roots[0]?.title, "Geschäftsführung");
  assert.equal(pickText('{"en":"Only English"}', "de", "de"), "Only English"); // any language is better than empty
  assert.equal(pickText(undefined, "de", "de"), "");
  assert.equal(pickText("Plain text", "en", "de"), "Plain text");
});

test("language choice: request before browser before default, only active languages", () => {
  const active = ["de", "en"];
  assert.equal(chooseLanguage("en", "de-DE,de;q=0.9", active, "de"), "en");
  assert.equal(chooseLanguage(undefined, "en-US,en;q=0.9,de;q=0.8", active, "de"), "en");
  assert.equal(chooseLanguage(undefined, "fr-FR,fr;q=0.9", active, "de"), "de");
  assert.equal(chooseLanguage("xx", null, active, "de"), "de");
  assert.equal(chooseLanguage("<script>", "", active, "de"), "de");
});

test("active languages: the default language is always included, broken JSON does no harm", () => {
  assert.deepEqual(activeLanguages({ $id: "e", languages: ["de", "en"], default_language: "de" }), { languages: ["de", "en"], defaultLanguage: "de" });
  // A wrong type from foreign data does no harm (on purpose past the type system).
  assert.deepEqual(activeLanguages({ $id: "e", languages: "broken" as unknown as string[], default_language: "en" }), { languages: ["en"], defaultLanguage: "en" });
  assert.deepEqual(activeLanguages(null), { languages: ["de"], defaultLanguage: "de" });
  assert.deepEqual(activeLanguages({ $id: "e", languages: [1, "en", null] as unknown as string[] }).languages, ["de", "en"]);
});

test("colors from the database: only real hex colors (protection against injected CSS)", () => {
  assert.equal(safeColor("#2e7d32"), "#2e7d32");
  for (const evil of ["red", "#fff", "url(http://x)", "#12345g", "#2e7d32;background:red", "expression(1)", null, 5, undefined]) {
    assert.equal(safeColor(evil), "#6b7280", String(evil));
  }
  const d = tables();
  d.departments![0]!.color = "red;} body{display:none";
  const b = buildTree(d, "de", "de");
  assert.ok(b.departments.every((a) => /^#[0-9a-f]{6}$/i.test(a.color)));
});

test("broken data: cycle, unknown leader, leading itself – no crash, nothing invisible", () => {
  const positions = [
    { $id: "a", title_i18n: '{"de":"A"}', led_by: "b" },
    { $id: "b", title_i18n: '{"de":"B"}', led_by: "a" }, // cycle
    { $id: "c", title_i18n: '{"de":"C"}', led_by: "does_not_exist" }, // unknown → below Jesus
    { $id: "d", title_i18n: '{"de":"D"}', led_by: "d" }, // leads itself → below Jesus
    { $id: "e", title_i18n: '{"de":"E"}', led_by: "jesus" },
  ];
  const b = buildTree({ positions } as Partial<Tables>, "de", "de");
  assert.deepEqual(b.roots.map((k) => k.id).sort(), ["c", "d", "e"]);
  assert.equal(b.unreachable, 2); // a and b hang in a cycle and cannot be reached
});

test("a very deep chain does not break", () => {
  const positions = Array.from({ length: 5000 }, (_, i) => ({ $id: `s${i}`, title_i18n: "{}", led_by: i ? `s${i - 1}` : null }));
  const b = buildTree({ positions } as Partial<Tables>, "de", "de");
  assert.equal(b.positionCount, 5000);
  assert.ok(b.unreachable > 0, "the depth is limited, the rest is reported as not placed");
});

test("inactive people do not appear; several people per position are counted", () => {
  const d: Partial<Tables> = {
    positions: [{ $id: "s", title_i18n: '{"de":"T"}', led_by: null }],
    people: [
      { $id: "p1", first_name: "Anna", last_name: "Ahorn", active: true },
      { $id: "p2", first_name: "Ben", last_name: "Birke", active: true },
      { $id: "p3", first_name: "Weg", last_name: "Gegangen", active: false },
    ],
    assignments: [
      { $id: "b1", position_id: "s", person_id: "p1" },
      { $id: "b2", position_id: "s", person_id: "p2" },
      { $id: "b3", position_id: "s", person_id: "p3" },
      { $id: "b4", position_id: "s", person_id: "does_not_exist" },
    ],
  };
  const b = buildTree(d, "de", "de");
  assert.equal(b.roots[0]?.people.length, 2);
  assert.equal(b.peopleCount, 2);
});

test("readI18n: never a crash, even with nonsense", () => {
  for (const x of [null, undefined, 5, "", "   ", "[1,2]", "null", "{broken", {}, []]) {
    assert.doesNotThrow(() => readI18n(x));
    assert.equal(typeof readI18n(x), "object");
  }
});

// ---------- Symbols, markers, tasks, language choice ----------

test("symbols: an own path is only used if it has a strict shape", () => {
  assert.equal(symbolPath({ path: "M1 1L5 5z" }), "M1 1L5 5z");
  for (const evil of ['M1 1"><script>alert(1)</script>', "M1 1 <x>", 'M1" onload="x', "javascript:alert(1)", "M" + "1 ".repeat(600)]) {
    assert.equal(symbolPath({ path: evil, shape: "cloud" }), BUILT_IN_SHAPES.cloud, `the path must be rejected: ${evil.slice(0, 30)}`);
  }
});

test("symbols: an unknown or dangerous shape falls back to the default symbol", () => {
  for (const s of ["__proto__", "constructor", "toString", "does-not-exist", undefined, 5]) {
    assert.equal(symbolPath({ shape: s }), BUILT_IN_SHAPES.person);
  }
});

test("symbols: the list of keys is read defensively", () => {
  assert.deepEqual(readSymbolKeys('["a","b"]'), ["a", "b"]);
  assert.deepEqual(readSymbolKeys('["a",5,null]'), ["a"]);
  assert.deepEqual(readSymbolKeys("broken"), []);
  assert.deepEqual(readSymbolKeys('{"a":1}'), []);
  assert.equal(readSymbolKeys(JSON.stringify(Array.from({ length: 100 }, (_, i) => `s${i}`))).length, 12);
});

test("tree: tasks, symbols and marker arrive in the chosen language", () => {
  const data: Tables = {
    departments: [],
    positions: [
      {
        $id: "s1", title_i18n: '{"de":"Leitung"}', led_by: null, sort_order: 0,
        tasks_i18n: '{"de":"Eins\\nZwei\\n\\n  ","en":"One"}', symbols: ["c", "unknown"], marker_id: "neu",
      },
    ],
    people: [{ $id: "p1", first_name: "A", last_name: "B", active: true }],
    assignments: [{ $id: "b1", position_id: "s1", person_id: "p1" }],
    symbols: [{ $id: "c", label_i18n: '{"de":"Cloud-Zugang","en":"Cloud access"}', shape: "cloud", color: "#112233" }],
    markers: [{ $id: "neu", label_i18n: '{"de":"neu","en":"new"}', color: "javascript:evil" }],
  };
  const de = buildTree(data, "de", "de").roots[0]!;
  assert.deepEqual(de.tasks, ["Eins", "Zwei"]);
  assert.equal(de.symbols.length, 1, "unknown symbol keys are ignored");
  assert.equal(de.symbols[0]?.text, "Cloud-Zugang");
  assert.equal(de.marker?.text, "neu");
  assert.match(de.marker?.color ?? "", /^#[0-9a-f]{6}$/i, "an invalid color is replaced");
  assert.equal(de.people[0]?.id, "p1");
  const en = buildTree(data, "en", "de").roots[0]!;
  assert.deepEqual(en.tasks, ["One"]);
  assert.equal(en.symbols[0]?.text, "Cloud access");
  assert.equal(en.marker?.text, "new");
});

test("tree: the number of positions below counts all levels and survives cycles", () => {
  const positions = [
    { $id: "a", title_i18n: "{}", led_by: null },
    { $id: "b", title_i18n: "{}", led_by: "a" },
    { $id: "c", title_i18n: "{}", led_by: "b" },
    { $id: "d", title_i18n: "{}", led_by: "b" },
  ];
  const result = buildTree({ positions } as Partial<Tables>, "de", "de");
  assert.equal(result.roots[0]?.countBelow, 3);
  const cycle = buildTree({ positions: [{ $id: "x", title_i18n: "{}", led_by: "y" }, { $id: "y", title_i18n: "{}", led_by: "x" }] } as Partial<Tables>, "de", "de");
  assert.ok(Number.isFinite(cycle.positionCount)); // does not hang
});

test("language choice: query before cookie before browser language, only active languages", () => {
  const active = ["de", "en"];
  assert.equal(chooseLanguage("en", "de", active, "de", "de"), "en");
  assert.equal(chooseLanguage(undefined, "de", active, "de", "en"), "en");
  assert.equal(chooseLanguage(undefined, "en-US,en;q=0.9", active, "de", undefined), "en");
  assert.equal(chooseLanguage("fr", "fr", active, "de", "xx"), "de");
});

test("texts: fallback to German and inserting numbers", () => {
  assert.equal(textsFor("fr").tasks, "Aufgaben");
  assert.equal(textsFor("en").tasks, "Responsibilities");
  assert.equal(textsFor("__proto__").tasks, "Aufgaben");
  assert.equal(insertNumber("{n} Unterstellte", 3), "3 Unterstellte");
  for (const [k, v] of Object.entries(textsFor("en"))) assert.equal(typeof v, "string", `text ${k} must be a string (server → browser)`);
});
