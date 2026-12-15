// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)

import type { NextConfig } from "next";

/**
 * Feste Sicherheits-Header für jede Antwort (auch statische Dateien), Issue #61. Die CSP mit
 * Nonce setzt `src/proxy.ts`. HSTS nur außerhalb der Entwicklung, weil `localhost` kein https hat.
 *
 * Wichtig: Diese Datei darf nichts aus `src/` importieren. Appwrite Sites startet den Server nur
 * mit dem gebauten `.next`-Ordner und dieser Datei; ein Import aus `src/` ließ ihn am 15.12.2026
 * abstürzen (502 „runtime crashed“). Ein Test in `scripts/tests/repo_sicherheit.test.ts` wacht darüber.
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

const config: NextConfig = {
  // Keine Information über die verwendete Technik an Besucher verraten.
  poweredByHeader: false,
  async headers() {
    // Feste Sicherheits-Header für alle Antworten; die CSP mit Nonce setzt src/proxy.ts.
    return [{ source: "/:path*", headers: festeHeader(process.env.NODE_ENV === "development") }];
  },
};

export default config;
