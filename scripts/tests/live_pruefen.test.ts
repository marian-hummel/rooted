// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Testet die Adressprüfung des Live-Prüfskripts (ohne Netzwerk).
import { test } from "node:test";
import assert from "node:assert/strict";
import { pruefeAdresse } from "../live_pruefen.ts";

// Wie die übrigen Skript-Tests mit node:test (nicht bun:test), damit die Typprüfung der
// Anwendung (tsc) die Datei ohne zusätzliche Bun-Typen versteht.
test("live_pruefen: https ist erlaubt, Pfad wird abgeschnitten", () => {
  assert.equal(pruefeAdresse("https://beispiel.example/abc"), "https://beispiel.example");
});

test("live_pruefen: http nur für localhost", () => {
  assert.equal(pruefeAdresse("http://localhost:3000"), "http://localhost:3000");
  assert.throws(() => pruefeAdresse("http://beispiel.example"));
});

test("live_pruefen: leer oder ungültig wird abgelehnt", () => {
  assert.throws(() => pruefeAdresse(""));
  assert.throws(() => pruefeAdresse("kein link"));
});
