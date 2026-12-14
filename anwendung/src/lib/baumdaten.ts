// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Reine Aufbereitung der Daten für die Anzeige (ohne Server, ohne Appwrite) –
// dadurch einfach testbar. Die verbindlichen Regeln (Kreisschutz, Rechte …)
// liegen im Rust-Kern (kern/); hier wird nur defensiv dargestellt: Selbst wenn
// die Daten fehlerhaft wären, hängt die Anzeige nicht und stürzt nicht ab.

import { leseSchluessel, symbolPfad } from "./symbole";
import type {
  AbteilungAnzeige,
  Baumergebnis,
  EinrichtungZeile,
  Knoten,
  MarkierungAnzeige,
  Organigrammdaten,
  PersonAnzeige,
  Rohdaten,
  SymbolAnzeige,
  Tabellen,
} from "./typen";

/** Mehrsprachiger Text: Sprachcode → Text. */
export type I18n = Record<string, string>;

const WURZEL_ID = "jesus";
const MAX_TIEFE = 60; // Schutz gegen absurd tiefe Bäume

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

/** Wählt die passende Sprache; fehlt sie, gilt die Standardsprache, dann irgendeine. */
export function waehleText(wert: unknown, sprache: string, standardsprache: string): string {
  const t = leseI18n(wert);
  const nichtLeer = (s: unknown): s is string => typeof s === "string" && s.trim() !== "";
  const gewuenscht = t[sprache];
  if (nichtLeer(gewuenscht)) return gewuenscht;
  const standard = t[standardsprache];
  if (nichtLeer(standard)) return standard;
  const erste = Object.values(t).find(nichtLeer);
  return erste ?? "";
}

/**
 * Bestimmt die Sprache der Anzeige aus Wunsch (z. B. ?sprache=en), dem
 * Accept-Language-Kopf des Browsers und den aktiven Sprachen der Einrichtung.
 */
export function bestimmeSprache(
  wunsch: unknown,
  acceptLanguage: string | null | undefined,
  aktive: string[],
  standard: string,
  gemerkt?: unknown,
): string {
  const erlaubt = new Set(aktive);
  const kandidaten: string[] = [];
  if (typeof wunsch === "string") kandidaten.push(wunsch.toLowerCase());
  if (typeof gemerkt === "string") kandidaten.push(gemerkt.toLowerCase()); // Cookie der letzten Wahl
  if (typeof acceptLanguage === "string") {
    for (const teil of acceptLanguage.split(",")) {
      const code = (teil.split(";")[0] ?? "").trim().toLowerCase();
      if (code) kandidaten.push(code, code.split("-")[0] ?? code);
    }
  }
  return kandidaten.find((k) => erlaubt.has(k)) ?? standard;
}

/** Aktive Sprachen der Einrichtung (Listenspalte `sprachen`, mit Rückfall auf Deutsch). */
export function aktiveSprachen(einrichtung: EinrichtungZeile | null | undefined): { liste: string[]; standard: string } {
  // Die Spalte ist eine Liste; trotzdem prüfen, falls ältere oder fremde Daten etwas anderes liefern.
  const roh: unknown = einrichtung?.sprachen;
  const sprachen = Array.isArray(roh) ? roh.filter((s): s is string => typeof s === "string") : [];
  const standard = einrichtung?.standardsprache || "de";
  if (!sprachen.includes(standard)) sprachen.unshift(standard);
  return { liste: sprachen, standard };
}

/** Farbe nur zulassen, wenn sie wirklich eine Hex-Farbe ist (kommt aus der Datenbank!). */
export function sichereFarbe(farbe: unknown, ersatz = "#6b7280"): string {
  return typeof farbe === "string" && /^#[0-9a-fA-F]{6}$/.test(farbe) ? farbe : ersatz;
}

/**
 * Baut den Baum für die Anzeige.
 * Ergebnis: { wurzeln: [Knoten], abteilungen, anzahlStellen, anzahlPersonen,
 *             anzahlUnbesetzt, nichtErreichbar }
 * Knoten: { id, titel, abteilungId, farbe, personen: [{vorname, nachname}], kinder: [Knoten] }
 * „Wurzeln“ sind die Stellen direkt unter Jesus.
 */
