// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Startseite: zeigt das Organigramm der konfigurierten Einrichtung (nur lesen).
// Wird bei jeder Anfrage auf dem Server erzeugt (SSR), die Seite kommt also
// fertig im Browser an. Anmeldung und Bearbeiten folgen in späteren Schritten.

import { headers } from "next/headers";
import Baum from "../komponenten/Baum";
import { ladeOrganigramm } from "../lib/appwrite";
import { aktiveSprachen, baueBaum, bestimmeSprache, waehleText } from "../lib/baumdaten";
import { KonfigFehler, leseKonfig } from "../lib/konfig";

export const dynamic = "force-dynamic";

function Hinweis({ titel, text }) {
  return (
    <main className="seite">
      <h1>rooted</h1>
      <div className="hinweis" role="status">
        <strong>{titel}</strong>
        <p>{text}</p>
      </div>
    </main>
  );
}

export default async function Startseite({ searchParams }) {
  const kopf = await headers();
  const parameter = await searchParams;

  let konf;
  try {
    konf = leseKonfig(kopf);
  } catch (e) {
    // Konfigurationsfehler sind unsere Meldungen (ohne Geheimnisse) und dürfen angezeigt werden.
    return <Hinweis titel="Noch nicht eingerichtet" text={e instanceof KonfigFehler ? e.message : "Konfiguration fehlt."} />;
  }
  if (!konf.einrichtungId) {
    return <Hinweis titel="Keine Einrichtung ausgewählt" text="ROOTED_EINRICHTUNG_ID ist nicht gesetzt." />;
  }

  let daten;
  try {
    daten = await ladeOrganigramm(konf);
  } catch (e) {
    console.error("Laden fehlgeschlagen:", e instanceof Error ? e.message : e);
    return <Hinweis titel="Daten konnten nicht geladen werden" text="Bitte später erneut versuchen." />;
  }
  if (!daten.einrichtung) {
    return <Hinweis titel="Einrichtung nicht gefunden" text="Für diese Einrichtung liegen keine Daten vor." />;
  }

  const { liste: sprachen, standard } = aktiveSprachen(daten.einrichtung);
  const wunsch = Array.isArray(parameter?.sprache) ? parameter.sprache[0] : parameter?.sprache;
  const sprache = bestimmeSprache(wunsch, kopf.get("accept-language"), sprachen, standard);
  const en = sprache === "en";

  const baum = baueBaum(daten, sprache, standard);
  const wurzelText = waehleText(daten.einrichtung.wurzel_beschriftung_i18n, sprache, standard) || "Jesus";

  return (
    <main className="seite">
      {konf.umgebung === "test" && (
        <p className="testband">{en ? "Test environment – all data is fictional." : "Testumgebung – alle Daten sind erfunden."}</p>
      )}
      <header className="kopf">
        <h1>{daten.einrichtung.name}</h1>
        <p className="zeile">
          {baum.anzahlStellen} {en ? "positions" : "Stellen"} · {baum.anzahlPersonen} {en ? "people" : "Personen"} ·{" "}
          {baum.anzahlUnbesetzt} {en ? "vacant" : "unbesetzt"}
        </p>
        {sprachen.length > 1 && (
          <nav className="sprachen" aria-label={en ? "Language" : "Sprache"}>
            {sprachen.map((s) => (
              <a key={s} href={`?sprache=${encodeURIComponent(s)}`} aria-current={s === sprache ? "true" : undefined}>
                {s.toUpperCase()}
              </a>
            ))}
          </nav>
        )}
      </header>

      {baum.abteilungen.length > 0 && (
        <ul className="legende" aria-label={en ? "Departments" : "Abteilungen"}>
          {baum.abteilungen.map((a) => (
            <li key={a.id}>
              <span className="punkt" style={{ background: a.farbe }} aria-hidden="true" />
              {a.name}
            </li>
          ))}
        </ul>
      )}

      {baum.nichtErreichbar > 0 && (
        <p className="hinweis" role="alert">
          {baum.nichtErreichbar} {en ? "positions could not be placed (inconsistent data)." : "Stellen konnten nicht eingeordnet werden (inkonsistente Daten)."}
        </p>
      )}

      <p className="erklaerung">
        {en
          ? "Servant leadership: leaders stand below the people they serve. The root is Jesus."
          : "Dienende Leitung: Leitung steht unter den Menschen, denen sie dient. Die Wurzel ist Jesus."}
      </p>

      <Baum wurzeln={baum.wurzeln} wurzelText={wurzelText} textUnbesetzt={en ? "vacant" : "unbesetzt"} />
    </main>
  );
}
