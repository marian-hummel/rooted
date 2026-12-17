// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Creates the test data for rooted: a MADE-UP school with departments,
// made-up people, one empty position and one leader across department
// borders. No real personal data is used.
//
// Run it (no extra library, with Bun – as set up in Appwrite):
//   bun scripts/create-test-data.ts
// Bun runs TypeScript directly – no build step and no Node.js needed.
// It writes scripts/test-data/sample-school.json. The result is always the same
// (no randomness), so that tests stay easy to follow.
//
// To upload made-up data to the Appwrite TEST project, see scripts/upload-test-data.ts.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outputFile = resolve(here, "test-data", "sample-school.json");

// Made-up names. The combinations are mixed freely and stand for nobody.
const FIRST_NAMES = [
  "Anna", "Ben", "Clara", "David", "Eva", "Felix", "Greta", "Hannes",
  "Ida", "Jonas", "Klara", "Lukas", "Mia", "Noah", "Olivia", "Paul",
  "Rahel", "Samuel", "Tabea", "Urs", "Vera", "Willi", "Xenia", "Yannick",
];
const LAST_NAMES = [
  "Ahorn", "Birke", "Clemens", "Dorn", "Eller", "Fichte", "Gramm", "Hasel",
  "Iller", "Jost", "Kiefer", "Linde", "Mohr", "Nuss", "Olm", "Pappel",
  "Quell", "Reiser", "Sauer", "Tanne", "Ulme", "Vogt", "Weide", "Zeller", "Brunner",
];

const departments = [
  { id: "grundschule", name: { de: "Grundschule", en: "Primary school" }, color: "#2e7d32", sort_order: 1 },
  { id: "realschule", name: { de: "Realschule", en: "Secondary school" }, color: "#1565c0", sort_order: 2 },
  { id: "kita", name: { de: "Kita", en: "Kindergarten" }, color: "#ef6c00", sort_order: 3 },
  { id: "verwaltung", name: { de: "Verwaltung", en: "Administration" }, color: "#6a1b9a", sort_order: 4 },
];

type Text = { de: string; en: string };
const positions: { id: string; title: Text; led_by: string | null; department: string | null; sort_order: number }[] = [];
const assignments: { position: string; person: string }[] = [];
const people: { id: string; first_name: string; last_name: string; public_allowed: boolean }[] = [];

// Creates a position and fills it with a new person (unless `empty: true`).
function position(id: string, de: string, en: string, ledBy: string | null, department: string | null, { empty = false } = {}) {
  const sortOrder = positions.filter((p) => p.led_by === ledBy).length;
  positions.push({ id, title: { de, en }, led_by: ledBy, department, sort_order: sortOrder });
  if (empty) return;
  const n = people.length;
  const person = {
    id: `person_${String(n + 1).padStart(3, "0")}`,
    first_name: FIRST_NAMES[n % FIRST_NAMES.length] ?? "",
    last_name: LAST_NAMES[(n * 7 + 3) % LAST_NAMES.length] ?? "",
    // Only every third made-up person agrees to be shown in public,
    // so that the share filters have something to do.
    public_allowed: n % 3 === 0,
  };
  people.push(person);
  assignments.push({ position: id, person: person.id });
}

// Top position: directly below Jesus (led_by = null)
position("gf", "Geschäftsführung", "Managing director", null, null);

// Primary school
position("gs_leitung", "Schulleitung Grundschule", "Head of primary school", "gf", "grundschule");
for (let i = 1; i <= 8; i++) position(`gs_lehrkraft_${i}`, "Lehrkraft", "Teacher", "gs_leitung", "grundschule");

// Secondary school
position("rs_leitung", "Schulleitung Realschule", "Head of secondary school", "gf", "realschule");
position("rs_stv", "Stellvertretende Schulleitung", "Deputy head", "rs_leitung", "realschule");
for (let i = 1; i <= 7; i++) position(`rs_lehrkraft_${i}`, "Lehrkraft", "Teacher", "rs_stv", "realschule");
for (let i = 8; i <= 14; i++) position(`rs_lehrkraft_${i}`, "Lehrkraft", "Teacher", "rs_leitung", "realschule");
// Empty position, to test the "empty positions" filter
position("rs_schulsozialarbeit", "Schulsozialarbeit", "School social worker", "rs_leitung", "realschule", { empty: true });

// Kindergarten
position("kita_leitung", "Kitaleitung", "Head of kindergarten", "gf", "kita");
for (let i = 1; i <= 10; i++) position(`kita_fachkraft_${i}`, "Erzieherin / Erzieher", "Early childhood educator", "kita_leitung", "kita");

// Administration
position("verw_leitung", "Verwaltungsleitung", "Head of administration", "gf", "verwaltung");
position("verw_sekretariat_1", "Sekretariat", "Office", "verw_leitung", "verwaltung");
position("verw_sekretariat_2", "Sekretariat", "Office", "verw_leitung", "verwaltung");
position("verw_buchhaltung", "Buchhaltung", "Accounting", "verw_leitung", "verwaltung");
position("haustechnik", "Leitung Haustechnik", "Head of facility management", "verw_leitung", "verwaltung");
// Leader across department borders: the caretaker positions belong to the
// primary school and the kindergarten, but are led by facility management (administration).
position("hausmeister_gs", "Hausmeister Grundschule", "Caretaker primary school", "haustechnik", "grundschule");
position("hausmeister_kita", "Hausmeister Kita", "Caretaker kindergarten", "haustechnik", "kita");

const data = {
  note: "All data is made up. Created by scripts/create-test-data.ts – do not edit by hand.",
  organization: {
    name: "Christliche Beispielschule (Dummy-Daten)",
    data_source: "manual",
    languages: ["de", "en"],
    default_language: "de",
    root_label: { de: "Jesus", en: "Jesus" },
  },
  departments,
  positions,
  people,
  assignments,
};

mkdirSync(dirname(outputFile), { recursive: true });
writeFileSync(outputFile, JSON.stringify(data, null, 2) + "\n", "utf8");
console.log(
  `Test data written: ${outputFile}\n` +
    `  ${departments.length} departments, ${positions.length} positions, ` +
    `${people.length} people, ${positions.length - assignments.length} empty`,
);
