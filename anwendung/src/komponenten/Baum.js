// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Der umgekehrte Baum: Jesus als Wurzel UNTEN, darüber die Leitungen, ganz oben
// die Mitarbeitenden. Aufgebaut als verschachtelte Listen – die Linien und die
// Umkehrung (spaltenweise von unten nach oben) erledigt das CSS in globals.css.
// Dadurch braucht die Seite kein JavaScript im Browser und ist sofort sichtbar.
//
// Damit der Baum nicht endlos breit wird, werden Mitarbeitende ohne eigene
// Unterstellte (die „Blätter“) ab einer bestimmten Anzahl in einer Gruppe mit
// Rahmen zusammengefasst – in der Farbe ihrer Abteilung.

import Personenkarte from "./Personenkarte";

const MAX_TIEFE = 60;
const AB_WIEVIELEN_GRUPPIEREN = 4; // mehr als 4 Blätter unter einer Leitung → Gruppe
const MAX_SPALTEN = 5;

/** Gemeinsame Farbe einer Gruppe: die der Abteilung, wenn alle gleich sind. */
function gruppenFarbe(blaetter) {
  const farben = new Set(blaetter.map((b) => b.farbe));
  return farben.size === 1 ? [...farben][0] : "#6b7280";
}

function Gruppe({ blaetter, textUnbesetzt }) {
  // Möglichst gleichmäßige Zeilen: 14 Personen → 3 Zeilen à 5 statt 2 à 5 + 1 à 4 …
  const zeilen = Math.ceil(blaetter.length / MAX_SPALTEN);
  const spalten = Math.ceil(blaetter.length / zeilen);
  const name = blaetter[0].abteilungName;
  return (
    <li className="gruppe-li">
      <ul
        className="blattgruppe"
        style={{ "--spalten": spalten, "--ring": gruppenFarbe(blaetter) }}
        aria-label={name || undefined}
      >
        {blaetter.map((b) => (
          <li key={b.id}>
            <Personenkarte knoten={b} textUnbesetzt={textUnbesetzt} />
          </li>
        ))}
      </ul>
    </li>
  );
}

function Knoten({ k, tiefe, textUnbesetzt }) {
  const weiter = tiefe < MAX_TIEFE;
  const blaetter = weiter ? k.kinder.filter((c) => c.kinder.length === 0) : [];
  const gruppieren = blaetter.length > AB_WIEVIELEN_GRUPPIEREN;
  const aeste = gruppieren ? k.kinder.filter((c) => c.kinder.length > 0) : k.kinder;
  const hatKinder = weiter && k.kinder.length > 0;
  return (
    <li>
      <Personenkarte knoten={k} textUnbesetzt={textUnbesetzt} />
      {hatKinder && (
        <ul>
          {aeste.map((kind) => (
            <Knoten key={kind.id} k={kind} tiefe={tiefe + 1} textUnbesetzt={textUnbesetzt} />
          ))}
          {gruppieren && <Gruppe blaetter={blaetter} textUnbesetzt={textUnbesetzt} />}
        </ul>
      )}
    </li>
  );
}

export default function Baum({ wurzeln, wurzelText, textUnbesetzt }) {
  return (
    <div className="baum-rahmen" role="region" aria-label="Organigramm" tabIndex={0}>
      <ul className="baum">
        <li className="wurzel">
          <div className="wurzel-karte">{wurzelText}</div>
          {wurzeln.length > 0 && (
            <ul>
              {wurzeln.map((k) => (
                <Knoten key={k.id} k={k} tiefe={1} textUnbesetzt={textUnbesetzt} />
              ))}
            </ul>
          )}
        </li>
      </ul>
    </div>
  );
}
