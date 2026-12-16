// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)

import type { Metadata } from "next";
import type { ReactNode } from "react";
import Installierbar from "../komponenten/Installierbar";
import "./globals.css";

// Jede Seite wird pro Anfrage erzeugt, damit sie die Nonce der Content-Security-Policy trägt
// (src/proxy.ts). Statisch vorgefertigte Seiten hätten keine und würden blockiert.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  applicationName: "rooted",
  appleWebApp: { capable: true, title: "rooted" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  title: "rooted – Organigramm",
  description: "Organigramm für christliche Einrichtungen: verwurzelt in Jesus, Leitung dient.",
  robots: { index: false, follow: false }, // Testumgebung: nicht in Suchmaschinen aufnehmen
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="de">
      <body>
        {children}
        <Installierbar />
      </body>
    </html>
  );
}
