// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Compiles the interface texts (app/messages/<locale>.json, inlang project project.inlang/) with
// Paraglide JS into app/src/paraglide/ (not committed, decision 0011). Runs before every build,
// check and test (`bun run messages` in app/).
// The inlang tools load their file-format plugin from a CDN. Without network Paraglide only warns
// and writes no texts – so this script checks the result and stops with a clear message.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = resolve(root, "app");
const outdir = resolve(app, "src", "paraglide");

const compile = spawnSync(
  resolve(app, "node_modules", ".bin", "paraglide-js"),
  [
    "compile",
    "--project", resolve(root, "project.inlang"),
    "--outdir", outdir,
    "--strategy", "baseLocale",
    "--output-structure", "locale-modules",
    "--no-emit-git-ignore",
    "--no-emit-prettier-ignore",
    "--no-emit-readme",
    "--is-development", 'process.env.NODE_ENV !== "production"',
  ],
  { cwd: app, stdio: "inherit" },
);
if (compile.status !== 0) {
  console.error("✗ Compiling the interface texts failed (Paraglide JS). Did you run `bun install` in app/?");
  process.exit(1);
}

// Every message of the base language must be in the compiled output.
const settings = JSON.parse(readFileSync(resolve(root, "project.inlang", "settings.json"), "utf8"));
const base = JSON.parse(readFileSync(resolve(app, "messages", `${settings.baseLocale}.json`), "utf8"));
const index = resolve(outdir, "messages", "_index.js");
const compiled = existsSync(index) ? readFileSync(index, "utf8") : "";
const missing = Object.keys(base).filter((key) => key !== "$schema" && !compiled.includes(`export const ${key} `));
if (missing.length > 0) {
  console.error(
    `✗ The compiled interface texts are incomplete (${missing.length} missing, e.g. "${missing[0]}").\n` +
      "  The inlang plugin is loaded from a CDN (project.inlang/settings.json): check the\n" +
      "  network connection and the warnings above, then run `bun run messages` in app/ again.",
  );
  process.exit(1);
}
console.log(`✓ Interface texts compiled: ${Object.keys(base).length - 1} messages, locales ${settings.locales.join(", ")}.`);
