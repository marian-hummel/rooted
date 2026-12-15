// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Translates the codes of the Rust core (e.g. {"code":"cycle","value":"gf"}) into
// sentences people understand. Which codes exist is listed in error-codes.json – generated
// from the core (cargo run -q --locked -p rooted-core --example error_codes). A test requires
// a text in every language for every code, permission and color role.
// Placeholders: {value}, {position}, {leader}, {permission}, {ratio}, {minimum},
// {foreground}, {background}.
// The texts themselves are user interface texts (German and English).

import type { CoreMessage } from "./core";

/** Texts of one language for the messages of the core. */
interface ErrorTexts {
  codes: Record<string, string>;
  permissions: Record<string, string>;
  colorRoles: Record<string, string>;
  unknown: string;
}

const de: ErrorTexts = {
  codes: {
    empty_id: "Eine Stelle hat keine Kennung.",
    reserved_id: "Diese Kennung ist der Wurzel „Jesus“ vorbehalten.",
    invalid_id: "Die Kennung „{value}“ ist ungültig.",
    duplicate_id: "Die Kennung „{value}“ gibt es schon.",
    unknown_position: "Diese Stelle gibt es nicht (mehr).",
    unknown_leader: "Die gewählte Leitung gibt es nicht (mehr).",
    self_leader: "Eine Stelle kann sich nicht selbst leiten.",
    cycle: "Das geht nicht: Die Stelle würde (über Umwege) sich selbst leiten.",
    root_immutable: "Die Wurzel „Jesus“ kann nicht verändert werden.",
    invalid_content: "Der Inhalt des Feldes „{value}“ ist unzulässig (zu lang oder ungültige Zeichen).",
    permission_missing: "Dafür fehlt das Recht „{permission}“.",
    locked_by_sync: "Die Daten kommen aus einer anderen Software und können hier nicht von Hand geändert werden.",
    department_not_allowed: "Für diese Abteilung besteht keine Berechtigung.",
    interface_only_in_synced_mode: "Die Schnittstelle darf nur im synchronisierten Modus schreiben.",
    interface_not_allowed: "Die Schnittstelle darf das nicht.",
    outdated: "Eine spätere Änderung an derselben Stelle hat gewonnen.",
    deleted: "Die Stelle wurde inzwischen gelöscht.",
    time_in_future: "Die Uhr dieses Geräts geht vor. Bitte Uhrzeit prüfen und erneut versuchen.",
    rejected: "Die Änderung wurde nicht übernommen.",
    invalid_color: "Die Farbe für „{value}“ ist ungültig (erwartet: #rrggbb).",
    contrast_too_low: "„{foreground}“ auf „{background}“ ist schlecht lesbar (Kontrast {ratio} : 1, nötig {minimum} : 1).",
    revoked: "Dieser Link wurde zurückgezogen.",
    expired: "Dieser Link ist abgelaufen.",
    not_signed_in: "Bitte zuerst anmelden.",
    not_a_member: "Für diese Einrichtung besteht keine Mitgliedschaft.",
    invalid_request: "Die Anfrage war fehlerhaft. Bitte die Seite neu laden.",
    request_too_large: "Zu viele Änderungen auf einmal. Bitte in kleineren Schritten speichern.",
    unknown_organization: "Diese Einrichtung gibt es nicht.",
    server_error: "Auf dem Server ist ein Fehler aufgetreten. Bitte später erneut versuchen.",
  },
  permissions: {
    read: "Lesen",
    edit_structure: "Struktur bearbeiten",
    manage_departments: "Abteilungen verwalten",
    edit_photos: "Fotos bearbeiten",
    manage_links: "Links verwalten",
    manage_users: "Nutzer verwalten",
    switch_data_source: "Datenquelle umschalten",
    edit_appearance: "Erscheinungsbild bearbeiten",
    edit_translations: "Übersetzungen bearbeiten",
  },
  colorRoles: { text: "Text", background: "Hintergrund", accent: "Akzentfarbe", button_text: "Knopfschrift (weiß)" },
  unknown: "Unbekannter Fehler ({value}).",
};

