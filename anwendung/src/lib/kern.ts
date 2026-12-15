// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Der Rust-Kern im Browser (WebAssembly). Dieselben Fachregeln wie auf dem Server – hier für
// sofortige Rückmeldung, auch ohne Internet. Verbindlich entscheidet immer der Server.
//
// Der Kern wird erst geladen, wenn er gebraucht wird (rund 420 KB, übertragen gepackt rund 140 KB;
// vom eigenen Server unter /kern/kern_bg.wasm). Erzeugt wird er mit `bun scripts/kern_wasm_bauen.ts`.
// Die Typen unten beschreiben die Antworten des Kerns (JSON); maßgeblich ist der Rust-Code.
// Alle Funktionen nehmen und liefern gewöhnliche JavaScript-Werte; Ablehnungen und Befunde
// sind Codes wie {"code":"kreis","wert":"gf"}, die lib/fehlertexte.ts übersetzt.

import ladeWasm, {
  aktive_sprachen,
  baue_baum,
  bestimme_sprache,
  darf,
  initSync,
  pruefe_farben,
  reduziere,
  version,
  wende_an,
} from "./kern-wasm/kern.js";
import type { Baumergebnis, EinrichtungZeile, Organigrammdaten, Rohdaten } from "./typen";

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

/** Aktive Sprachen einer Einrichtung (die Standardsprache ist immer dabei). */
export interface Sprachen {
  liste: string[];
  standard: string;
}

/** Fehler, wenn der Kern eine Eingabe ablehnt (z. B. kaputte oder zu große Daten). */
export class KernFehler extends Error {
  constructor(public readonly meldung: Meldung) {
    super(`Kern lehnt ab: ${meldung.code}`);
  }
}

/** Liest eine Antwort des Kerns; `{"fehler":…}` wird zu einem KernFehler. */
function antwort<T>(text: string): T {
  const r: unknown = JSON.parse(text);
  if (r && typeof r === "object" && "fehler" in r) throw new KernFehler((r as { fehler: Meldung }).fehler);
  return r as T;
}

export interface Kern {
  version: () => string;
  wendeAn: (stellen: KernStelle[], aenderungen: unknown[], teamRollen: unknown, datenquelle?: Datenquelle) => WendeAnErgebnis;
  darf: (teamRollen: unknown, aktion: string, datenquelle?: Datenquelle, abteilung?: string | null) => DarfErgebnis;
  pruefeFarben: (farben: Farben) => Meldung[];
  /** Datensparsamkeit und Einwilligung, bevor Daten an den Browser gehen. */
  reduziere: (daten: Partial<Rohdaten>, nurMitEinwilligung?: boolean) => Organigrammdaten;
  /** Baum für die Anzeige in der gewählten Sprache. */
  baueBaum: (daten: Partial<Organigrammdaten>, sprache: string, standard: string) => Baumergebnis;
  /** Aktive Sprachen der Einrichtung. */
  aktiveSprachen: (einrichtung: EinrichtungZeile | null | undefined) => Sprachen;
  /** Sprache der Seite aus Wunsch (?sprache=), Accept-Language und gemerkter Wahl. */
  bestimmeSprache: (wunsch: unknown, acceptLanguage: string | null | undefined, aktive: string[], standard: string, gemerkt?: unknown) => string;
}

/** Text oder leer (der Kern versteht leer als „keine Angabe“). */
const textOderLeer = (x: unknown): string => (typeof x === "string" ? x : "");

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
  /**
   * Nur angezeigte Felder; Namen nur mit Einwilligung (`oeffentlich_erlaubt`). Standard: mit
   * Einwilligung – nur die Testumgebung mit erfundenen Daten schaltet das ab.
   */
  reduziere: (daten, nurMitEinwilligung = true) => antwort(reduziere(JSON.stringify(daten), nurMitEinwilligung)),
  baueBaum: (daten, sprache, standard) => antwort(baue_baum(JSON.stringify(daten), String(sprache), String(standard))),
  aktiveSprachen: (einrichtung) => antwort(aktive_sprachen(JSON.stringify(einrichtung ?? null))),
  bestimmeSprache: (wunsch, acceptLanguage, aktive, standard, gemerkt) =>
    bestimme_sprache(textOderLeer(wunsch), textOderLeer(acceptLanguage), JSON.stringify(aktive), String(standard), textOderLeer(gemerkt)),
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
