// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Translates the codes of the Rust core (e.g. {"code":"cycle","value":"gf"}) into
// sentences people understand. Which codes exist is listed in error-codes.json – generated
// from the core (cargo run -q --locked -p rooted-core --example error_codes). The sentences are
// messages in app/messages/<locale>.json: error_<code>, permission_<permission> and
// color_role_<role>. A test requires a message for every code, permission and color role.
// Placeholders: {value}, {position}, {leader}, {permission}, {ratio}, {minimum},
// {foreground}, {background}; error_unknown uses {code}.

import type { CoreMessage } from "./core";
import { type Locale, m, uiLocale } from "./i18n";

/** A compiled message, called with any placeholder values (unused ones are ignored). */
type MessageFunction = (inputs: Record<string, string>, options: { locale: Locale }) => string;

/** The message with this key, or undefined. Only own entries (never e.g. "constructor"). */
export function messageFor(key: string): MessageFunction | undefined {
  return Object.hasOwn(m, key) ? (m[key as keyof typeof m] as unknown as MessageFunction) : undefined;
}

/**
 * Text for a message of the core. `rejected` carries the real cause in `value` and is
 * unpacked. Language without interface texts → German; unknown code → a general text.
 * Values are only inserted as text (React escapes them when it shows them).
 */
export function errorText(message: CoreMessage | null | undefined, language = "de"): string {
  const locale = uiLocale(language);
  let current = message;
  for (let i = 0; current?.code === "rejected" && current.value && i < 3; i++) current = current.value as CoreMessage;
  const code = current?.code;
  const template = typeof code === "string" ? messageFor(`error_${code}`) : undefined;
  if (!template) return m.error_unknown({ code: String(code ?? "?") }, { locale });
  // The value depends on the code (text or object with fields) – so no fixed type here.
  const v = current?.value as any;
  const named = (prefix: string, key: unknown) => {
    const message = typeof key === "string" ? messageFor(`${prefix}${key}`) : undefined;
    return message ? message({}, { locale }) : String(key ?? "");
  };
  return template(
    {
      value: typeof v === "object" && v !== null ? "" : code === "invalid_color" ? named("color_role_", v) : String(v ?? ""),
      position: String(v?.position ?? ""),
      leader: String(v?.leader ?? ""),
      permission: named("permission_", v),
      ratio: String(v?.ratio ?? ""),
      minimum: String(v?.minimum ?? ""),
      foreground: named("color_role_", v?.foreground),
      background: named("color_role_", v?.background),
    },
    { locale },
  );
}
