// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import type { DragEvent } from "react";
import { dragSourceProps } from "../src/components/drag-move";

test("drag and drop (issue #41): cards are only draggable in edit mode", () => {
  assert.deepEqual(dragSourceProps("a", false), {});
  assert.equal((dragSourceProps("a", true) as { draggable?: boolean }).draggable, true);
});

test("drag start carries the position id and allows only moving", () => {
  const stored: Record<string, string> = {};
  const event = { dataTransfer: { setData: (type: string, value: string) => { stored[type] = value; }, effectAllowed: "" } } as unknown as DragEvent;
  (dragSourceProps("pos-1", true) as { onDragStart: (e: DragEvent) => void }).onDragStart(event);
  assert.equal(stored["application/x-rooted-position"], "pos-1");
  assert.equal((event.dataTransfer as { effectAllowed: string }).effectAllowed, "move");
});
