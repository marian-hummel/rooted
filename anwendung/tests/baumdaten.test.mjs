// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aktiveSprachen, baueBaum, bestimmeSprache, leseI18n, sichereFarbe, waehleText } from "../src/lib/baumdaten.js";

// Erfundene Testdaten in die Form bringen, wie Appwrite sie liefert.
const t = JSON.parse(readFileSync(new URL("../../scripts/testdaten/musterschule.json", import.meta.url), "utf8"));
const aus = () => ({
  abteilungen: t.abteilungen.map((a) => ({ $id: a.id, name_i18n: JSON.stringify(a.name), farbe: a.farbe, reihenfolge: a.reihenfolge })),
  stellen: t.stellen.map((s) => ({ $id: s.id, titel_i18n: JSON.stringify(s.titel), geleitet_von: s.geleitet_von, abteilung_id: s.abteilung, sortierung: s.sortierung })),
  personen: t.personen.map((p) => ({ $id: p.id, vorname: p.vorname, nachname: p.nachname, aktiv: true })),
  besetzungen: t.besetzungen.map((b) => ({ $id: `b_${b.stelle}`, stelle_id: b.stelle, person_id: b.person })),
});

const zaehle = (k) => 1 + k.kinder.reduce((n, c) => n + zaehle(c), 0);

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
  assert.deepEqual(aktiveSprachen({ sprachen_json: '["de","en"]', standardsprache: "de" }), { liste: ["de", "en"], standard: "de" });
  assert.deepEqual(aktiveSprachen({ sprachen_json: "kaputt", standardsprache: "en" }), { liste: ["en"], standard: "en" });
  assert.deepEqual(aktiveSprachen(null), { liste: ["de"], standard: "de" });
  assert.deepEqual(aktiveSprachen({ sprachen_json: '[1,"en",null]' }).liste, ["de", "en"]);
});

test("Farben aus der Datenbank: nur echte Hex-Farben (Schutz vor eingeschleustem CSS)", () => {
  assert.equal(sichereFarbe("#2e7d32"), "#2e7d32");
  for (const boese of ["red", "#fff", "url(http://x)", "#12345g", "#2e7d32;background:red", "expression(1)", null, 5, undefined]) {
    assert.equal(sichereFarbe(boese), "#6b7280", String(boese));
  }
  const d = aus();
  d.abteilungen[0].farbe = "red;} body{display:none";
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
  const d = {
    stellen: [{ $id: "s", titel_i18n: '{"de":"T"}', geleitet_von: null }],
    personen: [
      { $id: "p1", vorname: "Anna", nachname: "Ahorn", aktiv: true },
      { $id: "p2", vorname: "Ben", nachname: "Birke", aktiv: true },
      { $id: "p3", vorname: "Weg", nachname: "Gegangen", aktiv: false },
    ],
    besetzungen: [
      { stelle_id: "s", person_id: "p1" },
      { stelle_id: "s", person_id: "p2" },
      { stelle_id: "s", person_id: "p3" },
      { stelle_id: "s", person_id: "gibt_es_nicht" },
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
