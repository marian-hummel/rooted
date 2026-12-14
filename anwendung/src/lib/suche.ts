// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Suche und Filter über den Baum (reine Funktionen, ohne Browser und ohne Datenbank).
// Gesucht wird in Position, Namen, Abteilung, Aufgaben, Symbol-Erklärungen und Markierung –
// ohne Rücksicht auf Groß-/Kleinschreibung und Umlaute („Hausmeister“ findet „hausmeister“,
// „schueler“ findet „Schüler“). Mehrere Wörter müssen alle vorkommen.

import type { Filter, Knoten } from "./typen";

/** Vereinfacht Text für den Vergleich: klein, ohne Akzente, ß → ss, ä/ö/ü → a/o/u. */
export function normalisiere(text: unknown): string {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Zweite Schreibweise für Umlaute: ä → ae, ö → oe, ü → ue („Schüler“ ↔ „schueler“). */
function normalisiereUmlautAlsE(text: unknown): string {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Alle Knoten des Baums als Karte id → Knoten. */
export function alleKnoten(wurzeln: Knoten[]): Map<string, Knoten> {
  // Tiefensuche in der Lesereihenfolge des Baums (wichtig für „nächster Treffer“).
  const karte = new Map<string, Knoten>();
  const stapel = [...wurzeln].reverse();
  for (let k = stapel.pop(); k; k = stapel.pop()) {
    if (karte.has(k.id)) continue; // Schutz vor Kreisen
    karte.set(k.id, k);
    stapel.push(...[...k.kinder].reverse());
  }
  return karte;
}

/** Karte id → Kennung der Leitung (ohne Wurzel). */
export function elternKarte(wurzeln: Knoten[]): Map<string, string> {
  const eltern = new Map<string, string>();
  const stapel = [...wurzeln];
  const gesehen = new Set<string>();
  for (let k = stapel.pop(); k; k = stapel.pop()) {
    if (gesehen.has(k.id)) continue;
    gesehen.add(k.id);
    for (const kind of k.kinder) {
      eltern.set(kind.id, k.id);
      stapel.push(kind);
    }
  }
  return eltern;
}

function heuhaufen(k: Knoten): [string, string] {
  const roh = [
      k.titel,
      k.abteilungName,
      k.markierung?.text,
      ...k.personen.map((p) => `${p.vorname} ${p.nachname}`),
      ...k.aufgaben,
      ...k.symbole.map((y) => y.text),
    ].join(" \n ");
  return [normalisiere(roh), normalisiereUmlautAlsE(roh)];
}

/** Gibt es überhaupt ein Suchkriterium? */
export function hatKriterium(f: Partial<Filter> | null | undefined): boolean {
  return Boolean(
    f && (normalisiere(f.text).trim() !== "" || f.abteilungen?.size || f.markierungen?.size || f.symbole?.size || f.status),
  );
}

/**
 * Liefert die Kennungen aller Treffer – oder null, wenn nichts gesucht wird.
 * f = { text, abteilungen: Set, markierungen: Set, symbole: Set, status: "besetzt"|"unbesetzt"|"" }
 * Innerhalb einer Filtergruppe gilt „oder“, zwischen den Gruppen „und“.
 */
export function suche(knoten: Map<string, Knoten>, f: Partial<Filter> | null | undefined): Set<string> | null {
  if (!f || !hatKriterium(f)) return null;
  const woerter = String(f.text ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w): [string, string] => [normalisiere(w), normalisiereUmlautAlsE(w)]);
  const treffer: string[] = [];
  const { abteilungen, markierungen, symbole } = f;
  for (const k of knoten.values()) {
    if (abteilungen?.size && !(k.abteilungId !== null && abteilungen.has(k.abteilungId))) continue;
    if (markierungen?.size && !(k.markierung && markierungen.has(k.markierung.id))) continue;
    if (symbole?.size && !k.symbole.some((y) => symbole.has(y.id))) continue;
    if (f.status === "besetzt" && k.personen.length === 0) continue;
    if (f.status === "unbesetzt" && k.personen.length > 0) continue;
    if (woerter.length) {
      const [h1, h2] = heuhaufen(k);
      if (!woerter.every(([w1, w2]) => h1.includes(w1) || h2.includes(w2))) continue;
    }
    treffer.push(k.id);
  }
  return new Set(treffer);
}

/** Alle Leitungen oberhalb der Treffer – diese müssen aufgeklappt sein, damit man sie sieht. */
export function vorfahren(trefferIds: Iterable<string>, eltern: Map<string, string>): Set<string> {
  const ergebnis = new Set<string>();
  for (const id of trefferIds) {
    let aktuell = eltern.get(id);
    let tiefe = 0;
    while (aktuell && !ergebnis.has(aktuell) && tiefe++ < 100) {
      ergebnis.add(aktuell);
      aktuell = eltern.get(aktuell);
    }
  }
  return ergebnis;
}
