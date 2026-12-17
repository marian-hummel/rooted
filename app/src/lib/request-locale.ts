// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Interface locale of the current request, for pages and actions on the server (layout,
// sign-in, change log). The Rust core chooses from the browser's languages (Accept-Language)
// among the locales that have interface texts; otherwise German. The start page goes further:
// it also knows the organization's languages and ?language= (src/app/page.tsx).

import { headers } from "next/headers";
import { baseLocale, type Locale, locales, uiLocale } from "./i18n";
import { serverCore } from "./server-core";

export async function requestLocale(): Promise<Locale> {
  const acceptLanguage = (await headers()).get("accept-language");
  try {
    const core = await serverCore();
    return uiLocale(core.chooseLanguage("", acceptLanguage, [...locales], baseLocale));
  } catch (e) {
    // Without the core the interface stays usable in German.
    console.error("Choosing the interface language failed:", e instanceof Error ? e.message : e);
    return baseLocale;
  }
}
