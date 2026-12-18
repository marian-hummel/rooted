// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Web app manifest (issue #27): makes rooted installable on phone, tablet and desktop.
// Names and description are shown to users (texts: app/messages). The manifest is one file
// for all visitors, so it uses the base language German.

import type { MetadataRoute } from "next";
import { baseLocale, m } from "../lib/i18n";

export default function manifest(): MetadataRoute.Manifest {
  const locale = baseLocale;
  return {
    name: m.app_title({}, { locale }),
    short_name: "rooted",
    description: m.manifest_description({}, { locale }),
    lang: locale,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fafafa",
    theme_color: "#4f46e5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
