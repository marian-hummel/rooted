// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadCoreFromBytes } from "../src/lib/core";
import { allNodes, ancestors, normalize, parentMap, search } from "../src/lib/search";
import { deletePosition, editPosition, insertPosition, newId, setI18n, setPerson } from "../src/lib/edit";
import {
  brightness,
  DEFAULT_SETTINGS,
  FONTS,
  fromLegacySettings,
  LEGACY_STORAGE_KEY,
  loadStoredSettings,
  MAX_LOGO_BYTES,
  pickBrowserLanguage,
  readSettings,
  STORAGE_KEY,
  toCssVariables,
  toServerText,
  type SettingsStorage,
} from "../src/lib/settings";

// Remove the prefix sample_ from the IDs (only for short test IDs).
const sample = JSON.parse(readFileSync(new URL("../../scripts/test-data/sample-org.json", import.meta.url), "utf8").replaceAll('"sample_', '"'));
const data = { ...sample, organization: sample.organization[0] };
// Tree and consent come from the Rust core (WebAssembly), as in the app (Issue #119).
const core = loadCoreFromBytes(readFileSync(new URL("../public/core/core_bg.wasm", import.meta.url)));
const { buildTree } = core;
const reduceForBrowser = (raw: Parameters<typeof core.reduceForBrowser>[0], { onlyWithConsent = true } = {}) => core.reduceForBrowser(raw, onlyWithConsent);
const tree = () => buildTree(data, "de", "de");
const nodes = () => allNodes(tree().roots);

/** Search with a criterion: always returns a set (null would be a mistake here). */
function matches(nodeMap: Parameters<typeof search>[0], filter: Parameters<typeof search>[1]): Set<string> {
  // Nodes hold only symbol keys (issue #146); the texts come from the tree result.
  const symbolTexts = new Map(tree().symbols.map((y) => [y.id, y.text]));
  const m = search(nodeMap, filter, symbolTexts);
  assert.ok(m, "search without a criterion");
  return m;
}

test("normalize: upper/lower case, umlauts and ß", () => {
  assert.equal(normalize("Schüler ÄÖÜ Straße"), "schuler aou strasse");
});

test("search: position, name, task, symbol text, department and marker are found", () => {
  const n = nodes();
  assert.ok(matches(n, { text: "hausmeister" }).size >= 2);
  assert.ok(matches(n, { text: "schuelerinnen" }).has("sec_social"), "task text, ae/ue spelling");
  assert.ok(matches(n, { text: "personenbezogenen daten" }).size > 10, "symbol explanation, several words");
  assert.ok(matches(n, { text: "ganztag" }).has("care_head"), "department");
  assert.ok(matches(n, { text: "gesucht" }).has("ps_support"), "marker");
  const firstName = tree().roots[0]?.people[0]?.first_name ?? "";
  assert.ok(matches(n, { text: firstName }).has("board_chair"), "first name");
});

test("search: null without a criterion, filter groups are “and”, inside a group “or”", () => {
  const n = nodes();
  assert.equal(search(n, { text: "  " }), null);
  const onlySecondary = matches(n, { departments: new Set(["secondary"]) });
  assert.ok([...onlySecondary].every((id) => n.get(id)?.department_id === "secondary"));
  const secondaryAndWanted = matches(n, { departments: new Set(["secondary", "primary"]), markers: new Set(["wanted"]) });
  assert.deepEqual([...secondaryAndWanted], ["ps_support"]);
  // Vacant = without an active person. The expected numbers come from the data (special cases:
  // shared positions, people with several positions and inactive people change the count
  // compared with "positions − people").
  const active = new Set(data.people.filter((p: { active?: boolean }) => p.active !== false).map((p: { $id: string }) => p.$id));
  const filled = new Set(data.assignments.filter((a: { person_id: string }) => active.has(a.person_id)).map((a: { position_id: string }) => a.position_id));
  const vacant = matches(n, { status: "vacant" });
  assert.equal(vacant.size, data.positions.length - filled.size);
  assert.ok(vacant.has("kg_intern"), "an inactive person (parental leave) counts as vacant");
  assert.equal(matches(n, { status: "filled" }).size, filled.size);
  assert.equal(matches(n, { text: "doesnotexist" }).size, 0);
});

test("search: the ancestors of the matches are found (to expand them)", () => {
  const parents = parentMap(tree().roots);
  const a = ancestors(new Set(["ps_class_1"]), parents);
  for (const id of ["ps_deputy", "ps_head", "head", "board_chair"]) assert.ok(a.has(id), id);
  assert.ok(!a.has("ps_class_1"));
});

