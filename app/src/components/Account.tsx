// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Sign-in link or sign-out button. When signing out, the data stored locally on this device
// is deleted (settings and cached data), so that nothing stays behind on shared devices.

"use client";

import { signOut } from "../app/sign-in/actions";
import type { Texts } from "../lib/texts";

/** Deletes all local data of this app in the browser. */
export async function deleteLocalData(): Promise<void> {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
    const databases = (await window.indexedDB?.databases?.()) ?? [];
    await Promise.all(databases.map((d) => (d.name ? new Promise((done) => { const r = window.indexedDB.deleteDatabase(d.name as string); r.onsuccess = r.onerror = r.onblocked = () => done(null); }) : null)));
  } catch {
    /* storage blocked: nothing to delete */
  }
}

export default function Account({ texts, name }: { texts: Texts; name: string | null }) {
  if (name === null) return <a className="glass account" href="/sign-in">{texts.signIn}</a>;
  return (
    <form action={signOut} onSubmit={() => deleteLocalData()}>
      <button type="submit" className="glass account" title={name}>{texts.signOut}</button>
    </form>
  );
}
