// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Change log for admins (issue #46): who changed what and when. The Rust core checks the
// permission on the server; in addition Appwrite gives the rows only to admins (row permissions).
// The texts on this page come from lib/texts.ts (default language).

import Link from "next/link";
import { cookies, headers } from "next/headers";
import { type ChangeLogEntry, loadChangeLog, TYPE_TEXT_KEYS } from "../../lib/change-log";
import { readConfig } from "../../lib/config";
import { serverCore } from "../../lib/server-core";
import { COOKIE_NAME, loadUser } from "../../lib/session";
import { DEFAULT_LANGUAGE, insertNumber, textsFor } from "../../lib/texts";

export const dynamic = "force-dynamic";

/** Length of "YYYY-MM-DD HH:MM:SS" (date and time without fractions and time zone). */
const DATE_TIME_LENGTH = 19;

const texts = textsFor(DEFAULT_LANGUAGE);

/** Readable name of a change type; unknown types are shown as plain text. */
function typeText(type: string): string {
  const key = Object.hasOwn(TYPE_TEXT_KEYS, type) ? TYPE_TEXT_KEYS[type] : undefined;
  return key ? texts[key] : type;
}

function Notice({ text }: { text: string }) {
  return (
    <main className="page">
      <h1>{texts.changeLogTitle}</h1>
      <div className="notice" role="status"><p>{text}</p></div>
      <p><Link href="/">{texts.backToOrgChart}</Link></p>
    </main>
  );
}

export default async function ChangeLogPage() {
  let config;
  try {
    config = readConfig(await headers());
  } catch {
    return <Notice text={texts.notSetUp} />;
  }
  if (!config.organizationId) return <Notice text={texts.noOrganizationSelected} />;
  const secret = (await cookies()).get(COOKIE_NAME)?.value;
  let entries: ChangeLogEntry[];
  try {
    const user = await loadUser(config, secret);
    if (!user || !secret) return <Notice text={texts.signInFirst} />;
    const decision = (await serverCore()).can(user.roles, "manage_users");
    if (!("allowed" in decision) || !decision.allowed) return <Notice text={texts.changeLogAdminsOnly} />;
    entries = await loadChangeLog(config, secret, config.organizationId);
  } catch (e) {
    console.error("Loading the change log failed:", e instanceof Error ? e.message : e);
    return <Notice text={texts.changeLogLoadFailed} />;
  }
  return (
    <main className="page">
      <h1>{texts.changeLogTitle}</h1>
      <p className="small">{insertNumber(texts.changeLogIntro, entries.length)}</p>
      {entries.length === 0 ? (
        <p>{texts.noChanges}</p>
      ) : (
        <table className="change-log-table">
          <thead>
            <tr><th>{texts.columnTime}</th><th>{texts.columnWhat}</th><th>{texts.columnObject}</th><th>{texts.columnWho}</th><th>{texts.columnSource}</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td><time dateTime={e.time}>{e.time.replace("T", " ").slice(0, DATE_TIME_LENGTH)}</time></td>
                <td>{typeText(e.type)}</td>
                <td>{e.object}</td>
                <td>{e.actor}</td>
                <td>{e.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p><Link href="/">{texts.backToOrgChart}</Link></p>
    </main>
  );
}
