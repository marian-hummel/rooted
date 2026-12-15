// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { berechneAenderungen } from "../src/lib/speichern";
import { fuegeStelleEin, loescheStelle, aendereStelle, setzePerson } from "../src/lib/bearbeiten";
import type { Organigrammdaten } from "../src/lib/typen";

const st = (id: string, geleitet_von: string | null, abteilung_id: string | null = null) =>
  ({ $id: id, einrichtung_id: "e", titel_i18n: null, geleitet_von, abteilung_id, sortierung: 0, quelle: "manuell", aufgaben_i18n: null, symbole: [], markierung_id: null }) as any;
const start = { einrichtung: { $id: "e" }, stellen: [st("a", null), st("b", "a"), st("c", "b")], personen: [], besetzungen: [], abteilungen: [], symbole: [], markierungen: [] } as unknown as Organigrammdaten;

test("keine Änderung, keine Liste", () => {
  assert.deepEqual(berechneAenderungen(start, start).aenderungen, []);
});

test("neue Stelle mit Titel, Eltern vor Kindern", () => {
  const { daten: d1, id } = fuegeStelleEin(start, { elternId: "c", sprache: "de", titel: "Neu" });
  const { daten: d2 } = fuegeStelleEin(d1, { elternId: id, sprache: "de", titel: "Unter" });
  const r = berechneAenderungen(start, d2);
  assert.deepEqual(r.aenderungen.map((x) => x.art), ["stelle_anlegen", "stelle_anlegen"]);
  assert.equal((r.aenderungen[0] as any).stelle.id, id);
  assert.equal(r.titel[id!]?.de, "Neu");
  assert.equal(r.einrichtung_id, "e");
});

test("Löschen, Abteilung und Verschieben", () => {
  const d = aendereStelle(loescheStelle(start, "b"), "c", { abteilungId: "x" }, "de");
  const r = berechneAenderungen(start, d);
  assert.deepEqual(r.aenderungen.map((x) => x.art), ["stelle_verschieben", "stelle_zuordnen", "stelle_entfernen"]);
});

test("Inhalte: nur geänderte Felder, Titel ganz je Sprache", () => {
  const d = aendereStelle(start, "b", { titel: "Neuer Titel", aufgaben: "eins\nzwei", symbole: ["s1"], markierungId: "m1" }, "de");
  const r = berechneAenderungen(start, d);
  assert.equal(r.aenderungen.length, 1);
  const x = r.aenderungen[0] as any;
  assert.equal(x.art, "stelle_inhalt");
  assert.deepEqual(x.titel, { de: "Neuer Titel" });
  assert.deepEqual(x.aufgaben, { de: "eins\nzwei" });
  assert.deepEqual(x.symbole, ["s1"]);
  assert.equal(x.markierung, "m1");
  // Markierung entfernen = leerer Text
  const ohne = berechneAenderungen(d, aendereStelle(d, "b", { markierungId: "" }, "de"));
  assert.equal((ohne.aenderungen[0] as any).markierung, "");
  assert.equal((ohne.aenderungen[0] as any).titel, undefined);
});

test("Neue Stelle mit Aufgaben bekommt eine Inhaltsänderung", () => {
  const { daten: d1, id } = fuegeStelleEin(start, { elternId: "a", sprache: "de", titel: "Neu" });
  const d2 = aendereStelle(d1, id!, { aufgaben: "x", symbole: ["s"] }, "de");
  const r = berechneAenderungen(start, d2);
  assert.deepEqual(r.aenderungen.map((x) => x.art), ["stelle_anlegen", "stelle_inhalt"]);
});

test("Person: setzen, ändern, leeren; neue Stelle mit Person", () => {
  const mit = setzePerson(start, "b", "Mia", "Muster");
  assert.deepEqual(berechneAenderungen(start, mit).aenderungen, [{ art: "stelle_person", id: "b", vorname: "Mia", nachname: "Muster" }]);
  // Gleicher Stand → nichts zu speichern.
  assert.deepEqual(berechneAenderungen(mit, mit).aenderungen, []);
  const anders = setzePerson(mit, "b", "Mia", "Beispiel");
  assert.equal((berechneAenderungen(mit, anders).aenderungen[0] as any).nachname, "Beispiel");
  const leer = setzePerson(mit, "b", "", "");
  assert.deepEqual(berechneAenderungen(mit, leer).aenderungen, [{ art: "stelle_person", id: "b", vorname: "", nachname: "" }]);
  const { daten, id } = fuegeStelleEin(start, { elternId: "c", sprache: "de", titel: "Neu" });
  const neu = setzePerson(daten, id!, "Ali", "Test");
  assert.deepEqual(berechneAenderungen(start, neu).aenderungen.map((x) => x.art), ["stelle_anlegen", "stelle_person"]);
});

test("Verschieben: neue Leitung, Zyklus wird verweigert", async () => {
  const { verschiebeStelle, moeglicheLeitungen } = await import("../src/lib/bearbeiten");
  const d = verschiebeStelle(start, "c", "a");
  assert.equal(d.stellen.find((s) => s.$id === "c")!.geleitet_von, "a");
  assert.deepEqual(berechneAenderungen(start, d).aenderungen, [{ art: "stelle_verschieben", id: "c", neue_leitung: "a" }]);
  // a unter c (c ist Unterstellte von a) → verweigert, Daten unverändert
  assert.equal(verschiebeStelle(start, "a", "c"), start);
  assert.equal(verschiebeStelle(start, "b", "b"), start);
  // Auswahl: nicht sie selbst, nicht ihre Unterstellten
  assert.deepEqual(moeglicheLeitungen(start, "b", "de", "-").map((x) => x.id), ["a"]);
  // direkt unter Jesus
  assert.equal(verschiebeStelle(start, "c", null).stellen.find((s) => s.$id === "c")!.geleitet_von, null);
});
