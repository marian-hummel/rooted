// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Detailfenster zu einer Stelle: Wer, welche Abteilung, Markierung, die Aufgaben
// (transparent, was man in dieser Position macht) und die Symbole mit Erklärung.
// Auf dem Handy erscheint es unten, am Rechner rechts.

import { fmt, type Texte } from "../lib/texte";
import type { Knoten } from "../lib/typen";
import { Zeichen } from "./Zeichen";

interface Eigenschaften {
  knoten: Knoten | null;
  abteilung: string;
  texte: Texte;
  onSchliessen: () => void;
}

export default function Detail({ knoten, abteilung, texte, onSchliessen }: Eigenschaften) {
  if (!knoten) return null;
  return (
    <aside className="detail" role="dialog" aria-label={knoten.titel} data-keinzug>
      <button type="button" className="detail-zu" onClick={onSchliessen} aria-label={texte.schliessen}>
        ×
      </button>
      <h2>{knoten.titel}</h2>
      <p className="detail-abt">
        <span className="punkt" style={{ background: knoten.farbe }} aria-hidden="true" />
        {abteilung || texte.ohneAbteilung}
        {knoten.markierung && (
          <span className="tag tag-klein" style={{ background: knoten.markierung.farbe }}>
            {knoten.markierung.text}
          </span>
        )}
      </p>
      <p className="detail-wer">
        {knoten.personen.length === 0
          ? texte.unbesetzt
          : knoten.personen.map((p) => `${p.vorname} ${p.nachname}`).join(", ")}
      </p>
      {knoten.aufgaben.length > 0 && (
        <>
          <h3>{texte.aufgaben}</h3>
          <ul className="detail-liste">
            {knoten.aufgaben.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </>
      )}
      {knoten.symbole.length > 0 && (
        <>
          <h3>{texte.symbole}</h3>
          <ul className="detail-symbole">
            {knoten.symbole.map((y) => (
              <li key={y.id}>
                <span className="detail-symbol" style={{ color: y.farbe }}>
                  <Zeichen pfad={y.pfad} />
                </span>
                {y.text}
              </li>
            ))}
          </ul>
        </>
      )}
      {knoten.anzahlUnterstellte > 0 && <p className="detail-wer">{fmt(texte.unterstellte, knoten.anzahlUnterstellte)}</p>}
    </aside>
  );
}
