// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Saving the structure: the draft in the browser is compared with the starting state and
// translated into the list of changes for the Function `changes` (the Rust core checks
// permissions and tree rules on the server). Pure functions, no network – easy to test.
//
// What the Function can do: create, move, assign to a department and remove positions, and
// change their content (title, tasks, symbols, marker) and the person (first/last name).

import { readI18n } from "./tree-data";
import type { OrgChartData } from "./types";

type I18n = Record<string, string>;

/** One change as the Function `changes` expects it (see docs/contract-mapping.md). */
export type ServerChange =
  | { type: "create_position"; position: { id: string; led_by: string | null; department: string | null; sort_order: number } }
  | { type: "move_position"; id: string; new_leader: string | null }
  | { type: "assign_department"; id: string; department: string | null }
  | { type: "remove_position"; id: string }
  | { type: "position_content"; id: string; title?: I18n; tasks?: I18n; symbols?: string[]; marker?: string }
  | { type: "position_person"; id: string; first_name: string; last_name: string };

/** The request body for the Function `changes`. */
export interface SaveRequest {
  organization_id: string;
  changes: ServerChange[];
  /** Titles of new positions per language. */
  titles: Record<string, Record<string, string>>;
}

/** A change has more than `type` and `id`, so there is something to send. */
const FIELDS_OF_EMPTY_CONTENT_CHANGE = 2;
/** Cycles in broken data stop after this many steps. */
const MAX_DEPTH = 100;

const isEqual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (o: I18n): I18n => Object.fromEntries(Object.entries(o).sort(([x], [y]) => x.localeCompare(y)));

/** Depth of a position in the draft (create parents first). */
function depth(id: string, parents: Map<string, string | null>): number {
  let n = 0;
  for (let p: string | null | undefined = parents.get(id); p && n < MAX_DEPTH; p = parents.get(p)) n++;
  return n;
}

/** Name of the person of a position (the first assignment); empty if vacant. */
function personOfPosition(d: OrgChartData, positionId: string): { first_name: string; last_name: string } {
  const a = d.assignments.find((x) => x.position_id === positionId);
  const p = a ? d.people.find((x) => x.$id === a.person_id) : undefined;
  return { first_name: (p?.first_name ?? "").trim(), last_name: (p?.last_name ?? "").trim() };
}

/** Compares draft and starting state. Order: create, move, assign, content, people, remove. */
export function computeChanges(start: OrgChartData, draft: OrgChartData): SaveRequest {
  const before = new Map(start.positions.map((s) => [s.$id, s]));
  const after = new Map(draft.positions.map((s) => [s.$id, s]));
  const parentsAfter = new Map(draft.positions.map((s) => [s.$id, s.led_by ?? null]));
  const creates: ServerChange[] = [];
  const moves: ServerChange[] = [];
  const assigns: ServerChange[] = [];
  const removes: ServerChange[] = [];
  const contents: ServerChange[] = [];
  const people: ServerChange[] = [];
  const titles: SaveRequest["titles"] = {};

  const created = [...after.values()].filter((s) => !before.has(s.$id)).sort((a, b) => depth(a.$id, parentsAfter) - depth(b.$id, parentsAfter));
  for (const s of created) {
    creates.push({
      type: "create_position",
      position: { id: s.$id, led_by: s.led_by ?? null, department: s.department_id ?? null, sort_order: typeof s.sort_order === "number" ? s.sort_order : 0 },
    });
    const title = readI18n(s.title_i18n);
    if (Object.keys(title).length) titles[s.$id] = title;
    // Tasks, symbols and marker of a new position follow as a separate content change.
    const tasks = readI18n(s.tasks_i18n);
    const content: ServerChange = { type: "position_content", id: s.$id };
    if (Object.keys(tasks).length) content.tasks = tasks;
    if (s.symbols?.length) content.symbols = s.symbols;
    if (s.marker_id) content.marker = s.marker_id;
    if (Object.keys(content).length > FIELDS_OF_EMPTY_CONTENT_CHANGE) contents.push(content);
    const person = personOfPosition(draft, s.$id);
    if (person.first_name || person.last_name) people.push({ type: "position_person", id: s.$id, ...person });
  }
  for (const [id, old] of before) {
    const now = after.get(id);
    if (!now) {
      removes.push({ type: "remove_position", id });
      continue;
    }
    if ((old.led_by ?? null) !== (now.led_by ?? null)) moves.push({ type: "move_position", id, new_leader: now.led_by ?? null });
    if ((old.department_id ?? null) !== (now.department_id ?? null)) assigns.push({ type: "assign_department", id, department: now.department_id ?? null });
    const content: ServerChange = { type: "position_content", id };
    const [titleBefore, titleAfter] = [sorted(readI18n(old.title_i18n)), sorted(readI18n(now.title_i18n))];
    const [tasksBefore, tasksAfter] = [sorted(readI18n(old.tasks_i18n)), sorted(readI18n(now.tasks_i18n))];
    if (!isEqual(titleBefore, titleAfter)) content.title = titleAfter;
    if (!isEqual(tasksBefore, tasksAfter)) content.tasks = tasksAfter;
    if (!isEqual(old.symbols ?? [], now.symbols ?? [])) content.symbols = now.symbols ?? [];
    if ((old.marker_id ?? null) !== (now.marker_id ?? null)) content.marker = now.marker_id ?? "";
    if (Object.keys(content).length > FIELDS_OF_EMPTY_CONTENT_CHANGE) contents.push(content);
    const [personBefore, personAfter] = [personOfPosition(start, id), personOfPosition(draft, id)];
    if (!isEqual(personBefore, personAfter)) people.push({ type: "position_person", id, ...personAfter });
  }
  return { organization_id: start.organization?.$id ?? "", changes: [...creates, ...moves, ...assigns, ...contents, ...people, ...removes], titles };
}
