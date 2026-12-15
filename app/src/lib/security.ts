// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Security headers of the app (issue #61). Pure functions without Next.js, so that a test
// can check exactly what the browser is allowed to do.

/**
 * Builds the Content Security Policy (CSP) for one response.
 *
 * - Scripts only from our own server and with the one-time number (`nonce`) of this
 *   response. An injected `<script>` does not have the number and is blocked by the browser.
 * - `'wasm-unsafe-eval'` only allows compiling WebAssembly (the Rust core), not running
 *   text as JavaScript.
 * - `style-src 'unsafe-inline'` is needed because the organization's colors are set as a
 *   `style` attribute (department colors, markers). Style attributes cannot run scripts;
 *   the risk is small and accepted on purpose (docs/entstehung.md).
 * - `connect-src 'self'`: the browser only talks to our own server. All calls to Appwrite
 *   happen on the server.
 * - `frame-ancestors 'none'`: the app must not be embedded in other pages.
 *
 * @param nonce  Random value of this response (Base64).
 * @param isDevelopment  `true` with `next dev`: React needs `eval` there for error messages,
 *   and the page runs on `http://localhost`, so there is no upgrade to https.
 */
export function buildCsp(nonce: string, isDevelopment: boolean): string {
  if (!/^[A-Za-z0-9+/=]{16,}$/.test(nonce)) {
    // An invalid nonce could break the policy (for example with ";").
    throw new Error("invalid nonce");
  }
  const rules = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "worker-src 'self'",
  ];
  if (!isDevelopment) rules.push("upgrade-insecure-requests");
  return rules.join("; ");
}

/** Creates a new, unpredictable nonce (128 bits, Base64). */
export function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/**
 * Fixed headers for every response (also static files). They are set in `next.config.ts`.
 * HSTS only outside development, because `localhost` has no https.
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
