// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Der umgekehrte Baum: Jesus als Wurzel UNTEN, darüber die Leitungen, ganz oben
// die Mitarbeitenden. Aufgebaut als verschachtelte Listen – die Linien und die
// Umkehrung (spaltenweise von unten nach oben) erledigt das CSS in globals.css.
// Gleichrangige stehen nebeneinander, Abhängige untereinander.
//
// Damit der Baum nicht endlos breit wird, werden Mitarbeitende ohne eigene
// Unterstellte (die „Blätter“) ab einer bestimmten Anzahl in einer Gruppe mit
// Rahmen zusammengefasst – in der Farbe ihrer Abteilung. Eingeklappte Leitungen
// zeigen ihre Unterstellten nicht.

import { memo } from "react";
import type { Knoten as KnotenDaten } from "../lib/typen";
import Personenkarte, { type KartenAktionen } from "./Personenkarte";

const MAX_TIEFE = 60;
const AB_WIEVIELEN_GRUPPIEREN = 2; // mehr als 2 Blätter unter einer Leitung → Gruppe
const MAX_SPALTEN = 3;

/** Gemeinsame Farbe einer Gruppe: die der Abteilung, wenn alle gleich sind. */
function gruppenFarbe(blaetter: KnotenDaten[]): string {
  const farben = new Set(blaetter.map((b) => b.farbe));
  const [einzige] = farben;
  return farben.size === 1 && einzige ? einzige : "#6b7280";
}

/** Hervorhebung bei Suche: „treffer“, „gedimmt“ oder nichts (keine Suche aktiv). */
const markierung = (treffer: Set<string> | null, id: string) => (treffer ? (treffer.has(id) ? "treffer" : "gedimmt") : null);

/** Was jede Ebene des Baums weitergibt. */
interface Weitergabe extends KartenAktionen {
  treffer: Set<string> | null;
  gewaehlt: string | null;
}

function Gruppe({ blaetter, treffer, gewaehlt, ...rest }: Weitergabe & { blaetter: KnotenDaten[] }) {
  // Möglichst gleichmäßige Zeilen: 14 Personen → 3 Zeilen à 5 statt 2 à 5 + 1 à 4 …
  const zeilen = Math.ceil(blaetter.length / MAX_SPALTEN);
  const spalten = Math.ceil(blaetter.length / zeilen);
  return (
    <li className="gruppe-li">
      <ul className="blattgruppe" style={{ "--spalten": spalten, "--ring": gruppenFarbe(blaetter) }} aria-label={blaetter[0]?.abteilungName || undefined}>
        {blaetter.map((b) => (
          <li key={b.id}>
            <Personenkarte knoten={b} zugeklappt={false} markiert={markierung(treffer, b.id)} gewaehlt={gewaehlt === b.id} {...rest} />
          </li>
        ))}
      </ul>
    </li>
  );
}

function Knoten({ k, tiefe, zu, treffer, gewaehlt, ...rest }: Weitergabe & { k: KnotenDaten; tiefe: number; zu: Set<string> }) {
  const zugeklappt = zu.has(k.id);
  const weiter = tiefe < MAX_TIEFE && !zugeklappt;
  const blaetter = weiter ? k.kinder.filter((c) => c.kinder.length === 0) : [];
  const gruppieren = blaetter.length > AB_WIEVIELEN_GRUPPIEREN;
  const aeste = gruppieren ? k.kinder.filter((c) => c.kinder.length > 0) : k.kinder;
  const hatKinder = weiter && k.kinder.length > 0;
  return (
    <li>
      <Personenkarte knoten={k} zugeklappt={zugeklappt} markiert={markierung(treffer, k.id)} gewaehlt={gewaehlt === k.id} {...rest} />
      {hatKinder && (
        <ul>
          {aeste.map((kind) => (
            <Knoten key={kind.id} k={kind} tiefe={tiefe + 1} zu={zu} treffer={treffer} gewaehlt={gewaehlt} {...rest} />
          ))}
          {gruppieren && <Gruppe blaetter={blaetter} treffer={treffer} gewaehlt={gewaehlt} {...rest} />}
        </ul>
      )}
    </li>
  );
}

interface Eigenschaften extends Weitergabe {
  wurzeln: KnotenDaten[];
  wurzelText: string;
  zu: Set<string>;
}

function Baum({ wurzeln, wurzelText, zu, treffer, gewaehlt, bearbeiten, texte, onKlick, onZaehler, onDetails, onPlus }: Eigenschaften) {
  const rest: KartenAktionen = { texte, bearbeiten, onKlick, onZaehler, onDetails, onPlus };
  return (
    <ul className="baum">
      <li className="wurzel">
        <div className="wurzel-karte">
          {bearbeiten && (
            <button type="button" className="plus plus-wurzel" aria-label={texte.neueStelleOben} title={texte.neueStelleOben} onClick={() => onPlus(null)}>
              +
            </button>
          )}
          {wurzelText}
        </div>
        {wurzeln.length > 0 && (
          <ul>
            {wurzeln.map((k) => (
              <Knoten key={k.id} k={k} tiefe={1} zu={zu} treffer={treffer} gewaehlt={gewaehlt} {...rest} />
            ))}
          </ul>
        )}
      </li>
    </ul>
  );
}

export default memo(Baum);
