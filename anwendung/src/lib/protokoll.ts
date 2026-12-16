// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Änderungsprotokoll (Issue #46): liest die Tabelle `aenderungen` mit der SITZUNG des Nutzers –
// Appwrite entscheidet über die Zeilenrechte, wer das Protokoll sehen darf (nur Verwalter).
// Gespeichert wird nur eine Nutzer-Kennung, kein Name und keine E-Mail.

import type { Abrufen, AbrufKonfig } from "./appwrite";

export interface ProtokollEintrag {
  id: string;
  zeit: string;
  art: string;
  objekt: string;
  akteur: string;
  quelle: string;
  ergebnis: string;
}

const kurz = (w: unknown, max = 64): string => (typeof w === "string" ? w.replace(/[\u0000-\u001f]/g, " ").slice(0, max) : "");

/** Liest die Antwort von Appwrite streng: nur bekannte Felder, Längen begrenzt. */
export function leseProtokoll(antwort: unknown): ProtokollEintrag[] {
  const zeilen = (antwort as { rows?: unknown } | null)?.rows;
  if (!Array.isArray(zeilen)) return [];
  return zeilen.map((z: Record<string, unknown>) => ({
    id: kurz(z.$id, 36),
    zeit: kurz(z.$createdAt, 40),
    art: kurz(z.art, 32),
    objekt: kurz(z.objekt_id, 36),
    akteur: kurz(z.akteur, 128),
    quelle: kurz(z.quelle, 32),
    ergebnis: kurz(z.ergebnis, 32),
  }));
}

/** Die letzten Einträge der Einrichtung, neueste zuerst. */
export async function ladeProtokoll(konf: AbrufKonfig, geheimnis: string, einrichtungId: string, grenze = 100, abrufen: Abrufen = fetch): Promise<ProtokollEintrag[]> {
  const url = new URL(`${konf.endpoint}/tablesdb/${encodeURIComponent(konf.datenbank)}/tables/aenderungen/rows`);
  for (const q of [
    { method: "equal", attribute: "einrichtung_id", values: [einrichtungId] },
    { method: "orderDesc", attribute: "$createdAt" },
    { method: "limit", values: [Math.min(Math.max(grenze, 1), 100)] },
  ]) {
    url.searchParams.append("queries[]", JSON.stringify(q));
  }
  const antwort = await abrufen(url, {
    headers: { "X-Appwrite-Project": konf.projekt, "X-Appwrite-Session": geheimnis, Accept: "application/json" },
    cache: "no-store",
  });
  if (!antwort.ok) throw new Error(`Protokoll lesen fehlgeschlagen (HTTP ${antwort.status}).`);
  return leseProtokoll(await antwort.json());
}

/** Lesbarer Name der Änderungsart; Unbekanntes wird unverändert (aber nur als Text) gezeigt. */
export const ART_TEXTE: Record<string, string> = {
  stelle_anlegen: "Stelle angelegt",
  stelle_verschieben: "Stelle verschoben",
  stelle_zuordnen: "Abteilung zugeordnet",
  stelle_entfernen: "Stelle entfernt",
  stelle_inhalt: "Inhalt geändert",
  stelle_person: "Person geändert",
};
