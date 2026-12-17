// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Legend at the bottom right: department colors, markers and symbols with explanation.
// It can be shown and hidden (the button stays visible and small).

"use client";

import { type Locale, m } from "../lib/i18n";
import type { DepartmentView, MarkerView, SymbolView } from "../lib/types";
import { Icon } from "./Icons";

interface Props {
  locale: Locale;
  isOpen: boolean;
  onToggle: () => void;
  departments: DepartmentView[];
  markers: MarkerView[];
  symbols: SymbolView[];
}

export default function Legend({ locale, isOpen, onToggle, departments, markers, symbols }: Props) {
  const isEmpty = departments.length + markers.length + symbols.length === 0;
  if (isEmpty) return null;
  return (
    <div className="legend-box" data-no-drag>
      {isOpen && (
        <div className="legend-window" role="region" aria-label={m.legend({}, { locale })}>
          {departments.length > 0 && (
            <section>
              <h3>{m.departments({}, { locale })}</h3>
              <ul>
                {departments.map((d) => (
                  <li key={d.id}><span className="dot" style={{ background: d.color }} aria-hidden="true" />{d.name}</li>
                ))}
              </ul>
            </section>
          )}
          {markers.length > 0 && (
            <section>
              <h3>{m.markers({}, { locale })}</h3>
              <ul>
                {markers.map((marker) => (
                  <li key={marker.id}><span className="tag tag-small" style={{ background: marker.color, margin: 0 }}>{marker.text}</span></li>
                ))}
              </ul>
            </section>
          )}
          {symbols.length > 0 && (
            <section>
              <h3>{m.symbols({}, { locale })}</h3>
              <ul>
                {symbols.map((y) => (
                  <li key={y.id}><span className="legend-icon" style={{ color: y.color }}><Icon path={y.path} /></span>{y.text}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <button type="button" className="floating-button" aria-expanded={isOpen} onClick={onToggle} title={isOpen ? m.hide_legend({}, { locale }) : m.show_legend({}, { locale })}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="6" cy="7" r="1.6" /><circle cx="6" cy="12" r="1.6" /><circle cx="6" cy="17" r="1.6" /><path d="M11 7h9M11 12h9M11 17h9" /></svg>
        <span>{m.legend({}, { locale })}</span>
      </button>
    </div>
  );
}
