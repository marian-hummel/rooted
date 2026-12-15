// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)

import type { NextConfig } from "next";
import { festeHeader } from "./src/lib/sicherheit";

const config: NextConfig = {
  // Keine Information über die verwendete Technik an Besucher verraten.
  poweredByHeader: false,
  async headers() {
    // Feste Sicherheits-Header für alle Antworten; die CSP mit Nonce setzt src/proxy.ts.
    return [{ source: "/:path*", headers: festeHeader(process.env.NODE_ENV === "development") }];
  },
};

export default config;
