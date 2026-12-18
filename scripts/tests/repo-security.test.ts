// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks the project itself against the rules from CLAUDE.md that can be checked
// automatically: no secrets in the project, nothing loaded from foreign servers,
// a license header in every source file, internal reports not under version control.
//   bun test scripts/tests/

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

// All files that Git knows (checked in OR new and not ignored) –
// so the test works even before the first commit.
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
  cwd: root,
  encoding: "utf8",
})
  .split("\n")
  .filter(Boolean)
  .filter((f) => existsSync(resolve(root, f)));

const BINARY = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".woff", ".woff2", ".ttf", ".otf", ".ico", ".pdf", ".wasm"]);
const textFiles = files.filter((f) => !BINARY.has(extname(f).toLowerCase()));
const read = (f: string) => readFileSync(resolve(root, f), "utf8");

// This test itself contains the search patterns and must not report itself.
const EXCEPTIONS = new Set(["scripts/tests/repo-security.test.ts"]);
const toCheck = textFiles.filter((f) => !EXCEPTIONS.has(f));
// The inlang project loads its file-format plugin from a CDN. Only the translation tools (the
// editor "Fink" and the compiler) load it, never the app in the browser (decision 0011).
const INLANG_PLUGIN = { file: "project.inlang/settings.json", url: "https://cdn.jsdelivr.net/npm/@inlang/plugin-message-format@" };

/** The license header of every source file (conventions.md, section 5). */
const LICENSE_HEADER = [
  "rooted – org chart for Christian organizations",
  "SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)",
];

test("project files exist and are found", () => {
  assert.ok(files.length > 5);
  assert.ok(files.includes("README.md"));
});

test("no .env file, key file or certificate file in the project", () => {
  for (const f of files) {
    const name = f.split("/").pop() ?? "";
    assert.ok(!(name === ".env" || (name.startsWith(".env.") && name !== ".env.example")), `Forbidden file: ${f}`);
    assert.ok(!/\.(pem|key|p12|pfx|keystore)$/i.test(name), `Key file: ${f}`);
  }
});

test(".gitignore protects credentials and internal reports", () => {
  const gitignore = read(".gitignore");
  for (const required of [".env", "docs/review-report.md", "docs/security-report.md", "docs/project-brief.md", "node_modules/", "target/"]) {
    assert.ok(gitignore.split("\n").some((line) => line.trim() === required), `.gitignore is missing: ${required}`);
  }
});

test("no credentials or keys in the source code", () => {
  const patterns: [RegExp, string][] = [
    [/standard_[a-f0-9]{64,}/i, "Appwrite API key"],
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"],
    [/\bAKIA[0-9A-Z]{16}\b/, "AWS access key"],
    [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, "GitHub token"],
    [/\bsk-[A-Za-z0-9_-]{20,}\b/, "API key (sk-…)"],
    [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, "Slack token"],
    [/(passwort|password|secret|api_?key|schluessel)\s*[:=]\s*["'][^"'\s]{12,}["']/i, "a secret being assigned"],
  ];
  for (const f of toCheck) {
    const content = read(f);
    for (const [re, what] of patterns) assert.ok(!re.test(content), `${f}: looks like a ${what}`);
  }
});

test(".env.example only contains placeholders and uses the test environment by default", () => {
  const content = read(".env.example");
  for (const line of content.split("\n")) {
    const m = /^([A-Z_]*(KEY|SECRET|TOKEN|PASSWORD|SCHLUESSEL|PASSWORT)[A-Z_]*)=(.*)$/.exec(line);
    if (m) assert.match(m[3] ?? "", /^(placeholder|<.*>|)$/i, `${m[1]} must be a placeholder`);
  }
  // The default must be the test environment.
  assert.match(content, /^ROOTED_ENVIRONMENT=test$/m);
  assert.match(content, /^APPWRITE_PROJECT_ID=.*-test$/m);
  assert.match(content, /^APPWRITE_API_KEY=placeholder$/m);
  // Live mode is never switched on in the example.
  assert.doesNotMatch(content, /^ROOTED_ENVIRONMENT=live/m);
  assert.doesNotMatch(content, /^ROOTED_LIVE_CONFIRMED=yes/m);
});

