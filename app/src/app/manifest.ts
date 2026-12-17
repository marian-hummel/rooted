// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Web app manifest (issue #27): makes rooted installable on phone, tablet and desktop.
// Names and description are shown to users (texts: lib/texts.ts).

import type { MetadataRoute } from "next";
import { DEFAULT_LANGUAGE, textsFor } from "../lib/texts";

export default function manifest(): MetadataRoute.Manifest {
  const texts = textsFor(DEFAULT_LANGUAGE);
  return {
    name: texts.appTitle,
    short_name: "rooted",
    description: texts.manifestDescription,
    lang: DEFAULT_LANGUAGE,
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
