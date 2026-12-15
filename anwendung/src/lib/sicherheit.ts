// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Sicherheits-Header der Anwendung (Issue #61). Reine Funktionen ohne Next.js, damit ein Test
// genau prüfen kann, was der Browser erlaubt bekommt.

/**
 * Baut die Content-Security-Policy (CSP) für eine Antwort.
 *
 * - Skripte nur vom eigenen Server und mit der Einmal-Nummer (`nonce`) dieser Antwort. Ein
 *   eingeschleustes `<script>` hat die Nummer nicht und wird vom Browser blockiert.
 * - `'wasm-unsafe-eval'` erlaubt nur das Übersetzen von WebAssembly (Rust-Kern), keine
 *   Ausführung von Text als JavaScript.
 * - `style-src 'unsafe-inline'` ist nötig, weil Farben der Einrichtung als `style`-Attribut
 *   gesetzt werden (Abteilungsfarben, Markierungen). Stil-Attribute können keine Skripte
 *   ausführen; das Risiko ist gering und bewusst in Kauf genommen (docs/entstehung.md).
 * - `connect-src 'self'`: Der Browser spricht nur mit dem eigenen Server. Alle Aufrufe an
 *   Appwrite laufen serverseitig.
 * - `frame-ancestors 'none'`: Die App darf nicht in fremde Seiten eingebettet werden.
 *
 * @param nonce  Zufallswert dieser Antwort (Base64).
 * @param entwicklung  `true` bei `next dev`: React braucht dort `eval` für Fehlermeldungen,
 *   und die Seite läuft über `http://localhost`, darum dort kein Hochstufen auf https.
 */
export function baueCsp(nonce: string, entwicklung: boolean): string {
  if (!/^[A-Za-z0-9+/=]{16,}$/.test(nonce)) {
    // Eine ungültige Nummer würde die Richtlinie aufbrechen (z. B. mit „;“).
    throw new Error("ungültige Nonce");
  }
  const regeln = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${entwicklung ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "worker-src 'self'",
  ];
  if (!entwicklung) regeln.push("upgrade-insecure-requests");
  return regeln.join("; ");
}

/** Erzeugt eine neue, nicht vorhersagbare Nonce (128 Bit, Base64). */
export function neueNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/**
 * Feste Header für jede Antwort (auch statische Dateien). Sie stehen in `next.config.ts`.
 * HSTS nur außerhalb der Entwicklung, weil `localhost` kein https hat.
 */
export function festeHeader(entwicklung: boolean): { key: string; value: string }[] {
  const header = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Keine Adresse an andere Seiten verraten (sie kann Kennungen enthalten).
    { key: "Referrer-Policy", value: "no-referrer" },
    // Ältere Browser ohne `frame-ancestors`: Einbetten ebenfalls verbieten.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  if (!entwicklung) {
    header.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
  }
  return header;
}
