// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks the README pictures: they exist, are valid SVG with title and description
// (accessibility), load nothing from outside, and the README only links to files that exist.
// On purpose this test does NOT check whether the numbers are current (the heatmap changes with
// every commit); the daily run in .github/workflows/widgets.yml does that.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const NAMES = ["test-status", "test-share", "commits", "progress"];

test("all README pictures exist and are valid", () => {
  for (const n of NAMES) {
    const path = `docs/widgets/${n}.svg`;
    assert.ok(existsSync(resolve(root, path)), `${path} is missing (bun scripts/readme-widgets.ts)`);
    const svg = read(path);
    assert.match(svg, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${path}: not an SVG`);
    assert.match(svg, /<title id="t">[^<]+<\/title>/, `${path}: title is missing`);
    assert.match(svg, /<desc id="d">[^<]+<\/desc>/, `${path}: description is missing`);
    assert.match(svg, /prefers-reduced-motion/, `${path}: motion cannot be turned off`);
  }
});

test("the pictures load nothing from outside and contain no script", () => {
  for (const n of NAMES) {
    const svg = read(`docs/widgets/${n}.svg`).replace('xmlns="http://www.w3.org/2000/svg"', "");
    assert.ok(!/https?:\/\//.test(svg), `${n}.svg: link to outside`);
    assert.ok(!/<script|<image|<foreignObject|@import|url\(/i.test(svg), `${n}.svg: element not allowed`);
  }
});

test("the README shows every picture, with alternative text", () => {
  const readme = read("README.md");
  for (const n of NAMES) {
    assert.match(readme, new RegExp(`<img src="docs/widgets/${n}\\.svg" alt="[^"]+"`), `README does not show ${n}.svg (with alt)`);
  }
});
