// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Anmeldung über Appwrite (E-Mail und Passwort) per REST, ohne Zusatzbibliothek.
// Ablauf: Die Anwendung meldet den Nutzer mit dem Server-Schlüssel an; Appwrite liefert dabei das
// Sitzungsgeheimnis im Antworttext. Es wird NUR in einem httpOnly-Cookie abgelegt (für Skripte im
// Browser unlesbar). Rollen kommen aus der Team-Mitgliedschaft in der Einrichtung
// (Team-ID = Einrichtungs-ID) und werden bei jedem Aufruf neu vom Server gelesen.

import type { Abrufen, AbrufKonfig } from "./appwrite";

export const COOKIE_NAME = "rooted_sitzung";
/** Sitzungsdauer des Cookies in Sekunden (7 Tage); Appwrite begrenzt die Sitzung zusätzlich selbst. */
export const COOKIE_DAUER = 7 * 24 * 60 * 60;

/** Der angemeldete Nutzer mit seinen Rollen in der Einrichtung. */
export interface Nutzer {
  id: string;
  name: string;
  /** Rollen im Team der Einrichtung, z. B. ["owner"] oder ["struktur_bearbeiten", "abt_kita"]. */
  rollen: string[];
  /** Appwrite-Labels des Kontos, z. B. "betreiber". */
  labels: string[];
}

const kodiere = encodeURIComponent;
const ID_FORM = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;
const kopf = (konf: AbrufKonfig, extra: Record<string, string> = {}) => ({
  "X-Appwrite-Project": konf.projekt,
  Accept: "application/json",
  ...extra,
});
const alsTexte = (w: unknown): string[] => (Array.isArray(w) ? w.filter((x): x is string => typeof x === "string") : []);

/**
 * Meldet an. Ergebnis: das Sitzungsgeheimnis, oder null bei falschen Zugangsdaten.
 * Bewusst KEINE Unterscheidung „Konto unbekannt“ / „Passwort falsch“ (Schutz vor Ausspähen von Konten).
 */
export async function meldeAn(konf: AbrufKonfig, email: string, passwort: string, abrufen: Abrufen = fetch): Promise<string | null> {
  if (email.length > 320 || passwort.length > 256 || !email || !passwort) return null;
  const antwort = await abrufen(`${konf.endpoint}/account/sessions/email`, {
    method: "POST",
    headers: kopf(konf, { "X-Appwrite-Key": konf.schluessel, "Content-Type": "application/json" }),
    body: JSON.stringify({ email, password: passwort }),
    cache: "no-store",
  });
  if (antwort.status === 401 || antwort.status === 400 || antwort.status === 429) return null;
  if (!antwort.ok) throw new Error(`Anmeldung fehlgeschlagen (HTTP ${antwort.status}).`);
  const daten = (await antwort.json()) as { secret?: unknown };
  return typeof daten.secret === "string" && daten.secret ? daten.secret : null;
}

/**
 * Liest Nutzer und Rollen zu einem Sitzungsgeheimnis. null = nicht (mehr) angemeldet.
 * Wer kein Mitglied im Team der Einrichtung ist, hat keine Rollen (rollen = []).
 */
export async function ladeNutzer(konf: AbrufKonfig, geheimnis: string | undefined, abrufen: Abrufen = fetch): Promise<Nutzer | null> {
  if (!geheimnis || geheimnis.length > 512) return null;
  const einrichtung = konf.einrichtungId ?? "";
  const konto = await abrufen(`${konf.endpoint}/account`, { headers: kopf(konf, { "X-Appwrite-Session": geheimnis }), cache: "no-store" });
  if (konto.status === 401) return null;
  if (!konto.ok) throw new Error(`Abruf des Kontos fehlgeschlagen (HTTP ${konto.status}).`);
  const k = (await konto.json()) as { $id?: unknown; name?: unknown; labels?: unknown };
  if (typeof k.$id !== "string" || !ID_FORM.test(k.$id)) return null;

  let rollen: string[] = [];
  if (ID_FORM.test(einrichtung)) {
    const url = new URL(`${konf.endpoint}/teams/${kodiere(einrichtung)}/memberships`);
    url.searchParams.append("queries[]", JSON.stringify({ method: "equal", attribute: "userId", values: [k.$id] }));
    // Mit Server-Schlüssel gelesen: Die Rollen sollen nicht von Datenschutz-Einstellungen
    // der Mitgliederliste abhängen.
    const m = await abrufen(url, { headers: kopf(konf, { "X-Appwrite-Key": konf.schluessel }), cache: "no-store" });
    if (!m.ok) throw new Error(`Abruf der Mitgliedschaft fehlgeschlagen (HTTP ${m.status}).`);
    const liste = ((await m.json()) as { memberships?: { userId?: unknown; confirm?: unknown; roles?: unknown }[] }).memberships ?? [];
    // Nur bestätigte Mitgliedschaften zählen (eine bloße Einladung gibt noch keine Rechte).
    const eigene = liste.find((x) => x.userId === k.$id && x.confirm === true);
    rollen = eigene ? alsTexte(eigene.roles) : [];
  }
  return { id: k.$id, name: typeof k.name === "string" ? k.name : "", rollen, labels: alsTexte(k.labels) };
}

/** Beendet die Sitzung in Appwrite (Fehler dabei sind unkritisch: das Cookie wird ohnehin gelöscht). */
export async function meldeAb(konf: AbrufKonfig, geheimnis: string, abrufen: Abrufen = fetch): Promise<void> {
  try {
    await abrufen(`${konf.endpoint}/account/sessions/current`, { method: "DELETE", headers: kopf(konf, { "X-Appwrite-Session": geheimnis }), cache: "no-store" });
  } catch {
    /* Netzwerkfehler: Sitzung läuft in Appwrite von selbst ab */
  }
}
