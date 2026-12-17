// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)

import type { Metadata } from "next";
import type { ReactNode } from "react";
import ServiceWorker from "../components/ServiceWorker";
import { DEFAULT_LANGUAGE, textsFor } from "../lib/texts";
import "./globals.css";

// Every page is created per request, so that it carries the nonce of the Content Security
// Policy (src/proxy.ts). Pages built in advance would have none and would be blocked.
export const dynamic = "force-dynamic";

// Title and description are shown to users (texts: lib/texts.ts).
const texts = textsFor(DEFAULT_LANGUAGE);

export const metadata: Metadata = {
  applicationName: "rooted",
  appleWebApp: { capable: true, title: "rooted" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  title: texts.appTitle,
  description: texts.appDescription,
  robots: { index: false, follow: false }, // test environment: keep out of search engines
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang={DEFAULT_LANGUAGE}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
