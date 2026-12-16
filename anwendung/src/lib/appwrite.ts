// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Schlanker Zugriff auf die Appwrite-Datenbank über die REST-Schnittstelle.
// Bewusst ohne Zusatzbibliothek (nur `fetch`), damit der Code überschaubar bleibt.
// Alle Abfragen sind auf EINE Einrichtung beschränkt (Mandantentrennung).

const SEITENGROESSE = 100; // Appwrite liefert höchstens 100 Zeilen je Abruf
const MAX_SEITEN = 50; // Obergrenze: 5000 Zeilen je Tabelle (Schutz vor Überlastung)

import type { Konfig } from "./konfig";
import type { EinrichtungZeile, Rohdaten, Tabellen } from "./typen";

const kodiere = encodeURIComponent;

/** Wie `fetch`; in Tests wird eine Attrappe übergeben. */
export type Abrufen = (url: string | URL, init?: RequestInit) => Promise<Response>;

/** Die Teile der Konfiguration, die für den Abruf nötig sind. */
export type AbrufKonfig = Pick<Konfig, "endpoint" | "projekt" | "schluessel" | "datenbank"> &
  Partial<Pick<Konfig, "einrichtungId" | "cacheSekunden">>;

/** Holt ALLE Zeilen einer Tabelle für eine Einrichtung (seitenweise). */
export async function holeZeilen<T extends { $id: string } = { $id: string }>(
  konf: AbrufKonfig,
  tabelle: string,
  einrichtungId: string,
  abrufen: Abrufen = fetch,
): Promise<T[]> {
  const zeilen: T[] = [];
  let letzte: string | null = null;

  for (let seite = 0; seite < MAX_SEITEN; seite++) {
    const abfragen: { method: string; attribute?: string; values: unknown[] }[] = [
      { method: "equal", attribute: "einrichtung_id", values: [einrichtungId] },
      { method: "limit", values: [SEITENGROESSE] },
    ];
    if (letzte) abfragen.push({ method: "cursorAfter", values: [letzte] });

    const url = new URL(
      `${konf.endpoint}/tablesdb/${kodiere(konf.datenbank)}/tables/${kodiere(tabelle)}/rows`,
    );
    for (const a of abfragen) url.searchParams.append("queries[]", JSON.stringify(a));

    const antwort = await abrufen(url, {
      headers: {
        "X-Appwrite-Project": konf.projekt,
        "X-Appwrite-Key": konf.schluessel,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!antwort.ok) {
      // Keine Einzelheiten nach außen: Schlüssel/Adressen gehören nicht in Fehlermeldungen.
      throw new Error(`Appwrite-Abruf der Tabelle „${tabelle}“ fehlgeschlagen (HTTP ${antwort.status}).`);
    }
    const daten = (await antwort.json()) as { rows?: unknown };
    const neue: T[] = Array.isArray(daten.rows) ? daten.rows : [];
    zeilen.push(...neue);
    const letzteZeile = neue[neue.length - 1];
    if (neue.length < SEITENGROESSE || !letzteZeile) break;
    letzte = letzteZeile.$id;
  }
  return zeilen;
}

// Zwischenspeicher im Arbeitsspeicher des Servers: gleiche Anfragen innerhalb weniger
// Sekunden brauchen keine neuen Datenbankabrufe. Der Schlüssel enthält nie das Geheimnis.
const zwischenspeicher = new Map<string, { bis: number; daten: Rohdaten }>();
const MAX_EINTRAEGE = 20;

/** Lädt alles, was für die Baumansicht nötig ist, parallel (mit kurzem Zwischenspeicher). */
export async function ladeOrganigramm(konf: AbrufKonfig, abrufen: Abrufen = fetch, jetzt: () => number = Date.now): Promise<Rohdaten> {
  const sekunden = konf.cacheSekunden ?? 0;
  if (sekunden <= 0) return ladeOrganigrammFrisch(konf, abrufen);
  const schluessel = `${konf.endpoint}|${konf.projekt}|${konf.datenbank}|${konf.einrichtungId}`;
  const treffer = zwischenspeicher.get(schluessel);
  if (treffer && treffer.bis > jetzt()) return treffer.daten;
  const daten = await ladeOrganigrammFrisch(konf, abrufen);
  const aeltester = zwischenspeicher.keys().next().value;
  if (zwischenspeicher.size >= MAX_EINTRAEGE && aeltester !== undefined) zwischenspeicher.delete(aeltester);
  zwischenspeicher.set(schluessel, { bis: jetzt() + sekunden * 1000, daten });
  return daten;
}

async function ladeOrganigrammFrisch(konf: AbrufKonfig, abrufen: Abrufen): Promise<Rohdaten> {
  const id = konf.einrichtungId ?? "";
  const [einrichtung, abteilungen, stellen, personen, besetzungen, symbole, markierungen] = await Promise.all([
    holeEinrichtung(konf, id, abrufen),
    holeZeilen<Tabellen["abteilungen"][number]>(konf, "abteilungen", id, abrufen),
    holeZeilen<Tabellen["stellen"][number]>(konf, "stellen", id, abrufen),
    holeZeilen<Tabellen["personen"][number]>(konf, "personen", id, abrufen),
    holeZeilen<Tabellen["besetzungen"][number]>(konf, "besetzungen", id, abrufen),
    holeZeilen<Tabellen["symbole"][number]>(konf, "symbole", id, abrufen),
    holeZeilen<Tabellen["markierungen"][number]>(konf, "markierungen", id, abrufen),
  ]);
  return { einrichtung, abteilungen, stellen, personen, besetzungen, symbole, markierungen };
}

async function holeEinrichtung(konf: AbrufKonfig, id: string, abrufen: Abrufen): Promise<EinrichtungZeile | null> {
  const url = `${konf.endpoint}/tablesdb/${kodiere(konf.datenbank)}/tables/einrichtungen/rows/${kodiere(id)}`;
  const antwort = await abrufen(url, {
    headers: { "X-Appwrite-Project": konf.projekt, "X-Appwrite-Key": konf.schluessel, Accept: "application/json" },
    cache: "no-store",
  });
  if (antwort.status === 404) return null;
  if (!antwort.ok) throw new Error(`Appwrite-Abruf der Einrichtung fehlgeschlagen (HTTP ${antwort.status}).`);
  return (await antwort.json()) as EinrichtungZeile;
}

/** Das gespeicherte Erscheinungsbild der Einrichtung (eine Zeile) oder null. */
export async function ladeErscheinungsbild(konf: AbrufKonfig, abrufen: Abrufen = fetch): Promise<{ id: string; farben_json: string | null } | null> {
  const zeilen = await holeZeilen<{ $id: string; farben_json?: string | null }>(konf, "erscheinungsbild", konf.einrichtungId ?? "", abrufen);
  const z = zeilen[0];
  return z ? { id: z.$id, farben_json: typeof z.farben_json === "string" ? z.farben_json : null } : null;
}
