// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// One card in the org chart: the round picture at the top, then the name, then the position
// in brackets, below that the freely defined symbols. The department shows as a colored
// ring, a marker ("new", "wanted" …) as a colored badge.
//
// Click on a leader: collapse/expand everything below. The "i" opens the details (tasks,
// symbols). In edit mode a click selects the position for editing, and the "+" above it adds
// a position below this one (positions below stand above, after all).
// During a search, matches are highlighted and everything else steps back.

import { useNodeSymbols } from "./symbols-context";
import { dragSourceProps, useDropTarget } from "./drag-move";
import { memo } from "react";
import { type Locale, m } from "../lib/i18n";
import type { TreeNode } from "../lib/types";
import Avatar from "./Avatar";
import { Icon } from "./Icons";

function Silhouette() {
  // Placeholder for vacant positions: neutral silhouette.
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="50" fill="#505257" />
      <circle cx="50" cy="38" r="15" fill="#b3b3b3" />
      <path d="M22 78c0-11 12-17 28-17s28 6 28 17v2c0 2-1 3-3 3H25c-2 0-3-1-3-3z" fill="#b3b3b3" />
    </svg>
  );
}

/** What every card gets from the tree (independent of the single position). */
export interface CardActions {
  locale: Locale;
  isEditing: boolean;
  onClick: (id: string) => void;
  onCounter: (id: string) => void;
  onDetails: (id: string) => void;
  onPlus: (parentId: string | null) => void;
  /** Drag and drop: move position `id` under `leaderId` (null = under the root). */
  onMove: (id: string, leaderId: string | null) => void;
}

interface Props extends CardActions {
  node: TreeNode;
  isCollapsed: boolean;
  /** Highlight during a search. */
  highlight: "match" | "dimmed" | null;
  isSelected: boolean;
}

function PersonCard({ node, isCollapsed, highlight, isSelected, isEditing, onClick, onCounter, onDetails, onPlus, onMove, locale }: Props) {
  const drop = useDropTarget(node.id, isEditing, onMove);
  const symbols = useNodeSymbols(node.symbols);
  const [first, ...others] = node.people;
  const isVacant = !first;
  const hasReports = node.children.length > 0;
  const tasksSummary = node.tasks.length > 0 ? node.tasks.join(" · ") : undefined;
  const label = `${first ? `${first.first_name} ${first.last_name}` : m.vacant({}, { locale })}, ${node.title}`;
  const classes = ["card", isVacant && "vacant", highlight, isSelected && "selected", drop.isOver && "drop-over"].filter(Boolean).join(" ");

  return (
    <div className={classes} data-card data-id={node.id} {...dragSourceProps(node.id, isEditing)} {...drop.props}>
      {isEditing && (
        <button type="button" className="plus" aria-label={`${m.add_position_above({}, { locale })}: ${node.title}`} title={m.add_position_above({}, { locale })} onClick={() => onPlus(node.id)}>
          +
        </button>
      )}
      <button
        type="button"
        className="card-button"
        title={tasksSummary}
        aria-label={label}
        aria-expanded={!isEditing && hasReports ? !isCollapsed : undefined}
        aria-pressed={isEditing ? isSelected : undefined}
        onClick={() => onClick(node.id)}
      >
        <span className="photo" style={{ "--ring": node.color }}>
          {first ? <Avatar id={first.id} /> : <Silhouette />}
        </span>
        {node.marker && (
          <span className="tag" style={{ background: node.marker.color }}>
            {node.marker.text}
          </span>
        )}
        {!first ? (
          <span className="name muted">{m.vacant({}, { locale })}</span>
        ) : (
          <span className="name">
            {first.first_name}
            <br />
            {first.last_name}
            {others.length > 0 && <span className="more"> +{others.length}</span>}
          </span>
        )}
        {node.title && <span className="position">({node.title})</span>}
      </button>
      {hasReports && (
        <button type="button" className="counter" onClick={() => onCounter(node.id)} aria-label={m.reports_count({ count: node.count_below }, { locale })} title={m.reports_count({ count: node.count_below }, { locale })}>
          {isCollapsed ? `+${node.count_below}` : "−"}
        </button>
      )}
      {symbols.length > 0 && (
        // span instead of ul/li: the line rules of the tree apply to all list items in the tree.
        <span className="symbols" role="list">
          {symbols.map((y) => (
            <span key={y.id} role="listitem" className="symbol" data-tip={y.text} tabIndex={0} aria-label={y.text} style={{ color: y.color }}>
              <Icon path={y.path} />
            </span>
          ))}
        </span>
      )}
      <button type="button" className="info" aria-label={`${m.details({}, { locale })}: ${node.title}`} onClick={() => onDetails(node.id)}>
        i
      </button>
    </div>
  );
}

// memo: zooming and panning do not change the data – so large org charts stay smooth,
// because the cards are not drawn again.
export default memo(PersonCard);
