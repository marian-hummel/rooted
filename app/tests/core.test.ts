// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Tests the Rust core as WebAssembly in JavaScript: the same rules as in Rust.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadCoreFromBytes } from "../src/lib/core";
import { errorText } from "../src/lib/error-messages";
import { PRESETS } from "../src/lib/settings";

const core = loadCoreFromBytes(readFileSync(new URL("../public/core/core_bg.wasm", import.meta.url)));

/** The answer was not an error (otherwise the test fails here). */
function withoutError<T extends object>(r: T): Exclude<T, { error: unknown }> {
  assert.ok(!("error" in r), JSON.stringify(r));
  return r as Exclude<T, { error: unknown }>;
}

/** The answer was an error. */
function onlyError<T extends object>(r: T): Extract<T, { error: unknown }> {
  assert.ok("error" in r, JSON.stringify(r));
  return r as Extract<T, { error: unknown }>;
}

const POSITIONS = [{ id: "gf" }, { id: "sl", led_by: "gf" }, { id: "lk", led_by: "sl" }];

test("the core reports its version", () => {
  assert.match(core.version(), /^\d+\.\d+\.\d+$/);
});

test("a cycle is rejected and translated in plain words", () => {
  const r = withoutError(core.apply(POSITIONS, [{ type: "move_position", id: "gf", new_leader: "lk" }], ["owner"]));
  assert.equal(r.results[0].ok, false);
  assert.equal(r.results[0].reason?.code, "cycle");
  assert.match(errorText(r.results[0].reason), /selbst leiten/);
  assert.deepEqual(r.positions.map((s) => s.led_by ?? null), [null, "gf", "sl"], "the tree stays unchanged");
});

test("removing: positions below move up", () => {
  const r = withoutError(core.apply(POSITIONS, [{ type: "remove_position", id: "sl" }], ["edit_structure"]));
  assert.equal(r.results[0].ok, true);
  assert.equal(r.positions.find((s) => s.id === "lk")?.led_by, "gf");
});

test("permissions for buttons", () => {
  assert.equal(withoutError(core.can(["edit_structure"], "create_position")).allowed, true);
  assert.equal(withoutError(core.can([], "create_position")).reason?.code, "permission_missing");
  assert.equal(withoutError(core.can(["owner"], "create_position", "synced")).reason?.code, "locked_by_sync");
});

test("broken input gives a code instead of a crash", () => {
  assert.equal(onlyError(core.apply(POSITIONS, [{ type: "delete_everything" }], [])).error.code, "invalid_request");
  assert.equal(onlyError(core.can([], "fly")).error.code, "invalid_request");
});

test("all color presets of the app pass the contrast check in the core", () => {
  for (const [name, preset] of Object.entries(PRESETS)) {
    assert.deepEqual(core.checkColors(preset), [], name);
  }
  assert.equal(core.checkColors({ text: "#eeeeee", background: "#ffffff", accent: "#2563eb" })[0].code, "contrast_too_low");
});

test("changing the appearance: only with the matching permission", () => {
  assert.equal(withoutError(core.can(["edit_appearance"], "edit_appearance")).allowed, true);
  assert.equal(withoutError(core.can(["owner"], "edit_appearance")).allowed, true);
  assert.equal(withoutError(core.can(["edit_structure"], "edit_appearance")).allowed, false);
});
