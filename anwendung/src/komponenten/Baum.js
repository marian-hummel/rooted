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
import Personenkarte from "./Personenkarte";

const MAX_TIEFE = 60;
const AB_WIEVIELEN_GRUPPIEREN = 2; // mehr als 2 Blätter unter einer Leitung → Gruppe
const MAX_SPALTEN = 3;

/** Gemeinsame Farbe einer Gruppe: die der Abteilung, wenn alle gleich sind. */
function gruppenFarbe(blaetter) {
  const farben = new Set(blaetter.map((b) => b.farbe));
  return farben.size === 1 ? [...farben][0] : "#6b7280";
}

/** Hervorhebung bei Suche: „treffer“, „gedimmt“ oder nichts (keine Suche aktiv). */
const markierung = (treffer, id) => (treffer ? (treffer.has(id) ? "treffer" : "gedimmt") : null);

function Gruppe({ blaetter, treffer, gewaehlt, ...rest }) {
  // Möglichst gleichmäßige Zeilen: 14 Personen → 3 Zeilen à 5 statt 2 à 5 + 1 à 4 …
  const zeilen = Math.ceil(blaetter.length / MAX_SPALTEN);
  const spalten = Math.ceil(blaetter.length / zeilen);
  return (
    <li className="gruppe-li">
      <ul className="blattgruppe" style={{ "--spalten": spalten, "--ring": gruppenFarbe(blaetter) }} aria-label={blaetter[0].abteilungName || undefined}>
        {blaetter.map((b) => (
          <li key={b.id}>
            <Personenkarte knoten={b} zugeklappt={false} markiert={markierung(treffer, b.id)} gewaehlt={gewaehlt === b.id} {...rest} />
          </li>
        ))}
      </ul>
    </li>
  );
}

function Knoten({ k, tiefe, zu, treffer, gewaehlt, ...rest }) {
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

/**
 * Das Zeichen der Wurzel: Ostermorgen – Kreuz auf dem Hügel, das offene Grab mit Licht
 * in der Öffnung, der weggerollte Stein und die aufgehende Sonne. Reine Vektorgrafik
 * (nichts wird nachgeladen), deshalb in jeder Zoomstufe scharf.
 */
function Wurzelzeichen() {
  return (
    <svg className="wurzel-zeichen" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="wurzel-himmel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f2b4f" />
          <stop offset=".45" stopColor="#8a4f5a" />
          <stop offset=".72" stopColor="#f0a85a" />
          <stop offset="1" stopColor="#fde7a8" />
        </linearGradient>
        <radialGradient id="wurzel-sonne">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset=".5" stopColor="#ffe9a6" stopOpacity=".9" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
        <clipPath id="wurzel-kreis">
          <circle cx="50" cy="50" r="47" />
        </clipPath>
      </defs>
      <g clipPath="url(#wurzel-kreis)">
        <rect width="100" height="100" fill="url(#wurzel-himmel)" />
        {/* aufgehende Sonne hinter dem Hügel */}
        <circle cx="50" cy="70" r="30" fill="url(#wurzel-sonne)" />
        {/* Hügel */}
        <path d="M0 74 C 20 62, 40 60, 58 66 S 88 72, 100 70 L100 100 L0 100 Z" fill="#3b2a1a" />
        {/* Kreuz auf dem Hügel */}
        <path d="M31 18 V64 M22 30 H40" stroke="#3b2a1a" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        {/* Grabfelsen mit offener, leuchtender Öffnung */}
        <path d="M48 77 C 48 61, 56 55, 65 55 C 74 55, 81 62, 81 77 Z" fill="#634630" stroke="#2e2014" strokeWidth="1" />
        <path d="M59 77 V70 A 6 6 0 0 1 71 70 V77 Z" fill="#fff1c2" />
        {/* weggerollter Stein */}
        <circle cx="86.5" cy="73" r="6" fill="#8a6a4a" stroke="#2e2014" strokeWidth="1" />
      </g>
      {/* goldener Ring */}
      <circle cx="50" cy="50" r="47" fill="none" stroke="#c9a227" strokeWidth="3" />
    </svg>
  );
}

function Baum({ wurzeln, wurzelText, zu, treffer, gewaehlt, bearbeiten, texte, onKlick, onZaehler, onDetails, onPlus }) {
  const rest = { texte, bearbeiten, onKlick, onZaehler, onDetails, onPlus };
  return (
    <ul className="baum">
      <li className="wurzel">
        <div className="wurzel-karte">
          {bearbeiten && (
            <button type="button" className="plus plus-wurzel" aria-label={texte.neueStelleOben} title={texte.neueStelleOben} onClick={() => onPlus(null)}>
              +
            </button>
          )}
          <Wurzelzeichen />
          <span className="wurzel-name">{wurzelText}</span>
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
