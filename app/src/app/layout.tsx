// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)

import type { Metadata } from "next";
import type { ReactNode } from "react";
import ServiceWorker from "../components/ServiceWorker";
import { m, textDirection } from "../lib/i18n";
import { requestLocale } from "../lib/request-locale";
import "./globals.css";

// Every page is created per request, so that it carries the nonce of the Content Security
// Policy (src/proxy.ts). Pages built in advance would have none and would be blocked.
export const dynamic = "force-dynamic";

// Title and description are shown to users (texts: app/messages, in the browser's language).
export async function generateMetadata(): Promise<Metadata> {
  const locale = await requestLocale();
  return {
    applicationName: "rooted",
    appleWebApp: { capable: true, title: "rooted" },
    icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
    title: m.app_title({}, { locale }),
    description: m.app_description({}, { locale }),
    robots: { index: false, follow: false }, // test environment: keep out of search engines
  };
}

// `lang` and `dir` follow the browser's language; the start page then sets them to the language
// it shows (src/components/OrgChartApp.tsx).
export default async function Layout({ children }: { children: ReactNode }) {
  const locale = await requestLocale();
  return (
    <html lang={locale} dir={textDirection(locale)}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
