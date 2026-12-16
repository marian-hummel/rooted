// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)

import type { NextConfig } from "next";

/**
 * Fixed security headers for every response (also static files), issue #61. The CSP with nonce
 * is set by `src/proxy.ts`. HSTS only outside development, because `localhost` has no https.
 *
 * Important: this file must not import anything from `src/`. Appwrite Sites starts the server
 * only with the built `.next` folder and this file; an import from `src/` made it crash on
 * 15.12.2026 (502 "runtime crashed"). A test in `scripts/tests/repo-security.test.ts` checks this.
 */
export function fixedHeaders(isDevelopment: boolean): { key: string; value: string }[] {
  const headers = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Do not tell other sites our address (it can contain IDs).
    { key: "Referrer-Policy", value: "no-referrer" },
    // Older browsers without `frame-ancestors`: forbid embedding as well.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  if (!isDevelopment) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
  }
  return headers;
}

const config: NextConfig = {
  // Do not tell visitors which technology is used.
  poweredByHeader: false,
  async headers() {
    // Fixed security headers for all responses; the CSP with nonce is set by src/proxy.ts.
    return [{ source: "/:path*", headers: fixedHeaders(process.env.NODE_ENV === "development") }];
  },
};

export default config;
