// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Service Worker (Issues #27, #13, Stufe 1): macht rooted installierbar und lädt Programmcode
// und Rust-Kern auch ohne Netz. Daten der Einrichtung speichert er NICHT (siehe strategie.ts).
// Wird beim Bauen mit `bun build` zu public/sw.js übersetzt (package.json, Skript „sw“).

import { CACHE_NAME, OFFLINE_SEITE, waehleStrategie } from "./strategie";

// Minimale Typen, damit kein zusätzliches „webworker“-Typpaket nötig ist.
interface WorkerGlobal {
  location: { origin: string };
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  addEventListener(art: string, f: (e: any) => void): void;
}
const sw = self as unknown as WorkerGlobal;

sw.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.add(OFFLINE_SEITE)).then(() => sw.skipWaiting()));
});

sw.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
      .then(() => sw.clients.claim()),
  );
});

// Beim Abmelden räumt die App den Speicher selbst ab (Konto.tsx); diese Nachricht ist der
// Weg für den Fall, dass die Seite nicht mehr offen ist.
sw.addEventListener("message", (e) => {
  if (e.data === "loeschen") e.waitUntil(caches.keys().then((n) => Promise.all(n.map((x) => caches.delete(x)))));
});

sw.addEventListener("fetch", (e) => {
  const anfrage: Request = e.request;
  const art = waehleStrategie(anfrage, sw.location.origin);
  if (art === "netz") return; // Browser macht es wie ohne Service Worker

  if (art === "cache-zuerst") {
    e.respondWith(
      caches.match(anfrage).then(async (treffer) => {
        if (treffer) return treffer;
        const antwort = await fetch(anfrage);
        if (antwort.ok) (await caches.open(CACHE_NAME)).put(anfrage, antwort.clone());
        return antwort;
      }),
    );
  } else if (art === "veraltet-erneuern") {
    e.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const treffer = await cache.match(anfrage);
        const frisch = fetch(anfrage).then((a) => { if (a.ok) cache.put(anfrage, a.clone()); return a; });
        if (treffer) { frisch.catch(() => {}); return treffer; }
        return frisch;
      }),
    );
  } else {
    e.respondWith(fetch(anfrage).catch(async () => (await caches.match(OFFLINE_SEITE)) ?? Response.error()));
  }
});
