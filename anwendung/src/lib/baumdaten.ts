// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Die Aufbereitung für die Anzeige (Einwilligung, Baum, Sprache, Farben, Symbole) liegt seit
// Issue #119 im Rust-Kern (kern/src/anzeige.rs, in der App über lib/kern.ts).
//
// Hier bleibt nur das Lesen mehrsprachiger Texte für das Bearbeiten im Browser. Es zieht mit
// Issue #120 (Bearbeiten und Änderungsliste im Kern) ebenfalls in den Kern.

/** Mehrsprachiger Text: Sprachcode → Text. */
export type I18n = Record<string, string>;

/** Liest einen mehrsprachigen Text (JSON-Text wie {"de":"…","en":"…"}). */
export function leseI18n(wert: unknown): I18n {
  if (wert && typeof wert === "object") return wert as I18n;
  if (typeof wert !== "string" || wert.trim() === "") return {};
  try {
    const t = JSON.parse(wert);
    return t && typeof t === "object" && !Array.isArray(t) ? t : { de: String(wert) };
  } catch {
    return { de: wert }; // kein JSON: als reiner Text der Standardsprache behandeln
  }
}
