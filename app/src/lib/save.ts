// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Speichern der Struktur: Der Entwurf im Browser wird mit dem Ausgangsstand verglichen und in
// die Änderungsliste der Function `aenderungen` übersetzt (Rust-Kern prüft auf dem Server
// Rechte und Baum-Regeln). Reine Funktionen, ohne Netz – gut testbar.
//
// Was die Function kann: Stellen anlegen, verschieben, einer Abteilung zuordnen, entfernen und
// ihre Inhalte (Titel, Aufgaben, Symbole, Markierung) und die Person (Vor-/Nachname) ändern.

import { leseI18n } from "./baumdaten";
import type { Organigrammdaten } from "./typen";

export type ServerAenderung =
  | { art: "stelle_anlegen"; stelle: { id: string; geleitet_von: string | null; abteilung: string | null; sortierung: number } }
  | { art: "stelle_verschieben"; id: string; neue_leitung: string | null }
  | { art: "stelle_zuordnen"; id: string; abteilung: string | null }
  | { art: "stelle_entfernen"; id: string }
  | { art: "stelle_inhalt"; id: string; titel?: I18n; aufgaben?: I18n; symbole?: string[]; markierung?: string }
  | { art: "stelle_person"; id: string; vorname: string; nachname: string };

type I18n = Record<string, string>;

export interface Speicheranfrage {
  einrichtung_id: string;
  aenderungen: ServerAenderung[];
  /** Bezeichnungen neuer Stellen je Sprache. */
  titel: Record<string, Record<string, string>>;
}

const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sortiert = (o: I18n): I18n => Object.fromEntries(Object.entries(o).sort(([x], [y]) => x.localeCompare(y)));

/** Tiefe einer Stelle im Entwurf (Eltern zuerst anlegen). Zyklen brechen bei 100 ab. */
function tiefe(id: string, eltern: Map<string, string | null>): number {
  let n = 0;
  for (let k: string | null | undefined = eltern.get(id); k && n < 100; k = eltern.get(k)) n++;
  return n;
}

/** Name der Person einer Stelle (die erste Besetzung); leer, wenn unbesetzt. */
function personDerStelle(d: Organigrammdaten, stelleId: string): { vorname: string; nachname: string } {
  const b = d.besetzungen.find((x) => x.stelle_id === stelleId);
  const p = b ? d.personen.find((x) => x.$id === b.person_id) : undefined;
  return { vorname: (p?.vorname ?? "").trim(), nachname: (p?.nachname ?? "").trim() };
}

/** Vergleicht Entwurf und Ausgangsstand. Reihenfolge: anlegen, verschieben, zuordnen, Inhalte, Personen, entfernen. */
export function berechneAenderungen(start: Organigrammdaten, entwurf: Organigrammdaten): Speicheranfrage {
  const alt = new Map(start.stellen.map((s) => [s.$id, s]));
  const neu = new Map(entwurf.stellen.map((s) => [s.$id, s]));
  const elternNeu = new Map(entwurf.stellen.map((s) => [s.$id, s.geleitet_von ?? null]));
  const anlegen: ServerAenderung[] = [];
  const verschieben: ServerAenderung[] = [];
  const zuordnen: ServerAenderung[] = [];
  const entfernen: ServerAenderung[] = [];
  const inhalte: ServerAenderung[] = [];
  const personen: ServerAenderung[] = [];
  const titel: Speicheranfrage["titel"] = {};

  const angelegt = [...neu.values()].filter((s) => !alt.has(s.$id)).sort((a, b) => tiefe(a.$id, elternNeu) - tiefe(b.$id, elternNeu));
  for (const s of angelegt) {
    anlegen.push({
      art: "stelle_anlegen",
      stelle: { id: s.$id, geleitet_von: s.geleitet_von ?? null, abteilung: s.abteilung_id ?? null, sortierung: typeof s.sortierung === "number" ? s.sortierung : 0 },
    });
    const t = leseI18n(s.titel_i18n);
    if (Object.keys(t).length) titel[s.$id] = t;
    // Aufgaben, Symbole und Markierung einer neuen Stelle gehen als eigene Inhaltsänderung hinterher.
    const a = leseI18n(s.aufgaben_i18n);
    const rest: ServerAenderung = { art: "stelle_inhalt", id: s.$id };
    if (Object.keys(a).length) rest.aufgaben = a;
    if (s.symbole?.length) rest.symbole = s.symbole;
    if (s.markierung_id) rest.markierung = s.markierung_id;
    if (Object.keys(rest).length > 2) inhalte.push(rest);
    const p = personDerStelle(entwurf, s.$id);
    if (p.vorname || p.nachname) personen.push({ art: "stelle_person", id: s.$id, ...p });
  }
  for (const [id, a] of alt) {
    const n = neu.get(id);
    if (!n) {
      entfernen.push({ art: "stelle_entfernen", id });
      continue;
    }
    if ((a.geleitet_von ?? null) !== (n.geleitet_von ?? null)) verschieben.push({ art: "stelle_verschieben", id, neue_leitung: n.geleitet_von ?? null });
    if ((a.abteilung_id ?? null) !== (n.abteilung_id ?? null)) zuordnen.push({ art: "stelle_zuordnen", id, abteilung: n.abteilung_id ?? null });
    const inhalt: ServerAenderung = { art: "stelle_inhalt", id };
    const [ta, tn] = [sortiert(leseI18n(a.titel_i18n)), sortiert(leseI18n(n.titel_i18n))];
    const [aa, an] = [sortiert(leseI18n(a.aufgaben_i18n)), sortiert(leseI18n(n.aufgaben_i18n))];
    if (!gleich(ta, tn)) inhalt.titel = tn;
    if (!gleich(aa, an)) inhalt.aufgaben = an;
    if (!gleich(a.symbole ?? [], n.symbole ?? [])) inhalt.symbole = n.symbole ?? [];
    if ((a.markierung_id ?? null) !== (n.markierung_id ?? null)) inhalt.markierung = n.markierung_id ?? "";
    if (Object.keys(inhalt).length > 2) inhalte.push(inhalt);
    const [pa, pn] = [personDerStelle(start, id), personDerStelle(entwurf, id)];
    if (!gleich(pa, pn)) personen.push({ art: "stelle_person", id, ...pn });
  }
  return { einrichtung_id: start.einrichtung?.$id ?? "", aenderungen: [...anlegen, ...verschieben, ...zuordnen, ...inhalte, ...personen, ...entfernen], titel };
}
