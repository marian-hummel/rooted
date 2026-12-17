// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// One command for all checks (issue #56). The CI (automatic checks on GitHub,
// .github/workflows/check.yml) calls exactly this script. So if you run `bun scripts/check.ts`
// on your computer, you know beforehand whether the CI will pass.
//
// Run it (in the project root):
//   bun scripts/check.ts               everything
//   bun scripts/check.ts --part=core   only Rust, generated files, Functions, script tests
//   bun scripts/check.ts --part=app    only the Next.js app (types, tests, build)
//   bun scripts/check.ts --fast        without the slow builds with Rust 1.83 and WebAssembly
//
// Needed for the full run: Rust 1.83 (`rustup toolchain install 1.83`), the target
// wasm32 and `wasm-bindgen-cli` 0.2.130 (see CONTRIBUTING.md, "Development and testing").

import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export type Part = "core" | "app";

export interface Step {
  name: string;
  part: Part;
  /** A slow step that `--fast` leaves out. */
  slow?: boolean;
  /** Folder relative to the project root. */
  folder?: string;
  /** Commands, one after the other; each as a list (no shell, no quoting problems). */
  commands: string[][];
  /** Afterwards `git diff --exit-code` must be empty for these paths (generated files are current). */
  unchanged?: string[];
  /** Write the output of the (only) command into this file. */
  outputTo?: string;
}

/** All checks, in the order of the CI. */
export const STEPS: Step[] = [
  { name: "Test the Rust core", part: "core", commands: [["cargo", "test", "--locked"]] },
  { name: "Check Rust code (clippy)", part: "core", commands: [["cargo", "clippy", "--locked", "--all-targets", "--", "-D", "warnings"]] },
  { name: "Check Rust formatting", part: "core", commands: [["cargo", "fmt", "--check"]] },
  { name: "Test data is current", part: "core", commands: [["bun", "scripts/create-test-data.ts"]], unchanged: ["scripts/test-data/"] },
  {
    name: "Error codes for the app are current",
    part: "core",
    commands: [["cargo", "run", "-q", "--locked", "-p", "rooted-core", "--example", "error_codes"]],
    outputTo: "app/src/lib/error-codes.json",
    unchanged: ["app/src/lib/error-codes.json"],
  },
  {
    name: "Row permissions for the upload script are current",
    part: "core",
    commands: [["cargo", "run", "-q", "--locked", "-p", "rooted-core", "--example", "row_permissions"]],
    outputTo: "scripts/row-permissions.json",
    unchanged: ["scripts/row-permissions.json"],
  },
  ...["changes", "cleanup"].flatMap((f): Step[] => [
    { name: `Package Function "${f}"`, part: "core", slow: true, commands: [["bun", "scripts/package-function.ts", f]] },
    // Appwrite only offers the runtime rust-1.83 for Functions; we build in the packaged folder.
    { name: `Build Function "${f}" with Rust 1.83 (like Appwrite)`, part: "core", slow: true, folder: `dist/functions/${f}`, commands: [["cargo", "+1.83", "build", "--locked"]] },
  ]),
  {
    name: "Core as WebAssembly is current (Rust 1.83, wasm-bindgen 0.2.130)",
    part: "core",
    slow: true,
    commands: [["bun", "scripts/build-core-wasm.ts"]],
    unchanged: ["app/src/lib/core-wasm", "app/public/core"],
  },
  { name: "Check schema, test data and project rules", part: "core", commands: [["bun", "test", "scripts/tests/"]] },
  { name: "Large sample data is current", part: "core", commands: [["bun", "scripts/create-test-data-large.ts"]], unchanged: ["scripts/test-data/"] },
  { name: "Install packages exactly as in the lock file", part: "app", folder: "app", commands: [["bun", "install", "--frozen-lockfile"]] },
  { name: "Check types (app, app tests and helper scripts)", part: "app", folder: "app", commands: [["bun", "run", "typecheck"]] },
  { name: "App tests", part: "app", folder: "app", commands: [["bun", "test", "tests/"]] },
  { name: "Build the app (like Appwrite Sites)", part: "app", folder: "app", commands: [["bun", "--bun", "run", "build"]] },
];

/** Reads the command line arguments; anything unknown is an error instead of a silent guess. */
export function readArgs(args: string[]): { parts: Part[]; fast: boolean } {
  let parts: Part[] = ["core", "app"];
  let fast = false;
  for (const a of args) {
    if (a === "--fast") fast = true;
    else if (a === "--part=core" || a === "--part=app") parts = [a.slice("--part=".length) as Part];
    else throw new Error(`Unknown argument: ${a} (allowed: --part=core, --part=app, --fast)`);
  }
  return { parts, fast };
}

/** Picks the steps for one run. */
export function selectSteps(parts: Part[], fast: boolean): Step[] {
  return STEPS.filter((s) => parts.includes(s.part) && !(fast && s.slow));
}

function runStep(s: Step): boolean {
  const cwd = resolve(root, s.folder ?? ".");
  for (const [program, ...rest] of s.commands) {
    const r = spawnSync(program!, rest, {
      cwd,
      stdio: s.outputTo ? ["inherit", "pipe", "inherit"] : "inherit",
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    });
    if (r.status !== 0) return false;
    if (s.outputTo) writeFileSync(resolve(root, s.outputTo), r.stdout);
  }
  if (s.unchanged) {
    const d = spawnSync("git", ["diff", "--exit-code", "--", ...s.unchanged], { cwd: root, stdio: "inherit" });
    if (d.status !== 0) {
      console.error("→ Generated files differ: check the result and commit it.");
      return false;
    }
  }
  return true;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { parts, fast } = readArgs(process.argv.slice(2));
  const steps = selectSteps(parts, fast);
  const failed: string[] = [];
  for (const [i, s] of steps.entries()) {
    console.log(`\n▶ [${i + 1}/${steps.length}] ${s.name}`);
    if (!runStep(s)) failed.push(s.name);
  }
  if (fast) console.log("\nNote: --fast left out the builds with Rust 1.83 and WebAssembly; the CI checks them.");
  if (failed.length) {
    console.error(`\n✗ ${failed.length} step(s) failed:\n  - ${failed.join("\n  - ")}`);
    process.exit(1);
  }
  console.log(`\n✓ All ${steps.length} checks passed.`);
}