test("the display refuses more than 10,000 positions with a clear code (issue #146)", () => {
  const positions = Array.from({ length: 10001 }, (_, i) => ({ $id: `s${i}`, title_i18n: `{"de":"x"}`, led_by: null }));
  assert.throws(() => buildTree({ positions } as any, "de", "de"), /request_too_large/);
});

test("search: stays fast with 10,000 nodes", () => {
  const positions = Array.from({ length: 10000 }, (_, i) => ({ $id: `s${i}`, title_i18n: `{"de":"Stelle ${i}"}`, led_by: i ? `s${Math.floor((i - 1) / 5)}` : null }));
  const b = buildTree({ positions } as any, "de", "de");
  const start = Date.now();
  const m = matches(allNodes(b.roots), { text: "stelle 4999" });
  assert.ok(m.size >= 1);
  assert.ok(Date.now() - start < 3000);
});

test("edit: insert, change, fill and delete a position – without changing the input", () => {
  const original = JSON.stringify(data);
  const r = insertPosition(data, { parentId: "ps_head", language: "de", title: "Neue Lehrkraft" });
  assert.ok(r.id && r.id.length <= 36);
  assert.equal(JSON.stringify(data), original, "the input stays unchanged");
  let d = r.data;
  assert.equal(d.positions.find((s) => s.$id === r.id)?.department_id, "primary", "inherits the department of the leader");
  d = editPosition(d, r.id, { tasks: "Eins\nZwei", markerId: "new", symbols: ["cloud", "mail"], departmentId: "kindergarten" }, "de");
  d = setPerson(d, r.id, "Max", "Muster");
  const b = buildTree(d, "de", "de");
  const node = allNodes(b.roots).get(r.id);
  assert.ok(node);
  assert.deepEqual(node.tasks, ["Eins", "Zwei"]);
  assert.equal(node.people[0]?.first_name, "Max");
  assert.equal(node.marker?.id, "new");
  assert.equal(node.department_id, "kindergarten");
  d = setPerson(d, r.id, "", "");
  assert.equal(allNodes(buildTree(d, "de", "de").roots).get(r.id)?.people.length, 0, "empty names make the position vacant");
  const deleted = deletePosition(d, "ps_deputy");
  const b2 = allNodes(buildTree(deleted, "de", "de").roots);
  assert.ok(!b2.has("ps_deputy"));
  assert.equal(b2.get("ps_class_1")?.people.length, 1);
  assert.equal(deleted.positions.find((s) => s.$id === "ps_class_1")?.led_by, "ps_head", "positions below move up");
  assert.equal(buildTree(deleted, "de", "de").unreachable, 0);
});

test("edit: limits, other languages stay, an unknown leader is rejected", () => {
  const long = "x".repeat(5000);
  const r = insertPosition(data, { parentId: null, language: "de", title: long });
  const t = JSON.parse(r.data.positions.at(-1)?.title_i18n ?? "{}").de;
  assert.equal(t.length, 120);
  assert.equal(insertPosition(data, { parentId: "does-not-exist", language: "de", title: "x" }).id, null);
  const d = editPosition(data, "head", { title: "Gesamtleitung neu" }, "de");
  const title = JSON.parse(d.positions.find((s) => s.$id === "head")?.title_i18n ?? "{}");
  assert.equal(title.de, "Gesamtleitung neu");
  assert.equal(title.en, "Head of school", "the English title is kept");
  const many = editPosition(data, "head", { tasks: Array.from({ length: 100 }, (_, i) => `z${i}`).join("\n") }, "de");
  assert.ok(JSON.parse(many.positions.find((s) => s.$id === "head")?.tasks_i18n ?? "{}").de.split("\n").length <= 20);
  assert.equal(setI18n('{"de":"a","en":"b"}', "de", ""), '{"en":"b"}');
  assert.match(newId(data), /^new_\d+$/);
});

// ---------- Settings and data minimization ----------

