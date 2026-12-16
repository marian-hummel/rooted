// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Tests the security headers (issue #61).
import test from "node:test";
import assert from "node:assert/strict";
import { fixedHeaders } from "../next.config";
import { buildCsp, newNonce } from "../src/lib/security";

/** Splits a CSP into { directive: values }. */
function parse(csp: string): Record<string, string[]> {
  return Object.fromEntries(csp.split(";").map((t) => t.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
}

test("CSP: scripts only with nonce, no eval, no unsafe-inline", () => {
  const n = newNonce();
  const d = parse(buildCsp(n, false));
  assert.deepEqual(d["script-src"], ["'self'", `'nonce-${n}'`, "'strict-dynamic'", "'wasm-unsafe-eval'"]);
  assert.ok(!d["script-src"].includes("'unsafe-inline'"));
  assert.ok(!d["script-src"].includes("'unsafe-eval'"));
});

test("CSP: no embedding, no plugins, no foreign server", () => {
  const d = parse(buildCsp(newNonce(), false));
  assert.deepEqual(d["frame-ancestors"], ["'none'"]);
  assert.deepEqual(d["object-src"], ["'none'"]);
  assert.deepEqual(d["base-uri"], ["'none'"]);
  assert.deepEqual(d["connect-src"], ["'self'"]);
  assert.deepEqual(d["default-src"], ["'self'"]);
  assert.ok("upgrade-insecure-requests" in d);
  // No foreign address anywhere in the policy.
  assert.ok(!/https?:/.test(buildCsp(newNonce(), false)));
});

test("CSP: development allows eval and does not force https", () => {
  const d = parse(buildCsp(newNonce(), true));
  assert.ok(d["script-src"].includes("'unsafe-eval'"));
  assert.ok(!("upgrade-insecure-requests" in d));
});

test("CSP: an invalid nonce is rejected (the policy cannot be broken open)", () => {
  assert.throws(() => buildCsp("abc", false));
  assert.throws(() => buildCsp("AAAAAAAAAAAAAAAAAAAA'; script-src *", false));
});

test("nonce: new every time and 128 bits", () => {
  const a = newNonce();
  assert.notEqual(a, newNonce());
  assert.equal(atob(a).length, 16);
});

test("fixed headers: HSTS only outside development", () => {
  const live = Object.fromEntries(fixedHeaders(false).map((h) => [h.key, h.value]));
  assert.equal(live["X-Content-Type-Options"], "nosniff");
  assert.equal(live["Referrer-Policy"], "no-referrer");
  assert.equal(live["X-Frame-Options"], "DENY");
  assert.match(live["Strict-Transport-Security"], /max-age=31536000/);
  assert.match(live["Permissions-Policy"], /camera=\(\)/);
  const dev = fixedHeaders(true).map((h) => h.key);
  assert.ok(!dev.includes("Strict-Transport-Security"));
});
