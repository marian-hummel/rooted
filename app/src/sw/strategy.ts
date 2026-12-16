// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Decides how the service worker handles a request (issues #27, #13). A pure function without
// browser interfaces, so that a test can check it.
//
// Privacy rule: HTML pages and anything that can contain data of the organization are NEVER
// cached. Only public files that are the same for everyone are cached (program code, the
// WebAssembly core, icons).

export type Strategy =
  | "cache-first" // hashed files under /_next/static: never change under the same name
  | "stale-while-revalidate" // Rust core: answer from the cache at once, update in the background
  | "network-with-offline" // page visits: always fresh; without network the offline page
  | "network"; // everything else (forms, server actions, API): never touch

export const CACHE_NAME = "rooted-static-v1";
export const OFFLINE_PAGE = "/offline.html";

export function chooseStrategy(request: { url: string; method: string; mode: string }, ownOrigin: string): Strategy {
  if (request.method !== "GET") return "network";
  const url = new URL(request.url);
  if (url.origin !== ownOrigin) return "network";
  if (url.pathname.startsWith("/_next/static/")) return "cache-first";
  if (url.pathname.startsWith("/core/")) return "stale-while-revalidate";
  if (request.mode === "navigate") return "network-with-offline";
  return "network";
}
