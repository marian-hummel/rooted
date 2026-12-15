// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Packt eine Rust-Function zu einem eigenständigen Ordner, den Appwrite bauen kann.
//
// Warum? Appwrite kopiert beim Bauen nur den Ordner der Function. Die Function
// `aenderungen` braucht aber den gemeinsamen Kern (`kern/`) daneben. Dieses Skript legt
// deshalb eine Kopie des Kerns IN den Function-Ordner und passt den Pfad an – ohne
// Zusatzbibliothek, nur mit Bun.
//
// Aufruf (im Projektstamm):
//   bun scripts/function_packen.ts aenderungen
// Ergebnis: dist/funktionen/aenderungen/ (steht in .gitignore). Diesen Ordner nennt
// appwrite.config.json als `path`; die Appwrite-CLI lädt ihn mit `appwrite push functions`.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const stamm = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Nur einfache Namen wie „aenderungen“ – kein Pfad, kein „..“. */
export function pruefeName(name: unknown): string {
  if (typeof name !== "string" || !/^[a-z][a-z0-9-]{0,40}$/.test(name)) {
    throw new Error(`Ungültiger Function-Name: ${JSON.stringify(name)}`);
  }
  return name;
}

/**
 * Schreibt die Cargo.toml der Function für den eigenständigen Ordner um:
 * `path = "../../kern"` → `path = "kern"`, und ein leerer `[workspace]`-Abschnitt,
 * damit Cargo nicht nach einem übergeordneten Arbeitsbereich sucht.
 */
export function eigenstaendigeCargoToml(text: string): string {
  const ersetzt = text.replace(/path\s*=\s*"\.\.\/\.\.\/kern"/g, 'path = "kern"');
  return /^\[workspace\]/m.test(ersetzt) ? ersetzt : `${ersetzt.trimEnd()}\n\n[workspace]\n`;
}

export function packe(name: string, ziel: string = join(stamm, "dist", "funktionen")): string {
  pruefeName(name);
  const quelle = join(stamm, "funktionen", name);
  if (!existsSync(join(quelle, "Cargo.toml"))) throw new Error(`Function ${name} gibt es nicht.`);
  const ausgabe = join(ziel, name);
  rmSync(ausgabe, { recursive: true, force: true });
  mkdirSync(ausgabe, { recursive: true });

  cpSync(join(quelle, "src"), join(ausgabe, "src"), { recursive: true });
  const toml = readFileSync(join(quelle, "Cargo.toml"), "utf8");
  writeFileSync(join(ausgabe, "Cargo.toml"), eigenstaendigeCargoToml(toml));
  // Lock-Datei des Arbeitsbereichs: dieselben, auf Rust 1.83 abgestimmten Versionen.
  cpSync(join(stamm, "Cargo.lock"), join(ausgabe, "Cargo.lock"));
  // Vom Kern nur, was zum Bauen nötig ist (keine Tests und Beispiele) – und nur, wenn die
  // Function ihn überhaupt nutzt (`aufraeumen` braucht ihn nicht).
  if (/path\s*=\s*"kern"/.test(eigenstaendigeCargoToml(toml))) {
    mkdirSync(join(ausgabe, "kern"));
    cpSync(join(stamm, "kern", "Cargo.toml"), join(ausgabe, "kern", "Cargo.toml"));
    cpSync(join(stamm, "kern", "src"), join(ausgabe, "kern", "src"), { recursive: true });
  }
  cpSync(join(stamm, "LICENSE"), join(ausgabe, "LICENSE"));
  return ausgabe;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const ausgabe = packe(process.argv[2] ?? "aenderungen");
    console.log(`Gepackt: ${ausgabe}`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
