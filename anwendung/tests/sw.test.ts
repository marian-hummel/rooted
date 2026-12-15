// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { waehleStrategie } from "../src/sw/strategie";

const ich = "https://rooted.example";
const a = (url: string, method = "GET", mode = "cors") => waehleStrategie({ url, method, mode }, ich);

test("gehashte Bundles: Speicher zuerst", () => {
  assert.equal(a(`${ich}/_next/static/chunks/abc.js`), "cache-zuerst");
});
test("Rust-Kern: veraltet, aber sofort", () => {
  assert.equal(a(`${ich}/kern/kern_bg.wasm`), "veraltet-erneuern");
});
test("Seitenaufrufe: Netz, sonst Offline-Seite – HTML wird nie gespeichert", () => {
  assert.equal(a(`${ich}/`, "GET", "navigate"), "netz-mit-offline");
});
test("Daten, Formulare und fremde Server bleiben unberührt", () => {
  assert.equal(a(`${ich}/`, "POST", "navigate"), "netz");
  assert.equal(a(`${ich}/_next/static/x.js`, "POST"), "netz");
  assert.equal(a(`https://fremd.example/_next/static/x.js`), "netz");
  assert.equal(a(`${ich}/protokoll`), "netz");
});
