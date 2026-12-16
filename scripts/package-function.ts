// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Packages a Rust Function into a self-contained folder that Appwrite can build.
//
// Why? When Appwrite builds a Function, it copies only the Function's own folder. But the
// Function `changes` needs the shared core (`core/`) next to it. So this script puts a copy of
// the core INTO the Function folder and fixes the path – without an extra library, only with Bun.
//
// Run it (in the project root):
//   bun scripts/package-function.ts changes
//   bun scripts/package-function.ts cleanup
// Result: dist/functions/<name>/ (listed in .gitignore). appwrite.config.json names this folder
// as `path`; the Appwrite CLI uploads it with `appwrite push functions`.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Only simple names like "changes" – no path, no "..". */
export function checkName(name: unknown): string {
  if (typeof name !== "string" || !/^[a-z][a-z0-9-]{0,40}$/.test(name)) {
    throw new Error(`Invalid Function name: ${JSON.stringify(name)}`);
  }
  return name;
}

/**
 * Rewrites the Function's Cargo.toml for the self-contained folder:
 * `path = "../../core"` → `path = "core"`, plus an empty `[workspace]` section,
 * so that Cargo does not look for a workspace in a parent folder.
 */
export function standaloneCargoToml(text: string): string {
  const replaced = text.replace(/path\s*=\s*"\.\.\/\.\.\/core"/g, 'path = "core"');
  return /^\[workspace\]/m.test(replaced) ? replaced : `${replaced.trimEnd()}\n\n[workspace]\n`;
}

export function packageFunction(name: string, target: string = join(root, "dist", "functions")): string {
  checkName(name);
  const source = join(root, "functions", name);
  if (!existsSync(join(source, "Cargo.toml"))) throw new Error(`There is no Function ${name}.`);
  const output = join(target, name);
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });

  cpSync(join(source, "src"), join(output, "src"), { recursive: true });
  const toml = readFileSync(join(source, "Cargo.toml"), "utf8");
  writeFileSync(join(output, "Cargo.toml"), standaloneCargoToml(toml));
  // Lock file of the workspace: the same versions, chosen to work with Rust 1.83.
  cpSync(join(root, "Cargo.lock"), join(output, "Cargo.lock"));
  // From the core, only what is needed to build (no tests and examples) – and only if the
  // Function uses it at all (`cleanup` does not need it).
  if (/path\s*=\s*"core"/.test(standaloneCargoToml(toml))) {
    mkdirSync(join(output, "core"));
    cpSync(join(root, "core", "Cargo.toml"), join(output, "core", "Cargo.toml"));
    cpSync(join(root, "core", "src"), join(output, "core", "src"), { recursive: true });
  }
  cpSync(join(root, "LICENSE"), join(output, "LICENSE"));
  return output;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const output = packageFunction(process.argv[2] ?? "changes");
    console.log(`Packaged: ${output}`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
