// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Next.js-„Proxy“ (früher Middleware): setzt für jede Seite eine eigene Content-Security-Policy
// mit Einmal-Nummer (Issue #61). Next.js liest die Nummer aus dem Header der Anfrage und
// versieht seine eigenen Skripte damit; fremde, eingeschleuste Skripte haben sie nicht.

import { NextResponse, type NextRequest } from "next/server";
import { baueCsp, neueNonce } from "./lib/sicherheit";

export function proxy(anfrage: NextRequest) {
  const nonce = neueNonce();
  const csp = baueCsp(nonce, process.env.NODE_ENV === "development");

  const kopf = new Headers(anfrage.headers);
  kopf.set("x-nonce", nonce);
  kopf.set("Content-Security-Policy", csp);

  const antwort = NextResponse.next({ request: { headers: kopf } });
  antwort.headers.set("Content-Security-Policy", csp);
  return antwort;
}

export const config = {
  // Nicht für statische Dateien (Bundles, WebAssembly) und Vorab-Abrufe – dort ist keine
  // HTML-Seite, die eine Nonce bräuchte; die festen Header aus next.config.ts gelten trotzdem.
  matcher: [
    {
      source: "/((?!_next/static|_next/image|kern/|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
