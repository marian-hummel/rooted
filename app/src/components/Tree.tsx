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
import type { TreeStyle } from "../lib/settings";
import { m } from "../lib/i18n";
import type { TreeNode } from "../lib/types";
import PersonCard, { type CardActions } from "./PersonCard";
import { useDropTarget } from "./drag-move";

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
      <ul className="leaf-group" style={{ "--columns": columns, "--ring": groupColor(leaves) }} aria-label={leaves[0]?.department_name || undefined}>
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
      <i className="leaf" aria-hidden="true" />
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

/**
 * The emblem of the root: Easter morning – cross on the hill, the open tomb with light in the
 * opening, the stone rolled away and the rising sun. Pure vector graphics (nothing is loaded
 * from elsewhere), so it stays sharp at every zoom level.
 */
function RootEmblem() {
  return (
    <svg className="root-emblem" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="root-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f2b4f" />
          <stop offset=".45" stopColor="#8a4f5a" />
          <stop offset=".72" stopColor="#f0a85a" />
          <stop offset="1" stopColor="#fde7a8" />
        </linearGradient>
        <radialGradient id="root-sun">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset=".5" stopColor="#ffe9a6" stopOpacity=".9" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
        <clipPath id="root-circle">
          <circle cx="50" cy="50" r="47" />
        </clipPath>
      </defs>
      <g clipPath="url(#root-circle)">
        <rect width="100" height="100" fill="url(#root-sky)" />
        {/* rising sun behind the hill */}
        <circle cx="50" cy="70" r="30" fill="url(#root-sun)" />
        {/* hill */}
        <path d="M0 74 C 20 62, 40 60, 58 66 S 88 72, 100 70 L100 100 L0 100 Z" fill="#3b2a1a" />
        {/* cross on the hill */}
        <path d="M31 18 V64 M22 30 H40" stroke="#3b2a1a" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        {/* rock tomb with an open, shining opening */}
        <path d="M48 77 C 48 61, 56 55, 65 55 C 74 55, 81 62, 81 77 Z" fill="#634630" stroke="#2e2014" strokeWidth="1" />
        <path d="M59 77 V70 A 6 6 0 0 1 71 70 V77 Z" fill="#fff1c2" />
        {/* stone rolled away */}
        <circle cx="86.5" cy="73" r="6" fill="#8a6a4a" stroke="#2e2014" strokeWidth="1" />
      </g>
      {/* golden ring */}
      <circle cx="50" cy="50" r="47" fill="none" stroke="#c9a227" strokeWidth="3" />
    </svg>
  );
}

/** Roots below the name: only a drawing, it takes the branch color. */
function RootsDrawing() {
  return (
    <svg className="roots-drawing" viewBox="0 0 400 170" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path strokeWidth="13" d="M200 0 C200 24 198 40 200 70 C201 100 197 130 200 168" />
        <path strokeWidth="9" d="M200 14 C176 28 140 30 108 50 C80 68 62 96 40 108" />
        <path strokeWidth="9" d="M200 14 C224 28 260 30 292 50 C320 68 338 96 360 108" />
        <path strokeWidth="6" d="M198 44 C170 62 150 84 132 118 C124 134 120 148 112 160" />
        <path strokeWidth="6" d="M202 44 C230 62 250 84 268 118 C276 134 280 148 288 160" />
        <path strokeWidth="5" d="M108 50 C100 72 96 92 80 120" />
        <path strokeWidth="5" d="M292 50 C300 72 304 92 320 120" />
        <path strokeWidth="4" d="M62 96 C50 104 42 122 24 136" />
        <path strokeWidth="4" d="M338 96 C350 104 358 122 376 136" />
        <path strokeWidth="3" d="M132 118 C150 128 160 140 156 158" />
        <path strokeWidth="3" d="M268 118 C250 128 240 140 244 158" />
        <path strokeWidth="2.5" d="M40 108 C30 112 22 108 10 116" />
        <path strokeWidth="2.5" d="M360 108 C370 112 378 108 390 116" />
        <path strokeWidth="2.5" d="M80 120 C74 134 66 142 60 158" />
        <path strokeWidth="2.5" d="M320 120 C326 134 334 142 340 158" />
      </g>
    </svg>
  );
}

interface Props extends PassedOn {
  treeStyle: TreeStyle;
  roots: TreeNode[];
  rootLabel: string;
  collapsed: Set<string>;
}

function Tree({ treeStyle, roots, rootLabel, collapsed, matches, selectedId, isEditing, locale, onClick, onCounter, onDetails, onPlus, onMove }: Props) {
  const rest: CardActions = { locale, isEditing, onClick, onCounter, onDetails, onPlus, onMove };
  const rootDrop = useDropTarget(null, isEditing, onMove);
  return (
    <ul className={`tree style-${treeStyle}`}>
      <li className="root">
        <div className={`root-card${rootDrop.isOver ? " drop-over" : ""}`} {...rootDrop.props}>
          {isEditing && (
            <button type="button" className="plus plus-root" aria-label={m.new_position_at_root({}, { locale })} title={m.new_position_at_root({}, { locale })} onClick={() => onPlus(null)}>
              +
            </button>
          )}
          <RootEmblem />
          <span className="root-name">{rootLabel}</span>
        </div>
        {treeStyle === "tree" && (
          <>
            <RootsDrawing />
            <figure className="root-verse">
              <blockquote>{m.root_verse({}, { locale })}</blockquote>
              <figcaption>{m.root_verse_reference({}, { locale })}</figcaption>
            </figure>
          </>
        )}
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
