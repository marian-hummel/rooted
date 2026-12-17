// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Change log for admins (issue #46): who changed what and when. The Rust core checks the
// permission on the server; in addition Appwrite gives the rows only to admins (row permissions).
// Texts: app/messages/<locale>.json, in the browser's language (lib/request-locale.ts).

import Link from "next/link";
import { cookies, headers } from "next/headers";
import { type ChangeLogEntry, loadChangeLog, TYPE_MESSAGE_KEYS } from "../../lib/change-log";
import { readConfig } from "../../lib/config";
import { serverCore } from "../../lib/server-core";
import { COOKIE_NAME, loadUser } from "../../lib/session";
import { type Locale, m } from "../../lib/i18n";
import { requestLocale } from "../../lib/request-locale";

export const dynamic = "force-dynamic";

/** Length of "YYYY-MM-DD HH:MM:SS" (date and time without fractions and time zone). */
const DATE_TIME_LENGTH = 19;

/** Readable name of a change type; unknown types are shown as plain text. */
function typeText(type: string, locale: Locale): string {
  const key = Object.hasOwn(TYPE_MESSAGE_KEYS, type) ? TYPE_MESSAGE_KEYS[type] : undefined;
  return key ? m[key]({}, { locale }) : type;
}

function Notice({ text, locale }: { text: string; locale: Locale }) {
  return (
    <main className="page">
      <h1>{m.change_log_title({}, { locale })}</h1>
      <div className="notice" role="status"><p>{text}</p></div>
      <p><Link href="/">{m.back_to_org_chart({}, { locale })}</Link></p>
    </main>
  );
}

export default async function ChangeLogPage() {
  const locale = await requestLocale();
  let config;
  try {
    config = readConfig(await headers());
  } catch {
    return <Notice text={m.not_set_up({}, { locale })} locale={locale} />;
  }
  if (!config.organizationId) return <Notice text={m.no_organization_selected({}, { locale })} locale={locale} />;
  const secret = (await cookies()).get(COOKIE_NAME)?.value;
  let entries: ChangeLogEntry[];
  try {
    const user = await loadUser(config, secret);
    if (!user || !secret) return <Notice text={m.sign_in_first({}, { locale })} locale={locale} />;
    const decision = (await serverCore()).can(user.roles, "manage_users");
    if (!("allowed" in decision) || !decision.allowed) return <Notice text={m.change_log_admins_only({}, { locale })} locale={locale} />;
    entries = await loadChangeLog(config, secret, config.organizationId);
  } catch (e) {
    console.error("Loading the change log failed:", e instanceof Error ? e.message : e);
    return <Notice text={m.change_log_load_failed({}, { locale })} locale={locale} />;
  }
  return (
    <main className="page">
      <h1>{m.change_log_title({}, { locale })}</h1>
      <p className="small">{m.change_log_intro({ count: entries.length }, { locale })}</p>
      {entries.length === 0 ? (
        <p>{m.no_changes({}, { locale })}</p>
      ) : (
        <table className="change-log-table">
          <thead>
            <tr><th>{m.column_time({}, { locale })}</th><th>{m.column_what({}, { locale })}</th><th>{m.column_object({}, { locale })}</th><th>{m.column_who({}, { locale })}</th><th>{m.column_source({}, { locale })}</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td><time dateTime={e.time}>{e.time.replace("T", " ").slice(0, DATE_TIME_LENGTH)}</time></td>
                <td>{typeText(e.type, locale)}</td>
                <td>{e.object}</td>
                <td>{e.actor}</td>
                <td>{e.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p><Link href="/">{m.back_to_org_chart({}, { locale })}</Link></p>
    </main>
  );
}
