// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft die Auswahl im Prüfbefehl (scripts/pruefen.ts) und dass die CI ihn wirklich nutzt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { auswahl, leseArgumente, SCHRITTE } from "../pruefen.ts";

test("pruefen: ohne Argumente alles", () => {
  assert.deepEqual(leseArgumente([]), { teile: ["kern", "anwendung"], schnell: false });
  assert.equal(auswahl(["kern", "anwendung"], false).length, SCHRITTE.length);
});

test("pruefen: --schnell lässt nur langsame Schritte aus", () => {
  const schnell = auswahl(["kern", "anwendung"], true);
  assert.ok(schnell.every((s) => !s.langsam));
  assert.ok(schnell.some((s) => s.name.startsWith("Rust-Kern testen")));
  assert.ok(schnell.length < SCHRITTE.length);
});

test("pruefen: --teil trennt Kern und Anwendung", () => {
  assert.ok(auswahl(["anwendung"], false).every((s) => s.ordner === "anwendung"));
  assert.ok(auswahl(["kern"], false).every((s) => s.teil === "kern"));
});

test("pruefen: unbekannte Argumente werden abgelehnt", () => {
  assert.throws(() => leseArgumente(["--teil=alles"]));
  assert.throws(() => leseArgumente(["--schnel"]));
});

test("pruefen: die CI ruft denselben Befehl auf (lokal = CI)", () => {
  const ci = readFileSync(new URL("../../.github/workflows/pruefen.yml", import.meta.url), "utf8");
  assert.match(ci, /bun scripts\/pruefen\.ts --teil=kern/);
  assert.match(ci, /bun scripts\/pruefen\.ts --teil=anwendung/);
});
