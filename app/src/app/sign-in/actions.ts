// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Server-Aktionen für Anmelden und Abmelden. Next.js prüft bei Aktionen die Herkunft der
// Anfrage selbst (Schutz vor fremden Formularen).

"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { leseKonfig } from "../../lib/konfig";
import { COOKIE_DAUER, COOKIE_NAME, meldeAb, meldeAn } from "../../lib/sitzung";

export interface AnmeldeZustand {
  fehler: string | null;
}

export async function anmelden(_alt: AnmeldeZustand, formular: FormData): Promise<AnmeldeZustand> {
  const email = String(formular.get("email") ?? "").trim();
  const passwort = String(formular.get("passwort") ?? "");
  let geheimnis: string | null;
  let sicher: boolean;
  try {
    const konf = leseKonfig(await headers());
    sicher = konf.endpoint.startsWith("https://");
    geheimnis = await meldeAn(konf, email, passwort);
  } catch (e) {
    console.error("Anmeldung nicht möglich:", e instanceof Error ? e.message : e);
    return { fehler: "Die Anmeldung ist gerade nicht möglich. Bitte später erneut versuchen." };
  }
  if (!geheimnis) return { fehler: "E-Mail oder Passwort stimmt nicht." };
  (await cookies()).set(COOKIE_NAME, geheimnis, { httpOnly: true, secure: sicher, sameSite: "lax", path: "/", maxAge: COOKIE_DAUER });
  redirect("/");
}

export async function abmelden(): Promise<void> {
  const speicher = await cookies();
  const geheimnis = speicher.get(COOKIE_NAME)?.value;
  if (geheimnis) {
    try {
      await meldeAb(leseKonfig(await headers()), geheimnis);
    } catch {
      /* Konfiguration fehlt: Cookie wird trotzdem gelöscht */
    }
  }
  speicher.delete(COOKIE_NAME);
  redirect("/");
}
