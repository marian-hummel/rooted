// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The search bar at the top middle, with filters.
// It searches in names, positions, departments, tasks, symbol explanations and markers.
// Matches are highlighted directly in the org chart, everything else steps back.
//   Enter / Shift+Enter  fly to the next / previous match
//   / or Ctrl+K          focus the search      Esc  clear the search

"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { type Locale, m } from "../lib/i18n";
import type { DepartmentView, Filter, MarkerView, StaffingStatus, SymbolView } from "../lib/types";
import { Icon } from "./Icons";

interface ChipProps {
  isActive: boolean;
  onClick: () => void;
  color?: string;
  title?: string;
  children: ReactNode;
}

function Chip({ isActive, onClick, color, children, title }: ChipProps) {
  return (
    <button type="button" className={`chip${isActive ? " active" : ""}`} aria-pressed={isActive} onClick={onClick} title={title} style={color ? { "--chip": color } : undefined}>
      {children}
    </button>
  );
}

const toggle = (set: Set<string>, id: string): Set<string> => {
  const changed = new Set(set);
  if (!changed.delete(id)) changed.add(id);
  return changed;
};

interface Props {
  locale: Locale;
  filter: Filter;
  onFilter: (filter: Filter) => void;
  /** Number of matches. */
  count: number;
  /** Is a search running? */
  isActive: boolean;
  departments: DepartmentView[];
  markers: MarkerView[];
  symbols: SymbolView[];
  /** Jump to the next (1) or previous (-1) match. */
  onJump: (direction: 1 | -1) => void;
}

export default function Search({ locale, filter, onFilter, count, isActive, departments, markers, symbols, onJump }: Props) {
  const field = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const activeFilterCount = filter.departments.size + filter.markers.size + filter.symbols.size + (filter.status ? 1 : 0);

  // Shortcut: "/" or Ctrl/Cmd+K focuses the search (except while typing in a field).
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const target = e.target instanceof HTMLElement ? e.target : null;
      const isTyping = /^(input|textarea|select)$/i.test(target?.tagName ?? "") || target?.isContentEditable;
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !isTyping && !e.ctrlKey && !e.metaKey)) {
        e.preventDefault();
        field.current?.focus();
        field.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const clear = () => {
    onFilter({ text: "", departments: new Set(), markers: new Set(), symbols: new Set(), status: "" });
    field.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onJump(e.shiftKey ? -1 : 1);
    } else if (e.key === "Escape") {
      if (isOpen) setIsOpen(false);
      else if (isActive) clear();
      else field.current?.blur();
    }
  };

  return (
    <div className="search" data-no-drag role="search">
      <span className="search-aura" aria-hidden="true" />
      <div className="search-border">
        <div className="search-inner">
          <svg className="search-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5" />
          </svg>
          <input
            ref={field}
            type="search"
            value={filter.text}
            placeholder={m.search_placeholder({}, { locale })}
            aria-label={m.search_label({}, { locale })}
            maxLength={100}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => onFilter({ ...filter, text: e.target.value })}
            onKeyDown={onKeyDown}
          />
          {isActive && (
            <span className="search-count" aria-live="polite">
              {count > 0 ? m.results_count({ count: count }, { locale }) : m.no_results({}, { locale })}
            </span>
          )}
          {isActive && count > 1 && (
            <span className="search-arrows">
              <button type="button" onClick={() => onJump(-1)} aria-label={m.previous_result({}, { locale })} title={m.previous_result({}, { locale })}>↑</button>
              <button type="button" onClick={() => onJump(1)} aria-label={m.next_result({}, { locale })} title={m.next_result({}, { locale })}>↓</button>
            </span>
          )}
          {isActive && (
            <button type="button" className="search-clear" onClick={clear} aria-label={m.clear_search({}, { locale })} title={m.clear_search({}, { locale })}>×</button>
          )}
          <button type="button" className={`search-filter${isOpen || activeFilterCount ? " active" : ""}`} aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} title={m.open_filters({}, { locale })} aria-label={m.filters({}, { locale })}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
            {activeFilterCount > 0 && <span className="search-badge">{activeFilterCount}</span>}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="filter-window">
          {departments.length > 0 && (
            <fieldset>
              <legend>{m.departments({}, { locale })}</legend>
              {departments.map((d) => (
                <Chip key={d.id} isActive={filter.departments.has(d.id)} color={d.color} onClick={() => onFilter({ ...filter, departments: toggle(filter.departments, d.id) })}>
                  <span className="dot" style={{ background: d.color }} aria-hidden="true" />
                  {d.name}
                </Chip>
              ))}
            </fieldset>
          )}
          {markers.length > 0 && (
            <fieldset>
              <legend>{m.markers({}, { locale })}</legend>
              {markers.map((marker) => (
                <Chip key={marker.id} isActive={filter.markers.has(marker.id)} color={marker.color} onClick={() => onFilter({ ...filter, markers: toggle(filter.markers, marker.id) })}>
                  <span className="dot" style={{ background: marker.color }} aria-hidden="true" />
                  {marker.text}
                </Chip>
              ))}
            </fieldset>
          )}
          {symbols.length > 0 && (
            <fieldset>
              <legend>{m.symbols({}, { locale })}</legend>
              {symbols.map((y) => (
                <Chip key={y.id} isActive={filter.symbols.has(y.id)} color={y.color} title={y.text} onClick={() => onFilter({ ...filter, symbols: toggle(filter.symbols, y.id) })}>
                  <span className="chip-icon" style={{ color: y.color }}><Icon path={y.path} /></span>
                  {y.text}
                </Chip>
              ))}
            </fieldset>
          )}
          <fieldset>
            <legend>{m.staffing({}, { locale })}</legend>
            {([["filled", m.filled({}, { locale })], ["vacant", m.vacant_filter({}, { locale })]] as [StaffingStatus, string][]).map(([value, name]) => (
              <Chip key={value} isActive={filter.status === value} onClick={() => onFilter({ ...filter, status: filter.status === value ? "" : value })}>
                {name}
              </Chip>
            ))}
          </fieldset>
          {activeFilterCount + (filter.text ? 1 : 0) > 0 && (
            <button type="button" className="text-button" onClick={clear}>{m.reset_filters({}, { locale })}</button>
          )}
        </div>
      )}
    </div>
  );
}
