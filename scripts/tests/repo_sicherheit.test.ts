// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft das Projekt selbst auf die Regeln aus CLAUDE.md, die sich automatisch
// prüfen lassen: keine Geheimnisse im Projekt, keine Nachladungen von fremden
// Servern, Lizenzhinweis in jeder Quelldatei, interne Berichte nicht versioniert.
//   bun test scripts/tests/

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

// Alle Dateien, die Git kennt (eingecheckt ODER neu und nicht ignoriert) –
// so greift der Test schon vor dem ersten Commit.
const dateien = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
  cwd: wurzel,
  encoding: "utf8",
})
  .split("\n")
  .filter(Boolean)
  .filter((d) => existsSync(resolve(wurzel, d)));

const BINAER = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".woff", ".woff2", ".ttf", ".otf", ".ico", ".pdf"]);
const textDateien = dateien.filter((d) => !BINAER.has(extname(d).toLowerCase()));
const lies = (d: string) => readFileSync(resolve(wurzel, d), "utf8");

// Dieser Test selbst enthält die Suchmuster und darf sich nicht selbst melden.
const AUSNAHMEN = new Set(["scripts/tests/repo_sicherheit.test.ts"]);
const zuPruefen = textDateien.filter((d) => !AUSNAHMEN.has(d));

test("Projektdateien sind vorhanden und werden erkannt", () => {
  assert.ok(dateien.length > 5);
  assert.ok(dateien.includes("README.md"));
});

test("keine .env-Datei, Schlüssel- oder Zertifikatsdatei im Projekt", () => {
  for (const d of dateien) {
    const name = d.split("/").pop() ?? "";
    assert.ok(!(name === ".env" || (name.startsWith(".env.") && name !== ".env.example")), `Verbotene Datei: ${d}`);
    assert.ok(!/\.(pem|key|p12|pfx|keystore)$/i.test(name), `Schlüsseldatei: ${d}`);
  }
});

test(".gitignore schützt Zugangsdaten und interne Berichte", () => {
  const gi = lies(".gitignore");
  for (const muss of [".env", "docs/pruefbericht.md", "docs/sicherheitsbericht.md", "docs/steckbrief.md", "node_modules/", "target/"]) {
    assert.ok(gi.split("\n").some((z) => z.trim() === muss), `.gitignore fehlt: ${muss}`);
  }
});

test("keine Zugangsdaten oder Schlüssel im Quelltext", () => {
  const muster: [RegExp, string][] = [
    [/standard_[a-f0-9]{64,}/i, "Appwrite-API-Schlüssel"],
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "privater Schlüssel"],
    [/\bAKIA[0-9A-Z]{16}\b/, "AWS-Zugangsschlüssel"],
    [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, "GitHub-Token"],
    [/\bsk-[A-Za-z0-9_-]{20,}\b/, "API-Schlüssel (sk-…)"],
    [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, "Slack-Token"],
    [/(passwort|password|secret|api_?key|schluessel)\s*[:=]\s*["'][^"'\s]{12,}["']/i, "Zuweisung eines Geheimnisses"],
  ];
  for (const d of zuPruefen) {
    const inhalt = lies(d);
    for (const [re, was] of muster) assert.ok(!re.test(inhalt), `${d}: sieht nach ${was} aus`);
  }
});

test(".env.example enthält nur Platzhalter", () => {
  const inhalt = lies(".env.example");
  for (const zeile of inhalt.split("\n")) {
    const m = /^([A-Z_]*(SCHLUESSEL|SECRET|TOKEN|PASSWORT|PASSWORD)[A-Z_]*)=(.*)$/.exec(zeile);
    if (m) assert.match(m[3], /^(platzhalter|<.*>|)$/i, `${m[1]} muss ein Platzhalter sein`);
  }
  // Standard muss die Testumgebung sein.
  assert.match(inhalt, /^UMGEBUNG=test$/m);
  assert.match(inhalt, /^APPWRITE_PROJEKT_ID=.*-test$/m);
});

