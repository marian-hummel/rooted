// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Erzeugt die Testdaten für rooted: eine ERFUNDENE Schule mit Abteilungen,
// erfundenen Personen, einer unbesetzten Stelle und einer Leitung über
// Abteilungsgrenzen hinweg. Es werden keine echten Personendaten verwendet.
//
// Aufruf (ohne Zusatzbibliothek, mit Bun – wie in Appwrite eingestellt):
//   bun scripts/testdaten_erzeugen.ts
// Funktioniert auch mit Node.js ab Version 22.18 (`node …`), das TypeScript direkt ausführt.
// schreibt scripts/testdaten/musterschule.json. Das Ergebnis ist immer gleich
// (kein Zufall), damit Tests nachvollziehbar bleiben.
//
// Das Hochladen in das Appwrite-TESTprojekt kommt in einem späteren Schritt dazu.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const hier = dirname(fileURLToPath(import.meta.url));
const ausgabe = resolve(hier, "testdaten", "musterschule.json");

// Erfundene Namen. Kombinationen sind frei gemischt und stehen für niemanden.
const VORNAMEN = [
  "Anna", "Ben", "Clara", "David", "Eva", "Felix", "Greta", "Hannes",
  "Ida", "Jonas", "Klara", "Lukas", "Mia", "Noah", "Olivia", "Paul",
  "Rahel", "Samuel", "Tabea", "Urs", "Vera", "Willi", "Xenia", "Yannick",
];
const NACHNAMEN = [
  "Ahorn", "Birke", "Clemens", "Dorn", "Eller", "Fichte", "Gramm", "Hasel",
  "Iller", "Jost", "Kiefer", "Linde", "Mohr", "Nuss", "Olm", "Pappel",
  "Quell", "Reiser", "Sauer", "Tanne", "Ulme", "Vogt", "Weide", "Zeller", "Brunner",
];

const abteilungen = [
  { id: "grundschule", name: { de: "Grundschule", en: "Primary school" }, farbe: "#2e7d32", reihenfolge: 1 },
  { id: "realschule", name: { de: "Realschule", en: "Secondary school" }, farbe: "#1565c0", reihenfolge: 2 },
  { id: "kita", name: { de: "Kita", en: "Kindergarten" }, farbe: "#ef6c00", reihenfolge: 3 },
  { id: "verwaltung", name: { de: "Verwaltung", en: "Administration" }, farbe: "#6a1b9a", reihenfolge: 4 },
];

type Text = { de: string; en: string };
const stellen: { id: string; titel: Text; geleitet_von: string | null; abteilung: string | null; sortierung: number }[] = [];
const besetzungen: { stelle: string; person: string }[] = [];
const personen: { id: string; vorname: string; nachname: string; oeffentlich_erlaubt: boolean }[] = [];

// Legt eine Stelle an und besetzt sie (außer mit `unbesetzt: true`).
function stelle(id: string, de: string, en: string, geleitetVon: string | null, abteilung: string | null, { unbesetzt = false } = {}) {
  const sortierung = stellen.filter((s) => s.geleitet_von === geleitetVon).length;
  stellen.push({ id, titel: { de, en }, geleitet_von: geleitetVon, abteilung, sortierung });
  if (unbesetzt) return;
  const n = personen.length;
  const person = {
    id: `person_${String(n + 1).padStart(3, "0")}`,
    vorname: VORNAMEN[n % VORNAMEN.length] ?? "",
    nachname: NACHNAMEN[(n * 7 + 3) % NACHNAMEN.length] ?? "",
    // Nur jede dritte erfundene Person stimmt der öffentlichen Anzeige zu,
    // damit die Freigabe-Filter später etwas zu tun haben.
    oeffentlich_erlaubt: n % 3 === 0,
  };
  personen.push(person);
  besetzungen.push({ stelle: id, person: person.id });
}

// Oberste Stelle: direkt unter Jesus (geleitet_von = null)
stelle("gf", "Geschäftsführung", "Managing director", null, null);

// Grundschule
stelle("gs_leitung", "Schulleitung Grundschule", "Head of primary school", "gf", "grundschule");
for (let i = 1; i <= 8; i++) stelle(`gs_lehrkraft_${i}`, "Lehrkraft", "Teacher", "gs_leitung", "grundschule");

// Realschule
stelle("rs_leitung", "Schulleitung Realschule", "Head of secondary school", "gf", "realschule");
stelle("rs_stv", "Stellvertretende Schulleitung", "Deputy head", "rs_leitung", "realschule");
for (let i = 1; i <= 7; i++) stelle(`rs_lehrkraft_${i}`, "Lehrkraft", "Teacher", "rs_stv", "realschule");
for (let i = 8; i <= 14; i++) stelle(`rs_lehrkraft_${i}`, "Lehrkraft", "Teacher", "rs_leitung", "realschule");
// Unbesetzte Stelle zum Testen von „unbesetzte Stellen“ im Filter
stelle("rs_schulsozialarbeit", "Schulsozialarbeit", "School social worker", "rs_leitung", "realschule", { unbesetzt: true });

// Kita
stelle("kita_leitung", "Kitaleitung", "Head of kindergarten", "gf", "kita");
for (let i = 1; i <= 10; i++) stelle(`kita_fachkraft_${i}`, "Erzieherin / Erzieher", "Early childhood educator", "kita_leitung", "kita");

// Verwaltung
stelle("verw_leitung", "Verwaltungsleitung", "Head of administration", "gf", "verwaltung");
stelle("verw_sekretariat_1", "Sekretariat", "Office", "verw_leitung", "verwaltung");
stelle("verw_sekretariat_2", "Sekretariat", "Office", "verw_leitung", "verwaltung");
stelle("verw_buchhaltung", "Buchhaltung", "Accounting", "verw_leitung", "verwaltung");
stelle("haustechnik", "Leitung Haustechnik", "Head of facility management", "verw_leitung", "verwaltung");
// Leitung über Abteilungsgrenzen hinweg: Die Hausmeisterstellen gehören zur
// Grundschule bzw. zur Kita, werden aber von der Haustechnik (Verwaltung) geleitet.
stelle("hausmeister_gs", "Hausmeister Grundschule", "Caretaker primary school", "haustechnik", "grundschule");
stelle("hausmeister_kita", "Hausmeister Kita", "Caretaker kindergarten", "haustechnik", "kita");

const daten = {
  hinweis: "Alle Daten sind frei erfunden. Erzeugt von scripts/testdaten_erzeugen.ts – nicht von Hand ändern.",
  einrichtung: {
    name: "Evangelische Musterschule Beispielstadt",
    datenquelle: "manuell",
    sprachen: ["de", "en"],
    standardsprache: "de",
    wurzel_beschriftung: { de: "Jesus", en: "Jesus" },
  },
  abteilungen,
  stellen,
  personen,
  besetzungen,
};

mkdirSync(dirname(ausgabe), { recursive: true });
writeFileSync(ausgabe, JSON.stringify(daten, null, 2) + "\n", "utf8");
console.log(
  `Testdaten geschrieben: ${ausgabe}\n` +
    `  ${abteilungen.length} Abteilungen, ${stellen.length} Stellen, ` +
    `${personen.length} Personen, ${stellen.length - besetzungen.length} unbesetzt`,
);
