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
import type { Texts } from "../lib/texts";
import type { DepartmentView, MarkerView, PositionRow, SymbolView, TreeNode } from "../lib/types";

interface ToolbarProps {
  texts: Texts;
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

export function EditToolbar({ texts, isActive, onStart, onFinish, onDiscard, onNewRoot, onSave, message, isSaving }: ToolbarProps) {
  if (!isActive) {
    return (
      <div className="bottom-left" data-no-drag>
        <button type="button" className="floating-button accent" onClick={onStart}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 20l1-4L16.5 4.5a2 2 0 013 3L8 19l-4 1z" /></svg>
          <span>{texts.edit}</span>
        </button>
      </div>
    );
  }
  return (
    <div className="bottom-left edit-bar" data-no-drag role="toolbar" aria-label={texts.edit}>
      <span className="draft">{texts.draft}</span>
      <p className="small">{texts.editHint}</p>
      {message && <p className="small" role="status">{message}</p>}
      <div className="actions">
        <button type="button" className="text-button" onClick={onNewRoot}>+ {texts.newPositionAtRoot}</button>
        <button type="button" className="text-button" onClick={onDiscard}>{texts.discardDraft}</button>
        {onSave && <button type="button" className="floating-button accent" disabled={isSaving} onClick={onSave}>{texts.save}</button>}
        <button type="button" className="floating-button accent" onClick={onFinish}>{texts.finishEditing}</button>
      </div>
    </div>
  );
}

/** Editor for one position. Used with key = position ID, so that the fields restart on a switch. */
interface EditorProps {
  texts: Texts;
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

export function PositionEditor({ texts, position, node, departments, markers, symbols, leaders, onLeader, onChange, onPerson, onDelete, onClose }: EditorProps) {
  const first = node.people[0];
  const [title, setTitle] = useState(node.title);
  const [firstName, setFirstName] = useState(first?.first_name ?? "");
  const [lastName, setLastName] = useState(first?.last_name ?? "");
  const [tasks, setTasks] = useState(node.tasks.join("\n"));
  const [isAskingDelete, setIsAskingDelete] = useState(false);
  const selectedSymbols = new Set(node.symbols.map((y) => y.id));

  const toggleSymbol = (id: string) => {
    const changed = new Set(selectedSymbols);
    if (!changed.delete(id)) changed.add(id);
    // Keep the order of the legend
    onChange({ symbols: symbols.filter((y) => changed.has(y.id)).map((y) => y.id) });
  };

  return (
    <aside className="side-panel editor" role="dialog" aria-label={texts.editPosition} data-no-drag>
      <button type="button" className="close-button" onClick={onClose} aria-label={texts.close}>×</button>
      <h2>{texts.editPosition}</h2>

      <label>{texts.fieldTitle}
        <input type="text" value={title} maxLength={LIMITS.title} onChange={(e) => { setTitle(e.target.value); onChange({ title: e.target.value }); }} />
      </label>
      <div className="two-columns">
        <label>{texts.fieldFirstName}
          <input type="text" value={firstName} maxLength={LIMITS.name} onChange={(e) => { setFirstName(e.target.value); onPerson(e.target.value, lastName); }} />
        </label>
        <label>{texts.fieldLastName}
          <input type="text" value={lastName} maxLength={LIMITS.name} onChange={(e) => { setLastName(e.target.value); onPerson(firstName, e.target.value); }} />
        </label>
      </div>
      <p className="small">{texts.vacantHint}</p>

      <label>{texts.fieldLeader}
        <select value={position.led_by ?? ""} onChange={(e) => onLeader(e.target.value || null)}>
          <option value="">{texts.directlyUnderJesus}</option>
          {leaders.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>

      <label>{texts.fieldDepartment}
        <select value={position.department_id ?? ""} onChange={(e) => onChange({ departmentId: e.target.value })}>
          <option value="">{texts.noDepartment}</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>

      <label>{texts.fieldMarker}
        <select value={position.marker_id ?? ""} onChange={(e) => onChange({ markerId: e.target.value })}>
          <option value="">{texts.none}</option>
          {markers.map((m) => <option key={m.id} value={m.id}>{m.text}</option>)}
        </select>
      </label>

      <label>{texts.fieldTasks}
        <textarea rows={4} value={tasks} maxLength={LIMITS.tasksText} onChange={(e) => { setTasks(e.target.value); onChange({ tasks: e.target.value }); }} />
      </label>

      {symbols.length > 0 && (
        <fieldset className="symbol-choice">
          <legend>{texts.symbols}</legend>
          {symbols.map((y) => (
            <button key={y.id} type="button" className={`chip${selectedSymbols.has(y.id) ? " active" : ""}`} aria-pressed={selectedSymbols.has(y.id)} onClick={() => toggleSymbol(y.id)} style={{ "--chip": y.color }}>
              {y.text}
            </button>
          ))}
        </fieldset>
      )}

      {isAskingDelete ? (
        <div className="delete-question" role="alert">
          <p>{texts.deleteQuestion}</p>
          <button type="button" className="text-button danger" onClick={onDelete}>{texts.deleteConfirm}</button>
          <button type="button" className="text-button" onClick={() => setIsAskingDelete(false)}>{texts.cancel}</button>
        </div>
      ) : (
        <button type="button" className="text-button danger" onClick={() => setIsAskingDelete(true)}>{texts.deletePosition}</button>
      )}
    </aside>
  );
}
