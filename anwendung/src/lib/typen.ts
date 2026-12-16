// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Gemeinsame Datentypen der App (TypeScript). Sie beschreiben, wie die Daten aussehen
// SOLLEN – geprüft wird das nur beim Programmieren, nicht im Betrieb. Daten aus der
// Datenbank werden deshalb weiterhin beim Lesen vorsichtig behandelt – das macht der Rust-Kern
// (kern/src/anzeige.rs), der auch die verbindlichen Regeln prüft.
//
// Die Tabellenzeilen entsprechen appwrite.config.json. Mehrsprachige Felder (…_i18n) sind
// JSON-Texte wie {"de":"…","en":"…"}. Fast alle Felder sind optional, weil die Anzeige auch
// mit unvollständigen Zeilen zurechtkommen muss.

// ---- Tabellenzeilen (so, wie Appwrite sie liefert) ----

export interface EinrichtungZeile {
  $id: string;
  name?: string;
  datenquelle?: "manuell" | "synchronisiert";
  /** Listenspalte: aktive Sprachen, z. B. ["de","en"]. */
  sprachen?: string[] | null;
  standardsprache?: string | null;
  wurzel_beschriftung_i18n?: string | null;
}

export interface AbteilungZeile {
  $id: string;
  einrichtung_id?: string;
  name_i18n?: string | null;
  farbe?: string | null;
  reihenfolge?: number | null;
}

export interface StelleZeile {
  $id: string;
  einrichtung_id?: string;
  titel_i18n?: string | null;
  /** Kennung der Leitung; null = direkt unter der Wurzel (Jesus). */
  geleitet_von?: string | null;
  abteilung_id?: string | null;
  sortierung?: number | null;
  quelle?: string;
  aufgaben_i18n?: string | null;
  /** Listenspalte: Symbol-Kennungen, z. B. ["cloud","mail"]. */
  symbole?: string[] | null;
  markierung_id?: string | null;
}

export interface PersonZeile {
  $id: string;
  einrichtung_id?: string;
  vorname?: string | null;
  nachname?: string | null;
  aktiv?: boolean | null;
  /** Einwilligung: Name darf öffentlich angezeigt werden. */
  oeffentlich_erlaubt?: boolean | null;
}

export interface BesetzungZeile {
  $id: string;
  einrichtung_id?: string;
  stelle_id: string;
  person_id: string;
  anteil_prozent?: number | null;
}

export interface SymbolZeile {
  $id: string;
  einrichtung_id?: string;
  bezeichnung_i18n?: string | null;
  /** Eingebaute Form (siehe EINGEBAUTE_FORMEN in kern/src/anzeige.rs) … */
  form?: string | null;
  /** … oder eigene SVG-Pfaddaten. */
  pfad?: string | null;
  farbe?: string | null;
  reihenfolge?: number | null;
}

export interface MarkierungZeile {
  $id: string;
  einrichtung_id?: string;
  bezeichnung_i18n?: string | null;
  farbe?: string | null;
  reihenfolge?: number | null;
}

/** Alle Tabellen einer Einrichtung ohne die Einrichtung selbst. */
export interface Tabellen {
  abteilungen: AbteilungZeile[];
  stellen: StelleZeile[];
  personen: PersonZeile[];
  besetzungen: BesetzungZeile[];
  symbole: SymbolZeile[];
  markierungen: MarkierungZeile[];
}

/** So kommen die Daten aus der Datenbank (Einrichtung fehlt, wenn es sie nicht gibt). */
export interface Rohdaten extends Tabellen {
  einrichtung: EinrichtungZeile | null;
}

/** Die Daten, mit denen die Oberfläche arbeitet (Einrichtung ist vorhanden). */
export interface Organigrammdaten extends Tabellen {
  einrichtung: EinrichtungZeile;
}

// ---- Aufbereitet für die Anzeige (vom Rust-Kern, kern/src/anzeige.rs) ----

export interface AbteilungAnzeige {
  id: string;
  name: string;
  farbe: string;
  reihenfolge: number;
}

export interface SymbolAnzeige {
  id: string;
  text: string;
  pfad: string;
  farbe: string;
  reihenfolge: number;
}

export interface MarkierungAnzeige {
  id: string;
  text: string;
  farbe: string;
}

export interface PersonAnzeige {
  id: string;
  vorname: string;
  nachname: string;
}

/** Eine Stelle im Baum, mit ihren Unterstellten (`kinder`). */
export interface Knoten {
  id: string;
  titel: string;
  abteilungId: string | null;
  abteilungName: string;
  farbe: string;
  sortierung: number;
  aufgaben: string[];
  symbole: SymbolAnzeige[];
  markierung: MarkierungAnzeige | null;
  personen: PersonAnzeige[];
  kinder: Knoten[];
  /** Anzahl aller Unterstellten (auch indirekt). */
  anzahlUnterstellte: number;
}

export interface Baumergebnis {
  /** Stellen direkt unter der Wurzel (Jesus). */
  wurzeln: Knoten[];
  /** Beschriftung der Wurzel in der gewählten Sprache (Standard „Jesus“). */
  wurzelText: string;
  abteilungen: AbteilungAnzeige[];
  markierungen: MarkierungAnzeige[];
  /** Alle Symbole der Einrichtung, nach Reihenfolge (Legende, Filter). */
  symbole: SymbolAnzeige[];
  anzahlStellen: number;
  anzahlPersonen: number;
  anzahlUnbesetzt: number;
  /** Stellen, die wegen fehlerhafter Daten nicht im Baum hängen. */
  nichtErreichbar: number;
}

// ---- Suche ----

export type Besetztstatus = "" | "besetzt" | "unbesetzt";

/** Innerhalb einer Filtergruppe gilt „oder“, zwischen den Gruppen „und“. */
export interface Filter {
  text: string;
  abteilungen: Set<string>;
  markierungen: Set<string>;
  symbole: Set<string>;
  status: Besetztstatus;
}

/** Steuerung der Arbeitsfläche von außen (Suche, Bearbeiten). */
export interface Steuerung {
  zeigeKarte: (id: string) => void;
  oeffne: (ids: string[]) => void;
}
