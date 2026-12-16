// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Eine Karte im Organigramm: oben das runde Bild, dann der Name, dann die Position in
// Klammern, darunter die frei definierten Symbole. Die Abteilung zeigt sich als farbiger
// Ring, eine Markierung („neu“, „gesucht“ …) als farbiges Schild.
//
// Klick auf eine Leitung: alles Unterstellte ein-/ausklappen. Das „i“ öffnet die Details
// (Aufgaben, Symbole). Im Bearbeitungsmodus wählt der Klick die Stelle zum Bearbeiten, und
// das „+“ darüber fügt eine Unterstellte Stelle hinzu (Unterstellte stehen ja oberhalb).
// Bei einer Suche werden Treffer hervorgehoben, alles andere tritt zurück.

import { memo } from "react";
import { fmt, type Texte } from "../lib/texte";
import type { Knoten } from "../lib/typen";
import Avatar from "./Avatar";
import { Zeichen } from "./Zeichen";

function Silhouette() {
  // Platzhalter für unbesetzte Stellen: neutrale Silhouette.
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="50" fill="#505257" />
      <circle cx="50" cy="38" r="15" fill="#b3b3b3" />
      <path d="M22 78c0-11 12-17 28-17s28 6 28 17v2c0 2-1 3-3 3H25c-2 0-3-1-3-3z" fill="#b3b3b3" />
    </svg>
  );
}

/** Was jede Karte vom Baum mitbekommt (unabhängig von der einzelnen Stelle). */
export interface KartenAktionen {
  texte: Texte;
  bearbeiten: boolean;
  onKlick: (id: string) => void;
  onZaehler: (id: string) => void;
  onDetails: (id: string) => void;
  onPlus: (elternId: string | null) => void;
}

interface Eigenschaften extends KartenAktionen {
  knoten: Knoten;
  zugeklappt: boolean;
  /** Hervorhebung bei einer Suche. */
  markiert: "treffer" | "gedimmt" | null;
  gewaehlt: boolean;
}

function Personenkarte({ knoten, zugeklappt, markiert, gewaehlt, bearbeiten, onKlick, onZaehler, onDetails, onPlus, texte }: Eigenschaften) {
  const [erste, ...weitere] = knoten.personen;
  const leer = !erste;
  const hatUnterstellte = knoten.kinder.length > 0;
  const kurzinfo = knoten.aufgaben.length > 0 ? knoten.aufgaben.join(" · ") : undefined;
  const beschriftung = `${erste ? `${erste.vorname} ${erste.nachname}` : texte.unbesetzt}, ${knoten.titel}`;
  const klassen = ["karte", leer && "unbesetzt", markiert, gewaehlt && "gewaehlt"].filter(Boolean).join(" ");

  return (
    <div className={klassen} data-karte data-id={knoten.id}>
      {bearbeiten && (
        <button type="button" className="plus" aria-label={`${texte.neueStelleUnter}: ${knoten.titel}`} title={texte.neueStelleUnter} onClick={() => onPlus(knoten.id)}>
          +
        </button>
      )}
      <button
        type="button"
        className="karte-knopf"
        title={kurzinfo}
        aria-label={beschriftung}
        aria-expanded={!bearbeiten && hatUnterstellte ? !zugeklappt : undefined}
        aria-pressed={bearbeiten ? gewaehlt : undefined}
        onClick={() => onKlick(knoten.id)}
      >
        <span className="bild" style={{ "--ring": knoten.farbe }}>
          {erste ? <Avatar id={erste.id} /> : <Silhouette />}
        </span>
        {knoten.markierung && (
          <span className="tag" style={{ background: knoten.markierung.farbe }}>
            {knoten.markierung.text}
          </span>
        )}
        {!erste ? (
          <span className="name leise">{texte.unbesetzt}</span>
        ) : (
          <span className="name">
            {erste.vorname}
            <br />
            {erste.nachname}
            {weitere.length > 0 && <span className="mehr"> +{weitere.length}</span>}
          </span>
        )}
        {knoten.titel && <span className="position">({knoten.titel})</span>}
      </button>
      {hatUnterstellte && (
        <button type="button" className="zaehler" onClick={() => onZaehler(knoten.id)} aria-label={fmt(texte.unterstellte, knoten.anzahlUnterstellte)} title={fmt(texte.unterstellte, knoten.anzahlUnterstellte)}>
          {zugeklappt ? `+${knoten.anzahlUnterstellte}` : "−"}
        </button>
      )}
      {knoten.symbole.length > 0 && (
        // span statt ul/li: Die Linien-Regeln des Baums gelten für alle Listenelemente im Baum.
        <span className="symbole" role="list">
          {knoten.symbole.map((y) => (
            <span key={y.id} role="listitem" className="sym" data-tip={y.text} tabIndex={0} aria-label={y.text} style={{ color: y.farbe }}>
              <Zeichen pfad={y.pfad} />
            </span>
          ))}
        </span>
      )}
      <button type="button" className="info" aria-label={`${texte.details}: ${knoten.titel}`} onClick={() => onDetails(knoten.id)}>
        i
      </button>
    </div>
  );
}

// memo: Beim Zoomen und Verschieben ändert sich nichts an den Daten – so bleiben auch
// große Organigramme flüssig, weil die Karten nicht neu gezeichnet werden.
export default memo(Personenkarte);
