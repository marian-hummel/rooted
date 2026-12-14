// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Baut den Rust-Kern als WebAssembly für die App.
//
// Warum liegt das Ergebnis im Projekt (eingecheckt)? Appwrite Sites baut die App nur mit Bun –
// dort gibt es kein Rust. Darum wird hier gebaut und das Ergebnis mitgeliefert. Die automatische
// Prüfung baut es neu und schlägt an, wenn es nicht mehr zum Kern passt (wie bei fehlercodes.json).
// Damit das Ergebnis Byte für Byte gleich ist, wird immer mit Rust 1.83 gebaut.
//
// Voraussetzungen (einmalig):
//   rustup toolchain install 1.83 --profile minimal
//   rustup target add wasm32-unknown-unknown --toolchain 1.83
//   cargo install wasm-bindgen-cli --version =0.2.130 --locked
// Aufruf (im Projektstamm):
//   node scripts/kern_wasm_bauen.ts
// Ergebnis:
//   anwendung/src/lib/kern-wasm/kern.js     JavaScript-Anbindung (von wasm-bindgen erzeugt)
//   anwendung/src/lib/kern-wasm/kern.d.ts   Typbeschreibung dazu für TypeScript (ebenfalls erzeugt)
//   anwendung/public/kern/kern_bg.wasm      der Kern selbst (wird vom eigenen Server geladen)

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const stamm = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const WASM_BINDGEN_VERSION = "0.2.130";
export const RUST_VERSION = "1.83";

/** Version aus `wasm-bindgen --version` muss exakt zur Bibliothek im Kern passen. */
export function pruefeWerkzeugVersion(ausgabe: string): void {
  const gefunden = /wasm-bindgen (\d+\.\d+\.\d+)/.exec(ausgabe)?.[1];
  if (gefunden !== WASM_BINDGEN_VERSION) {
    throw new Error(
      `wasm-bindgen ${WASM_BINDGEN_VERSION} nötig, gefunden: ${gefunden ?? "keins"}. ` +
        `Installieren: cargo install wasm-bindgen-cli --version =${WASM_BINDGEN_VERSION} --locked`,
    );
  }
}

/** Rust-Schalter, die lokale Pfade durch feste Namen ersetzen. */
export function rustflags(cargoHome: string, projekt: string): string {
  return [`--remap-path-prefix=${cargoHome}=/cargo`, `--remap-path-prefix=${projekt}=/rooted`].join(" ");
}

/** Lizenzhinweis vor die erzeugte Datei setzen (Projektregel: jede Quelldatei trägt ihn). */
export function mitLizenzhinweis(js: string): string {
  const kopf =
    "// rooted – Organigramm für christliche Einrichtungen\n" +
    "// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)\n" +
    "// ERZEUGT von scripts/kern_wasm_bauen.ts (wasm-bindgen) – nicht von Hand ändern.\n\n";
  return kopf + js;
}

function baue() {
  const lauf = (befehl: string, argumente: string[], env: NodeJS.ProcessEnv = process.env) =>
    execFileSync(befehl, argumente, { cwd: stamm, env, stdio: ["ignore", "pipe", "inherit"] }).toString();
  pruefeWerkzeugVersion(lauf("wasm-bindgen", ["--version"]));
  // Ordnerpfade des eigenen Rechners nicht in die Datei schreiben (gleiches Ergebnis überall,
  // und keine lokalen Pfade in der veröffentlichten Datei).
  const env = { ...process.env, RUSTFLAGS: rustflags(process.env.CARGO_HOME || join(homedir(), ".cargo"), stamm) };
  lauf("cargo", [`+${RUST_VERSION}`, "build", "--locked", "--release", "-p", "rooted-kern-wasm", "--target", "wasm32-unknown-unknown"], env);

  const zwischen = join(stamm, "target", "kern-wasm-js");
  rmSync(zwischen, { recursive: true, force: true });
  lauf("wasm-bindgen", [
    "--target", "web",
    // Ohne festen Pfad zur .wasm-Datei: die App gibt ihn beim Laden an (public/kern/).
    "--omit-default-module-path",
    "--out-name", "kern",
    "--out-dir", zwischen,
    join(stamm, "target", "wasm32-unknown-unknown", "release", "rooted_kern_wasm.wasm"),
  ]);

  const jsZiel = join(stamm, "anwendung", "src", "lib", "kern-wasm");
  const wasmZiel = join(stamm, "anwendung", "public", "kern");
  mkdirSync(jsZiel, { recursive: true });
  mkdirSync(wasmZiel, { recursive: true });
  for (const datei of ["kern.js", "kern.d.ts"]) {
    writeFileSync(join(jsZiel, datei), mitLizenzhinweis(readFileSync(join(zwischen, datei), "utf8")));
  }
  renameSync(join(zwischen, "kern_bg.wasm"), join(wasmZiel, "kern_bg.wasm"));
  console.log("Gebaut: anwendung/src/lib/kern-wasm/kern.js, kern.d.ts und anwendung/public/kern/kern_bg.wasm");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    baue();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
