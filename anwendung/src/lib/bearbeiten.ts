// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Änderungen am Organigramm als reine Funktionen auf den Rohdaten (Zeilen der Tabellen).
// Jede Funktion gibt neue Daten zurück und verändert nichts (einfach rückgängig zu machen).
//
// WICHTIG: Das ist der Entwurfsmodus im Browser. Gespeichert wird später über Appwrite-
// Functions, die Rechte und die Regeln des Rust-Kerns (kern/) auf dem Server prüfen.
// Hier gelten dieselben Grundregeln: Es gibt immer genau eine Wurzel (Jesus, nicht
// löschbar); beim Löschen einer Stelle rücken ihre Unterstellten zur nächsten Leitung auf.

import { leseI18n } from "./baumdaten";
import type { Organigrammdaten, PersonZeile, StelleZeile } from "./typen";

/** Was sich an einer Stelle ändern lässt (siehe aendereStelle). */
export interface Stellenaenderung {
  titel?: string;
  /** Eine Aufgabe je Zeile. */
  aufgaben?: string;
  abteilungId?: string;
  markierungId?: string;
  symbole?: string[];
}

export const GRENZEN = { titel: 120, name: 80, aufgabenText: 2000, aufgabenZeilen: 20 };

const kuerze = (t: unknown, max: number): string => String(t ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max);

/** Schreibt einen Text in eine Sprache eines mehrsprachigen Felds (andere Sprachen bleiben). */
export function setzeI18n(wert: unknown, sprache: string, text: string | null | undefined): string | null {
  const t = { ...leseI18n(wert) };
  if (text === "" || text == null) delete t[sprache];
  else t[sprache] = text;
  return Object.keys(t).length ? JSON.stringify(t) : null;
}

/** Neue, noch freie Kennung (höchstens 36 Zeichen, nur erlaubte Zeichen). */
export function neueKennung(daten: Pick<Organigrammdaten, "stellen" | "personen" | "besetzungen">, vorsilbe = "neu"): string {
  const belegt = new Set([...daten.stellen, ...daten.personen, ...daten.besetzungen].map((z) => z.$id));
  let n = 1;
  while (belegt.has(`${vorsilbe}_${n}`)) n++;
  return `${vorsilbe}_${n}`;
}

/** Fügt eine neue, unbesetzte Stelle unter einer Leitung ein (null = direkt unter Jesus). */
export function fuegeStelleEin(
  daten: Organigrammdaten,
  { elternId = null, sprache, titel }: { elternId?: string | null; sprache: string; titel: string },
): { daten: Organigrammdaten; id: string | null } {
  const eltern = elternId ? daten.stellen.find((s) => s.$id === elternId) : null;
  if (elternId && !eltern) return { daten, id: null };
  const id = neueKennung(daten, "stelle");
  const geschwister = daten.stellen.filter((s) => (s.geleitet_von ?? null) === elternId);
  const sortierung = geschwister.reduce((m, s) => Math.max(m, typeof s.sortierung === "number" && Number.isFinite(s.sortierung) ? s.sortierung : 0), -1) + 1;
  const zeile: StelleZeile = {
    $id: id,
    einrichtung_id: daten.einrichtung?.$id ?? "",
    titel_i18n: setzeI18n(null, sprache, kuerze(titel, GRENZEN.titel)),
    geleitet_von: elternId,
    abteilung_id: eltern?.abteilung_id ?? null,
    sortierung,
    quelle: "manuell",
    aufgaben_i18n: null,
    symbole_json: "[]",
    markierung_id: null,
  };
  return { daten: { ...daten, stellen: [...daten.stellen, zeile] }, id };
}

/** Ändert Felder einer Stelle. Erlaubt: titel, aufgaben (Text, eine Aufgabe je Zeile), abteilungId, markierungId, symbole. */
export function aendereStelle(daten: Organigrammdaten, id: string, a: Stellenaenderung, sprache: string): Organigrammdaten {
  return {
    ...daten,
    stellen: daten.stellen.map((s) => {
      if (s.$id !== id) return s;
      const neu = { ...s };
      if (a.titel !== undefined) neu.titel_i18n = setzeI18n(s.titel_i18n, sprache, kuerze(a.titel, GRENZEN.titel)) ?? s.titel_i18n;
      if (a.aufgaben !== undefined) {
        const zeilen = kuerze(a.aufgaben, GRENZEN.aufgabenText).split("\n").slice(0, GRENZEN.aufgabenZeilen).join("\n");
        neu.aufgaben_i18n = setzeI18n(s.aufgaben_i18n, sprache, zeilen.trim() === "" ? "" : zeilen);
      }
      if (a.abteilungId !== undefined) neu.abteilung_id = a.abteilungId || null;
      if (a.markierungId !== undefined) neu.markierung_id = a.markierungId || null;
      if (a.symbole !== undefined) neu.symbole_json = JSON.stringify(a.symbole.filter((x) => typeof x === "string").slice(0, 12));
      return neu;
    }),
  };
}

/** Setzt die Person einer Stelle (beide Namen leer = Stelle wird unbesetzt). */
export function setzePerson(daten: Organigrammdaten, stelleId: string, vorname: string, nachname: string): Organigrammdaten {
  const v = kuerze(vorname, GRENZEN.name).trim();
  const n = kuerze(nachname, GRENZEN.name).trim();
  const besetzung = daten.besetzungen.find((b) => b.stelle_id === stelleId);
  if (!v && !n) {
    return { ...daten, besetzungen: daten.besetzungen.filter((b) => b.stelle_id !== stelleId) };
  }
  if (besetzung) {
    return { ...daten, personen: daten.personen.map((p) => (p.$id === besetzung.person_id ? { ...p, vorname: v, nachname: n } : p)) };
  }
  const pid = neueKennung(daten, "person");
  const neuePerson: PersonZeile = { $id: pid, einrichtung_id: daten.einrichtung?.$id ?? "", vorname: v, nachname: n, aktiv: true, oeffentlich_erlaubt: false };
  const bid = neueKennung({ ...daten, personen: [...daten.personen, neuePerson] }, "b");
  const einrichtung_id = daten.einrichtung?.$id ?? "";
  return {
    ...daten,
    personen: [...daten.personen, neuePerson],
    besetzungen: [...daten.besetzungen, { $id: bid, einrichtung_id, stelle_id: stelleId, person_id: pid, anteil_prozent: 100 }],
  };
}

/** Löscht eine Stelle; ihre Unterstellten rücken zur Leitung der gelöschten Stelle auf. */
export function loescheStelle(daten: Organigrammdaten, id: string): Organigrammdaten {
  const weg = daten.stellen.find((s) => s.$id === id);
  if (!weg) return daten;
  const nachfolger = weg.geleitet_von ?? null;
  return {
    ...daten,
    stellen: daten.stellen.filter((s) => s.$id !== id).map((s) => (s.geleitet_von === id ? { ...s, geleitet_von: nachfolger } : s)),
    besetzungen: daten.besetzungen.filter((b) => b.stelle_id !== id),
  };
}