test("nothing is loaded from foreign servers (fonts, scripts, statistics)", () => {
  const forbidden = [
    /fonts\.googleapis\.com/i,
    /fonts\.gstatic\.com/i,
    /cdn\.jsdelivr\.net/i,
    /cdnjs\.cloudflare\.com/i,
    /unpkg\.com/i,
    /googletagmanager\.com/i,
    /google-analytics\.com/i,
    /connect\.facebook\.net/i,
    /use\.typekit\.net/i,
    /use\.fontawesome\.com/i,
  ];
  const codeOnly = toCheck.filter((f) => /\.(html|css|js|mjs|ts|tsx|jsx|astro|rs|json|toml|yml|yaml)$/.test(f));
  for (const f of codeOnly) {
    const content = f === INLANG_PLUGIN.file ? read(f).replaceAll(INLANG_PLUGIN.url, "") : read(f);
    for (const re of forbidden) assert.ok(!re.test(content), `${f}: loads from a foreign server (${re})`);
  }
});

test("TypeScript only: no JavaScript source files (decision of 14 Dec 2026)", () => {
  // Only exception: the glue code to the Rust core made by wasm-bindgen (with core.d.ts next to it).
  const generated = new Set(["app/src/lib/core-wasm/core.js"]);
  for (const f of files) {
    assert.ok(!/\.(js|mjs|cjs|jsx)$/.test(f) || generated.has(f), `${f}: please write it as .ts/.tsx`);
  }
});

