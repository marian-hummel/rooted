"use client";
// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Registers the service worker (issues #27, #13) and asks the browser not to clear the app's
// storage on its own. Shows nothing.

import { useEffect } from "react";

export default function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* for example private mode: the app then works as before, only without offline help */
    });
    navigator.storage?.persist?.().catch(() => {});
  }, []);
  return null;
}