test("nichts von fremden Servern nachladen (Schriften, Skripte, Statistik)", () => {
  const verboten = [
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
  const nurCode = zuPruefen.filter((d) => /\.(html|css|js|mjs|ts|tsx|jsx|astro|rs|json|toml|yml|yaml)$/.test(d));
  for (const d of nurCode) {
    const inhalt = lies(d);
    for (const re of verboten) assert.ok(!re.test(inhalt), `${d}: lädt von fremdem Server (${re})`);
  }
});

test("Nur TypeScript: keine JavaScript-Quelldateien (Vorgabe vom 14.12.2026)", () => {
  // Einzige Ausnahme: das von wasm-bindgen erzeugte Bindeglied zum Rust-Kern (mit kern.d.ts daneben).
  const erzeugt = new Set(["anwendung/src/lib/kern-wasm/kern.js"]);
  for (const d of dateien) {
    assert.ok(!/\.(js|mjs|cjs|jsx)$/.test(d) || erzeugt.has(d), `${d}: bitte als .ts/.tsx schreiben`);
  }
});

test("Lizenzhinweis steht in jeder Quelldatei", () => {
  const quell = zuPruefen.filter((d) => /\.(rs|mjs|js|ts|tsx|jsx|astro|css)$/.test(d));
  assert.ok(quell.length > 0);
  for (const d of quell) {
    const kopf = lies(d).split("\n").slice(0, 6).join("\n");
    assert.match(kopf, /SPDX-License-Identifier: EUPL-1\.2/, `${d}: Lizenzhinweis fehlt`);
  }
});

test("Rust: keine unsicheren Abkürzungen im Kern", () => {
  // Im Kern läuft die Rechteprüfung. Dort soll es keinen unsicheren Code und
  // keine Programmabstürze durch unwrap() im Produktivcode geben.
  const kern = zuPruefen.filter((d) => /^kern\/src\/.*\.rs$/.test(d));
  assert.ok(kern.length > 0);
  for (const d of kern) {
    const code = lies(d).split("#[cfg(test)]")[0]; // Testcode ausnehmen
    assert.ok(!/\bunsafe\b/.test(code.replace(/\/\/.*$/gm, "")), `${d}: unsafe`);
    assert.ok(!/\.unwrap\(\)/.test(code.replace(/\/\/.*$/gm, "")), `${d}: unwrap() im Produktivcode`);
    assert.ok(!/\bpanic!\(/.test(code), `${d}: panic!`);
  }
});

test("Rust: Bibliotheken sind exakt festgelegt (=Version) und erlaubt", () => {
  // Bewusst kurz – neue nur nach Zustimmung. openruntimes und appwrite: Zustimmung am
  // 14.12.2026 (Issue #9); tokio bringt das Appwrite-SDK ohnehin mit, die Function nutzt es
  // nur, um das SDK auszuführen. wasm-bindgen: Zustimmung am 14.12.2026 (Issue #12).
  const erlaubt = new Set(["serde", "serde_json", "openruntimes", "appwrite", "tokio", "wasm-bindgen"]);
  for (const d of zuPruefen.filter((x) => x.endsWith("Cargo.toml"))) {
    const abschnitt = lies(d).split(/^\[dependencies\]/m)[1]?.split(/^\[/m)[0];
    if (!abschnitt) continue;
    for (const zeile of abschnitt.split("\n").filter((z) => /^[a-z_-]+\s*=/.test(z))) {
      const name = zeile.split("=")[0].trim();
      // Eigene Pakete im selben Projekt (Pfadangabe) sind keine fremden Bibliotheken.
      if (name.startsWith("rooted-") && /path\s*=\s*"\.\.\//.test(zeile)) continue;
      assert.ok(erlaubt.has(name), `${d}: Bibliothek ${name} ist nicht freigegeben`);
      assert.match(zeile, /"=\d+\.\d+\.\d+"/, `${d}: ${name} nicht exakt festgelegt`);
    }
  }
  assert.ok(dateien.includes("Cargo.lock"), "Cargo.lock muss eingecheckt sein");
});

test("Test/Live-Trennung: Standard ist immer das Testprojekt", () => {
  for (const d of zuPruefen) {
    // Keine fest eingebauten Projekt-IDs von Appwrite Cloud (20 Hex-Zeichen).
    assert.ok(!/projects?[/=:]\s*["']?[a-f0-9]{20}\b/i.test(lies(d)), `${d}: fest eingebaute Projekt-ID`);
  }
});

test("Pakete: nur freigegebene Bibliotheken, exakte Versionen, bun.lock eingecheckt", () => {
  // Bewusst kurz – neue nur nach Zustimmung. TypeScript und die Typbeschreibungen (@types/…):
  // Zustimmung am 14.12.2026; sie werden nur beim Entwickeln gebraucht, nicht im Betrieb.
  const erlaubt = new Set(["next", "react", "react-dom", "typescript", "@types/react", "@types/react-dom", "@types/node"]);
  for (const d of zuPruefen.filter((x) => x.endsWith("package.json"))) {
    const p = JSON.parse(lies(d));
    for (const abschnitt of ["dependencies", "devDependencies", "optionalDependencies"]) {
      for (const [name, version] of Object.entries(p[abschnitt] ?? {})) {
        assert.ok(erlaubt.has(name), `${d}: Bibliothek ${name} ist nicht freigegeben`);
        assert.match(String(version), /^\d+\.\d+\.\d+$/, `${d}: ${name} nicht exakt festgelegt (${version})`);
      }
    }
    for (const [name, version] of Object.entries(p.overrides ?? {})) {
      assert.match(String(version), /^\d+\.\d+\.\d+$/, `${d}: Override ${name} nicht exakt`);
    }
    // Laufzeit ist Bun: genau eine Lock-Datei (bun.lock), damit Appwrite exakt dieselben Versionen baut.
    assert.ok(dateien.includes(d.replace("package.json", "bun.lock")), `${d}: bun.lock fehlt`);
    assert.ok(!dateien.includes(d.replace("package.json", "package-lock.json")), `${d}: package-lock.json zusätzlich zu bun.lock`);
    assert.equal(p.license, "EUPL-1.2");
  }
});

test("Anwendung: keine gefährlichen Konstrukte im Code", () => {
  const code = zuPruefen.filter((d) => /^anwendung\/src\/.*\.(js|mjs|ts|tsx)$/.test(d));
  assert.ok(code.length > 0);
  const verboten: [RegExp, string][] = [
    [/dangerouslySetInnerHTML/, "ungefiltertes HTML"],
    [/\beval\s*\(/, "eval"],
    [/new Function\s*\(/, "new Function"],
    [/\binnerHTML\b/, "innerHTML"],
    [/document\.write/, "document.write"],
    [/child_process/, "Programme starten"],
    [/console\.(log|error|warn)\([^)]*(schluessel|SCHLUESSEL|key|KEY)/, "Schlüssel in Logs"],
  ];
  for (const d of code) {
    const text = lies(d).replace(/\/\/.*$/gm, "");
    for (const [re, was] of verboten) assert.ok(!re.test(text), `${d}: ${was}`);
  }
});

test("Anwendung: Sicherheitskopfzeilen und keine Technik-Verrat sind eingestellt", () => {
  // Die festen Header stehen in src/lib/sicherheit.ts (dort auch mit eigenem Test), die CSP mit
  // Nonce setzt src/proxy.ts (Issue #61). next.config.ts muss beides einbinden.
  const cfg = lies("anwendung/next.config.ts");
  for (const k of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security",
    "festeHeader(", "poweredByHeader: false"]) {
    assert.ok(cfg.includes(k), `next.config.ts: ${k} fehlt`);
  }
  // Appwrite Sites startet den Server ohne `src/`: Ein lokaler Import in next.config.ts lässt ihn
  // abstürzen (502, 15.12.2026). Nur Pakete importieren.
  assert.ok(!/from\s+["']\.{1,2}\//.test(cfg), "next.config.ts darf keine lokalen Dateien importieren");
  const sich = lies("anwendung/src/lib/sicherheit.ts");
  for (const k of ["frame-ancestors 'none'", "object-src 'none'", "connect-src 'self'"]) {
    assert.ok(sich.includes(k), `src/lib/sicherheit.ts: ${k} fehlt`);
  }
  assert.ok(!/script-src[^"`]*'unsafe-inline'/.test(sich), "CSP: Skripte dürfen nicht inline erlaubt sein");
  const proxy = lies("anwendung/src/proxy.ts");
  assert.ok(proxy.includes("baueCsp(") && proxy.includes("Content-Security-Policy"), "src/proxy.ts setzt keine CSP");
});

test("Anwendung: ohne Konfiguration ist die Testumgebung der Standard (Quelltext-Prüfung)", () => {
  const k = lies("anwendung/src/lib/konfig.ts");
  assert.match(k, /UMGEBUNG \|\| "test"/);
  assert.match(k, /ROOTED_LIVE_BESTAETIGT !== "ja"/);
});
