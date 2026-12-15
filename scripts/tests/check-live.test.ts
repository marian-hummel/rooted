// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Tests the address check of the live check script (without network).
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAddress } from "../check-live.ts";

// Like the other script tests, with node:test (not bun:test), so that the app's type
// check (tsc) understands the file without extra Bun types.
test("check-live: https is allowed, the path is cut off", () => {
  assert.equal(checkAddress("https://example.example/abc"), "https://example.example");
});

test("check-live: http only for localhost", () => {
  assert.equal(checkAddress("http://localhost:3000"), "http://localhost:3000");
  assert.throws(() => checkAddress("http://example.example"));
});

test("check-live: empty or invalid is rejected", () => {
  assert.throws(() => checkAddress(""));
  assert.throws(() => checkAddress("not a link"));
});
