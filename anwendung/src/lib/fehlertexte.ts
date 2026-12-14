// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Übersetzt die Codes des Rust-Kerns (z. B. {"code":"kreis","wert":"gf"}) in verständliche
// Sätze. Welche Codes es gibt, steht in fehlercodes.json – erzeugt aus dem Kern
// (cargo run -q -p rooted-kern --example fehlercodes). Ein Test verlangt für jeden Code,
// jedes Recht und jede Farbrolle einen Text in jeder Sprache.
// Platzhalter: {wert}, {stelle}, {leitung}, {recht}, {verhaeltnis}, {mindestens},
// {vordergrund}, {hintergrund}.

import type { Meldung } from "./kern";

/** Texte einer Sprache für die Meldungen des Kerns. */
interface Fehlertexte {
  codes: Record<string, string>;
  rechte: Record<string, string>;
  farbrollen: Record<string, string>;
  unbekannt: string;
}

const de: Fehlertexte = {
  codes: {
    leere_id: "Eine Stelle hat keine Kennung.",
    reservierte_id: "Diese Kennung ist der Wurzel „Jesus“ vorbehalten.",
    ungueltige_id: "Die Kennung „{wert}“ ist ungültig.",
    doppelte_id: "Die Kennung „{wert}“ gibt es schon.",
    unbekannte_stelle: "Diese Stelle gibt es nicht (mehr).",
    unbekannte_leitung: "Die gewählte Leitung gibt es nicht (mehr).",
    selbst_leitung: "Eine Stelle kann sich nicht selbst leiten.",
    kreis: "Das geht nicht: Die Stelle würde (über Umwege) sich selbst leiten.",
    wurzel_unveraenderlich: "Die Wurzel „Jesus“ kann nicht verändert werden.",
    ungueltiger_inhalt: "Der Inhalt des Feldes „{wert}“ ist unzulässig (zu lang oder ungültige Zeichen).",
    recht_fehlt: "Dafür fehlt das Recht „{recht}“.",
    gesperrt_durch_synchronisation: "Die Daten kommen aus einer anderen Software und können hier nicht von Hand geändert werden.",
    abteilung_nicht_erlaubt: "Für diese Abteilung besteht keine Berechtigung.",
    schnittstelle_nur_im_synchronisierten_modus: "Die Schnittstelle darf nur im synchronisierten Modus schreiben.",
    schnittstelle_darf_das_nicht: "Die Schnittstelle darf das nicht.",
    ueberholt: "Eine spätere Änderung an derselben Stelle hat gewonnen.",
    geloescht: "Die Stelle wurde inzwischen gelöscht.",
    zeit_in_der_zukunft: "Die Uhr dieses Geräts geht vor. Bitte Uhrzeit prüfen und erneut versuchen.",
    abgelehnt: "Die Änderung wurde nicht übernommen.",
    ungueltige_farbe: "Die Farbe für „{wert}“ ist ungültig (erwartet: #rrggbb).",
    kontrast_zu_gering: "„{vordergrund}“ auf „{hintergrund}“ ist schlecht lesbar (Kontrast {verhaeltnis} : 1, nötig {mindestens} : 1).",
    widerrufen: "Dieser Link wurde zurückgezogen.",
    abgelaufen: "Dieser Link ist abgelaufen.",
    nicht_angemeldet: "Bitte zuerst anmelden.",
    kein_mitglied: "Für diese Einrichtung besteht keine Mitgliedschaft.",
    anfrage_ungueltig: "Die Anfrage war fehlerhaft. Bitte die Seite neu laden.",
    anfrage_zu_gross: "Zu viele Änderungen auf einmal. Bitte in kleineren Schritten speichern.",
    einrichtung_unbekannt: "Diese Einrichtung gibt es nicht.",
    serverfehler: "Auf dem Server ist ein Fehler aufgetreten. Bitte später erneut versuchen.",
  },
  rechte: {
    lesen: "Lesen",
    struktur_bearbeiten: "Struktur bearbeiten",
    abteilungen_verwalten: "Abteilungen verwalten",
    fotos_bearbeiten: "Fotos bearbeiten",
    links_verwalten: "Links verwalten",
    nutzer_verwalten: "Nutzer verwalten",
    datenquelle_umschalten: "Datenquelle umschalten",
    erscheinungsbild_bearbeiten: "Erscheinungsbild bearbeiten",
    uebersetzungen_bearbeiten: "Übersetzungen bearbeiten",
  },
  farbrollen: { text: "Text", hintergrund: "Hintergrund", akzent: "Akzentfarbe", knopf_schrift: "Knopfschrift (weiß)" },
  unbekannt: "Unbekannter Fehler ({wert}).",
};

