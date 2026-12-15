// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { chooseStrategy } from "../src/sw/strategy";

const origin = "https://rooted.example";
const strategyFor = (url: string, method = "GET", mode = "cors") => chooseStrategy({ url, method, mode }, origin);

test("hashed bundles: cache first", () => {
  assert.equal(strategyFor(`${origin}/_next/static/chunks/abc.js`), "cache-first");
});
test("Rust core: stale but at once", () => {
  assert.equal(strategyFor(`${origin}/core/core_bg.wasm`), "stale-while-revalidate");
});
test("page visits: network, else the offline page – HTML is never stored", () => {
  assert.equal(strategyFor(`${origin}/`, "GET", "navigate"), "network-with-offline");
});
test("data, forms and other servers stay untouched", () => {
  assert.equal(strategyFor(`${origin}/`, "POST", "navigate"), "network");
  assert.equal(strategyFor(`${origin}/_next/static/x.js`, "POST"), "network");
  assert.equal(strategyFor(`https://other.example/_next/static/x.js`), "network");
  assert.equal(strategyFor(`${origin}/change-log`), "network");
});