export function baueBaum(
  { abteilungen = [], stellen = [], personen = [], besetzungen = [], symbole = [], markierungen = [] }: Partial<Tabellen>,
  sprache: string,
  standard: string,
): Baumergebnis {
  const zahl = (n: unknown): number => (typeof n === "number" && Number.isFinite(n) ? n : 0);
  // Symbole und Markierungen der Einrichtung (frei definierbar), schon in der passenden Sprache.
  const symbolNachId = new Map<string, SymbolAnzeige>(
    symbole.map((y) => [
      y.$id,
      {
        id: y.$id,
        text: waehleText(y.bezeichnung_i18n, sprache, standard),
        pfad: symbolPfad(y),
        farbe: sichereFarbe(y.farbe, "#4b5563"),
        reihenfolge: zahl(y.reihenfolge),
      },
    ]),
  );
  const markierungNachId = new Map<string, MarkierungAnzeige>(
    markierungen.map((m) => [
      m.$id,
      { id: m.$id, text: waehleText(m.bezeichnung_i18n, sprache, standard), farbe: sichereFarbe(m.farbe, "#4b5563") },
    ]),
  );

  const abteilungNachId = new Map<string, AbteilungAnzeige>();
  for (const a of abteilungen) {
    abteilungNachId.set(a.$id, {
      id: a.$id,
      name: waehleText(a.name_i18n, sprache, standard),
      farbe: sichereFarbe(a.farbe),
      reihenfolge: zahl(a.reihenfolge),
    });
  }

  const personNachId = new Map(personen.filter((p) => p.aktiv !== false).map((p) => [p.$id, p]));
  const personenJeStelle = new Map<string, PersonAnzeige[]>();
  for (const b of besetzungen) {
    const p = personNachId.get(b.person_id);
    if (!p) continue;
    let liste = personenJeStelle.get(b.stelle_id);
    if (!liste) personenJeStelle.set(b.stelle_id, (liste = []));
    liste.push({
      id: p.$id,
      vorname: String(p.vorname ?? ""),
      nachname: String(p.nachname ?? ""),
    });
  }

  const knoten = new Map<string, Knoten>();
  for (const s of stellen) {
    const abt = s.abteilung_id ? abteilungNachId.get(s.abteilung_id) : undefined;
    knoten.set(s.$id, {
      id: s.$id,
      titel: waehleText(s.titel_i18n, sprache, standard),
      abteilungId: abt ? abt.id : null,
      abteilungName: abt ? abt.name : "",
      farbe: abt ? abt.farbe : "#6b7280",
      sortierung: zahl(s.sortierung),
      aufgaben: waehleText(s.aufgaben_i18n, sprache, standard)
        .split("\n")
        .map((z) => z.trim())
        .filter(Boolean)
        .slice(0, 20),
      symbole: leseSchluessel(s.symbole)
        .map((k) => symbolNachId.get(k))
        .filter((y): y is SymbolAnzeige => y !== undefined),
      markierung: (s.markierung_id && markierungNachId.get(s.markierung_id)) || null,
      personen: personenJeStelle.get(s.$id) ?? [],
      kinder: [],
      anzahlUnterstellte: 0,
    });
  }

  // Einhängen: Wer keine (oder die Wurzel als) Leitung hat, steht direkt unter Jesus.
  // Eine unbekannte Leitung wird ebenfalls wie „direkt unter Jesus“ behandelt,
  // damit niemand unsichtbar wird – der Rust-Kern verhindert solche Daten ohnehin.
  const wurzeln: Knoten[] = [];
  for (const s of stellen) {
    const k = knoten.get(s.$id);
    if (!k) continue;
    const leitung = s.geleitet_von && s.geleitet_von !== WURZEL_ID ? knoten.get(s.geleitet_von) : null;
    if (leitung && leitung !== k) leitung.kinder.push(k);
    else wurzeln.push(k);
  }
  const ordnen = (liste: Knoten[]) => liste.sort((a, b) => a.sortierung - b.sortierung || a.id.localeCompare(b.id));
  ordnen(wurzeln);
  for (const k of knoten.values()) ordnen(k.kinder);

  // Anzahl aller Unterstellten je Stelle (für die Zahl am Ein-/Ausklapp-Knopf).
  // Mit Schutz gegen Kreise und absurde Tiefe, falls die Daten fehlerhaft sind.
  const zaehle = (k: Knoten, besucht: Set<string>, tiefe: number): number => {
    if (besucht.has(k.id) || tiefe > MAX_TIEFE) return 0;
    besucht.add(k.id);
    let n = 0;
    for (const kind of k.kinder) n += 1 + zaehle(kind, besucht, tiefe + 1);
    return n;
  };
  for (const k of knoten.values()) k.anzahlUnterstellte = zaehle(k, new Set(), 0);

  // Erreichbarkeit prüfen (schützt vor Kreisen in fehlerhaften Daten).
  const gesehen = new Set<string>();
  const stapel: [Knoten, number][] = wurzeln.map((k) => [k, 1]);
  for (let eintrag = stapel.pop(); eintrag; eintrag = stapel.pop()) {
    const [k, tiefe] = eintrag;
    if (gesehen.has(k.id) || tiefe > MAX_TIEFE) continue;
    gesehen.add(k.id);
    for (const kind of k.kinder) stapel.push([kind, tiefe + 1]);
  }

  const alleAbteilungen = [...abteilungNachId.values()].sort(
    (a, b) => a.reihenfolge - b.reihenfolge || a.name.localeCompare(b.name),
  );
  return {
    wurzeln,
    abteilungen: alleAbteilungen,
    markierungen: [...markierungNachId.values()],
    anzahlStellen: stellen.length,
    anzahlPersonen: [...personenJeStelle.values()].reduce((n, l) => n + l.length, 0),
    anzahlUnbesetzt: [...knoten.values()].filter((k) => k.personen.length === 0).length,
    nichtErreichbar: stellen.length - gesehen.size,
  };
}

