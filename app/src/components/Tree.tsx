// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The upside-down tree: Jesus as the root at the BOTTOM, above that the leaders, at the very
// top the staff. Built as nested lists – the lines and the inversion (columns from bottom to
// top) are done by the CSS in globals.css.
// Positions on the same level stand side by side, dependent positions above each other.
//
// So that the tree does not become endlessly wide, staff without positions below them
// (the "leaves") are grouped in a framed box from a certain number on – in the color of
// their department. Collapsed leaders do not show the positions below them.

import { memo } from "react";
import type { TreeNode } from "../lib/types";
import PersonCard, { type CardActions } from "./PersonCard";

const MAX_DEPTH = 60;
const GROUP_FROM = 2; // more than 2 leaves below one leader → group
const MAX_COLUMNS = 3;

/** Common color of a group: the department's, if all are the same. */
function groupColor(leaves: TreeNode[]): string {
  const colors = new Set(leaves.map((leaf) => leaf.color));
  const [only] = colors;
  return colors.size === 1 && only ? only : "#6b7280";
}

/** Highlight during a search: "match", "dimmed" or nothing (no search active). */
const highlight = (matches: Set<string> | null, id: string) => (matches ? (matches.has(id) ? "match" : "dimmed") : null);

/** What every level of the tree passes on. */
interface PassedOn extends CardActions {
  matches: Set<string> | null;
  selectedId: string | null;
}

function LeafGroup({ leaves, matches, selectedId, ...rest }: PassedOn & { leaves: TreeNode[] }) {
  // Rows as even as possible: 14 people → 3 rows of 5 instead of 2 of 5 + 1 of 4 …
  const rows = Math.ceil(leaves.length / MAX_COLUMNS);
  const columns = Math.ceil(leaves.length / rows);
  return (
    <li className="group-item">
      <ul className="leaf-group" style={{ "--columns": columns, "--ring": groupColor(leaves) }} aria-label={leaves[0]?.departmentName || undefined}>
        {leaves.map((leaf) => (
          <li key={leaf.id}>
            <PersonCard node={leaf} isCollapsed={false} highlight={highlight(matches, leaf.id)} isSelected={selectedId === leaf.id} {...rest} />
          </li>
        ))}
      </ul>
    </li>
  );
}

function Node({ node, depth, collapsed, matches, selectedId, ...rest }: PassedOn & { node: TreeNode; depth: number; collapsed: Set<string> }) {
  const isCollapsed = collapsed.has(node.id);
  const goesDeeper = depth < MAX_DEPTH && !isCollapsed;
  const leaves = goesDeeper ? node.children.filter((c) => c.children.length === 0) : [];
  const isGrouped = leaves.length > GROUP_FROM;
  const branches = isGrouped ? node.children.filter((c) => c.children.length > 0) : node.children;
  const hasChildren = goesDeeper && node.children.length > 0;
  return (
    <li>
      <PersonCard node={node} isCollapsed={isCollapsed} highlight={highlight(matches, node.id)} isSelected={selectedId === node.id} {...rest} />
      {hasChildren && (
        <ul>
          {branches.map((child) => (
            <Node key={child.id} node={child} depth={depth + 1} collapsed={collapsed} matches={matches} selectedId={selectedId} {...rest} />
          ))}
          {isGrouped && <LeafGroup leaves={leaves} matches={matches} selectedId={selectedId} {...rest} />}
        </ul>
      )}
    </li>
  );
}

interface Props extends PassedOn {
  roots: TreeNode[];
  rootLabel: string;
  collapsed: Set<string>;
}

function Tree({ roots, rootLabel, collapsed, matches, selectedId, isEditing, texts, onClick, onCounter, onDetails, onPlus }: Props) {
  const rest: CardActions = { texts, isEditing, onClick, onCounter, onDetails, onPlus };
  return (
    <ul className="tree">
      <li className="root">
        <div className="root-card">
          {isEditing && (
            <button type="button" className="plus plus-root" aria-label={texts.newPositionAtRoot} title={texts.newPositionAtRoot} onClick={() => onPlus(null)}>
              +
            </button>
          )}
          {rootLabel}
        </div>
        {roots.length > 0 && (
          <ul>
            {roots.map((node) => (
              <Node key={node.id} node={node} depth={1} collapsed={collapsed} matches={matches} selectedId={selectedId} {...rest} />
            ))}
          </ul>
        )}
      </li>
    </ul>
  );
}

export default memo(Tree);
