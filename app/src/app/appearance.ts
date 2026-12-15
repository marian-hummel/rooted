// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Server-Aktion „Für alle speichern“: schreibt das Erscheinungsbild der Einrichtung.
// Prüfung in drei Schichten: (1) Rechte aus der Team-Rolle mit dem Rust-Kern, (2) Kontrast mit
// dem Rust-Kern, (3) Appwrite selbst über die Zeilenrechte – geschrieben wird mit der Sitzung des
// Nutzers, nicht mit dem Server-Schlüssel.

"use server";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cookies, headers } from "next/headers";
import { holeZeilen } from "../lib/appwrite";
import { alsServerText, leseEinstellungen } from "../lib/einstellungen";
import { fehlertext } from "../lib/fehlertexte";
import { type Kern, ladeKernAusBytes } from "../lib/kern";
import { leseKonfig } from "../lib/konfig";
import { COOKIE_NAME, ladeNutzer } from "../lib/sitzung";

export interface ErscheinungsbildErgebnis {
  ok: boolean;
  /** Lesbare Meldung (bei Ablehnung), sonst leer. */
  meldung: string;
}

let kern: Kern | null = null;
async function serverKern(): Promise<Kern> {
  kern ??= ladeKernAusBytes(await readFile(join(process.cwd(), "public", "kern", "kern_bg.wasm")));
  return kern;
}

export async function speichereErscheinungsbild(roh: string, sprache = "de"): Promise<ErscheinungsbildErgebnis> {
  const geheimnis = (await cookies()).get(COOKIE_NAME)?.value;
  let konf;
  try {
    konf = leseKonfig(await headers());
  } catch {
    return { ok: false, meldung: "server" };
  }
  try {
    const nutzer = await ladeNutzer(konf, geheimnis);
    if (!nutzer) return { ok: false, meldung: "nicht_angemeldet" };
    const k = await serverKern();
    const recht = k.darf(nutzer.rollen, "erscheinungsbild_aendern");
    if (!("erlaubt" in recht) || !recht.erlaubt) return { ok: false, meldung: fehlertext("grund" in recht ? recht.grund : null, sprache) };

    // Nur das Erlaubte speichern: erst streng lesen, dann neu schreiben.
    const einst = leseEinstellungen(roh);
    const befunde = k.pruefeFarben(einst.farben);
    if (befunde.length > 0) return { ok: false, meldung: fehlertext(befunde[0], sprache) };
    const text = alsServerText(einst);
    if (text.length > 2000) return { ok: false, meldung: "zu_gross" };

    const zeile = (await holeZeilen<{ $id: string }>(konf, "erscheinungsbild", konf.einrichtungId))[0];
    if (!zeile) return { ok: false, meldung: "server" };
    const antwort = await fetch(`${konf.endpoint}/tablesdb/${encodeURIComponent(konf.datenbank)}/tables/erscheinungsbild/rows/${encodeURIComponent(zeile.$id)}`, {
      method: "PATCH",
      headers: { "X-Appwrite-Project": konf.projekt, "X-Appwrite-Session": geheimnis ?? "", "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ data: { farben_json: text } }),
      cache: "no-store",
    });
    if (!antwort.ok) return { ok: false, meldung: antwort.status === 401 || antwort.status === 403 ? "nicht_erlaubt" : "server" };
    return { ok: true, meldung: "" };
  } catch (e) {
    console.error("Erscheinungsbild speichern fehlgeschlagen:", e instanceof Error ? e.message : e);
    return { ok: false, meldung: "server" };
  }
}