const en: ErrorTexts = {
  codes: {
    empty_id: "A position has no ID.",
    reserved_id: "This ID is reserved for the root “Jesus”.",
    invalid_id: "The ID “{value}” is invalid.",
    duplicate_id: "The ID “{value}” already exists.",
    unknown_position: "This position does not exist (anymore).",
    unknown_leader: "The selected supervisor does not exist (anymore).",
    self_leader: "A position cannot lead itself.",
    cycle: "Not possible: the position would (indirectly) lead itself.",
    root_immutable: "The root “Jesus” cannot be changed.",
    invalid_content: "The content of the field “{value}” is not allowed (too long or invalid characters).",
    permission_missing: "You need the permission “{permission}”.",
    locked_by_sync: "The data comes from another system and cannot be edited here.",
    department_not_allowed: "You have no permission for this department.",
    interface_only_in_synced_mode: "The interface may only write in synchronized mode.",
    interface_not_allowed: "The interface is not allowed to do this.",
    outdated: "A later change to the same position won.",
    deleted: "The position has been deleted in the meantime.",
    time_in_future: "This device's clock is ahead. Please check the time and try again.",
    rejected: "The change was not applied.",
    invalid_color: "The color for “{value}” is invalid (expected: #rrggbb).",
    contrast_too_low: "“{foreground}” on “{background}” is hard to read (contrast {ratio}:1, required {minimum}:1).",
    revoked: "This link has been revoked.",
    expired: "This link has expired.",
    not_signed_in: "Please sign in first.",
    not_a_member: "You are not a member of this organisation.",
    invalid_request: "The request was invalid. Please reload the page.",
    request_too_large: "Too many changes at once. Please save in smaller steps.",
    unknown_organization: "This organisation does not exist.",
    server_error: "A server error occurred. Please try again later.",
  },
  permissions: {
    read: "Read",
    edit_structure: "Edit structure",
    manage_departments: "Manage departments",
    edit_photos: "Edit photos",
    manage_links: "Manage links",
    manage_users: "Manage users",
    switch_data_source: "Switch data source",
    edit_appearance: "Edit appearance",
    edit_translations: "Edit translations",
  },
  colorRoles: { text: "Text", background: "Background", accent: "Accent color", button_text: "Button text (white)" },
  unknown: "Unknown error ({value}).",
};

export const ERROR_TEXTS: Record<string, ErrorTexts> = { de, en };

/** Only read own entries (never e.g. "constructor" from the prototype). */
const own = <T>(obj: Record<string, T> | undefined, key: unknown): T | undefined =>
  obj && typeof key === "string" && Object.hasOwn(obj, key) ? obj[key] : undefined;

/**
 * Text for a message of the core. `rejected` carries the real cause in `value` and is
 * unpacked. Unknown language → German; unknown code → a general text.
 * Values are only inserted as text (React escapes them when it shows them).
 */
export function errorText(message: CoreMessage | null | undefined, language = "de"): string {
  const t = own(ERROR_TEXTS, language) ?? de;
  let m = message;
  for (let i = 0; m?.code === "rejected" && m.value && i < 3; i++) m = m.value as CoreMessage;
  const code = m?.code;
  const template = own(t.codes, code) ?? own(de.codes, code);
  // The value depends on the code (text or object with fields) – so no fixed type here.
  const v = m?.value as any;
  const colorRole = (role: unknown) => own(t.colorRoles, role) ?? String(role ?? "");
  const values: Record<string, string> = {
    value: typeof v === "object" && v !== null ? "" : (code === "invalid_color" ? colorRole(v) : String(v ?? "")),
    position: String(v?.position ?? ""),
    leader: String(v?.leader ?? ""),
    permission: own(t.permissions, v) ?? String(v ?? ""),
    ratio: String(v?.ratio ?? ""),
    minimum: String(v?.minimum ?? ""),
    foreground: colorRole(v?.foreground),
    background: colorRole(v?.background),
  };
  const text = template ?? t.unknown.replace("{value}", "{code}");
  return text.replace(/\{(\w+)\}/g, (_, key) => (key === "code" ? String(code ?? "?") : (values[key] ?? "")));
}
