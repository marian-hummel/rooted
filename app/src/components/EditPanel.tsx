// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Editing at the bottom left: button (only with permission), toolbar in edit mode and the
// editor window for the selected position.
//
// NOTE: this is a draft in the browser. Saving goes through the Appwrite Function `changes`,
// which checks the permissions on the server. The button only appears with the matching
// permission or in the preview mode of the test environment.

"use client";

import { useState } from "react";
import { LIMITS, type PositionEdit } from "../lib/edit";
import { type Locale, m } from "../lib/i18n";
import type { DepartmentView, MarkerView, PositionRow, SymbolView, TreeNode } from "../lib/types";

interface ToolbarProps {
  locale: Locale;
  isActive: boolean;
  onStart: () => void;
  onFinish: () => void;
  onDiscard: () => void;
  onNewRoot: () => void;
  /** Only when signed in: saves the draft on the server. */
  onSave?: () => void;
  message?: string | null;
  isSaving?: boolean;
}

export function EditToolbar({ locale, isActive, onStart, onFinish, onDiscard, onNewRoot, onSave, message, isSaving }: ToolbarProps) {
  if (!isActive) {
    return (
      <div className="bottom-left" data-no-drag>
        <button type="button" className="floating-button accent" onClick={onStart}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 20l1-4L16.5 4.5a2 2 0 013 3L8 19l-4 1z" /></svg>
          <span>{m.edit({}, { locale })}</span>
        </button>
      </div>
    );
  }
  return (
    <div className="bottom-left edit-bar" data-no-drag role="toolbar" aria-label={m.edit({}, { locale })}>
      <span className="draft">{m.draft({}, { locale })}</span>
      <p className="small">{m.edit_hint({}, { locale })}</p>
      {message && <p className="small" role="status">{message}</p>}
      <div className="actions">
        <button type="button" className="text-button" onClick={onNewRoot}>+ {m.new_position_at_root({}, { locale })}</button>
        <button type="button" className="text-button" onClick={onDiscard}>{m.discard_draft({}, { locale })}</button>
        {onSave && <button type="button" className="floating-button accent" disabled={isSaving} onClick={onSave}>{m.save({}, { locale })}</button>}
        <button type="button" className="floating-button accent" onClick={onFinish}>{m.finish_editing({}, { locale })}</button>
      </div>
    </div>
  );
}

/** Editor for one position. Used with key = position ID, so that the fields restart on a switch. */
interface EditorProps {
  locale: Locale;
  position: PositionRow;
  node: TreeNode;
  departments: DepartmentView[];
  markers: MarkerView[];
  symbols: SymbolView[];
  leaders: { id: string; name: string }[];
  onLeader: (newLeader: string | null) => void;
  onChange: (edit: PositionEdit) => void;
  onPerson: (firstName: string, lastName: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function PositionEditor({ locale, position, node, departments, markers, symbols, leaders, onLeader, onChange, onPerson, onDelete, onClose }: EditorProps) {
  const first = node.people[0];
  const [title, setTitle] = useState(node.title);
  const [firstName, setFirstName] = useState(first?.first_name ?? "");
  const [lastName, setLastName] = useState(first?.last_name ?? "");
  const [tasks, setTasks] = useState(node.tasks.join("\n"));
  const [isAskingDelete, setIsAskingDelete] = useState(false);
  const selectedSymbols = new Set(node.symbols);

  const toggleSymbol = (id: string) => {
    const changed = new Set(selectedSymbols);
    if (!changed.delete(id)) changed.add(id);
    // Keep the order of the legend
    onChange({ symbols: symbols.filter((y) => changed.has(y.id)).map((y) => y.id) });
  };

  return (
    <aside className="side-panel editor" role="dialog" aria-label={m.edit_position({}, { locale })} data-no-drag>
      <button type="button" className="close-button" onClick={onClose} aria-label={m.close({}, { locale })}>×</button>
      <h2>{m.edit_position({}, { locale })}</h2>

      <label>{m.field_title({}, { locale })}
        <input type="text" value={title} maxLength={LIMITS.title} onChange={(e) => { setTitle(e.target.value); onChange({ title: e.target.value }); }} />
      </label>
      <div className="two-columns">
        <label>{m.field_first_name({}, { locale })}
          <input type="text" value={firstName} maxLength={LIMITS.name} onChange={(e) => { setFirstName(e.target.value); onPerson(e.target.value, lastName); }} />
        </label>
        <label>{m.field_last_name({}, { locale })}
          <input type="text" value={lastName} maxLength={LIMITS.name} onChange={(e) => { setLastName(e.target.value); onPerson(firstName, e.target.value); }} />
        </label>
      </div>
      <p className="small">{m.vacant_hint({}, { locale })}</p>

      <label>{m.field_leader({}, { locale })}
        <select value={position.led_by ?? ""} onChange={(e) => onLeader(e.target.value || null)}>
          <option value="">{m.directly_under_jesus({}, { locale })}</option>
          {leaders.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>

      <label>{m.field_department({}, { locale })}
        <select value={position.department_id ?? ""} onChange={(e) => onChange({ departmentId: e.target.value })}>
          <option value="">{m.no_department({}, { locale })}</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>

      <label>{m.field_marker({}, { locale })}
        <select value={position.marker_id ?? ""} onChange={(e) => onChange({ markerId: e.target.value })}>
          <option value="">{m.none({}, { locale })}</option>
          {markers.map((marker) => <option key={marker.id} value={marker.id}>{marker.text}</option>)}
        </select>
      </label>

      <label>{m.field_tasks({}, { locale })}
        <textarea rows={4} value={tasks} maxLength={LIMITS.tasksText} onChange={(e) => { setTasks(e.target.value); onChange({ tasks: e.target.value }); }} />
      </label>

      {symbols.length > 0 && (
        <fieldset className="symbol-choice">
          <legend>{m.symbols({}, { locale })}</legend>
          {symbols.map((y) => (
            <button key={y.id} type="button" className={`chip${selectedSymbols.has(y.id) ? " active" : ""}`} aria-pressed={selectedSymbols.has(y.id)} onClick={() => toggleSymbol(y.id)} style={{ "--chip": y.color }}>
              {y.text}
            </button>
          ))}
        </fieldset>
      )}

      {isAskingDelete ? (
        <div className="delete-question" role="alert">
          <p>{m.delete_question({}, { locale })}</p>
          <button type="button" className="text-button danger" onClick={onDelete}>{m.delete_confirm({}, { locale })}</button>
          <button type="button" className="text-button" onClick={() => setIsAskingDelete(false)}>{m.cancel({}, { locale })}</button>
        </div>
      ) : (
        <button type="button" className="text-button danger" onClick={() => setIsAskingDelete(true)}>{m.delete_position({}, { locale })}</button>
      )}
    </aside>
  );
}
