// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Startseite: zeigt das Organigramm der konfigurierten Einrichtung (nur lesen).
// Wird bei jeder Anfrage auf dem Server erzeugt (SSR), die Seite kommt also
// fertig im Browser an. Wer angemeldet ist, bekommt seine Rollen mit; der Bearbeiten-Knopf
// erscheint nur mit dem passenden Recht (Speichern über Functions folgt, siehe Roadmap).

import { cookies, headers } from "next/headers";
import Anwendung from "../komponenten/Anwendung";
import { ladeErscheinungsbild, ladeOrganigramm } from "../lib/appwrite";
import { aktiveSprachen, bestimmeSprache, reduziere } from "../lib/baumdaten";
import { KonfigFehler, leseKonfig } from "../lib/konfig";
import { COOKIE_NAME, ladeNutzer } from "../lib/sitzung";

export const dynamic = "force-dynamic";

function Hinweis({ titel, text }: { titel: string; text: string }) {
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

export default async function Startseite({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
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

  // Angemeldet? Ein ungültiges oder abgelaufenes Cookie zählt wie "nicht angemeldet".
  let nutzer = null;
  try {
    nutzer = await ladeNutzer(konf, (await cookies()).get(COOKIE_NAME)?.value);
  } catch (e) {
    console.error("Nutzer konnte nicht geprüft werden:", e instanceof Error ? e.message : e);
  }

  let daten;
  try {
    // Angemeldete sehen immer frische Daten (nach dem Speichern darf nichts Altes erscheinen).
    daten = await ladeOrganigramm(nutzer ? { ...konf, cacheSekunden: 0 } : konf);
  } catch (e) {
    console.error("Laden fehlgeschlagen:", e instanceof Error ? e.message : e);
    return <Hinweis titel="Daten konnten nicht geladen werden" text="Bitte später erneut versuchen." />;
  }
  if (!daten.einrichtung) {
    return <Hinweis titel="Einrichtung nicht gefunden" text="Für diese Einrichtung liegen keine Daten vor." />;
  }

  // Erscheinungsbild der Einrichtung (für alle gleich); ohne Zeile gilt der Standard.
  let einrichtungsStil: string | null = null;
  try {
    einrichtungsStil = (await ladeErscheinungsbild(konf))?.farben_json ?? null;
  } catch (e) {
    console.error("Erscheinungsbild nicht geladen:", e instanceof Error ? e.message : e);
  }

  // Erste Sprache für die Serverseite: Wunsch (?sprache=) oder Accept-Language des Browsers.
  // Der Browser wählt danach selbst nach seinen Einstellungen (kein Cookie, kein Umschalter).
  const { liste: sprachen, standard } = aktiveSprachen(daten.einrichtung);
  const wunsch = Array.isArray(parameter?.sprache) ? parameter.sprache[0] : parameter?.sprache;
  const startSprache = bestimmeSprache(wunsch, kopf.get("accept-language"), sprachen, standard);
  const festgelegt = typeof wunsch === "string" && sprachen.includes(wunsch.toLowerCase()) ? wunsch.toLowerCase() : null;

  return (
    <Anwendung
      daten={reduziere(daten, { nurMitEinwilligung: konf.umgebung !== "test" })}
      startSprache={startSprache}
      festgelegt={festgelegt}
      testumgebung={konf.umgebung === "test"}
      darfBearbeiten={konf.bearbeitenVorschau}
      nutzer={nutzer ? { name: nutzer.name, rollen: nutzer.rollen } : null}
      einrichtungsStil={einrichtungsStil}
    />
  );
}
