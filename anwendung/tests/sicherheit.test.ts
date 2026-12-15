// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft die Sicherheits-Header (Issue #61).
import test from "node:test";
import assert from "node:assert/strict";
import { baueCsp, neueNonce } from "../src/lib/sicherheit";
import { festeHeader } from "../next.config";

/** Zerlegt eine CSP in { Direktive: Werte }. */
function zerlege(csp: string): Record<string, string[]> {
  return Object.fromEntries(csp.split(";").map((t) => t.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
}

test("CSP: Skripte nur mit Nonce, kein eval, kein unsafe-inline", () => {
  const n = neueNonce();
  const d = zerlege(baueCsp(n, false));
  assert.deepEqual(d["script-src"], ["'self'", `'nonce-${n}'`, "'strict-dynamic'", "'wasm-unsafe-eval'"]);
  assert.ok(!d["script-src"].includes("'unsafe-inline'"));
  assert.ok(!d["script-src"].includes("'unsafe-eval'"));
});

test("CSP: kein Einbetten, keine Plugins, kein fremder Server", () => {
  const d = zerlege(baueCsp(neueNonce(), false));
  assert.deepEqual(d["frame-ancestors"], ["'none'"]);
  assert.deepEqual(d["object-src"], ["'none'"]);
  assert.deepEqual(d["base-uri"], ["'none'"]);
  assert.deepEqual(d["connect-src"], ["'self'"]);
  assert.deepEqual(d["default-src"], ["'self'"]);
  assert.ok("upgrade-insecure-requests" in d);
  // Keine fremde Adresse irgendwo in der Richtlinie.
  assert.ok(!/https?:/.test(baueCsp(neueNonce(), false)));
});

test("CSP: Entwicklung erlaubt eval und kein https-Zwang", () => {
  const d = zerlege(baueCsp(neueNonce(), true));
  assert.ok(d["script-src"].includes("'unsafe-eval'"));
  assert.ok(!("upgrade-insecure-requests" in d));
});

test("CSP: ungültige Nonce wird abgelehnt (kein Aufbrechen der Richtlinie)", () => {
  assert.throws(() => baueCsp("abc", false));
  assert.throws(() => baueCsp("AAAAAAAAAAAAAAAAAAAA'; script-src *", false));
});

test("Nonce: jedes Mal neu und 128 Bit", () => {
  const a = neueNonce();
  assert.notEqual(a, neueNonce());
  assert.equal(atob(a).length, 16);
});

test("Feste Header: HSTS nur außerhalb der Entwicklung", () => {
  const live = Object.fromEntries(festeHeader(false).map((h) => [h.key, h.value]));
  assert.equal(live["X-Content-Type-Options"], "nosniff");
  assert.equal(live["Referrer-Policy"], "no-referrer");
  assert.equal(live["X-Frame-Options"], "DENY");
  assert.match(live["Strict-Transport-Security"], /max-age=31536000/);
  assert.match(live["Permissions-Policy"], /camera=\(\)/);
  const dev = festeHeader(true).map((h) => h.key);
  assert.ok(!dev.includes("Strict-Transport-Security"));
});
