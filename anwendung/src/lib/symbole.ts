// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Symbole für Stellen (z. B. „hat Cloud-Zugang“, „arbeitet mit personenbezogenen
// Daten“). Jede Einrichtung legt ihre Symbole selbst fest (Tabelle „symbole“):
// Sie wählt eine eingebaute Form ODER gibt eigene SVG-Pfaddaten an. Der Text beim
// Darüberfahren (Alternativtext) ist frei wählbar und mehrsprachig.
//
// Alle eingebauten Formen sind selbst gezeichnet (24×24-Raster, nur Linien).
// Wichtig: Pfaddaten kommen aus der Datenbank – sie werden streng geprüft und nur
// als Attribut „d“ eines <path> ausgegeben, nie als HTML.

export const EINGEBAUTE_FORMEN: Record<string, string> = {
  cloud: "M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z",
  mail: "M4 6h16v12H4z M4 7l8 6 8-6",
  schild: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z M9.5 11h5v4h-5z M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11",
  person: "M12 4a3 3 0 1 0 .01 0z M5 20c0-3.5 3-6 7-6s7 2.5 7 6z",
  schluessel: "M8 8a3.5 3.5 0 1 0 .01 0z M10.5 10.5L20 20 M16 16l3-3",
  laptop: "M5 6h14v9H5z M3 19h18",
  telefon: "M8 3h8v18H8z M11 18h2",
  gruppe: "M9 7a3 3 0 1 0 .01 0z M3 19c0-3 2.5-5 6-5s6 2 6 5 M16 5a3 3 0 0 1 0 6 M18 14c2 .6 3 2 3 5",
  erste_hilfe: "M4 8h16v11H4z M9 8V5h6v3 M12 11v5 M9.5 13.5h5",
  auge: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9.5a2.5 2.5 0 1 0 .01 0z",
  geld: "M3 7h18v10H3z M12 9.5a2.5 2.5 0 1 0 .01 0z",
  herz: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  buch: "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h10",
};

const ERSATZ_PFAD = EINGEBAUTE_FORMEN.person ?? "";
// Erlaubt sind nur Zeichen, die in SVG-Pfaddaten vorkommen (kein „<“, kein Anführungszeichen …).
const PFAD_ERLAUBT = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]{1,1000}$/;

/** Gibt die Pfaddaten eines Symbols zurück – eigene nur, wenn sie streng gültig sind. */
export function symbolPfad(symbol: { pfad?: unknown; form?: unknown } | null | undefined): string {
  if (typeof symbol?.pfad === "string" && PFAD_ERLAUBT.test(symbol.pfad)) return symbol.pfad;
  const form = typeof symbol?.form === "string" ? symbol.form : "";
  return (Object.hasOwn(EINGEBAUTE_FORMEN, form) ? EINGEBAUTE_FORMEN[form] : undefined) ?? ERSATZ_PFAD;
}

/** Liest die Liste der Symbol-Schlüssel einer Stelle (JSON-Text wie ["cloud","mail"]). */
export function leseSchluessel(wert: unknown): string[] {
  const nurTexte = (liste: unknown[]) => liste.filter((s): s is string => typeof s === "string").slice(0, 12);
  if (Array.isArray(wert)) return nurTexte(wert);
  if (typeof wert !== "string" || wert.trim() === "") return [];
  try {
    const liste: unknown = JSON.parse(wert);
    return Array.isArray(liste) ? nurTexte(liste) : [];
  } catch {
    return [];
  }
}