test("every source file has the license header", () => {
  const sources = toCheck.filter((f) => /\.(rs|mjs|js|ts|tsx|jsx|astro|css)$/.test(f));
  assert.ok(sources.length > 0);
  for (const f of sources) {
    const head = read(f).split("\n").slice(0, 6).join("\n");
    for (const line of LICENSE_HEADER) assert.ok(head.includes(line), `${f}: license header missing or old ("${line}")`);
  }
  // Workflows and Cargo files use "#" comments; they need at least the SPDX line.
  for (const f of toCheck.filter((x) => /\.(ya?ml|toml)$/.test(x) && x !== "Cargo.lock")) {
    if (!/^\.github\/workflows\//.test(f)) continue;
    const head = read(f).split("\n").slice(0, 6).join("\n");
    for (const line of LICENSE_HEADER) assert.ok(head.includes(`# ${line}`), `${f}: license header missing or old`);
  }
});

test("Rust: no unsafe shortcuts in the core", () => {
  // The permission check runs in the core. There must be no unsafe code and
  // no program crashes caused by unwrap() in production code.
  const core = toCheck.filter((f) => /^core\/src\/.*\.rs$/.test(f));
  assert.ok(core.length > 0);
  for (const f of core) {
    const code = read(f).split("#[cfg(test)]")[0] ?? ""; // leave out test code
    assert.ok(!/\bunsafe\b/.test(code.replace(/\/\/.*$/gm, "")), `${f}: unsafe`);
    assert.ok(!/\.unwrap\(\)/.test(code.replace(/\/\/.*$/gm, "")), `${f}: unwrap() in production code`);
    assert.ok(!/\bpanic!\(/.test(code), `${f}: panic!`);
  }
});

test("Rust: libraries have exact versions (=version) and are approved", () => {
  // Kept short on purpose – new ones only after approval. openruntimes and appwrite: approved on
  // 14 Dec 2026 (issue #9); tokio comes with the Appwrite SDK anyway, the Function only uses it
  // to run the SDK. wasm-bindgen: approved on 14 Dec 2026 (issue #12).
  const allowed = new Set(["serde", "serde_json", "openruntimes", "appwrite", "tokio", "wasm-bindgen"]);
  for (const f of toCheck.filter((x) => x.endsWith("Cargo.toml"))) {
    const section = read(f).split(/^\[dependencies\]/m)[1]?.split(/^\[/m)[0];
    if (!section) continue;
    for (const line of section.split("\n").filter((l) => /^[a-z_-]+\s*=/.test(l))) {
      const name = line.split("=")[0]?.trim() ?? "";
      // Own packages in the same project (with a path) are not foreign libraries.
      if (name.startsWith("rooted-") && /path\s*=\s*"\.\.\//.test(line)) continue;
      assert.ok(allowed.has(name), `${f}: library ${name} is not approved`);
      assert.match(line, /"=\d+\.\d+\.\d+"/, `${f}: ${name} has no exact version`);
    }
  }
  assert.ok(files.includes("Cargo.lock"), "Cargo.lock must be checked in");
});

test("test/live separation: the default is always the test project", () => {
  for (const f of toCheck) {
    // No built-in project IDs of Appwrite Cloud (20 hex characters).
    assert.ok(!/projects?[/=:]\s*["']?[a-f0-9]{20}\b/i.test(read(f)), `${f}: built-in project ID`);
  }
});

test("packages: only approved libraries, exact versions, bun.lock checked in", () => {
  // Kept short on purpose – new ones only after approval. TypeScript and the type descriptions
  // (@types/…): approved on 14 Dec 2026; they are only needed for development, not in production.
  // @inlang/paraglide-js: compiles the interface texts, only for development (17 Dec 2026, decision 0011).
  const allowed = new Set(["next", "react", "react-dom", "typescript", "@types/react", "@types/react-dom", "@types/node", "@inlang/paraglide-js"]);
  for (const f of toCheck.filter((x) => x.endsWith("package.json"))) {
    const p = JSON.parse(read(f));
    for (const section of ["dependencies", "devDependencies", "optionalDependencies"]) {
      for (const [name, version] of Object.entries(p[section] ?? {})) {
        assert.ok(allowed.has(name), `${f}: library ${name} is not approved`);
        assert.match(String(version), /^\d+\.\d+\.\d+$/, `${f}: ${name} has no exact version (${version})`);
      }
    }
    for (const [name, version] of Object.entries(p.overrides ?? {})) {
      assert.match(String(version), /^\d+\.\d+\.\d+$/, `${f}: override ${name} is not exact`);
    }
    // The runtime is Bun: exactly one lock file (bun.lock), so that Appwrite builds exactly the same versions.
    assert.ok(files.includes(f.replace("package.json", "bun.lock")), `${f}: bun.lock is missing`);
    assert.ok(!files.includes(f.replace("package.json", "package-lock.json")), `${f}: package-lock.json next to bun.lock`);
    assert.equal(p.license, "EUPL-1.2");
  }
});

test("app: no dangerous constructs in the code", () => {
  const code = toCheck.filter((f) => /^app\/src\/.*\.(js|mjs|ts|tsx)$/.test(f));
  assert.ok(code.length > 0);
  const forbidden: [RegExp, string][] = [
    [/dangerouslySetInnerHTML/, "unfiltered HTML"],
    [/\beval\s*\(/, "eval"],
    [/new Function\s*\(/, "new Function"],
    [/\binnerHTML\b/, "innerHTML"],
    [/document\.write/, "document.write"],
    [/child_process/, "starting programs"],
    [/console\.(log|error|warn)\([^)]*(apiKey|API_KEY|key|KEY)/, "key in logs"],
  ];
  for (const f of code) {
    const text = read(f).replace(/\/\/.*$/gm, "");
    for (const [re, what] of forbidden) assert.ok(!re.test(text), `${f}: ${what}`);
  }
});

test("app: security headers are set and the technology is not given away", () => {
  // The fixed headers are in next.config.ts (with their own test in app/tests/), the CSP with a
  // nonce is set by src/proxy.ts (issue #61).
  const config = read("app/next.config.ts");
  for (const k of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security",
    "fixedHeaders(", "poweredByHeader: false"]) {
    assert.ok(config.includes(k), `next.config.ts: ${k} is missing`);
  }
  // Appwrite Sites starts the server without `src/`: a local import in next.config.ts makes it
  // crash (502, 15 Dec 2026). Import packages only.
  assert.ok(!/from\s+["']\.{1,2}\//.test(config), "next.config.ts must not import local files");
  const security = read("app/src/lib/security.ts");
  for (const k of ["frame-ancestors 'none'", "object-src 'none'", "connect-src 'self'"]) {
    assert.ok(security.includes(k), `src/lib/security.ts: ${k} is missing`);
  }
  assert.ok(!/script-src[^"`]*'unsafe-inline'/.test(security), "CSP: inline scripts must not be allowed");
  const proxy = read("app/src/proxy.ts");
  assert.ok(proxy.includes("buildCsp(") && proxy.includes("Content-Security-Policy"), "src/proxy.ts sets no CSP");
});

test("app: without settings the test environment is the default (source code check)", () => {
  const config = read("app/src/lib/config.ts");
  assert.match(config, /ROOTED_ENVIRONMENT \|\| "test"/);
  assert.match(config, /ROOTED_LIVE_CONFIRMED !== "yes"/);
});
