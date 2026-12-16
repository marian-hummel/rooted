// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Anmelden-Link bzw. Abmelden-Knopf. Beim Abmelden werden die lokal gespeicherten Daten dieses
// Geräts gelöscht (Einstellungen und zwischengespeicherte Daten), damit auf gemeinsam genutzten
// Geräten nichts zurückbleibt.

"use client";

import { abmelden } from "../app/anmelden/aktionen";
import type { Texte } from "../lib/texte";

/** Löscht alle lokalen Daten dieser Anwendung im Browser. */
export async function loescheLokaleDaten(): Promise<void> {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
    // Zwischengespeicherte Dateien des Service Workers (Issue #27) ebenfalls entfernen.
    await Promise.all(((await window.caches?.keys?.()) ?? []).map((n) => window.caches.delete(n)));
    const dbs = (await window.indexedDB?.databases?.()) ?? [];
    await Promise.all(dbs.map((d) => (d.name ? new Promise((ok) => { const r = window.indexedDB.deleteDatabase(d.name as string); r.onsuccess = r.onerror = r.onblocked = () => ok(null); }) : null)));
  } catch {
    /* Speicher gesperrt: nichts zu löschen */
  }
}

export default function Konto({ texte, name, verwalter = false }: { texte: Texte; name: string | null; verwalter?: boolean }) {
  if (name === null) return <a className="glas konto" href="/anmelden">{texte.anmelden}</a>;
  return (
    <>
      {verwalter && <a className="glas konto" href="/protokoll">{texte.protokoll}</a>}
      <form action={abmelden} onSubmit={() => loescheLokaleDaten()}>
        <button type="submit" className="glas konto" title={name}>{texte.abmelden}</button>
      </form>
    </>
  );
}
