// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks the packaging script for Rust Functions (scripts/package-function.ts).

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkName, packageFunction, standaloneCargoToml } from "../package-function.ts";

test("only simple Function names", () => {
  assert.equal(checkName("changes"), "changes");
  for (const bad of ["../core", "a/b", "", "Upper", "x".repeat(50), undefined]) {
    assert.throws(() => checkName(bad), /Invalid/);
  }
});

test("Cargo.toml then points to the core shipped inside", () => {
  const result = standaloneCargoToml('[dependencies]\nrooted-core = { path = "../../core" }\n');
  assert.match(result, /path = "core"/);
  assert.match(result, /^\[workspace\]$/m);
  // Functions without the core (e.g. "cleanup") only get the empty [workspace] section.
  assert.doesNotMatch(standaloneCargoToml("[dependencies]\n"), /path = "core"/);
});

test("a Function without the core is packaged without a core folder", () => {
  const target = mkdtempSync(join(tmpdir(), "rooted-package-"));
  try {
    const folder = packageFunction("cleanup", target);
    assert.ok(existsSync(join(folder, "src", "lib.rs")));
    assert.ok(!existsSync(join(folder, "core")));
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});

test("packaged folder contains Function, core, lock file and license", () => {
  const target = mkdtempSync(join(tmpdir(), "rooted-package-"));
  try {
    const folder = packageFunction("changes", target);
    for (const file of ["Cargo.toml", "Cargo.lock", "LICENSE", "src/lib.rs", "core/Cargo.toml", "core/src/lib.rs"]) {
      assert.ok(existsSync(join(folder, file)), `${file} is missing`);
    }
    assert.ok(!existsSync(join(folder, "core", "tests")), "the core's tests do not belong inside");
    assert.match(readFileSync(join(folder, "Cargo.toml"), "utf8"), /path = "core"/);
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});
