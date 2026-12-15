// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft nach einer Veröffentlichung (Appwrite-Site, Auto-Deploy von `main`), ob die
// Testumgebung im Netz antwortet: Startseite, Anmeldeseite und /status.
// Es werden nur öffentliche Seiten abgerufen – keine Zugangsdaten, keine Datenbank.
//
// Aufruf:
//   ROOTED_SITE_URL=https://meine-site.appwrite.network bun scripts/live_pruefen.ts
//   bun scripts/live_pruefen.ts https://meine-site.appwrite.network
// Ein Deployment braucht etwa 2–4 Minuten; das Skript versucht es deshalb bis zu 12 Mal
// im Abstand von 20 Sekunden (mit `--einmal` nur ein Versuch).
// Ende-Code 0 = alles in Ordnung, 1 = etwas stimmt nicht (Text sagt was).

const argumente = process.argv.slice(2);
const einmal = argumente.includes("--einmal");
const basis = (argumente.find((a) => !a.startsWith("--")) ?? process.env.ROOTED_SITE_URL ?? "").replace(/\/+$/, "");

/** Nur https (oder localhost) – die Adresse kommt aus der Umgebung, nicht aus dem Code. */
export function pruefeAdresse(adresse: string): string {
  let url: URL;
  try {
    url = new URL(adresse);
  } catch {
    throw new Error("Adresse fehlt oder ist ungültig (ROOTED_SITE_URL oder erstes Argument).");
  }
  const lokal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(lokal && url.protocol === "http:")) {
    throw new Error("Nur https-Adressen sind erlaubt (http nur für localhost).");
  }
  return url.origin;
}

/** Eine Seite abrufen; liefert Statuscode und Text. */
async function hole(url: string): Promise<{ status: number; text: string }> {
  const antwort = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  return { status: antwort.status, text: await antwort.text() };
}

/** Alle Prüfungen einmal durchlaufen; gibt die Liste der Probleme zurück (leer = gut). */
export async function pruefeEinmal(ursprung: string): Promise<string[]> {
  const probleme: string[] = [];
  for (const pfad of ["/", "/anmelden"]) {
    try {
      const { status } = await hole(ursprung + pfad);
      if (status !== 200) probleme.push(`${pfad}: HTTP ${status} statt 200`);
    } catch (e) {
      probleme.push(`${pfad}: nicht erreichbar (${(e as Error).message})`);
    }
  }
  try {
    const { status, text } = await hole(`${ursprung}/status`);
    const daten = JSON.parse(text) as { ok?: boolean; umgebung?: string };
    if (status !== 200 || daten.ok !== true) probleme.push(`/status: meldet nicht „ok“ (HTTP ${status})`);
    // Schutz: Dieses Projekt arbeitet nur mit der Testumgebung.
    if (daten.umgebung !== "test") probleme.push(`/status: Umgebung ist „${daten.umgebung}“ statt „test“`);
  } catch (e) {
    probleme.push(`/status: unlesbar (${(e as Error).message})`);
  }
  return probleme;
}

if (import.meta.main) {
  const ursprung = pruefeAdresse(basis);
  const versuche = einmal ? 1 : 12;
  let probleme: string[] = [];
  for (let i = 1; i <= versuche; i++) {
    probleme = await pruefeEinmal(ursprung);
    if (probleme.length === 0) break;
    if (i < versuche) await new Promise((r) => setTimeout(r, 20_000));
  }
  if (probleme.length > 0) {
    console.error("Live-Prüfung fehlgeschlagen:\n- " + probleme.join("\n- "));
    process.exit(1);
  }
  console.log(`Live-Prüfung bestanden: ${ursprung} (Start, Anmeldung, /status, Umgebung „test“).`);
}
