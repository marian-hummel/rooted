// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Entscheidet, wie der Service Worker eine Anfrage behandelt (Issues #27, #13). Reine Funktion
// ohne Browser-Schnittstellen, damit ein Test sie prüfen kann.
//
// Grundsatz Datenschutz: HTML-Seiten und alles, was Daten der Einrichtung enthalten kann,
// wird NIE zwischengespeichert. Zwischengespeichert werden nur öffentliche, für alle gleiche
// Dateien (Programmcode, WebAssembly-Kern, Symbole).

export type Strategie =
  | "cache-zuerst" // gehashte Dateien unter /_next/static: ändern sich nie unter gleichem Namen
  | "veraltet-erneuern" // Rust-Kern: sofort aus dem Speicher, im Hintergrund aktualisieren
  | "netz-mit-offline" // Seitenaufrufe: immer frisch; ohne Netz die Offline-Seite
  | "netz"; // alles andere (Formulare, Server-Aktionen, API): nie anfassen

export const CACHE_NAME = "rooted-statisch-v1";
export const OFFLINE_SEITE = "/offline.html";

export function waehleStrategie(anfrage: { url: string; method: string; mode: string }, eigenerUrsprung: string): Strategie {
  if (anfrage.method !== "GET") return "netz";
  const url = new URL(anfrage.url);
  if (url.origin !== eigenerUrsprung) return "netz";
  if (url.pathname.startsWith("/_next/static/")) return "cache-zuerst";
  if (url.pathname.startsWith("/kern/")) return "veraltet-erneuern";
  if (anfrage.mode === "navigate") return "netz-mit-offline";
  return "netz";
}
