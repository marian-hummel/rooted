// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Der Rust-Kern auf dem Server (aus der WebAssembly-Datei im Ordner public), einmal geladen und
// danach wiederverwendet. Gemeinsam für alle Server-Aktionen und -Seiten, die Rechte prüfen.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type Kern, ladeKernAusBytes } from "./kern";

let kern: Kern | null = null;

export async function serverKern(): Promise<Kern> {
  kern ??= ladeKernAusBytes(await readFile(join(process.cwd(), "public", "kern", "kern_bg.wasm")));
  return kern;
}
