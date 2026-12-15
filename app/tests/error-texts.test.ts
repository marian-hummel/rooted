// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ERROR_TEXTS, errorText } from "../src/lib/error-texts";

const core = JSON.parse(readFileSync(new URL("../src/lib/error-codes.json", import.meta.url), "utf8"));

test("every code, permission and color role of the core has a text in every language", () => {
  for (const [language, t] of Object.entries(ERROR_TEXTS)) {
    for (const c of core.codes) assert.ok(t.codes[c], `${language}: code ${c} is missing`);
    for (const p of core.permissions) assert.ok(t.permissions[p], `${language}: permission ${p} is missing`);
    for (const r of core.color_roles) assert.ok(t.colorRoles[r], `${language}: color role ${r} is missing`);
    // No texts for codes the core does not have (anymore).
    for (const c of Object.keys(t.codes)) assert.ok(core.codes.includes(c), `${language}: code ${c} does not exist in the core`);
  }
});

test("placeholders are filled in, rejected is unpacked", () => {
  assert.equal(errorText({ code: "permission_missing", value: "edit_photos" }), "Dafür fehlt das Recht „Fotos bearbeiten“.");
  assert.equal(errorText({ code: "permission_missing", value: "edit_photos" }, "en"), "You need the permission “Edit photos”.");
  assert.match(errorText({ code: "rejected", value: { code: "cycle", value: "gf" } }), /selbst leiten/);
  const contrast = errorText({ code: "contrast_too_low", value: { foreground: "button_text", background: "accent", ratio: 2.72, minimum: 4.5 } });
  assert.equal(contrast, "„Knopfschrift (weiß)“ auf „Akzentfarbe“ ist schlecht lesbar (Kontrast 2.72 : 1, nötig 4.5 : 1).");
  assert.match(errorText({ code: "invalid_color", value: "accent" }), /Akzentfarbe/);
});

test("unknown language falls back to German, unknown code to a general text", () => {
  assert.equal(errorText({ code: "deleted" }, "xx"), "Die Stelle wurde inzwischen gelöscht.");
  assert.equal(errorText({ code: "does_not_exist" }), "Unbekannter Fehler (does_not_exist).");
  assert.equal(errorText({ code: "__proto__" }), "Unbekannter Fehler (__proto__).");
  assert.equal(errorText(null), "Unbekannter Fehler (?).");
});
