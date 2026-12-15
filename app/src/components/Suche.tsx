// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Die Suchleiste oben in der Mitte (mit leuchtendem Rand) samt Filtern.
// Gesucht wird in Namen, Positionen, Abteilungen, Aufgaben, Symbol-Erklärungen und
// Markierungen. Treffer werden im Organigramm direkt hervorgehoben, alles andere tritt zurück.
//   Enter / Shift+Enter  zum nächsten / vorherigen Treffer fliegen
//   / oder Strg+K        Suche fokussieren      Esc  Suche leeren

"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { fmt, type Texte } from "../lib/texte";
import type { AbteilungAnzeige, Besetztstatus, Filter, MarkierungAnzeige, SymbolAnzeige } from "../lib/typen";
import { Zeichen } from "./Zeichen";

interface ChipEigenschaften {
  aktiv: boolean;
  onClick: () => void;
  farbe?: string;
  titel?: string;
  children: ReactNode;
}

function Chip({ aktiv, onClick, farbe, children, titel }: ChipEigenschaften) {
  return (
    <button type="button" className={`chip${aktiv ? " an" : ""}`} aria-pressed={aktiv} onClick={onClick} title={titel} style={farbe ? { "--chip": farbe } : undefined}>
      {children}
    </button>
  );
}

const umschalten = (menge: Set<string>, id: string): Set<string> => {
  const neu = new Set(menge);
  if (!neu.delete(id)) neu.add(id);
  return neu;
};

interface Eigenschaften {
  texte: Texte;
  filter: Filter;
  onFilter: (filter: Filter) => void;
  /** Anzahl der Treffer. */
  anzahl: number;
  /** Wird gerade gesucht? */
  aktiv: boolean;
  abteilungen: AbteilungAnzeige[];
  markierungen: MarkierungAnzeige[];
  symbole: SymbolAnzeige[];
  /** Zum nächsten (1) oder vorherigen (-1) Treffer springen. */
  onSpringe: (richtung: 1 | -1) => void;
}

export default function Suche({ texte, filter, onFilter, anzahl, aktiv, abteilungen, markierungen, symbole, onSpringe }: Eigenschaften) {
  const feld = useRef<HTMLInputElement>(null);
  const [offen, setOffen] = useState(false);
  const aktiveFilter = filter.abteilungen.size + filter.markierungen.size + filter.symbole.size + (filter.status ? 1 : 0);

  // Tastenkürzel: „/“ oder Strg/Cmd+K fokussiert die Suche (außer beim Tippen in einem Feld).
  useEffect(() => {
    const beiTaste = (e: globalThis.KeyboardEvent) => {
      const ziel = e.target instanceof HTMLElement ? e.target : null;
      const tippt = /^(input|textarea|select)$/i.test(ziel?.tagName ?? "") || ziel?.isContentEditable;
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !tippt && !e.ctrlKey && !e.metaKey)) {
        e.preventDefault();
        feld.current?.focus();
        feld.current?.select();
      }
    };
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, []);

  const leeren = () => {
    onFilter({ text: "", abteilungen: new Set(), markierungen: new Set(), symbole: new Set(), status: "" });
    feld.current?.focus();
  };

  const beiTaste = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onSpringe(e.shiftKey ? -1 : 1);
    } else if (e.key === "Escape") {
      if (offen) setOffen(false);
      else if (aktiv) leeren();
      else feld.current?.blur();
    }
  };

  return (
    <div className="suche" data-keinzug role="search">
      <span className="suche-aura" aria-hidden="true" />
      <div className="suche-rand">
        <div className="suche-innen">
          <svg className="suche-lupe" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5" />
          </svg>
          <input
            ref={feld}
            type="search"
            value={filter.text}
            placeholder={texte.suchePlatzhalter}
            aria-label={texte.sucheTitel}
            maxLength={100}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => onFilter({ ...filter, text: e.target.value })}
            onKeyDown={beiTaste}
          />
          {aktiv && (
            <span className="suche-zahl" aria-live="polite">
              {anzahl > 0 ? fmt(texte.treffer, anzahl) : texte.keineTreffer}
            </span>
          )}
          {aktiv && anzahl > 1 && (
            <span className="suche-pfeile">
              <button type="button" onClick={() => onSpringe(-1)} aria-label={texte.vorheriger} title={texte.vorheriger}>↑</button>
              <button type="button" onClick={() => onSpringe(1)} aria-label={texte.naechster} title={texte.naechster}>↓</button>
            </span>
          )}
          {aktiv && (
            <button type="button" className="suche-leeren" onClick={leeren} aria-label={texte.suchenLeeren} title={texte.suchenLeeren}>×</button>
          )}
          <button type="button" className={`suche-filter${offen || aktiveFilter ? " an" : ""}`} aria-expanded={offen} onClick={() => setOffen(!offen)} title={texte.filterOeffnen} aria-label={texte.filter}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
            {aktiveFilter > 0 && <span className="suche-plakette">{aktiveFilter}</span>}
          </button>
        </div>
      </div>

      {offen && (
        <div className="filterfenster">
          {abteilungen.length > 0 && (
            <fieldset>
              <legend>{texte.abteilungen}</legend>
              {abteilungen.map((a) => (
                <Chip key={a.id} aktiv={filter.abteilungen.has(a.id)} farbe={a.farbe} onClick={() => onFilter({ ...filter, abteilungen: umschalten(filter.abteilungen, a.id) })}>
                  <span className="punkt" style={{ background: a.farbe }} aria-hidden="true" />
                  {a.name}
                </Chip>
              ))}
            </fieldset>
          )}
          {markierungen.length > 0 && (
            <fieldset>
              <legend>{texte.markierungen}</legend>
              {markierungen.map((m) => (
                <Chip key={m.id} aktiv={filter.markierungen.has(m.id)} farbe={m.farbe} onClick={() => onFilter({ ...filter, markierungen: umschalten(filter.markierungen, m.id) })}>
                  <span className="punkt" style={{ background: m.farbe }} aria-hidden="true" />
                  {m.text}
                </Chip>
              ))}
            </fieldset>
          )}
          {symbole.length > 0 && (
            <fieldset>
              <legend>{texte.symbole}</legend>
              {symbole.map((y) => (
                <Chip key={y.id} aktiv={filter.symbole.has(y.id)} farbe={y.farbe} titel={y.text} onClick={() => onFilter({ ...filter, symbole: umschalten(filter.symbole, y.id) })}>
                  <span className="chip-zeichen" style={{ color: y.farbe }}><Zeichen pfad={y.pfad} /></span>
                  {y.text}
                </Chip>
              ))}
            </fieldset>
          )}
          <fieldset>
            <legend>{texte.status}</legend>
            {([["besetzt", texte.besetzt], ["unbesetzt", texte.unbesetztFilter]] as [Besetztstatus, string][]).map(([wert, name]) => (
              <Chip key={wert} aktiv={filter.status === wert} onClick={() => onFilter({ ...filter, status: filter.status === wert ? "" : wert })}>
                {name}
              </Chip>
            ))}
          </fieldset>
          {aktiveFilter + (filter.text ? 1 : 0) > 0 && (
            <button type="button" className="textknopf" onClick={leeren}>{texte.filterLeeren}</button>
          )}
        </div>
      )}
    </div>
  );
}
