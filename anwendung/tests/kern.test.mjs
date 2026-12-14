// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft den Rust-Kern als WebAssembly in JavaScript: dieselben Regeln wie in Rust.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ladeKernAusBytes } from "../src/lib/kern.js";
import { fehlertext } from "../src/lib/fehlertexte.js";
import { VORLAGEN } from "../src/lib/einstellungen.js";

const kern = ladeKernAusBytes(readFileSync(new URL("../public/kern/kern_bg.wasm", import.meta.url)));
const STELLEN = [{ id: "gf" }, { id: "sl", geleitet_von: "gf" }, { id: "lk", geleitet_von: "sl" }];

test("Kern meldet seine Version", () => {
  assert.match(kern.version(), /^\d+\.\d+\.\d+$/);
});

test("Kreis wird abgelehnt und verständlich übersetzt", () => {
  const r = kern.wendeAn(STELLEN, [{ art: "stelle_verschieben", id: "gf", neue_leitung: "lk" }], ["owner"]);
  assert.equal(r.ergebnisse[0].ok, false);
  assert.equal(r.ergebnisse[0].grund.code, "kreis");
  assert.match(fehlertext(r.ergebnisse[0].grund), /selbst leiten/);
  assert.deepEqual(r.stellen.map((s) => s.geleitet_von ?? null), [null, "gf", "sl"], "Baum bleibt unverändert");
});

test("Entfernen: Unterstellte rücken auf", () => {
  const r = kern.wendeAn(STELLEN, [{ art: "stelle_entfernen", id: "sl" }], ["struktur_bearbeiten"]);
  assert.equal(r.ergebnisse[0].ok, true);
  assert.equal(r.stellen.find((s) => s.id === "lk").geleitet_von, "gf");
});

test("Rechte für Knöpfe", () => {
  assert.equal(kern.darf(["struktur_bearbeiten"], "stelle_anlegen").erlaubt, true);
  assert.equal(kern.darf([], "stelle_anlegen").grund.code, "recht_fehlt");
  assert.equal(kern.darf(["owner"], "stelle_anlegen", "synchronisiert").grund.code, "gesperrt_durch_synchronisation");
});

test("Fehlerhafte Eingaben ergeben einen Code statt eines Absturzes", () => {
  assert.equal(kern.wendeAn(STELLEN, [{ art: "alles_loeschen" }], []).fehler.code, "anfrage_ungueltig");
  assert.equal(kern.darf([], "fliegen").fehler.code, "anfrage_ungueltig");
});

test("Alle Farbvorlagen der App bestehen die Kontrastprüfung im Kern", () => {
  for (const [name, v] of Object.entries(VORLAGEN)) {
    assert.deepEqual(kern.pruefeFarben(v), [], name);
  }
  assert.equal(kern.pruefeFarben({ text: "#eeeeee", hintergrund: "#ffffff", akzent: "#2563eb" })[0].code, "kontrast_zu_gering");
});
