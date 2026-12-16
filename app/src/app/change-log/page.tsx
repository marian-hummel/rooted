// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Change log for admins (issue #46): who changed what and when. The Rust core checks the
// permission on the server; in addition Appwrite gives the rows only to admins (row permissions).
// The texts on this page are shown to users (German UI text).

import Link from "next/link";
import { cookies, headers } from "next/headers";
import { type ChangeLogEntry, loadChangeLog, TYPE_TEXTS } from "../../lib/change-log";
import { readConfig } from "../../lib/config";
import { serverCore } from "../../lib/server-core";
import { COOKIE_NAME, loadUser } from "../../lib/session";

export const dynamic = "force-dynamic";

/** Length of "YYYY-MM-DD HH:MM:SS" (date and time without fractions and time zone). */
const DATE_TIME_LENGTH = 19;

function Notice({ text }: { text: string }) {
  return (
    <main className="page">
      <h1>Änderungsprotokoll</h1>
      <div className="notice" role="status"><p>{text}</p></div>
      <p><Link href="/">Zurück zum Organigramm</Link></p>
    </main>
  );
}

export default async function ChangeLogPage() {
  let config;
  try {
    config = readConfig(await headers());
  } catch {
    return <Notice text="Noch nicht eingerichtet." />;
  }
  if (!config.organizationId) return <Notice text="Keine Einrichtung ausgewählt." />;
  const secret = (await cookies()).get(COOKIE_NAME)?.value;
  let entries: ChangeLogEntry[];
  try {
    const user = await loadUser(config, secret);
    if (!user || !secret) return <Notice text="Bitte zuerst anmelden." />;
    const decision = (await serverCore()).can(user.roles, "manage_users");
    if (!("allowed" in decision) || !decision.allowed) return <Notice text="Das Protokoll sehen nur Verwalter der Einrichtung." />;
    entries = await loadChangeLog(config, secret, config.organizationId);
  } catch (e) {
    console.error("Loading the change log failed:", e instanceof Error ? e.message : e);
    return <Notice text="Das Protokoll konnte nicht geladen werden." />;
  }
  return (
    <main className="page">
      <h1>Änderungsprotokoll</h1>
      <p className="small">Die letzten {entries.length} Änderungen, neueste zuerst. Gespeichert wird nur eine Nutzer-Kennung, kein Name.</p>
      {entries.length === 0 ? (
        <p>Noch keine Änderungen.</p>
      ) : (
        <table className="change-log-table">
          <thead>
            <tr><th>Zeit</th><th>Was</th><th>Objekt</th><th>Wer</th><th>Quelle</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td><time dateTime={e.time}>{e.time.replace("T", " ").slice(0, DATE_TIME_LENGTH)}</time></td>
                <td>{Object.hasOwn(TYPE_TEXTS, e.type) ? TYPE_TEXTS[e.type] : e.type}</td>
                <td>{e.object}</td>
                <td>{e.actor}</td>
                <td>{e.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p><Link href="/">Zurück zum Organigramm</Link></p>
    </main>
  );
}
