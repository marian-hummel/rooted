// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)

import type { NextConfig } from "next";

const config: NextConfig = {
  // Keine Information über die verwendete Technik an Besucher verraten.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          // Die Seite darf nicht in fremde Seiten eingebettet werden
          // (Schutz vor Klick-Täuschung). Für öffentliche Einbettung später gezielt öffnen.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default config;
