// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { berechneAenderungen } from "../src/lib/speichern";
import { fuegeStelleEin, loescheStelle, aendereStelle } from "../src/lib/bearbeiten";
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

test("Titel, Aufgaben, Symbole und Markierung werden je Feld gespeichert", () => {
  const mitTitel = { ...start, stellen: start.stellen.map((s) => (s.$id === "b" ? { ...s, titel_i18n: '{"de":"Alt","en":"Old"}' } : s)) } as Organigrammdaten;
  const d = aendereStelle(mitTitel, "b", { titel: "Neu", aufgaben: "Eins\nZwei", symbole: ["kreuz"], markierungId: "m1" }, "de");
  const r = berechneAenderungen(mitTitel, d);
  assert.deepEqual(r.aenderungen, [
    { art: "stelle_inhalt", id: "b", titel: { de: "Neu" } },
    { art: "stelle_inhalt", id: "b", aufgaben: { de: "Eins\nZwei" } },
    { art: "stelle_inhalt", id: "b", symbole: ["kreuz"] },
    { art: "stelle_inhalt", id: "b", markierung: "m1" },
  ]);
});

test("Gelöschter Text und entfernte Markierung werden als leer gesendet", () => {
  const vorher = { ...start, stellen: start.stellen.map((s) => (s.$id === "b" ? { ...s, aufgaben_i18n: '{"de":"x"}', markierung_id: "m" } : s)) } as Organigrammdaten;
  const d = aendereStelle(vorher, "b", { aufgaben: "", markierungId: "" }, "de");
  assert.deepEqual(berechneAenderungen(vorher, d).aenderungen, [
    { art: "stelle_inhalt", id: "b", aufgaben: { de: "" } },
    { art: "stelle_inhalt", id: "b", markierung: "" },
  ]);
});

test("Neue Stelle mit Symbolen: Inhalt folgt nach dem Anlegen, Titel nur über die Titelliste", () => {
  const { daten: d1, id } = fuegeStelleEin(start, { elternId: "c", sprache: "de", titel: "Neu" });
  const d2 = aendereStelle(d1, id!, { symbole: ["kreuz"] }, "de");
  const r = berechneAenderungen(start, d2);
  assert.deepEqual(r.aenderungen.map((x) => x.art), ["stelle_anlegen", "stelle_inhalt"]);
  assert.deepEqual((r.aenderungen[1] as any).symbole, ["kreuz"]);
});
