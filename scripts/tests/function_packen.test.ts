// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft das Packskript für Rust-Functions (scripts/function_packen.ts).

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eigenstaendigeCargoToml, packe, pruefeName } from "../function_packen.ts";

test("nur einfache Function-Namen", () => {
  assert.equal(pruefeName("aenderungen"), "aenderungen");
  for (const boese of ["../kern", "a/b", "", "Gross", "x".repeat(50), undefined]) {
    assert.throws(() => pruefeName(boese), /Ungültiger/);
  }
});

test("Cargo.toml zeigt danach auf den mitgelieferten Kern", () => {
  const neu = eigenstaendigeCargoToml('[dependencies]\nrooted-kern = { path = "../../kern" }\n');
  assert.match(neu, /path = "kern"/);
  assert.match(neu, /^\[workspace\]$/m);
  // Functions ohne Kern (z. B. „aufraeumen“) bekommen nur den leeren [workspace]-Abschnitt.
  assert.doesNotMatch(eigenstaendigeCargoToml("[dependencies]\n"), /path = "kern"/);
});

test("Function ohne Kern wird ohne Kern-Ordner gepackt", () => {
  const ziel = mkdtempSync(join(tmpdir(), "rooted-packen-"));
  try {
    const ordner = packe("aufraeumen", ziel);
    assert.ok(existsSync(join(ordner, "src", "lib.rs")));
    assert.ok(!existsSync(join(ordner, "kern")));
  } finally {
    rmSync(ziel, { recursive: true, force: true });
  }
});

test("gepackter Ordner enthält Function, Kern, Lock-Datei und Lizenz", () => {
  const ziel = mkdtempSync(join(tmpdir(), "rooted-packen-"));
  try {
    const ordner = packe("aenderungen", ziel);
    for (const datei of ["Cargo.toml", "Cargo.lock", "LICENSE", "src/lib.rs", "kern/Cargo.toml", "kern/src/lib.rs"]) {
      assert.ok(existsSync(join(ordner, datei)), `${datei} fehlt`);
    }
    assert.ok(!existsSync(join(ordner, "kern", "tests")), "Tests des Kerns gehören nicht hinein");
    assert.match(readFileSync(join(ordner, "Cargo.toml"), "utf8"), /path = "kern"/);
  } finally {
    rmSync(ziel, { recursive: true, force: true });
  }
});
