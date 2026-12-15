// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
// ERZEUGT von scripts/build-core-wasm.ts (wasm-bindgen) – nicht von Hand ändern.

/* tslint:disable */
/* eslint-disable */

/**
 * Applies changes to a copy of the positions. Answer:
 * `{"positions":[…],"results":[{"ok":true},{"ok":false,"reason":{…}}]}`.
 */
export function apply(positions_json: string, changes_json: string, team_roles_json: string, data_source: string): string;

/**
 * May the user do this action (for example `"create_position"`)? Used to show or
 * hide buttons. Empty `department` = no particular department. Answer:
 * `{"allowed":true}` or `{"allowed":false,"reason":{…}}`.
 */
export function can(team_roles_json: string, action: string, data_source: string, department: string): string;

/**
 * Checks the colors of an appearance (WCAG AA). Answer: list of findings,
 * empty = everything is easy to read.
 */
export function check_colors(text: string, background: string, accent: string): string;

/**
 * Version of this module (to check in the app).
 */
export function version(): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly apply: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
    readonly can: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
    readonly check_colors: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly version: () => [number, number];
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