const en: Fehlertexte = {
  codes: {
    leere_id: "A position has no ID.",
    reservierte_id: "This ID is reserved for the root “Jesus”.",
    ungueltige_id: "The ID “{wert}” is invalid.",
    doppelte_id: "The ID “{wert}” already exists.",
    unbekannte_stelle: "This position does not exist (anymore).",
    unbekannte_leitung: "The selected supervisor does not exist (anymore).",
    selbst_leitung: "A position cannot lead itself.",
    kreis: "Not possible: the position would (indirectly) lead itself.",
    wurzel_unveraenderlich: "The root “Jesus” cannot be changed.",
    ungueltiger_inhalt: "The content of the field “{wert}” is not allowed (too long or invalid characters).",
    recht_fehlt: "You need the permission “{recht}”.",
    gesperrt_durch_synchronisation: "The data comes from another system and cannot be edited here.",
    abteilung_nicht_erlaubt: "You have no permission for this department.",
    schnittstelle_nur_im_synchronisierten_modus: "The interface may only write in synchronized mode.",
    schnittstelle_darf_das_nicht: "The interface is not allowed to do this.",
    ueberholt: "A later change to the same position won.",
    geloescht: "The position has been deleted in the meantime.",
    zeit_in_der_zukunft: "This device's clock is ahead. Please check the time and try again.",
    abgelehnt: "The change was not applied.",
    ungueltige_farbe: "The color for “{wert}” is invalid (expected: #rrggbb).",
    kontrast_zu_gering: "“{vordergrund}” on “{hintergrund}” is hard to read (contrast {verhaeltnis}:1, required {mindestens}:1).",
    widerrufen: "This link has been revoked.",
    abgelaufen: "This link has expired.",
    nicht_angemeldet: "Please sign in first.",
    kein_mitglied: "You are not a member of this organisation.",
    anfrage_ungueltig: "The request was invalid. Please reload the page.",
    anfrage_zu_gross: "Too many changes at once. Please save in smaller steps.",
    einrichtung_unbekannt: "This organisation does not exist.",
    serverfehler: "A server error occurred. Please try again later.",
  },
  rechte: {
    lesen: "Read",
    struktur_bearbeiten: "Edit structure",
    abteilungen_verwalten: "Manage departments",
    fotos_bearbeiten: "Edit photos",
    links_verwalten: "Manage links",
    nutzer_verwalten: "Manage users",
    datenquelle_umschalten: "Switch data source",
    erscheinungsbild_bearbeiten: "Edit appearance",
    uebersetzungen_bearbeiten: "Edit translations",
  },
  farbrollen: { text: "Text", hintergrund: "Background", akzent: "Accent color", knopf_schrift: "Button text (white)" },
  unbekannt: "Unknown error ({wert}).",
};

export const FEHLERTEXTE: Record<string, Fehlertexte> = { de, en };

/** Nur eigene Einträge lesen (nie z. B. „constructor“ aus dem Prototyp). */
const eigen = <T>(obj: Record<string, T> | undefined, k: unknown): T | undefined =>
  obj && typeof k === "string" && Object.hasOwn(obj, k) ? obj[k] : undefined;

/**
 * Text zu einer Meldung des Kerns. `abgelehnt` enthält die eigentliche Ursache in `wert`
 * und wird ausgepackt. Unbekannte Sprache → Deutsch; unbekannter Code → allgemeiner Text.
 * Werte werden nur als Text eingesetzt (React maskiert sie beim Anzeigen).
 */
export function fehlertext(meldung: Meldung | null | undefined, sprache = "de"): string {
  const t = eigen(FEHLERTEXTE, sprache) ?? de;
  let m = meldung;
  for (let i = 0; m?.code === "abgelehnt" && m.wert && i < 3; i++) m = m.wert as Meldung;
  const code = m?.code;
  const vorlage = eigen(t.codes, code) ?? eigen(de.codes, code);
  // Der Wert hängt vom Code ab (Text oder Objekt mit Feldern) – darum hier ohne festen Typ.
  const w = m?.wert as any;
  const farbe = (r: unknown) => eigen(t.farbrollen, r) ?? String(r ?? "");
  const werte: Record<string, string> = {
    wert: typeof w === "object" && w !== null ? "" : (code === "ungueltige_farbe" ? farbe(w) : String(w ?? "")),
    stelle: String(w?.stelle ?? ""),
    leitung: String(w?.leitung ?? ""),
    recht: eigen(t.rechte, w) ?? String(w ?? ""),
    verhaeltnis: String(w?.verhaeltnis ?? ""),
    mindestens: String(w?.mindestens ?? ""),
    vordergrund: farbe(w?.vordergrund),
    hintergrund: farbe(w?.hintergrund),
  };
  const text = vorlage ?? t.unbekannt.replace("{wert}", "{code}");
  return text.replace(/\{(\w+)\}/g, (_, k) => (k === "code" ? String(code ?? "?") : (werte[k] ?? "")));
}
