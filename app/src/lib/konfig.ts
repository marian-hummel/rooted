// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Konfiguration ausschließlich über Umgebungsvariablen (siehe .env.example).
// Wichtigste Regel: Ohne ausdrückliche Live-Bestätigung läuft die Anwendung
// IMMER als Testumgebung (mit erfundenen Daten).

/** Fehler mit einer Meldung, die man Besuchern bedenkenlos zeigen darf. */
export class KonfigFehler extends Error {}

/**
 * Liest die Einstellungen. `kopf` sind die Anfrage-Kopfzeilen: Appwrite Sites
 * schickt dort bei jeder Anfrage einen kurzlebigen Server-Schlüssel mit
 * (`x-appwrite-key`), der nur die der Site erlaubten Rechte hat. Es muss also
 * kein Schlüssel gespeichert werden. Lokal kann ersatzweise
 * APPWRITE_API_SCHLUESSEL aus der .env verwendet werden.
 */
/** Die geprüfte Konfiguration. */
export interface Konfig {
  umgebung: "test" | "live";
  endpoint: string;
  projekt: string;
  schluessel: string;
  datenbank: string;
  einrichtungId: string;
  cacheSekunden: number;
  bearbeitenVorschau: boolean;
}

/** Nur die Methode `get` der Anfrage-Kopfzeilen wird gebraucht (erleichtert Tests). */
export interface Kopfzeilen {
  get(name: string): string | null;
}

export function leseKonfig(
  kopf: Kopfzeilen | null | undefined,
  umgebungsvariablen: Record<string, string | undefined> = process.env,
): Konfig {
  const env = umgebungsvariablen;

  const umgebung = (env.UMGEBUNG || "test").toLowerCase();
  if (umgebung !== "test" && umgebung !== "live") {
    throw new KonfigFehler("UMGEBUNG muss „test“ oder „live“ sein.");
  }
  // Live nur mit zusätzlicher, bewusster Bestätigung (Schutz vor Verwechslung).
  if (umgebung === "live" && env.ROOTED_LIVE_BESTAETIGT !== "ja") {
    throw new KonfigFehler("Live-Betrieb ist nicht bestätigt (ROOTED_LIVE_BESTAETIGT).");
  }

  const endpoint = (env.APPWRITE_SITE_API_ENDPOINT || env.APPWRITE_ENDPOINT || "").replace(/\/+$/, "");
  const erlaubt = endpoint.startsWith("https://") || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(endpoint);
  if (!erlaubt) {
    throw new KonfigFehler("Appwrite-Adresse fehlt oder ist nicht verschlüsselt (https).");
  }

  const projekt = env.APPWRITE_SITE_PROJECT_ID || env.APPWRITE_PROJEKT_ID || "";
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(projekt)) {
    throw new KonfigFehler("Appwrite-Projekt fehlt oder ist ungültig.");
  }

  const schluessel = (kopf && kopf.get && kopf.get("x-appwrite-key")) || env.APPWRITE_API_SCHLUESSEL || "";
  if (!schluessel) {
    throw new KonfigFehler("Es steht kein Zugriffsschlüssel für Appwrite zur Verfügung.");
  }

  const datenbank = env.ROOTED_DATENBANK_ID || "rooted";
  const einrichtungId = env.ROOTED_EINRICHTUNG_ID || "";
  const idForm = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;
  if (!idForm.test(datenbank)) throw new KonfigFehler("ROOTED_DATENBANK_ID ist ungültig.");
  if (einrichtungId && !idForm.test(einrichtungId)) throw new KonfigFehler("ROOTED_EINRICHTUNG_ID ist ungültig.");

  // Kurzer Zwischenspeicher für die Daten (Sekunden, 0 = aus). Beschleunigt wiederholte Aufrufe,
  // darf aber nur genutzt werden, solange die Anzeige für alle gleich ist (noch ohne Anmeldung).
  const cache = Number(env.ROOTED_CACHE_SEKUNDEN ?? 20);
  const cacheSekunden = Number.isFinite(cache) ? Math.min(Math.max(cache, 0), 300) : 20;
  // Entwurfsmodus zum Ausprobieren des Bearbeitens – nur in der Testumgebung. Echte Rechte
  // (Anmeldung, Rollen) werden auf dem Server geprüft und kommen in Phase 4.
  const bearbeitenVorschau = umgebung === "test" && env.ROOTED_BEARBEITEN_VORSCHAU === "ja";
  return { umgebung, endpoint, projekt, schluessel, datenbank, einrichtungId, cacheSekunden, bearbeitenVorschau };
}
