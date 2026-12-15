// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Der Rust-Kern im Browser (WebAssembly). Dieselben Fachregeln wie auf dem Server – hier für
// sofortige Rückmeldung, auch ohne Internet. Verbindlich entscheidet immer der Server.
//
// Der Kern wird erst geladen, wenn er gebraucht wird (rund 250 KB, vom eigenen Server unter
// /kern/kern_bg.wasm). Erzeugt wird er mit `bun scripts/kern_wasm_bauen.ts`.
// Die Typen unten beschreiben die Antworten des Kerns (JSON); maßgeblich ist der Rust-Code.
// Alle Funktionen nehmen und liefern gewöhnliche JavaScript-Werte; Ablehnungen und Befunde
// sind Codes wie {"code":"kreis","wert":"gf"}, die lib/fehlertexte.ts übersetzt.

import ladeWasm, { darf, initSync, pruefe_farben, version, wende_an } from "./kern-wasm/kern.js";

export const WASM_PFAD = "/kern/kern_bg.wasm";

/** Eine Meldung des Kerns, z. B. {"code":"kreis","wert":"gf"} (Texte: fehlertexte.ts). */
export interface Meldung {
  code: string;
  wert?: unknown;
}

/** Eine Stelle, so wie der Kern sie prüft. */
export interface KernStelle {
  id: string;
  geleitet_von?: string | null;
  abteilung?: string | null;
  sortierung?: number;
}

export type Datenquelle = "manuell" | "synchronisiert";

export type WendeAnErgebnis =
  | { stellen: KernStelle[]; ergebnisse: { ok: boolean; grund?: Meldung }[] }
  | { fehler: Meldung };

export type DarfErgebnis = { erlaubt: boolean; grund?: Meldung } | { fehler: Meldung };

export interface Farben {
  text: string;
  hintergrund: string;
  akzent: string;
}

export interface Kern {
  version: () => string;
  wendeAn: (stellen: KernStelle[], aenderungen: unknown[], teamRollen: unknown, datenquelle?: Datenquelle) => WendeAnErgebnis;
  darf: (teamRollen: unknown, aktion: string, datenquelle?: Datenquelle, abteilung?: string | null) => DarfErgebnis;
  pruefeFarben: (farben: Farben) => Meldung[];
}

const api: Kern = {
  /** Version des geladenen Kerns. */
  version: () => version(),
  /**
   * Wendet Änderungen auf eine Kopie der Stellen an ({id, geleitet_von, abteilung, sortierung}).
   * Ergebnis: {stellen, ergebnisse: [{ok:true} | {ok:false, grund}]} oder {fehler}.
   */
  wendeAn: (stellen, aenderungen, teamRollen, datenquelle = "manuell") =>
    JSON.parse(wende_an(JSON.stringify(stellen), JSON.stringify(aenderungen), JSON.stringify(teamRollen), datenquelle)),
  /** Darf der Nutzer die Aktion (z. B. "stelle_anlegen")? Ergebnis: {erlaubt, grund?} oder {fehler}. */
  darf: (teamRollen, aktion, datenquelle = "manuell", abteilung = "") =>
    JSON.parse(darf(JSON.stringify(teamRollen), String(aktion), datenquelle, abteilung ?? "")),
  /** Kontrastprüfung (WCAG AA). Ergebnis: Liste der Befunde, leer = gut lesbar. */
  pruefeFarben: ({ text, hintergrund, akzent }) => JSON.parse(pruefe_farben(String(text), String(hintergrund), String(akzent))),
};

let laden: Promise<Kern> | null = null;

/** Lädt den Kern einmal (im Browser) und liefert die Funktionen. */
export function ladeKern(pfad: string = WASM_PFAD): Promise<Kern> {
  laden ??= ladeWasm({ module_or_path: pfad }).then(
    () => api,
    (e: unknown) => {
      laden = null; // nächster Versuch lädt neu (z. B. nach Verbindungsabbruch)
      throw e;
    },
  );
  return laden;
}

/** Für Tests und Server: Kern aus vorhandenen Bytes laden (ohne Netz). */
export function ladeKernAusBytes(bytes: BufferSource): Kern {
  initSync({ module: bytes });
  laden = Promise.resolve(api);
  return api;
}
