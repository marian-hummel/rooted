// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft die Hilfsfunktionen des WebAssembly-Bauskripts (scripts/kern_wasm_bauen.mjs).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mitLizenzhinweis, pruefeWerkzeugVersion, rustflags, WASM_BINDGEN_VERSION } from "../kern_wasm_bauen.mjs";

test("Werkzeug muss exakt zur Bibliothek passen", () => {
  pruefeWerkzeugVersion(`wasm-bindgen ${WASM_BINDGEN_VERSION}\n`);
  assert.throws(() => pruefeWerkzeugVersion("wasm-bindgen 0.2.129"), /0\.2\.130 nötig/);
  assert.throws(() => pruefeWerkzeugVersion(""), /keins/);
  const toml = readFileSync(new URL("../../kern-wasm/Cargo.toml", import.meta.url), "utf8");
  assert.match(toml, new RegExp(`wasm-bindgen = "=${WASM_BINDGEN_VERSION.replaceAll(".", "\\.")}"`));
});

test("lokale Pfade werden ersetzt", () => {
  assert.equal(rustflags("/home/x/.cargo", "/home/x/rooted"), "--remap-path-prefix=/home/x/.cargo=/cargo --remap-path-prefix=/home/x/rooted=/rooted");
});

test("erzeugte Datei bekommt den Lizenzhinweis", () => {
  const js = mitLizenzhinweis("export {};\n");
  assert.match(js, /^\/\/ rooted/);
  assert.match(js, /SPDX-License-Identifier: EUPL-1\.2/);
  assert.match(js, /nicht von Hand ändern/);
});
