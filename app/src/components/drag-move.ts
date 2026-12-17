// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Drag and drop to move a position under a new leader (issue #41). Only used in edit mode.
// The rules (no cycles, who may be a leader) are NOT checked here: `movePosition` in
// lib/edit.ts refuses invalid moves. The keyboard way is the "Leader" select in the editor.

import { useState, type DragEvent } from "react";

const DRAG_TYPE = "application/x-rooted-position";

/** Props for a card that can be dragged (edit mode only). */
export function dragSourceProps(id: string, enabled: boolean) {
  if (!enabled) return {};
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(DRAG_TYPE, id);
      e.dataTransfer.effectAllowed = "move";
    },
  };
}

/**
 * Props for a drop target. `leaderId` is the new leader (null = directly under the root).
 * Returns the props and whether a drag is currently over the target (for the highlight).
 */
export function useDropTarget(leaderId: string | null, enabled: boolean, onMove: (id: string, leaderId: string | null) => void) {
  const [isOver, setIsOver] = useState(false);
  if (!enabled) return { isOver: false, props: {} };
  return {
    isOver,
    props: {
      onDragOver: (e: DragEvent) => {
        if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault(); // allows the drop
        e.dataTransfer.dropEffect = "move";
        setIsOver(true);
      },
      onDragLeave: () => setIsOver(false),
      onDrop: (e: DragEvent) => {
        setIsOver(false);
        const id = e.dataTransfer.getData(DRAG_TYPE);
        if (!id) return;
        e.preventDefault();
        onMove(id, leaderId);
      },
    },
  };
}
