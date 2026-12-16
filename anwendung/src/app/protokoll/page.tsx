// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Änderungsprotokoll für Verwalter (Issue #46): wer hat wann was geändert. Recht prüft der Rust-Kern
// auf dem Server; zusätzlich liefert Appwrite die Zeilen nur an Verwalter (Zeilenrechte).

import Link from "next/link";
import { cookies, headers } from "next/headers";
import { leseKonfig } from "../../lib/konfig";
import { ART_TEXTE, ladeProtokoll, type ProtokollEintrag } from "../../lib/protokoll";
import { serverKern } from "../../lib/serverkern";
import { COOKIE_NAME, ladeNutzer } from "../../lib/sitzung";

export const dynamic = "force-dynamic";

function Hinweis({ text }: { text: string }) {
  return (
    <main className="seite">
      <h1>Änderungsprotokoll</h1>
      <div className="hinweis" role="status"><p>{text}</p></div>
      <p><Link href="/">Zurück zum Organigramm</Link></p>
    </main>
  );
}

export default async function Protokoll() {
  let konf;
  try {
    konf = leseKonfig(await headers());
  } catch {
    return <Hinweis text="Noch nicht eingerichtet." />;
  }
  if (!konf.einrichtungId) return <Hinweis text="Keine Einrichtung ausgewählt." />;
  const geheimnis = (await cookies()).get(COOKIE_NAME)?.value;
  let eintraege: ProtokollEintrag[];
  try {
    const nutzer = await ladeNutzer(konf, geheimnis);
    if (!nutzer || !geheimnis) return <Hinweis text="Bitte zuerst anmelden." />;
    const recht = (await serverKern()).darf(nutzer.rollen, "nutzer_verwalten");
    if (!("erlaubt" in recht) || !recht.erlaubt) return <Hinweis text="Das Protokoll sehen nur Verwalter der Einrichtung." />;
    eintraege = await ladeProtokoll(konf, geheimnis, konf.einrichtungId);
  } catch (e) {
    console.error("Protokoll laden fehlgeschlagen:", e instanceof Error ? e.message : e);
    return <Hinweis text="Das Protokoll konnte nicht geladen werden." />;
  }
  return (
    <main className="seite">
      <h1>Änderungsprotokoll</h1>
      <p className="klein">Die letzten {eintraege.length} Änderungen, neueste zuerst. Gespeichert wird nur eine Nutzer-Kennung, kein Name.</p>
      {eintraege.length === 0 ? (
        <p>Noch keine Änderungen.</p>
      ) : (
        <table className="protokoll">
          <thead>
            <tr><th>Zeit</th><th>Was</th><th>Objekt</th><th>Wer</th><th>Quelle</th></tr>
          </thead>
          <tbody>
            {eintraege.map((e) => (
              <tr key={e.id}>
                <td><time dateTime={e.zeit}>{e.zeit.replace("T", " ").slice(0, 19)}</time></td>
                <td>{ART_TEXTE[e.art] ?? e.art}</td>
                <td>{e.objekt}</td>
                <td>{e.akteur}</td>
                <td>{e.quelle}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p><Link href="/">Zurück zum Organigramm</Link></p>
    </main>
  );
}
