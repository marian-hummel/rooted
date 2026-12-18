// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Detail window for a position: who, which department, marker, the tasks (open about what
// one does in this position) and the symbols with their explanation.
// On a phone it appears at the bottom, on a computer on the right.

import { useNodeSymbols } from "./symbols-context";
import { type Locale, m } from "../lib/i18n";
import type { TreeNode } from "../lib/types";
import { Icon } from "./Icons";

interface Props {
  node: TreeNode | null;
  department: string;
  locale: Locale;
  onClose: () => void;
}

export default function Detail({ node, department, locale, onClose }: Props) {
  const symbols = useNodeSymbols(node?.symbols ?? []);
  if (!node) return null;
  return (
    <aside className="detail" role="dialog" aria-label={node.title} data-no-drag>
      <button type="button" className="close-button" onClick={onClose} aria-label={m.close({}, { locale })}>
        ×
      </button>
      <h2>{node.title}</h2>
      <p className="detail-department">
        <span className="dot" style={{ background: node.color }} aria-hidden="true" />
        {department || m.no_department({}, { locale })}
        {node.marker && (
          <span className="tag tag-small" style={{ background: node.marker.color }}>
            {node.marker.text}
          </span>
        )}
      </p>
      <p className="detail-who">
        {node.people.length === 0
          ? m.vacant({}, { locale })
          : node.people.map((p) => `${p.first_name} ${p.last_name}`).join(", ")}
      </p>
      {node.tasks.length > 0 && (
        <>
          <h3>{m.tasks({}, { locale })}</h3>
          <ul className="detail-list">
            {node.tasks.map((task, i) => (
              <li key={i}>{task}</li>
            ))}
          </ul>
        </>
      )}
      {symbols.length > 0 && (
        <>
          <h3>{m.symbols({}, { locale })}</h3>
          <ul className="detail-symbols">
            {symbols.map((y) => (
              <li key={y.id}>
                <span className="detail-symbol" style={{ color: y.color }}>
                  <Icon path={y.path} />
                </span>
                {y.text}
              </li>
            ))}
          </ul>
        </>
      )}
      {node.count_below > 0 && <p className="detail-who">{m.reports_count({ count: node.count_below }, { locale })}</p>}
    </aside>
  );
}