test("settings: invalid or malicious values fall back to the default", () => {
  assert.deepEqual(readSettings("broken"), DEFAULT_SETTINGS);
  assert.deepEqual(readSettings("[]"), DEFAULT_SETTINGS);
  const evil = readSettings(JSON.stringify({
    title_font: "https://foreign.example/font.woff", name_font: "__proto__",
    colors: { accent: "red; background:url(//x)", background: "#12345", lines: "#GGGGGG", text: "expression(1)" },
    logo: "https://foreign.example/logo.png", languages: ["de", "../../etc", 5, "en"],
  }));
  assert.equal(evil.tree_style, "tree", "an unknown style falls back to the default");
  assert.equal(readSettings(JSON.stringify({ tree_style: "plain" })).tree_style, "plain");
  assert.equal(readSettings(JSON.stringify({ tree_style: "<script>" })).tree_style, "tree");
  assert.equal(evil.title_font, "system");
  assert.equal(evil.name_font, "system");
  assert.deepEqual(evil.colors, DEFAULT_SETTINGS.colors);
  assert.equal(evil.logo, null, "only data images, never foreign addresses");
  assert.deepEqual(evil.languages, ["de", "en"]);
  assert.equal(readSettings('{"logo":"data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="}').logo !== null, true);
  assert.equal(readSettings('{"logo":"data:text/html;base64,PHNjcmlwdD4="}').logo, null, "HTML as a logo is rejected");
  assert.equal(readSettings(JSON.stringify({ logo: "data:image/png;base64," + "A".repeat(MAX_LOGO_BYTES * 2) })).logo, null, "logos that are too large are rejected");
});

test("settings: valid values stay, the CSS variables are complete", () => {
  const s = readSettings(JSON.stringify({ title_font: "serif", name_font: "rounded", colors: { accent: "#112233", background: "#111827", lines: "#4b5563", text: "#ffffff" } }));
  assert.equal(s.title_font, "serif");
  assert.equal(s.name_font, "rounded");
  const vars = toCssVariables(s);
  assert.equal(vars["--accent"], "#112233");
  assert.equal(vars["--font-title"], FONTS.serif.stack);
  assert.equal(vars["--paper"], "#1f2937", "dark background → dark paper");
  assert.ok(brightness("#ffffff") > 0.9 && brightness("#000000") < 0.1);
});

test("the language follows the browser: first match, otherwise the default", () => {
  assert.equal(pickBrowserLanguage(["en-US", "de"], ["de", "en"], "de"), "en");
  assert.equal(pickBrowserLanguage(["fr-FR", "de-DE"], ["de", "en"], "de"), "de");
  assert.equal(pickBrowserLanguage(["fr"], ["de", "en"], "de"), "de");
  assert.equal(pickBrowserLanguage(["en"], ["de"], "de"), "de", "languages that are not enabled are not shown");
  assert.equal(pickBrowserLanguage([], ["en"], "de"), "en");
});

test("data minimization: fields that are not shown do not leave the server", () => {
  const raw = {
    organization: { $id: "e", name: "N", languages: [], default_language: "de", root_label_i18n: "{}", $permissions: ["x"], secret: 1 },
    people: [{ $id: "p", first_name: "A", last_name: "B", active: true, email: "a@b.de", photo_file: "f", external_id: "123", $createdAt: "x" }],
    positions: [{ $id: "s", title_i18n: "{}", organization_id: "e", $permissions: [] }],
  };
  const r = reduceForBrowser(raw as any);
  assert.deepEqual(Object.keys(r.people[0] ?? {}).sort(), ["$id", "active", "first_name", "last_name"]);
  assert.ok(!("organization_id" in (r.positions[0] ?? {})) && !("$permissions" in (r.positions[0] ?? {})));
  assert.ok(!("secret" in (r.organization ?? {})) && !("$permissions" in (r.organization ?? {})));
  assert.ok(!JSON.stringify(r).includes("a@b.de"));
  assert.deepEqual(r.symbols, []);
});

test("consent: without “public display allowed” names do not leave the server", () => {
  const raw = {
    people: [
      { $id: "p1", first_name: "Erika", last_name: "Muster", active: true, public_allowed: true },
      { $id: "p2", first_name: "Max", last_name: "Beispiel", active: true, public_allowed: false },
      { $id: "p3", first_name: "Lea", last_name: "Probe", active: true },
    ],
  };
  // Default (e.g. live): only with consent
  const r = reduceForBrowser(raw as any);
  assert.equal(r.people[0]?.first_name, "Erika");
  assert.equal(r.people[1]?.first_name, "");
  assert.equal(r.people[2]?.last_name, "");
  assert.ok(!JSON.stringify(r).includes("Beispiel") && !JSON.stringify(r).includes("Probe"));
  // Test environment with made-up data: all names
  const t = reduceForBrowser(raw as any, { onlyWithConsent: false });
  assert.equal(t.people[1]?.first_name, "Max");
});

