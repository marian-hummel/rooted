// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Preparing the data for display (consent, tree, language, colors, symbols) lives in the Rust
// core since Issue #119 (core/src/display.rs, used in the app through lib/core.ts).
//
// Only reading multilingual texts for editing in the browser stays here. It moves into the
// core as well with Issue #120 (editing and the list of changes in the core).

/** Multilingual text: language code → text. */
export type I18n = Record<string, string>;

/** Reads a multilingual text (JSON text like {"de":"…","en":"…"}). */
export function readI18n(value: unknown): I18n {
  if (value && typeof value === "object") return value as I18n;
  if (typeof value !== "string" || value.trim() === "") return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { de: String(value) };
  } catch {
    return { de: value }; // not JSON: treat as plain text in the default language
  }
}
