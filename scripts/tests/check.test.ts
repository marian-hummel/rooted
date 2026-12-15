// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks the step selection of the check command (scripts/check.ts) and that the CI really uses it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readArgs, selectSteps, STEPS } from "../check.ts";

test("check: without arguments everything", () => {
  assert.deepEqual(readArgs([]), { parts: ["core", "app"], fast: false });
  assert.equal(selectSteps(["core", "app"], false).length, STEPS.length);
});

test("check: --fast only leaves out slow steps", () => {
  const fast = selectSteps(["core", "app"], true);
  assert.ok(fast.every((s) => !s.slow));
  assert.ok(fast.some((s) => s.name.startsWith("Test the Rust core")));
  assert.ok(fast.length < STEPS.length);
});

test("check: --part separates core and app", () => {
  assert.ok(selectSteps(["app"], false).every((s) => s.folder === "app"));
  assert.ok(selectSteps(["core"], false).every((s) => s.part === "core"));
});

test("check: unknown arguments are rejected", () => {
  assert.throws(() => readArgs(["--part=all"]));
  assert.throws(() => readArgs(["--fas"]));
  // The old German options are unknown now.
  assert.throws(() => readArgs(["--schnell"]));
});

test("check: the CI calls the same command (local = CI)", () => {
  const ci = readFileSync(new URL("../../.github/workflows/check.yml", import.meta.url), "utf8");
  assert.match(ci, /bun scripts\/check\.ts --part=core/);
  assert.match(ci, /bun scripts\/check\.ts --part=app/);
});
