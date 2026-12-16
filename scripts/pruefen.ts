// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Ein Befehl für alle Prüfungen (Issue #56). Die CI (.github/workflows/pruefen.yml) ruft genau
// dieses Skript auf; wer lokal `bun scripts/pruefen.ts` startet, weiß also vorher, ob die CI grün wird.
//
// Aufruf (im Projektstamm):
//   bun scripts/pruefen.ts                 alles
//   bun scripts/pruefen.ts --teil=kern     nur Rust, Erzeugtes, Functions, Skript-Tests
//   bun scripts/pruefen.ts --teil=anwendung  nur die Next.js-App (Typen, Tests, Bauen)
//   bun scripts/pruefen.ts --schnell       ohne die langsamen Bauten mit Rust 1.83 und WebAssembly
//
// Voraussetzungen für den vollen Lauf: Rust 1.83 (`rustup toolchain install 1.83`), das Ziel
// wasm32 und `wasm-bindgen-cli` 0.2.130 (siehe CONTRIBUTING.md, „Entwickeln und Testen“).

import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const stamm = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export type Teil = "kern" | "anwendung";

export interface Schritt {
  name: string;
  teil: Teil;
  /** Langsamer Schritt, den `--schnell` auslässt. */
  langsam?: boolean;
  /** Ordner relativ zum Projektstamm. */
  ordner?: string;
  /** Befehle nacheinander; jeder als Liste (kein Shell, keine Platzhalter-Probleme). */
  befehle: string[][];
  /** Danach muss `git diff --exit-code` für diese Pfade leer sein (erzeugte Dateien aktuell). */
  unveraendert?: string[];
  /** Ausgabe des (einzigen) Befehls in diese Datei schreiben. */
  ausgabeNach?: string;
}

/** Alle Prüfungen in der Reihenfolge der CI. */
export const SCHRITTE: Schritt[] = [
  { name: "Rust-Kern testen", teil: "kern", befehle: [["cargo", "test", "--locked"]] },
  { name: "Rust statisch prüfen (clippy)", teil: "kern", befehle: [["cargo", "clippy", "--locked", "--all-targets", "--", "-D", "warnings"]] },
  { name: "Rust-Formatierung prüfen", teil: "kern", befehle: [["cargo", "fmt", "--check"]] },
  { name: "Testdaten sind aktuell", teil: "kern", befehle: [["bun", "scripts/testdaten_erzeugen.ts"]], unveraendert: ["scripts/testdaten/"] },
  {
    name: "Fehlercodes für die App sind aktuell",
    teil: "kern",
    befehle: [["cargo", "run", "-q", "--locked", "-p", "rooted-kern", "--example", "fehlercodes"]],
    ausgabeNach: "anwendung/src/lib/fehlercodes.json",
    unveraendert: ["anwendung/src/lib/fehlercodes.json"],
  },
  {
    name: "Zeilenrechte für das Upload-Skript sind aktuell",
    teil: "kern",
    befehle: [["cargo", "run", "-q", "--locked", "-p", "rooted-kern", "--example", "zeilenrechte"]],
    ausgabeNach: "scripts/zeilenrechte.json",
    unveraendert: ["scripts/zeilenrechte.json"],
  },
  ...["aenderungen", "aufraeumen"].flatMap((f): Schritt[] => [
    { name: `Function „${f}“ packen`, teil: "kern", langsam: true, befehle: [["bun", "scripts/function_packen.ts", f]] },
    // Appwrite bietet für Functions nur die Laufzeit rust-1.83 an; gebaut wird im gepackten Ordner.
    { name: `Function „${f}“ mit Rust 1.83 bauen (wie Appwrite)`, teil: "kern", langsam: true, ordner: `dist/funktionen/${f}`, befehle: [["cargo", "+1.83", "build", "--locked"]] },
  ]),
  {
    name: "Kern als WebAssembly ist aktuell (Rust 1.83, wasm-bindgen 0.2.130)",
    teil: "kern",
    langsam: true,
    befehle: [["bun", "scripts/kern_wasm_bauen.ts"]],
    unveraendert: ["anwendung/src/lib/kern-wasm", "anwendung/public/kern"],
  },
  { name: "Schema, Testdaten und Projektregeln prüfen", teil: "kern", befehle: [["bun", "test", "scripts/tests/"]] },
  { name: "FES-Beispieldaten sind aktuell", teil: "kern", befehle: [["bun", "scripts/testdaten_fes.ts"]], unveraendert: ["scripts/testdaten/"] },
  { name: "Pakete exakt nach Lock-Datei installieren", teil: "anwendung", ordner: "anwendung", befehle: [["bun", "install", "--frozen-lockfile"]] },
  { name: "Typen prüfen (App, App-Tests und Hilfsskripte)", teil: "anwendung", ordner: "anwendung", befehle: [["bun", "run", "typen"]] },
  { name: "App-Tests", teil: "anwendung", ordner: "anwendung", befehle: [["bun", "test", "tests/"]] },
  { name: "App bauen (wie Appwrite Sites)", teil: "anwendung", ordner: "anwendung", befehle: [["bun", "--bun", "run", "build"]] },
];

/** Liest die Aufrufargumente; Unbekanntes führt zu einem Fehler statt stiller Annahme. */
export function leseArgumente(argumente: string[]): { teile: Teil[]; schnell: boolean } {
  let teile: Teil[] = ["kern", "anwendung"];
  let schnell = false;
  for (const a of argumente) {
    if (a === "--schnell") schnell = true;
    else if (a === "--teil=kern" || a === "--teil=anwendung") teile = [a.slice(7) as Teil];
    else throw new Error(`Unbekanntes Argument: ${a} (erlaubt: --teil=kern, --teil=anwendung, --schnell)`);
  }
  return { teile, schnell };
}

/** Wählt die Schritte für einen Aufruf aus. */
export function auswahl(teile: Teil[], schnell: boolean): Schritt[] {
  return SCHRITTE.filter((s) => teile.includes(s.teil) && !(schnell && s.langsam));
}

function fuehreAus(s: Schritt): boolean {
  const cwd = resolve(stamm, s.ordner ?? ".");
  for (const [programm, ...rest] of s.befehle) {
    const r = spawnSync(programm!, rest, {
      cwd,
      stdio: s.ausgabeNach ? ["inherit", "pipe", "inherit"] : "inherit",
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    });
    if (r.status !== 0) return false;
    if (s.ausgabeNach) writeFileSync(resolve(stamm, s.ausgabeNach), r.stdout);
  }
  if (s.unveraendert) {
    const d = spawnSync("git", ["diff", "--exit-code", "--", ...s.unveraendert], { cwd: stamm, stdio: "inherit" });
    if (d.status !== 0) {
      console.error("→ Erzeugte Dateien weichen ab: Ergebnis prüfen und einchecken.");
      return false;
    }
  }
  return true;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { teile, schnell } = leseArgumente(process.argv.slice(2));
  const schritte = auswahl(teile, schnell);
  const fehler: string[] = [];
  for (const [i, s] of schritte.entries()) {
    console.log(`\n▶ [${i + 1}/${schritte.length}] ${s.name}`);
    if (!fuehreAus(s)) fehler.push(s.name);
  }
  if (schnell) console.log("\nHinweis: --schnell hat die Bauten mit Rust 1.83 und WebAssembly ausgelassen; die CI prüft sie.");
  if (fehler.length) {
    console.error(`\n✗ ${fehler.length} Schritt(e) fehlgeschlagen:\n  - ${fehler.join("\n  - ")}`);
    process.exit(1);
  }
  console.log(`\n✓ Alle ${schritte.length} Prüfungen bestanden.`);
}
