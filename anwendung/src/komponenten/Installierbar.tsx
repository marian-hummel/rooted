"use client";
// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Meldet den Service Worker an (Issues #27, #13) und bittet den Browser, den Speicher der
// App nicht von selbst zu räumen. Zeigt nichts an.

import { useEffect } from "react";

export default function Installierbar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* z. B. Privatmodus: die App läuft dann wie bisher, nur ohne Offline-Hilfe */
    });
    navigator.storage?.persist?.().catch(() => {});
  }, []);
  return null;
}