test("appearance for the organization: there and back, only checked values, without logo", () => {
  const s = { ...DEFAULT_SETTINGS, title_font: "serif" as const, logo: "data:image/png;base64,AAAA" };
  const text = toServerText(s);
  assert.ok(text.length < 2000);
  const back = readSettings(text);
  assert.equal(back.title_font, "serif");
  assert.equal(back.logo, null);
  assert.deepEqual(readSettings(toServerText(readSettings('{"colors":{"accent":"javascript:1"},"title_font":"evil"}'))).colors, DEFAULT_SETTINGS.colors);
});

// ---------- One-time move of the stored settings to the new key ----------

/** A simple in-memory stand-in for `localStorage`. */
function fakeStorage(initial: Record<string, string> = {}): SettingsStorage & { items: Map<string, string> } {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

test("stored settings: old settings are translated, moved to the new key and the old key is deleted", () => {
  const legacy = JSON.stringify({
    schriftTitel: "rund", schriftNamen: "hand",
    farben: { akzent: "#112233", hintergrund: "#ffffff", linien: "#cccccc", text: "#111111" },
    sprachen: ["de"],
  });
  const storage = fakeStorage({ [LEGACY_STORAGE_KEY]: legacy });
  const raw = loadStoredSettings(storage);
  assert.ok(raw);
  assert.equal(storage.items.has(LEGACY_STORAGE_KEY), false, "the old key is gone");
  assert.equal(storage.items.get(STORAGE_KEY), raw, "stored under the new key");
  const s = readSettings(raw);
  assert.equal(s.title_font, "rounded");
  assert.equal(s.name_font, "handwriting");
  assert.deepEqual(s.colors, { accent: "#112233", background: "#ffffff", lines: "#cccccc", text: "#111111" });
  assert.deepEqual(s.languages, ["de"]);
  // A second call finds the new key and changes nothing.
  assert.equal(loadStoredSettings(storage), raw);
});

test("stored settings: the new key wins, nothing stored gives null", () => {
  const storage = fakeStorage({ [STORAGE_KEY]: '{"title_font":"serif"}', [LEGACY_STORAGE_KEY]: '{"schriftTitel":"mono"}' });
  assert.equal(loadStoredSettings(storage), '{"title_font":"serif"}');
  assert.equal(storage.items.has(LEGACY_STORAGE_KEY), true, "the old key is only touched when it is needed");
  assert.equal(loadStoredSettings(fakeStorage()), null);
});

test("legacy settings: unchanged font IDs stay, broken text is passed on unchanged", () => {
  assert.equal(readSettings(fromLegacySettings('{"schriftTitel":"serif","schriftNamen":"schmal"}')).name_font, "narrow");
  assert.equal(readSettings(fromLegacySettings('{"schriftTitel":"serif"}')).title_font, "serif");
  assert.equal(readSettings(fromLegacySettings('{"baumstil":"schlicht"}')).tree_style, "plain", "old tree style is translated");
  assert.equal(readSettings(fromLegacySettings('{"baumstil":"baum"}')).tree_style, "tree");
  assert.equal(readSettings(fromLegacySettings('{"baumstil":"toString"}')).tree_style, "tree");
  assert.equal(fromLegacySettings("broken"), "broken");
  assert.deepEqual(readSettings(fromLegacySettings("[]")), DEFAULT_SETTINGS);
});

test("special cases of the test data: several positions, shared position, names, depth, width", () => {
  const n = nodes();
  // One person on four positions: searching for her finds all four cards.
  const many = matches(n, { text: "Quellenthal" });
  for (const id of ["religion_1", "religion_2", "sec_class_3", "care_worker_1"]) assert.ok(many.has(id), id);
  assert.equal(many.size, 4);
  // Shared position: two people on one card.
  assert.equal(n.get("ps_class_2")?.people.length, 2);
  // Special characters and long names are found.
  assert.ok(matches(n, { text: "Schmidt-Müller-Wiesenthal" }).has("exchange"));
  assert.ok(matches(n, { text: "Çelik" }).size >= 1 && matches(n, { text: "celik" }).size >= 1, "accents are normalized");
  assert.ok(matches(n, { text: "张" }).size >= 1, "other script");
  // Inactive people appear nowhere.
  assert.equal(matches(n, { text: "Altmann" }).size, 0);
  // Deep chain and wide level.
  const parents = parentMap(tree().roots);
  assert.ok(ancestors(new Set(["project_level_8"]), parents).has("project_level_1"));
  assert.equal([...n.values()].filter((node) => node.id.startsWith("holiday")).length, 14);
  // A position without department and with a German-only title break nothing.
  assert.equal(n.get("no_department")?.department_id ?? null, null);
  assert.equal(n.get("all_symbols")?.title, "Mädchen für alles");
  assert.equal(n.get("all_symbols")?.symbols.length, 12);
});
