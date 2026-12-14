// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft die README-Grafiken: Sie sind vorhanden, gültiges SVG mit Titel und Beschreibung
// (Barrierefreiheit), laden nichts von außen, und die README verweist nur auf vorhandene Dateien.
// Ob die Zahlen aktuell sind, prüft bewusst nicht dieser Test (die Heatmap ändert sich mit
// jedem Commit), sondern der tägliche Lauf in .github/workflows/widgets.yml.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const lies = (d: string) => readFileSync(resolve(wurzel, d), "utf8");
const NAMEN = ["teststand", "testanteil", "commits", "fortschritt"];

test("alle README-Grafiken sind da und gültig", () => {
  for (const n of NAMEN) {
    const d = `docs/widgets/${n}.svg`;
    assert.ok(existsSync(resolve(wurzel, d)), `${d} fehlt (bun scripts/readme_widgets.ts)`);
    const svg = lies(d);
    assert.match(svg, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${d}: kein SVG`);
    assert.match(svg, /<title id="t">[^<]+<\/title>/, `${d}: Titel fehlt`);
    assert.match(svg, /<desc id="d">[^<]+<\/desc>/, `${d}: Beschreibung fehlt`);
    assert.match(svg, /prefers-reduced-motion/, `${d}: Bewegung nicht abschaltbar`);
  }
});

test("die Grafiken laden nichts von außen und enthalten kein Skript", () => {
  for (const n of NAMEN) {
    const svg = lies(`docs/widgets/${n}.svg`).replace('xmlns="http://www.w3.org/2000/svg"', "");
    assert.ok(!/https?:\/\//.test(svg), `${n}.svg: Verweis nach außen`);
    assert.ok(!/<script|<image|<foreignObject|@import|url\(/i.test(svg), `${n}.svg: unerlaubtes Element`);
  }
});

test("die README bindet jede Grafik ein, mit Alternativtext", () => {
  const readme = lies("README.md");
  for (const n of NAMEN) {
    assert.match(readme, new RegExp(`<img src="docs/widgets/${n}\\.svg" alt="[^"]+"`), `README bindet ${n}.svg nicht (mit alt) ein`);
  }
});
