// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Speichern der Struktur: Der Entwurf im Browser wird mit dem Ausgangsstand verglichen und in
// die Änderungsliste der Function `aenderungen` übersetzt (Rust-Kern prüft auf dem Server
// Rechte und Baum-Regeln). Reine Funktionen, ohne Netz – gut testbar.
//
// Was die Function heute kann: Stellen anlegen, verschieben, einer Abteilung zuordnen, entfernen
// und Inhalte ändern (Titel, Aufgaben, Symbole, Markierung). Personen werden noch nicht gespeichert
// (siehe README, Grenzen).

import { leseI18n } from "./baumdaten";
import type { Organigrammdaten, StelleZeile } from "./typen";

export type ServerAenderung =
  | { art: "stelle_anlegen"; stelle: { id: string; geleitet_von: string | null; abteilung: string | null; sortierung: number } }
  | { art: "stelle_verschieben"; id: string; neue_leitung: string | null }
  | { art: "stelle_zuordnen"; id: string; abteilung: string | null }
  | { art: "stelle_entfernen"; id: string }
  | { art: "stelle_inhalt"; id: string; titel?: Record<string, string>; aufgaben?: Record<string, string>; symbole?: string[]; markierung?: string };

export interface Speicheranfrage {
  einrichtung_id: string;
  aenderungen: ServerAenderung[];
  /** Bezeichnungen neuer Stellen je Sprache. */
  titel: Record<string, Record<string, string>>;
}

/** Tiefe einer Stelle im Entwurf (Eltern zuerst anlegen). Zyklen brechen bei 100 ab. */
function tiefe(id: string, eltern: Map<string, string | null>): number {
  let n = 0;
  for (let k: string | null | undefined = eltern.get(id); k && n < 100; k = eltern.get(k)) n++;
  return n;
}

/** Sprachen, in denen sich ein Text geändert hat (Wert "" = Sprache gelöscht). */
function textUnterschied(alt: unknown, neu: unknown): Record<string, string> | null {
  const a = leseI18n(alt);
  const n = leseI18n(neu);
  const diff: Record<string, string> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(n)])) if ((a[k] ?? "") !== (n[k] ?? "")) diff[k] = n[k] ?? "";
  return Object.keys(diff).length ? diff : null;
}

const gleicheListe = (a: readonly string[] | null | undefined, b: readonly string[] | null | undefined) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);

/** Eine Änderung je geändertem Feld (so greift beim Abgleich „später gewinnt“ je Feld). */
function inhaltsAenderungen(
  a: Pick<StelleZeile, "$id" | "aufgaben_i18n" | "symbole" | "markierung_id"> & { titel_i18n?: unknown },
  n: StelleZeile,
  mitTitel: boolean,
): ServerAenderung[] {
  const id = n.$id;
  const aus: ServerAenderung[] = [];
  const t = mitTitel ? textUnterschied(a.titel_i18n, n.titel_i18n) : null;
  if (t) aus.push({ art: "stelle_inhalt", id, titel: t });
  const auf = textUnterschied(a.aufgaben_i18n, n.aufgaben_i18n);
  if (auf) aus.push({ art: "stelle_inhalt", id, aufgaben: auf });
  if (!gleicheListe(a.symbole, n.symbole)) aus.push({ art: "stelle_inhalt", id, symbole: [...(n.symbole ?? [])] });
  if ((a.markierung_id ?? null) !== (n.markierung_id ?? null)) aus.push({ art: "stelle_inhalt", id, markierung: n.markierung_id ?? "" });
  return aus;
}

/** Vergleicht Entwurf und Ausgangsstand. Reihenfolge: anlegen, verschieben, zuordnen, entfernen. */
export function berechneAenderungen(start: Organigrammdaten, entwurf: Organigrammdaten): Speicheranfrage {
  const alt = new Map(start.stellen.map((s) => [s.$id, s]));
  const neu = new Map(entwurf.stellen.map((s) => [s.$id, s]));
  const elternNeu = new Map(entwurf.stellen.map((s) => [s.$id, s.geleitet_von ?? null]));
  const anlegen: ServerAenderung[] = [];
  const verschieben: ServerAenderung[] = [];
  const zuordnen: ServerAenderung[] = [];
  const entfernen: ServerAenderung[] = [];
  const inhalt: ServerAenderung[] = [];
  const titel: Speicheranfrage["titel"] = {};

  const angelegt = [...neu.values()].filter((s) => !alt.has(s.$id)).sort((a, b) => tiefe(a.$id, elternNeu) - tiefe(b.$id, elternNeu));
  for (const s of angelegt) {
    anlegen.push({
      art: "stelle_anlegen",
      stelle: { id: s.$id, geleitet_von: s.geleitet_von ?? null, abteilung: s.abteilung_id ?? null, sortierung: typeof s.sortierung === "number" ? s.sortierung : 0 },
    });
    const t = leseI18n(s.titel_i18n);
    if (Object.keys(t).length) titel[s.$id] = t;
    // Neue Stelle: übrige Inhalte als eigene Änderung (Titel steht schon in `titel`).
    const leer = { $id: s.$id, aufgaben_i18n: null, symbole: [], markierung_id: null };
    inhalt.push(...inhaltsAenderungen(leer, s, false));
  }
  for (const [id, a] of alt) {
    const n = neu.get(id);
    if (!n) {
      entfernen.push({ art: "stelle_entfernen", id });
      continue;
    }
    if ((a.geleitet_von ?? null) !== (n.geleitet_von ?? null)) verschieben.push({ art: "stelle_verschieben", id, neue_leitung: n.geleitet_von ?? null });
    if ((a.abteilung_id ?? null) !== (n.abteilung_id ?? null)) zuordnen.push({ art: "stelle_zuordnen", id, abteilung: n.abteilung_id ?? null });
    inhalt.push(...inhaltsAenderungen(a, n, true));
  }
  return { einrichtung_id: start.einrichtung?.$id ?? "", aenderungen: [...anlegen, ...verschieben, ...zuordnen, ...inhalt, ...entfernen], titel };
}
