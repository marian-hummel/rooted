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
import type { Baumstil } from "../lib/einstellungen";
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
      <i className="blatt" aria-hidden="true" />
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

/** Wurzelwerk unter dem Schriftzug: reine Zeichnung, nimmt die Astfarbe an. */
function Wurzelwerk() {
  return (
    <svg className="wurzelwerk" viewBox="0 0 400 170" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path strokeWidth="13" d="M200 0 C200 24 198 40 200 70 C201 100 197 130 200 168" />
        <path strokeWidth="9" d="M200 14 C176 28 140 30 108 50 C80 68 62 96 40 108" />
        <path strokeWidth="9" d="M200 14 C224 28 260 30 292 50 C320 68 338 96 360 108" />
        <path strokeWidth="6" d="M198 44 C170 62 150 84 132 118 C124 134 120 148 112 160" />
        <path strokeWidth="6" d="M202 44 C230 62 250 84 268 118 C276 134 280 148 288 160" />
        <path strokeWidth="5" d="M108 50 C100 72 96 92 80 120" />
        <path strokeWidth="5" d="M292 50 C300 72 304 92 320 120" />
        <path strokeWidth="4" d="M62 96 C50 104 42 122 24 136" />
        <path strokeWidth="4" d="M338 96 C350 104 358 122 376 136" />
        <path strokeWidth="3" d="M132 118 C150 128 160 140 156 158" />
        <path strokeWidth="3" d="M268 118 C250 128 240 140 244 158" />
        <path strokeWidth="2.5" d="M40 108 C30 112 22 108 10 116" />
        <path strokeWidth="2.5" d="M360 108 C370 112 378 108 390 116" />
        <path strokeWidth="2.5" d="M80 120 C74 134 66 142 60 158" />
        <path strokeWidth="2.5" d="M320 120 C326 134 334 142 340 158" />
      </g>
    </svg>
  );
}

interface Eigenschaften extends Weitergabe {
  stil: Baumstil;
  wurzeln: KnotenDaten[];
  wurzelText: string;
  zu: Set<string>;
}

function Baum({ stil, wurzeln, wurzelText, zu, treffer, gewaehlt, bearbeiten, texte, onKlick, onZaehler, onDetails, onPlus }: Eigenschaften) {
  const rest: KartenAktionen = { texte, bearbeiten, onKlick, onZaehler, onDetails, onPlus };
  return (
    <ul className={`baum stil-${stil}`}>
      <li className="wurzel">
        <div className="wurzel-karte">
          {bearbeiten && (
            <button type="button" className="plus plus-wurzel" aria-label={texte.neueStelleOben} title={texte.neueStelleOben} onClick={() => onPlus(null)}>
              +
            </button>
          )}
          {wurzelText}
        </div>
        {stil === "baum" && (
          <>
            <Wurzelwerk />
            <figure className="wurzel-vers">
              <blockquote>{texte.wurzelVers}</blockquote>
              <figcaption>{texte.wurzelStelle}</figcaption>
            </figure>
          </>
        )}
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
