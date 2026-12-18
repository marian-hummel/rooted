// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The Rust core in the browser (WebAssembly). The same business rules as on the server –
// here for instant feedback, also without internet. The server always has the final say.
//
// The core is only loaded when it is needed (about 420 KB, about 140 KB packed for the
// transfer; from our own server at /core/core_bg.wasm). It is built with `bun scripts/build-core-wasm.ts`.
// The types below describe the answers of the core (JSON); the Rust code is the reference.
// All functions take and return plain JavaScript values; rejections and findings are codes
// like {"code":"cycle","value":"gf"}, which lib/error-messages.ts translates.

import initWasm, {
  active_languages,
  apply,
  build_tree,
  can,
  check_colors,
  choose_language,
  initSync,
  loaded_columns,
  reduce_for_browser,
  resetInstance,
  version,
} from "./core-wasm/core.js";
import type { ActiveLanguages, OrgChartData, OrganizationRow, RawData, TreeResult } from "./types";

export const WASM_PATH = "/core/core_bg.wasm";

/** A message of the core, e.g. {"code":"cycle","value":"gf"} (texts: error-messages.ts). */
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

/** Error when the core rejects an input (for example broken or too large data). */
export class CoreError extends Error {
  constructor(public readonly reason: CoreMessage) {
    super(`The core rejects the input: ${reason.code}`);
  }
}

/** Reads an answer of the core; `{"error":…}` becomes a CoreError. */
function answer<T>(text: string): T {
  const result: unknown = JSON.parse(text);
  if (result && typeof result === "object" && "error" in result) throw new CoreError((result as { error: CoreMessage }).error);
  return result as T;
}

/** Columns per table that the server loads for the display, e.g. {"people":["$id","first_name",…]}. */
export type LoadedColumns = Record<string, string[]>;

export interface Core {
  version: () => string;
  /** Columns the server loads per table (only what the display needs, issue #146). */
  loadedColumns: () => LoadedColumns;
  apply: (positions: CorePosition[], changes: unknown[], teamRoles: unknown, dataSource?: DataSource) => ApplyResult;
  can: (teamRoles: unknown, action: string, dataSource?: DataSource, department?: string | null) => CanResult;
  checkColors: (colors: Colors) => CoreMessage[];
  /** Data minimization and consent, before data goes to the browser. */
  reduceForBrowser: (data: Partial<RawData>, onlyWithConsent?: boolean) => OrgChartData;
  /** Tree for the display in the chosen language. */
  buildTree: (data: Partial<OrgChartData>, language: string, defaultLanguage: string) => TreeResult;
  /** Active languages of the organization. */
  activeLanguages: (organization: OrganizationRow | null | undefined) => ActiveLanguages;
  /** Language of the page from the request (?language=), Accept-Language and the remembered choice. */
  chooseLanguage: (requested: unknown, acceptLanguage: string | null | undefined, active: string[], defaultLanguage: string, remembered?: unknown) => string;
}

/** A text or empty (the core reads empty as "not given"). */
const textOrEmpty = (x: unknown): string => (typeof x === "string" ? x : "");

const api: Core = {
  /** Version of the loaded core. */
  version: () => version(),
  loadedColumns: () => answer(loaded_columns()),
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
  /**
   * Only displayed fields; names only with consent (`public_allowed`). Default: with consent –
   * only the test environment with made-up data turns this off.
   */
  reduceForBrowser: (data, onlyWithConsent = true) => answer(reduce_for_browser(JSON.stringify(data), onlyWithConsent)),
  buildTree: (data, language, defaultLanguage) => answer(build_tree(JSON.stringify(data), String(language), String(defaultLanguage))),
  activeLanguages: (organization) => answer(active_languages(JSON.stringify(organization ?? null))),
  chooseLanguage: (requested, acceptLanguage, active, defaultLanguage, remembered) =>
    choose_language(textOrEmpty(requested), textOrEmpty(acceptLanguage), JSON.stringify(active), String(defaultLanguage), textOrEmpty(remembered)),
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

/**
 * Server only: forgets the loaded instance, so that the next `loadCoreFromBytes` makes a new one
 * with fresh memory (issue #146). Used after an unexpected error (lib/server-core.ts).
 */
export function resetCore(): void {
  resetInstance();
  loading = null;
}