/** Kopiert nur die genannten Felder einer Zeile (andere verlassen den Server nicht). */
function nur<T extends object>(zeile: T, felder: string[]): T {
  const z = zeile as Record<string, unknown>;
  return Object.fromEntries(felder.filter((f) => f in z).map((f) => [f, z[f]])) as T;
}

/**
 * Reduziert die Datenbankzeilen auf das, was die Anzeige braucht, bevor sie an den Browser
 * gehen. Nicht angezeigte Felder (z. B. E-Mail-Adressen, Zeitstempel, Rechte) verlassen
 * den Server gar nicht erst – Datensparsamkeit.
 *
 * Einwilligung: Standardmäßig (`nurMitEinwilligung = true`) gehen Namen nur an den Browser,
 * wenn bei der Person „Öffentliche Anzeige erlaubt“ (`oeffentlich_erlaubt`) gesetzt ist; sonst
 * bleibt die Karte ohne Namen (nur Position). Nur die Testumgebung mit erfundenen Daten
 * schaltet das ab. So kann eine Live-Konfiguration nie versehentlich Namen offenlegen.
 */
export function reduziere(d: Partial<Rohdaten>, { nurMitEinwilligung = true } = {}): Organigrammdaten {
  const liste = <T extends object>(zeilen: T[] | undefined, felder: string[]): T[] => (zeilen ?? []).map((z) => nur(z, ["$id", ...felder]));
  const personen = (d.personen ?? []).map((p) => {
    const z = nur(p, ["$id", "vorname", "nachname", "aktiv"]);
    if (nurMitEinwilligung && p.oeffentlich_erlaubt !== true) {
      z.vorname = "";
      z.nachname = "";
    }
    return z;
  });
  return {
    einrichtung: nur(d.einrichtung ?? { $id: "" }, ["$id", "name", "sprachen", "standardsprache", "wurzel_beschriftung_i18n"]),
    abteilungen: liste(d.abteilungen, ["name_i18n", "farbe", "reihenfolge"]),
    stellen: liste(d.stellen, ["titel_i18n", "geleitet_von", "abteilung_id", "sortierung", "aufgaben_i18n", "symbole", "markierung_id"]),
    personen,
    besetzungen: liste(d.besetzungen, ["stelle_id", "person_id"]),
    symbole: liste(d.symbole, ["bezeichnung_i18n", "form", "pfad", "farbe", "reihenfolge"]),
    markierungen: liste(d.markierungen, ["bezeichnung_i18n", "farbe", "reihenfolge"]),
  };
}
