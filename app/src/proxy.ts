// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Next.js "proxy" (formerly middleware): sets its own Content Security Policy with a one-time
// number for every page (issue #61). Next.js reads the number from the request header and
// adds it to its own scripts; foreign, injected scripts do not have it.

import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, newNonce } from "./lib/security";

export function proxy(request: NextRequest) {
  const nonce = newNonce();
  const csp = buildCsp(nonce, process.env.NODE_ENV === "development");

  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Not for static files (bundles, WebAssembly) and prefetches – there is no HTML page that
  // would need a nonce; the fixed headers from next.config.ts apply anyway.
  matcher: [
    {
      source: "/((?!_next/static|_next/image|core/|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
