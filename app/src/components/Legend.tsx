// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Legende unten rechts: Abteilungsfarben, Markierungen und Symbole mit Erklärung.
// Sie lässt sich ein- und ausblenden (der Knopf bleibt klein sichtbar).

"use client";

import type { Texte } from "../lib/texte";
import type { AbteilungAnzeige, MarkierungAnzeige, SymbolAnzeige } from "../lib/typen";
import { Zeichen } from "./Zeichen";

interface Eigenschaften {
  texte: Texte;
  offen: boolean;
  onUmschalten: () => void;
  abteilungen: AbteilungAnzeige[];
  markierungen: MarkierungAnzeige[];
  symbole: SymbolAnzeige[];
}

export default function Legende({ texte, offen, onUmschalten, abteilungen, markierungen, symbole }: Eigenschaften) {
  const leer = abteilungen.length + markierungen.length + symbole.length === 0;
  if (leer) return null;
  return (
    <div className="legende-box" data-keinzug>
      {offen && (
        <div className="legende-fenster" role="region" aria-label={texte.legende}>
          {abteilungen.length > 0 && (
            <section>
              <h3>{texte.abteilungen}</h3>
              <ul>
                {abteilungen.map((a) => (
                  <li key={a.id}><span className="punkt" style={{ background: a.farbe }} aria-hidden="true" />{a.name}</li>
                ))}
              </ul>
            </section>
          )}
          {markierungen.length > 0 && (
            <section>
              <h3>{texte.markierungen}</h3>
              <ul>
                {markierungen.map((m) => (
                  <li key={m.id}><span className="tag tag-klein" style={{ background: m.farbe, margin: 0 }}>{m.text}</span></li>
                ))}
              </ul>
            </section>
          )}
          {symbole.length > 0 && (
            <section>
              <h3>{texte.symbole}</h3>
              <ul>
                {symbole.map((y) => (
                  <li key={y.id}><span className="legende-zeichen" style={{ color: y.farbe }}><Zeichen pfad={y.pfad} /></span>{y.text}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <button type="button" className="schweber" aria-expanded={offen} onClick={onUmschalten} title={offen ? texte.legendeAus : texte.legendeEin}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="6" cy="7" r="1.6" /><circle cx="6" cy="12" r="1.6" /><circle cx="6" cy="17" r="1.6" /><path d="M11 7h9M11 12h9M11 17h9" /></svg>
        <span>{texte.legende}</span>
      </button>
    </div>
  );
}
