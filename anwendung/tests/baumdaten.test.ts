// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aktiveSprachen, baueBaum, bestimmeSprache, leseI18n, sichereFarbe, waehleText } from "../src/lib/baumdaten";
import type { Knoten, Tabellen } from "../src/lib/typen";

/** Aufbau von scripts/testdaten/musterschule.json (nur die hier genutzten Felder). */
interface Musterschule {
  abteilungen: { id: string; name: object; farbe: string; reihenfolge: number }[];
  stellen: { id: string; titel: object; geleitet_von: string | null; abteilung: string; sortierung: number }[];
  personen: { id: string; vorname: string; nachname: string }[];
  besetzungen: { stelle: string; person: string }[];
}

// Erfundene Testdaten in die Form bringen, wie Appwrite sie liefert.
const t: Musterschule = JSON.parse(readFileSync(new URL("../../scripts/testdaten/musterschule.json", import.meta.url), "utf8"));
const aus = (): Partial<Tabellen> => ({
  abteilungen: t.abteilungen.map((a) => ({ $id: a.id, name_i18n: JSON.stringify(a.name), farbe: a.farbe, reihenfolge: a.reihenfolge })),
  stellen: t.stellen.map((s) => ({ $id: s.id, titel_i18n: JSON.stringify(s.titel), geleitet_von: s.geleitet_von, abteilung_id: s.abteilung, sortierung: s.sortierung })),
  personen: t.personen.map((p) => ({ $id: p.id, vorname: p.vorname, nachname: p.nachname, aktiv: true })),
  besetzungen: t.besetzungen.map((b) => ({ $id: `b_${b.stelle}`, stelle_id: b.stelle, person_id: b.person })),
});

const zaehle = (k: Knoten): number => 1 + k.kinder.reduce((n, c) => n + zaehle(c), 0);

test("Musterschule: ein Baum mit einer obersten Stelle und allen 45 Stellen", () => {
  const b = baueBaum(aus(), "de", "de");
  assert.equal(b.wurzeln.length, 1);
  assert.equal(b.wurzeln[0].titel, "Geschäftsführung");
  assert.equal(zaehle(b.wurzeln[0]), 45);
  assert.equal(b.anzahlStellen, 45);
  assert.equal(b.anzahlPersonen, 44);
  assert.equal(b.anzahlUnbesetzt, 1);
  assert.equal(b.nichtErreichbar, 0);
  assert.equal(b.abteilungen.map((a) => a.name).join(","), "Grundschule,Realschule,Kita,Verwaltung");
});

test("Mehrsprachigkeit: Wunschsprache, Rückfall auf Standardsprache", () => {
  const en = baueBaum(aus(), "en", "de");
  assert.equal(en.wurzeln[0].titel, "Managing director");
  const fr = baueBaum(aus(), "fr", "de"); // Französisch gibt es nicht → Deutsch
  assert.equal(fr.wurzeln[0].titel, "Geschäftsführung");
  assert.equal(waehleText('{"en":"Only English"}', "de", "de"), "Only English"); // irgendeine, besser als leer
  assert.equal(waehleText(undefined, "de", "de"), "");
  assert.equal(waehleText("Reiner Text", "en", "de"), "Reiner Text");
});

test("Sprachwahl: Wunsch vor Browser vor Standard, nur aktive Sprachen", () => {
  const aktiv = ["de", "en"];
  assert.equal(bestimmeSprache("en", "de-DE,de;q=0.9", aktiv, "de"), "en");
  assert.equal(bestimmeSprache(undefined, "en-US,en;q=0.9,de;q=0.8", aktiv, "de"), "en");
  assert.equal(bestimmeSprache(undefined, "fr-FR,fr;q=0.9", aktiv, "de"), "de");
  assert.equal(bestimmeSprache("xx", null, aktiv, "de"), "de");
  assert.equal(bestimmeSprache("<script>", "", aktiv, "de"), "de");
});

test("aktive Sprachen: Standardsprache ist immer dabei, kaputtes JSON schadet nicht", () => {
  assert.deepEqual(aktiveSprachen({ $id: "e", sprachen: ["de", "en"], standardsprache: "de" }), { liste: ["de", "en"], standard: "de" });
  // Falscher Typ aus fremden Daten schadet nicht (absichtlich am Typsystem vorbei).
  assert.deepEqual(aktiveSprachen({ $id: "e", sprachen: "kaputt" as unknown as string[], standardsprache: "en" }), { liste: ["en"], standard: "en" });
  assert.deepEqual(aktiveSprachen(null), { liste: ["de"], standard: "de" });
  assert.deepEqual(aktiveSprachen({ $id: "e", sprachen: [1, "en", null] as unknown as string[] }).liste, ["de", "en"]);
});

