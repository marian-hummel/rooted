// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Changes to the org chart as pure functions on the raw data (table rows).
// Every function returns new data and changes nothing (easy to undo).
//
// IMPORTANT: this is the draft mode in the browser. Saving goes through the Appwrite
// Function `changes`, which checks permissions and the rules of the Rust core (core/) on the
// server. The same basic rules apply here: there is always exactly one root (Jesus, cannot
// be deleted); when a position is deleted, the positions it led move up to the next leader.

import { readI18n } from "./tree-data";
import type { OrgChartData, PersonRow, PositionRow } from "./types";

/** What can be changed on a position (see editPosition). */
export interface PositionEdit {
  title?: string;
  /** One task per line. */
  tasks?: string;
  departmentId?: string;
  markerId?: string;
  symbols?: string[];
}

export const LIMITS = { title: 120, name: 80, tasksText: 2000, tasksLines: 20 };

/** Removes control characters and cuts the text to `max` characters. */
const truncate = (text: unknown, max: number): string => String(text ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max);

/** Writes a text in one language of a multilingual field (other languages stay). */
export function setI18n(value: unknown, language: string, text: string | null | undefined): string | null {
  const texts = { ...readI18n(value) };
  if (text === "" || text == null) delete texts[language];
  else texts[language] = text;
  return Object.keys(texts).length ? JSON.stringify(texts) : null;
}

/** A new ID that is not used yet (at most 36 characters, only allowed characters). */
export function newId(data: Pick<OrgChartData, "positions" | "people" | "assignments">, prefix = "new"): string {
  const used = new Set([...data.positions, ...data.people, ...data.assignments].map((row) => row.$id));
  let n = 1;
  while (used.has(`${prefix}_${n}`)) n++;
  return `${prefix}_${n}`;
}

/** Inserts a new, vacant position below a leader (null = directly below Jesus). */
export function insertPosition(
  data: OrgChartData,
  { parentId = null, language, title }: { parentId?: string | null; language: string; title: string },
): { data: OrgChartData; id: string | null } {
  const parent = parentId ? data.positions.find((s) => s.$id === parentId) : null;
  if (parentId && !parent) return { data, id: null };
  const id = newId(data, "position");
  const siblings = data.positions.filter((s) => (s.led_by ?? null) === parentId);
  const sortOrder = siblings.reduce((max, s) => Math.max(max, typeof s.sort_order === "number" && Number.isFinite(s.sort_order) ? s.sort_order : 0), -1) + 1;
  const row: PositionRow = {
    $id: id,
    organization_id: data.organization?.$id ?? "",
    title_i18n: setI18n(null, language, truncate(title, LIMITS.title)),
    led_by: parentId,
    department_id: parent?.department_id ?? null,
    sort_order: sortOrder,
    source: "manual",
    tasks_i18n: null,
    symbols: [],
    marker_id: null,
  };
  return { data: { ...data, positions: [...data.positions, row] }, id };
}

/** Changes fields of a position. Allowed: title, tasks (text, one task per line), departmentId, markerId, symbols. */
export function editPosition(data: OrgChartData, id: string, edit: PositionEdit, language: string): OrgChartData {
  return {
    ...data,
    positions: data.positions.map((s) => {
      if (s.$id !== id) return s;
      const changed = { ...s };
      if (edit.title !== undefined) changed.title_i18n = setI18n(s.title_i18n, language, truncate(edit.title, LIMITS.title)) ?? s.title_i18n;
      if (edit.tasks !== undefined) {
        const lines = truncate(edit.tasks, LIMITS.tasksText).split("\n").slice(0, LIMITS.tasksLines).join("\n");
        changed.tasks_i18n = setI18n(s.tasks_i18n, language, lines.trim() === "" ? "" : lines);
      }
      if (edit.departmentId !== undefined) changed.department_id = edit.departmentId || null;
      if (edit.markerId !== undefined) changed.marker_id = edit.markerId || null;
      if (edit.symbols !== undefined) changed.symbols = edit.symbols.filter((x) => typeof x === "string").slice(0, 12);
      return changed;
    }),
  };
}

/** Sets the person of a position (both names empty = the position becomes vacant). */
export function setPerson(data: OrgChartData, positionId: string, firstName: string, lastName: string): OrgChartData {
  const first = truncate(firstName, LIMITS.name).trim();
  const last = truncate(lastName, LIMITS.name).trim();
  const assignment = data.assignments.find((a) => a.position_id === positionId);
  if (!first && !last) {
    return { ...data, assignments: data.assignments.filter((a) => a.position_id !== positionId) };
  }
  if (assignment) {
    return { ...data, people: data.people.map((p) => (p.$id === assignment.person_id ? { ...p, first_name: first, last_name: last } : p)) };
  }
  const organization_id = data.organization?.$id ?? "";
  const personId = newId(data, "person");
  const newPerson: PersonRow = { $id: personId, organization_id, first_name: first, last_name: last, active: true, public_allowed: false };
  const assignmentId = newId({ ...data, people: [...data.people, newPerson] }, "assignment");
  return {
    ...data,
    people: [...data.people, newPerson],
    assignments: [...data.assignments, { $id: assignmentId, organization_id, position_id: positionId, person_id: personId, percentage: 100 }],
  };
}

/** Deletes a position; the positions it led move up to the leader of the deleted position. */
export function deletePosition(data: OrgChartData, id: string): OrgChartData {
  const removed = data.positions.find((s) => s.$id === id);
  if (!removed) return data;
  const successor = removed.led_by ?? null;
  return {
    ...data,
    positions: data.positions.filter((s) => s.$id !== id).map((s) => (s.led_by === id ? { ...s, led_by: successor } : s)),
    assignments: data.assignments.filter((a) => a.position_id !== id),
  };
}

/** All positions below `id` (without `id` itself). Protects against cycles in broken data. */
function descendants(data: OrgChartData, id: string): Set<string> {
  const found = new Set<string>();
  const open = [id];
  while (open.length) {
    const current = open.pop() as string;
    for (const s of data.positions) {
      if (s.led_by === current && !found.has(s.$id) && s.$id !== id) {
        found.add(s.$id);
        open.push(s.$id);
      }
    }
  }
  return found;
}

/** Positions that `id` may be moved under (not itself, not the positions below it). */
export function possibleLeaders(data: OrgChartData, id: string, language: string, untitled: string): { id: string; name: string }[] {
  const blocked = descendants(data, id);
  blocked.add(id);
  return data.positions
    .filter((s) => !blocked.has(s.$id))
    .map((s) => {
      const t = readI18n(s.title_i18n);
      return { id: s.$id, name: (t[language] ?? t.de ?? Object.values(t)[0] ?? untitled).slice(0, LIMITS.title) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Moves a position under another leader (null = directly under Jesus). Cycles are refused. */
export function movePosition(data: OrgChartData, id: string, newLeader: string | null): OrgChartData {
  const position = data.positions.find((s) => s.$id === id);
  if (!position || (position.led_by ?? null) === newLeader) return data;
  if (newLeader !== null) {
    if (newLeader === id || descendants(data, id).has(newLeader) || !data.positions.some((s) => s.$id === newLeader)) return data;
  }
  // The moved position goes to the end of its new siblings.
  const siblings = data.positions.filter((s) => (s.led_by ?? null) === newLeader && s.$id !== id);
  const sort_order = siblings.reduce((max, s) => Math.max(max, typeof s.sort_order === "number" ? s.sort_order : 0), -1) + 1;
  return { ...data, positions: data.positions.map((s) => (s.$id === id ? { ...s, led_by: newLeader, sort_order } : s)) };
}
