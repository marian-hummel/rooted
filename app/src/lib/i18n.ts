// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Interface texts (labels, notices, error messages). The texts live in app/messages/<locale>.json
// (inlang project in project.inlang/, edited by hand or with the inlang editor "Fink").
// Paraglide JS compiles them into small functions in src/paraglide/ (`bun run messages`, runs
// before every build, check and test; not committed). Every call gets the locale explicitly,
// e.g. m.reports_count({ count: 3 }, { locale }), because the server renders many requests at
// the same time and a shared "current locale" could mix them up.
// A content language without interface texts (e.g. "fr") shows the interface in German.

import { baseLocale, getTextDirection, isLocale, type Locale } from "../paraglide/runtime.js";

export { m } from "../paraglide/messages.js";
export { baseLocale, locales } from "../paraglide/runtime.js";
export type { Locale };

/** Interface locale for a language code: the code itself if there are texts for it, otherwise German. */
export function uiLocale(language: string | null | undefined): Locale {
  const code = String(language ?? "").toLowerCase();
  return isLocale(code) ? code : baseLocale;
}

/** Writing direction of a language for `<html dir>`: "rtl" for Arabic, Hebrew, Persian, Urdu …, otherwise "ltr". */
export function textDirection(language: string): "ltr" | "rtl" {
  return getTextDirection(language);
}
