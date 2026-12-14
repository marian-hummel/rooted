// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FEHLERTEXTE, fehlertext } from "../src/lib/fehlertexte.js";

const kern = JSON.parse(readFileSync(new URL("../src/lib/fehlercodes.json", import.meta.url), "utf8"));

test("Jeder Code, jedes Recht und jede Farbrolle des Kerns hat in jeder Sprache einen Text", () => {
  for (const [sprache, t] of Object.entries(FEHLERTEXTE)) {
    for (const c of kern.codes) assert.ok(t.codes[c], `${sprache}: Code ${c} fehlt`);
    for (const r of kern.rechte) assert.ok(t.rechte[r], `${sprache}: Recht ${r} fehlt`);
    for (const f of kern.farbrollen) assert.ok(t.farbrollen[f], `${sprache}: Farbrolle ${f} fehlt`);
    // Keine Texte für Codes, die es im Kern nicht (mehr) gibt.
    for (const c of Object.keys(t.codes)) assert.ok(kern.codes.includes(c), `${sprache}: Code ${c} gibt es im Kern nicht`);
  }
});

test("Platzhalter werden ersetzt, abgelehnt wird ausgepackt", () => {
  assert.equal(fehlertext({ code: "recht_fehlt", wert: "fotos_bearbeiten" }), "Dafür fehlt das Recht „Fotos bearbeiten“.");
  assert.equal(fehlertext({ code: "recht_fehlt", wert: "fotos_bearbeiten" }, "en"), "You need the permission “Edit photos”.");
  assert.match(fehlertext({ code: "abgelehnt", wert: { code: "kreis", wert: "gf" } }), /selbst leiten/);
  const k = fehlertext({ code: "kontrast_zu_gering", wert: { vordergrund: "knopf_schrift", hintergrund: "akzent", verhaeltnis: 2.72, mindestens: 4.5 } });
  assert.equal(k, "„Knopfschrift (weiß)“ auf „Akzentfarbe“ ist schlecht lesbar (Kontrast 2.72 : 1, nötig 4.5 : 1).");
  assert.match(fehlertext({ code: "ungueltige_farbe", wert: "akzent" }), /Akzentfarbe/);
});

test("Unbekannte Sprache fällt auf Deutsch zurück, unbekannter Code auf einen allgemeinen Text", () => {
  assert.equal(fehlertext({ code: "geloescht" }, "xx"), "Die Stelle wurde inzwischen gelöscht.");
  assert.equal(fehlertext({ code: "gibt_es_nicht" }), "Unbekannter Fehler (gibt_es_nicht).");
  assert.equal(fehlertext({ code: "__proto__" }), "Unbekannter Fehler (__proto__).");
  assert.equal(fehlertext(null), "Unbekannter Fehler (?).");
});