test("Farben aus der Datenbank: nur echte Hex-Farben (Schutz vor eingeschleustem CSS)", () => {
  assert.equal(sichereFarbe("#2e7d32"), "#2e7d32");
  for (const boese of ["red", "#fff", "url(http://x)", "#12345g", "#2e7d32;background:red", "expression(1)", null, 5, undefined]) {
    assert.equal(sichereFarbe(boese), "#6b7280", String(boese));
  }
  const d = aus();
  d.abteilungen![0].farbe = "red;} body{display:none";
  const b = baueBaum(d, "de", "de");
  assert.ok(b.abteilungen.every((a) => /^#[0-9a-f]{6}$/i.test(a.farbe)));
});

test("fehlerhafte Daten: Kreis, unbekannte Leitung, Selbstleitung – kein Absturz, nichts unsichtbar", () => {
  const stellen = [
    { $id: "a", titel_i18n: '{"de":"A"}', geleitet_von: "b" },
    { $id: "b", titel_i18n: '{"de":"B"}', geleitet_von: "a" }, // Kreis
    { $id: "c", titel_i18n: '{"de":"C"}', geleitet_von: "gibt_es_nicht" }, // unbekannt → unter Jesus
    { $id: "d", titel_i18n: '{"de":"D"}', geleitet_von: "d" }, // Selbstleitung → unter Jesus
    { $id: "e", titel_i18n: '{"de":"E"}', geleitet_von: "jesus" },
  ];
  const b = baueBaum({ stellen }, "de", "de");
  assert.deepEqual(b.wurzeln.map((k) => k.id).sort(), ["c", "d", "e"]);
  assert.equal(b.nichtErreichbar, 2); // a und b hängen im Kreis und sind nicht erreichbar
});

test("sehr tiefe Kette bricht nicht ab", () => {
  const stellen = Array.from({ length: 5000 }, (_, i) => ({ $id: `s${i}`, titel_i18n: "{}", geleitet_von: i ? `s${i - 1}` : null }));
  const b = baueBaum({ stellen }, "de", "de");
  assert.equal(b.anzahlStellen, 5000);
  assert.ok(b.nichtErreichbar > 0, "Tiefe wird begrenzt, der Rest als nicht eingeordnet gemeldet");
});

test("inaktive Personen erscheinen nicht; mehrere Personen je Stelle werden gezählt", () => {
  const d: Partial<Tabellen> = {
    stellen: [{ $id: "s", titel_i18n: '{"de":"T"}', geleitet_von: null }],
    personen: [
      { $id: "p1", vorname: "Anna", nachname: "Ahorn", aktiv: true },
      { $id: "p2", vorname: "Ben", nachname: "Birke", aktiv: true },
      { $id: "p3", vorname: "Weg", nachname: "Gegangen", aktiv: false },
    ],
    besetzungen: [
      { $id: "b1", stelle_id: "s", person_id: "p1" },
      { $id: "b2", stelle_id: "s", person_id: "p2" },
      { $id: "b3", stelle_id: "s", person_id: "p3" },
      { $id: "b4", stelle_id: "s", person_id: "gibt_es_nicht" },
    ],
  };
  const b = baueBaum(d, "de", "de");
  assert.equal(b.wurzeln[0].personen.length, 2);
  assert.equal(b.anzahlPersonen, 2);
});

test("leseI18n: nie ein Absturz, auch bei Unsinn", () => {
  for (const x of [null, undefined, 5, "", "   ", "[1,2]", "null", "{kaputt", {}, []]) {
    assert.doesNotThrow(() => leseI18n(x));
    assert.equal(typeof leseI18n(x), "object");
  }
});

// ---------- Symbole, Markierungen, Aufgaben, Sprachwahl ----------
import { symbolPfad, leseSchluessel, EINGEBAUTE_FORMEN } from "../src/lib/symbole";
import { texteFuer, fmt } from "../src/lib/texte";

test("Symbole: eigener Pfad wird nur bei strenger Form übernommen", () => {
  assert.equal(symbolPfad({ pfad: "M1 1L5 5z" }), "M1 1L5 5z");
  for (const boes of ['M1 1"><script>alert(1)</script>', "M1 1 <x>", 'M1" onload="x', "javascript:alert(1)", "M" + "1 ".repeat(600)]) {
    assert.equal(symbolPfad({ pfad: boes, form: "cloud" }), EINGEBAUTE_FORMEN.cloud, `Pfad muss abgelehnt werden: ${boes.slice(0, 30)}`);
  }
});

test("Symbole: unbekannte oder gefährliche Form fällt auf das Standardsymbol zurück", () => {
  for (const f of ["__proto__", "constructor", "toString", "gibt-es-nicht", undefined, 5]) {
    assert.equal(symbolPfad({ form: f }), EINGEBAUTE_FORMEN.person);
  }
});

test("Symbole: Liste der Schlüssel wird defensiv gelesen", () => {
  assert.deepEqual(leseSchluessel('["a","b"]'), ["a", "b"]);
  assert.deepEqual(leseSchluessel('["a",5,null]'), ["a"]);
  assert.deepEqual(leseSchluessel("kaputt"), []);
  assert.deepEqual(leseSchluessel('{"a":1}'), []);
  assert.equal(leseSchluessel(JSON.stringify(Array.from({ length: 100 }, (_, i) => `s${i}`))).length, 12);
});

test("Baum: Aufgaben, Symbole und Markierung kommen in der gewählten Sprache an", () => {
  const daten: Tabellen = {
    abteilungen: [],
    stellen: [
      {
        $id: "s1", titel_i18n: '{"de":"Leitung"}', geleitet_von: null, sortierung: 0,
        aufgaben_i18n: '{"de":"Eins\\nZwei\\n\\n  ","en":"One"}', symbole: ["c", "unbekannt"], markierung_id: "neu",
      },
    ],
    personen: [{ $id: "p1", vorname: "A", nachname: "B", aktiv: true }],
    besetzungen: [{ $id: "b1", stelle_id: "s1", person_id: "p1" }],
    symbole: [{ $id: "c", bezeichnung_i18n: '{"de":"Cloud-Zugang","en":"Cloud access"}', form: "cloud", farbe: "#112233" }],
    markierungen: [{ $id: "neu", bezeichnung_i18n: '{"de":"neu","en":"new"}', farbe: "javascript:evil" }],
  };
  const de = baueBaum(daten, "de", "de").wurzeln[0];
  assert.deepEqual(de.aufgaben, ["Eins", "Zwei"]);
  assert.equal(de.symbole.length, 1, "unbekannte Symbol-Schlüssel werden ignoriert");
  assert.equal(de.symbole[0].text, "Cloud-Zugang");
  assert.equal(de.markierung?.text, "neu");
  assert.match(de.markierung?.farbe ?? "", /^#[0-9a-f]{6}$/i, "ungültige Farbe wird ersetzt");
  assert.equal(de.personen[0].id, "p1");
  const en = baueBaum(daten, "en", "de").wurzeln[0];
  assert.deepEqual(en.aufgaben, ["One"]);
  assert.equal(en.symbole[0].text, "Cloud access");
  assert.equal(en.markierung?.text, "new");
});

test("Baum: Anzahl der Unterstellten zählt alle Ebenen und übersteht Kreise", () => {
  const stellen = [
    { $id: "a", titel_i18n: "{}", geleitet_von: null },
    { $id: "b", titel_i18n: "{}", geleitet_von: "a" },
    { $id: "c", titel_i18n: "{}", geleitet_von: "b" },
    { $id: "d", titel_i18n: "{}", geleitet_von: "b" },
  ];
  const ergebnis = baueBaum({ stellen }, "de", "de");
  assert.equal(ergebnis.wurzeln[0].anzahlUnterstellte, 3);
  const kreis = baueBaum({ stellen: [{ $id: "x", titel_i18n: "{}", geleitet_von: "y" }, { $id: "y", titel_i18n: "{}", geleitet_von: "x" }] }, "de", "de");
  assert.ok(Number.isFinite(kreis.anzahlStellen)); // hängt nicht
});

test("Sprachwahl: Abfrage vor Cookie vor Browsersprache, nur aktive Sprachen", () => {
  const aktiv = ["de", "en"];
  assert.equal(bestimmeSprache("en", "de", aktiv, "de", "de"), "en");
  assert.equal(bestimmeSprache(undefined, "de", aktiv, "de", "en"), "en");
  assert.equal(bestimmeSprache(undefined, "en-US,en;q=0.9", aktiv, "de", undefined), "en");
  assert.equal(bestimmeSprache("fr", "fr", aktiv, "de", "xx"), "de");
});

test("Texte: Rückfall auf Deutsch und Zahleneinsatz", () => {
  assert.equal(texteFuer("fr").aufgaben, "Aufgaben");
  assert.equal(texteFuer("en").aufgaben, "Responsibilities");
  assert.equal(texteFuer("__proto__").aufgaben, "Aufgaben");
  assert.equal(fmt("{n} Unterstellte", 3), "3 Unterstellte");
  for (const [k, v] of Object.entries(texteFuer("en"))) assert.equal(typeof v, "string", `Text ${k} muss ein String sein (Server→Browser)`);
});
