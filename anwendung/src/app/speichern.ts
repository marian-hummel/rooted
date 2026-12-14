// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Server-Aktion „Speichern“: ruft die Appwrite-Function `aenderungen` mit der Sitzung des
// angemeldeten Nutzers auf. Verbindlich prüft die Function (Rechte, Regeln); die App sendet nur.

"use server";

import { cookies, headers } from "next/headers";
import { leseKonfig } from "../lib/konfig";
import { COOKIE_NAME } from "../lib/sitzung";
import type { Speicheranfrage } from "../lib/speichern";

export interface SpeicherErgebnis {
  ok: boolean;
  /** Meldungen des Kerns zu abgelehnten Änderungen (Codes, siehe fehlertexte.ts). */
  abgelehnt: { code: string; wert?: unknown }[];
  /** Kurzer Fehlercode, wenn die ganze Anfrage scheiterte. */
  fehler?: string;
}

export async function speichereAenderungen(anfrage: Speicheranfrage): Promise<SpeicherErgebnis> {
  const geheimnis = (await cookies()).get(COOKIE_NAME)?.value;
  if (!geheimnis) return { ok: false, abgelehnt: [], fehler: "nicht_angemeldet" };
  let konf;
  try {
    konf = leseKonfig(await headers());
  } catch {
    return { ok: false, abgelehnt: [], fehler: "server" };
  }
  // Die Einrichtung ist festgelegt – nie der Angabe aus dem Browser vertrauen.
  const body = JSON.stringify({ ...anfrage, einrichtung_id: konf.einrichtungId });
  if (body.length > 200_000) return { ok: false, abgelehnt: [], fehler: "zu_gross" };
  try {
    const antwort = await fetch(`${konf.endpoint}/functions/aenderungen/executions`, {
      method: "POST",
      headers: { "X-Appwrite-Project": konf.projekt, "X-Appwrite-Session": geheimnis, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ body, async: false, path: "/", method: "POST" }),
      cache: "no-store",
    });
    if (antwort.status === 401) return { ok: false, abgelehnt: [], fehler: "nicht_angemeldet" };
    if (!antwort.ok) return { ok: false, abgelehnt: [], fehler: "server" };
    const ausfuehrung = (await antwort.json()) as { responseStatusCode?: number; responseBody?: string };
    const inhalt = JSON.parse(ausfuehrung.responseBody || "{}") as { ergebnisse?: { ok: boolean; grund?: { code: string; wert?: unknown } }[]; fehler?: string | { code?: string } };
    if ((ausfuehrung.responseStatusCode ?? 500) >= 400) return { ok: false, abgelehnt: [], fehler: typeof inhalt.fehler === "string" ? inhalt.fehler : (inhalt.fehler?.code ?? "server") };
    const abgelehnt = (inhalt.ergebnisse ?? []).flatMap((e) => (e.ok || !e.grund ? [] : [e.grund]));
    return { ok: abgelehnt.length === 0, abgelehnt };
  } catch (e) {
    console.error("Speichern fehlgeschlagen:", e instanceof Error ? e.message : e);
    return { ok: false, abgelehnt: [], fehler: "server" };
  }
}
