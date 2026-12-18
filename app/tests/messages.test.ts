// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Interface texts (inlang project in project.inlang/, messages in app/messages/<locale>.json):
// every message exists in every switched-on language with the same placeholders, and no
// message is unused. Runs in the CI, so a missing translation makes the check red.

import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { m, textDirection, uiLocale } from "../src/lib/i18n";

const settings = JSON.parse(readFileSync(new URL("../../project.inlang/settings.json", import.meta.url), "utf8"));
const locales: string[] = settings.locales;
const SCHEMA_KEY = "$schema";

function readMessages(locale: string): Record<string, string> {
  const all = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"));
  delete all[SCHEMA_KEY];
  return all;
}

/** Placeholder names in a message, sorted: "{count} of {total}" → ["count", "total"]. */
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort();

/** All source files of the app (without the generated Paraglide output). */
function sourceText(folder: URL): string {
  let text = "";
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name !== "paraglide" && entry.name !== "core-wasm") text += sourceText(new URL(`${entry.name}/`, folder));
    } else if (/\.(ts|tsx)$/.test(entry.name)) text += readFileSync(new URL(entry.name, folder), "utf8");
  }
  return text;
}

test("settings: German is the base language, every switched-on language has a message file", () => {
  assert.equal(settings.baseLocale, "de");
  assert.ok(locales.includes("de") && locales.includes("en"));
  const files = readdirSync(new URL("../messages/", import.meta.url)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -".json".length));
  assert.deepEqual([...files].sort(), [...locales].sort(), "app/messages must have exactly one file per language in project.inlang/settings.json");
});

test("every message exists in every language, with the same placeholders", () => {
  const base = readMessages(settings.baseLocale);
  for (const locale of locales) {
    const messages = readMessages(locale);
    for (const [key, text] of Object.entries(base)) {
      assert.ok(typeof messages[key] === "string" && messages[key] !== "", `${locale}: message ${key} is missing`);
      assert.deepEqual(placeholders(messages[key]!), placeholders(text), `${locale}: placeholders of ${key} differ from German`);
    }
    for (const key of Object.keys(messages)) assert.ok(key in base, `${locale}: message ${key} does not exist in German`);
  }
});

test("message keys are snake_case and every message is used", () => {
  const source = sourceText(new URL("../src/", import.meta.url));
  // Messages chosen by a code of the core (lib/error-messages.ts) are checked in error-messages.test.ts.
  const byCode = /^(error|permission|color_role)_/;
  for (const key of Object.keys(readMessages(settings.baseLocale))) {
    assert.match(key, /^[a-z][a-z0-9_]*$/, `key ${key} is not snake_case`);
    if (byCode.test(key)) continue;
    assert.ok(source.includes(`m.${key}(`) || source.includes(`"${key}"`), `message ${key} is not used in app/src`);
  }
});

test("compiled messages match the message files (run `bun run messages` after a change)", () => {
  for (const locale of locales) {
    for (const [key, text] of Object.entries(readMessages(locale))) {
      const message = (m as unknown as Record<string, (inputs: Record<string, string>, options: { locale: string }) => string>)[key];
      assert.ok(message, `message ${key} is not compiled`);
      const inputs = Object.fromEntries(placeholders(text).map((name) => [name, `<${name}>`]));
      assert.equal(message(inputs, { locale }), text.replace(/\{(\w+)\}/g, "<$1>"), `${locale}: ${key}`);
    }
  }
});

test("interface language: known locales only, otherwise German; right-to-left languages", () => {
  assert.equal(uiLocale("en"), "en");
  assert.equal(uiLocale("EN"), "en");
  assert.equal(uiLocale("fr"), "de");
  assert.equal(uiLocale("__proto__"), "de");
  assert.equal(uiLocale(null), "de");
  assert.equal(m.tasks({}, { locale: uiLocale("fr") }), "Aufgaben");
  assert.equal(m.reports_count({ count: 3 }, { locale: "de" }), "3 Unterstellte");
  for (const rtl of ["ar", "he", "fa", "ur"]) assert.equal(textDirection(rtl), "rtl", rtl);
  for (const ltr of ["de", "en", "fr"]) assert.equal(textDirection(ltr), "ltr", ltr);
});
