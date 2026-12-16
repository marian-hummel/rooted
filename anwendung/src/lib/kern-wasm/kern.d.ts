// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
// ERZEUGT von scripts/kern_wasm_bauen.ts (wasm-bindgen) – nicht von Hand ändern.

/* tslint:disable */
/* eslint-disable */

/**
 * Aktive Sprachen einer Einrichtung (Zeile als JSON, auch `null`). Antwort:
 * `{"liste":["de","en"],"standard":"de"}`.
 */
export function aktive_sprachen(einrichtung_json: string): string;

/**
 * Baut den Baum für die Anzeige. Antwort: `{"wurzeln":[…],"abteilungen":[…],…}` oder
 * `{"fehler":…}`.
 */
export function baue_baum(daten_json: string, sprache: string, standard: string): string;

/**
 * Sprache der Seite. Leerer Text = keine Angabe. Antwort: der Sprachcode (kein JSON).
 */
export function bestimme_sprache(wunsch: string, accept_language: string, aktive_json: string, standard: string, gemerkt: string): string;

/**
 * Darf der Nutzer diese Aktion (z. B. `"stelle_anlegen"`)? Für das Ein- und Ausblenden von
 * Knöpfen. `abteilung` leer = keine bestimmte Abteilung. Antwort:
 * `{"erlaubt":true}` oder `{"erlaubt":false,"grund":{…}}`.
 */
export function darf(team_rollen_json: string, aktion: string, datenquelle: string, abteilung: string): string;

/**
 * Prüft die Farben eines Erscheinungsbilds (WCAG AA). Antwort: Liste der Befunde,
 * leer = alles gut lesbar.
 */
export function pruefe_farben(text: string, hintergrund: string, akzent: string): string;

/**
 * Datensparsamkeit und Einwilligung (siehe `rooted_kern::anzeige::reduziere`). Antwort: die
 * reduzierten Daten oder `{"fehler":…}`.
 */
export function reduziere(daten_json: string, nur_mit_einwilligung: boolean): string;

/**
 * Version dieses Moduls (zur Kontrolle in der App).
 */
export function version(): string;

/**
 * Wendet Änderungen auf eine Kopie der Stellen an. Antwort:
 * `{"stellen":[…],"ergebnisse":[{"ok":true},{"ok":false,"grund":{…}}]}`.
 */
export function wende_an(stellen_json: string, aenderungen_json: string, team_rollen_json: string, datenquelle: string): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly aktive_sprachen: (a: number, b: number) => [number, number];
    readonly baue_baum: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly bestimme_sprache: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number];
    readonly darf: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
    readonly pruefe_farben: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly reduziere: (a: number, b: number, c: number) => [number, number];
    readonly version: () => [number, number];
    readonly wende_an: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
