// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { computeChanges } from "../src/lib/save";
import { insertPosition, deletePosition, editPosition, setPerson } from "../src/lib/edit";
import type { OrgChartData } from "../src/lib/types";

const pos = (id: string, led_by: string | null, department_id: string | null = null) =>
  ({ $id: id, organization_id: "e", title_i18n: null, led_by, department_id, sort_order: 0, source: "manual", tasks_i18n: null, symbols: [], marker_id: null }) as any;
const start = { organization: { $id: "e" }, positions: [pos("a", null), pos("b", "a"), pos("c", "b")], people: [], assignments: [], departments: [], symbols: [], markers: [] } as unknown as OrgChartData;

test("no change, no list", () => {
  assert.deepEqual(computeChanges(start, start).changes, []);
});

test("new position with title, parents before children", () => {
  const { data: d1, id } = insertPosition(start, { parentId: "c", language: "de", title: "Neu" });
  const { data: d2 } = insertPosition(d1, { parentId: id, language: "de", title: "Unter" });
  const r = computeChanges(start, d2);
  assert.deepEqual(r.changes.map((x) => x.type), ["create_position", "create_position"]);
  assert.equal((r.changes[0] as any).position.id, id);
  assert.equal(r.titles[id!]?.de, "Neu");
  assert.equal(r.organization_id, "e");
});

test("remove, department and move", () => {
  const d = editPosition(deletePosition(start, "b"), "c", { departmentId: "x" }, "de");
  const r = computeChanges(start, d);
  assert.deepEqual(r.changes.map((x) => x.type), ["move_position", "assign_department", "remove_position"]);
});

test("content: only changed fields, title complete per language", () => {
  const d = editPosition(start, "b", { title: "Neuer Titel", tasks: "eins\nzwei", symbols: ["s1"], markerId: "m1" }, "de");
  const r = computeChanges(start, d);
  assert.equal(r.changes.length, 1);
  const x = r.changes[0] as any;
  assert.equal(x.type, "position_content");
  assert.deepEqual(x.title, { de: "Neuer Titel" });
  assert.deepEqual(x.tasks, { de: "eins\nzwei" });
  assert.deepEqual(x.symbols, ["s1"]);
  assert.equal(x.marker, "m1");
  // Removing the marker = empty text
  const without = computeChanges(d, editPosition(d, "b", { markerId: "" }, "de"));
  assert.equal((without.changes[0] as any).marker, "");
  assert.equal((without.changes[0] as any).title, undefined);
});

test("a new position with tasks gets a content change", () => {
  const { data: d1, id } = insertPosition(start, { parentId: "a", language: "de", title: "Neu" });
  const d2 = editPosition(d1, id!, { tasks: "x", symbols: ["s"] }, "de");
  const r = computeChanges(start, d2);
  assert.deepEqual(r.changes.map((x) => x.type), ["create_position", "position_content"]);
});

test("person: set, change, clear; new position with person", () => {
  const withPerson = setPerson(start, "b", "Mia", "Muster");
  assert.deepEqual(computeChanges(start, withPerson).changes, [{ type: "position_person", id: "b", first_name: "Mia", last_name: "Muster" }]);
  // Same state → nothing to save.
  assert.deepEqual(computeChanges(withPerson, withPerson).changes, []);
  const other = setPerson(withPerson, "b", "Mia", "Beispiel");
  assert.equal((computeChanges(withPerson, other).changes[0] as any).last_name, "Beispiel");
  const empty = setPerson(withPerson, "b", "", "");
  assert.deepEqual(computeChanges(withPerson, empty).changes, [{ type: "position_person", id: "b", first_name: "", last_name: "" }]);
  const { data, id } = insertPosition(start, { parentId: "c", language: "de", title: "Neu" });
  const added = setPerson(data, id!, "Ali", "Test");
  assert.deepEqual(computeChanges(start, added).changes.map((x) => x.type), ["create_position", "position_person"]);
});

test("move: new leader, a cycle is refused", async () => {
  const { movePosition, possibleLeaders } = await import("../src/lib/edit");
  const d = movePosition(start, "c", "a");
  assert.equal(d.positions.find((s) => s.$id === "c")!.led_by, "a");
  assert.deepEqual(computeChanges(start, d).changes, [{ type: "move_position", id: "c", new_leader: "a" }]);
  // a under c (c is below a) → refused, data unchanged
  assert.equal(movePosition(start, "a", "c"), start);
  assert.equal(movePosition(start, "b", "b"), start);
  // Choice: not the position itself, not the positions below it
  assert.deepEqual(possibleLeaders(start, "b", "de", "-").map((x) => x.id), ["a"]);
  // directly under Jesus
  assert.equal(movePosition(start, "c", null).positions.find((s) => s.$id === "c")!.led_by, null);
});
