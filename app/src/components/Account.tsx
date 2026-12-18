// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Sign-in link or sign-out button; for admins also a link to the change log. When signing out, the data stored locally on this device
// is deleted (settings and cached data), so that nothing stays behind on shared devices.

"use client";

import { signOut } from "../app/sign-in/actions";
import { type Locale, m } from "../lib/i18n";

/** Deletes all local data of this app in the browser. */
export async function deleteLocalData(): Promise<void> {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
    // Also remove the files cached by the service worker (issue #27).
    await Promise.all(((await window.caches?.keys?.()) ?? []).map((name) => window.caches.delete(name)));
    const databases = (await window.indexedDB?.databases?.()) ?? [];
    await Promise.all(databases.map((d) => (d.name ? new Promise((done) => { const r = window.indexedDB.deleteDatabase(d.name as string); r.onsuccess = r.onerror = r.onblocked = () => done(null); }) : null)));
  } catch {
    /* storage blocked: nothing to delete */
  }
}

export default function Account({ locale, name, isAdmin = false }: { locale: Locale; name: string | null; isAdmin?: boolean }) {
  if (name === null) return <a className="glass account" href="/sign-in">{m.sign_in({}, { locale })}</a>;
  return (
    <>
      {isAdmin && <a className="glass account" href="/change-log">{m.change_log({}, { locale })}</a>}
      <form action={signOut} onSubmit={() => deleteLocalData()}>
        <button type="submit" className="glass account" title={name}>{m.sign_out({}, { locale })}</button>
      </form>
    </>
  );
}
