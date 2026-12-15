// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Service worker (issues #27, #13, step 1): makes rooted installable and loads program code and
// the Rust core without network too. It does NOT store data of the organization (see strategy.ts).
// Built with `bun build` into public/sw.js (package.json, script "sw").

import { CACHE_NAME, OFFLINE_PAGE, chooseStrategy } from "./strategy";

// Minimal types, so that no extra "webworker" type package is needed.
interface WorkerGlobal {
  location: { origin: string };
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  addEventListener(type: string, listener: (event: any) => void): void;
}
const worker = self as unknown as WorkerGlobal;

/** Message the app can send to empty all caches (for example when signing out). */
const CLEAR_MESSAGE = "clear";

worker.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.add(OFFLINE_PAGE)).then(() => worker.skipWaiting()));
});

worker.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => worker.clients.claim()),
  );
});

// When signing out, the app empties the caches itself (Account.tsx); this message is the way
// for the case that the page is no longer open.
worker.addEventListener("message", (event) => {
  if (event.data === CLEAR_MESSAGE) {
    event.waitUntil(caches.keys().then((names) => Promise.all(names.map((name) => caches.delete(name)))));
  }
});

worker.addEventListener("fetch", (event) => {
  const request: Request = event.request;
  const strategy = chooseStrategy(request, worker.location.origin);
  if (strategy === "network") return; // the browser handles it as without a service worker

  if (strategy === "cache-first") {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) (await caches.open(CACHE_NAME)).put(request, response.clone());
        return response;
      }),
    );
  } else if (strategy === "stale-while-revalidate") {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const fresh = fetch(request).then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        });
        if (cached) {
          fresh.catch(() => {});
          return cached;
        }
        return fresh;
      }),
    );
  } else {
    event.respondWith(fetch(request).catch(async () => (await caches.match(OFFLINE_PAGE)) ?? Response.error()));
  }
});
