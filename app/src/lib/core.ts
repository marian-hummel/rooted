// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The Rust core in the browser (WebAssembly). The same business rules as on the server –
// here for instant feedback, also without internet. The server always has the final say.
//
// The core is only loaded when it is needed (about 250 KB, from our own server at
// /core/core_bg.wasm). It is built with `bun scripts/build-core-wasm.ts`.
// The types below describe the answers of the core (JSON); the Rust code is the reference.
// All functions take and return plain JavaScript values; rejections and findings are codes
// like {"code":"cycle","value":"gf"}, which lib/error-texts.ts translates.

import initWasm, { apply, can, check_colors, initSync, version } from "./core-wasm/core.js";

export const WASM_PATH = "/core/core_bg.wasm";

/** A message of the core, e.g. {"code":"cycle","value":"gf"} (texts: error-texts.ts). */
export interface CoreMessage {
  code: string;
  value?: unknown;
}

/** A position as the core checks it. */
export interface CorePosition {
  id: string;
  led_by?: string | null;
  department?: string | null;
  sort_order?: number;
}

export type DataSource = "manual" | "synced";

export type ApplyResult =
  | { positions: CorePosition[]; results: { ok: boolean; reason?: CoreMessage }[] }
  | { error: CoreMessage };

export type CanResult = { allowed: boolean; reason?: CoreMessage } | { error: CoreMessage };

export interface Colors {
  text: string;
  background: string;
  accent: string;
}

export interface Core {
  version: () => string;
  apply: (positions: CorePosition[], changes: unknown[], teamRoles: unknown, dataSource?: DataSource) => ApplyResult;
  can: (teamRoles: unknown, action: string, dataSource?: DataSource, department?: string | null) => CanResult;
  checkColors: (colors: Colors) => CoreMessage[];
}

const api: Core = {
  /** Version of the loaded core. */
  version: () => version(),
  /**
   * Applies changes to a copy of the positions ({id, led_by, department, sort_order}).
   * Result: {positions, results: [{ok:true} | {ok:false, reason}]} or {error}.
   */
  apply: (positions, changes, teamRoles, dataSource = "manual") =>
    JSON.parse(apply(JSON.stringify(positions), JSON.stringify(changes), JSON.stringify(teamRoles), dataSource)),
  /** May the user do the action (e.g. "create_position")? Result: {allowed, reason?} or {error}. */
  can: (teamRoles, action, dataSource = "manual", department = "") =>
    JSON.parse(can(JSON.stringify(teamRoles), String(action), dataSource, department ?? "")),
  /** Contrast check (WCAG AA). Result: list of findings, empty = easy to read. */
  checkColors: ({ text, background, accent }) => JSON.parse(check_colors(String(text), String(background), String(accent))),
};

let loading: Promise<Core> | null = null;

/** Loads the core once (in the browser) and returns its functions. */
export function loadCore(path: string = WASM_PATH): Promise<Core> {
  loading ??= initWasm({ module_or_path: path }).then(
    () => api,
    (e: unknown) => {
      loading = null; // the next try loads again (e.g. after a lost connection)
      throw e;
    },
  );
  return loading;
}

/** For tests and the server: load the core from existing bytes (no network). */
export function loadCoreFromBytes(bytes: BufferSource): Core {
  initSync({ module: bytes });
  loading = Promise.resolve(api);
  return api;
}
