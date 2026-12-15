// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)

import type { NextConfig } from "next";
import { fixedHeaders } from "./src/lib/security";

const config: NextConfig = {
  // Do not tell visitors which technology is used.
  poweredByHeader: false,
  async headers() {
    // Fixed security headers for all responses; the CSP with nonce is set by src/proxy.ts.
    return [{ source: "/:path*", headers: fixedHeaders(process.env.NODE_ENV === "development") }];
  },
};

export default config;
