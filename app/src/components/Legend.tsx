// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Legend at the bottom right: department colors, markers and symbols with explanation.
// It can be shown and hidden (the button stays visible and small).

"use client";

import type { Texts } from "../lib/texts";
import type { DepartmentView, MarkerView, SymbolView } from "../lib/types";
import { Icon } from "./Icons";

interface Props {
  texts: Texts;
  isOpen: boolean;
  onToggle: () => void;
  departments: DepartmentView[];
  markers: MarkerView[];
  symbols: SymbolView[];
}

export default function Legend({ texts, isOpen, onToggle, departments, markers, symbols }: Props) {
  const isEmpty = departments.length + markers.length + symbols.length === 0;
  if (isEmpty) return null;
  return (
    <div className="legend-box" data-no-drag>
      {isOpen && (
        <div className="legend-window" role="region" aria-label={texts.legend}>
          {departments.length > 0 && (
            <section>
              <h3>{texts.departments}</h3>
              <ul>
                {departments.map((d) => (
                  <li key={d.id}><span className="dot" style={{ background: d.color }} aria-hidden="true" />{d.name}</li>
                ))}
              </ul>
            </section>
          )}
          {markers.length > 0 && (
            <section>
              <h3>{texts.markers}</h3>
              <ul>
                {markers.map((m) => (
                  <li key={m.id}><span className="tag tag-small" style={{ background: m.color, margin: 0 }}>{m.text}</span></li>
                ))}
              </ul>
            </section>
          )}
          {symbols.length > 0 && (
            <section>
              <h3>{texts.symbols}</h3>
              <ul>
                {symbols.map((y) => (
                  <li key={y.id}><span className="legend-icon" style={{ color: y.color }}><Icon path={y.path} /></span>{y.text}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <button type="button" className="floating-button" aria-expanded={isOpen} onClick={onToggle} title={isOpen ? texts.hideLegend : texts.showLegend}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="6" cy="7" r="1.6" /><circle cx="6" cy="12" r="1.6" /><circle cx="6" cy="17" r="1.6" /><path d="M11 7h9M11 12h9M11 17h9" /></svg>
        <span>{texts.legend}</span>
      </button>
    </div>
  );
}
