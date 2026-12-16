// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)

import type { Metadata } from "next";
import type { ReactNode } from "react";
import ServiceWorker from "../components/ServiceWorker";
import "./globals.css";

// Every page is created per request, so that it carries the nonce of the Content Security
// Policy (src/proxy.ts). Pages built in advance would have none and would be blocked.
export const dynamic = "force-dynamic";

// Title and description are shown to users (German UI text).
export const metadata: Metadata = {
  applicationName: "rooted",
  appleWebApp: { capable: true, title: "rooted" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  title: "rooted – Organigramm",
  description: "Organigramm für christliche Einrichtungen: verwurzelt in Jesus, Leitung dient.",
  robots: { index: false, follow: false }, // test environment: keep out of search engines
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="de">
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
