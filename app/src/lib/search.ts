// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Search and filters over the tree (pure functions, no browser and no database).
// It searches in position, names, department, tasks, symbol explanations and marker –
// ignoring upper/lower case and umlauts ("Hausmeister" finds "hausmeister",
// "schueler" finds "Schüler"). With several words, all of them must appear.

import type { Filter, TreeNode } from "./types";

/** Simplifies text for comparing: lower case, no accents, ß → ss, ä/ö/ü → a/o/u. */
export function normalize(text: unknown): string {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Second spelling for umlauts: ä → ae, ö → oe, ü → ue ("Schüler" ↔ "schueler"). */
function normalizeUmlautAsE(text: unknown): string {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** All nodes of the tree as a map id → node. */
export function allNodes(roots: TreeNode[]): Map<string, TreeNode> {
  // Depth-first in the reading order of the tree (important for "next result").
  const map = new Map<string, TreeNode>();
  const stack = [...roots].reverse();
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (map.has(node.id)) continue; // protects against cycles
    map.set(node.id, node);
    stack.push(...[...node.children].reverse());
  }
  return map;
}

/** Map id → ID of the leader (without the root). */
export function parentMap(roots: TreeNode[]): Map<string, string> {
  const parents = new Map<string, string>();
  const stack = [...roots];
  const seen = new Set<string>();
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    for (const child of node.children) {
      parents.set(child.id, node.id);
      stack.push(child);
    }
  }
  return parents;
}

/** All searchable text of a node, in both spellings. */
function haystack(node: TreeNode, symbolTexts: ReadonlyMap<string, string>): [string, string] {
  const raw = [
    node.title,
    node.department_name,
    node.marker?.text,
    ...node.people.map((p) => `${p.first_name} ${p.last_name}`),
    ...node.tasks,
    ...node.symbols.map((key) => symbolTexts.get(key)),
  ].join(" \n ");
  return [normalize(raw), normalizeUmlautAsE(raw)];
}

/** Is there any search criterion at all? */
export function hasCriterion(f: Partial<Filter> | null | undefined): boolean {
  return Boolean(
    f && (normalize(f.text).trim() !== "" || f.departments?.size || f.markers?.size || f.symbols?.size || f.status),
  );
}

/**
 * Returns the IDs of all matches – or null if nothing is searched.
 * f = { text, departments: Set, markers: Set, symbols: Set, status: "filled"|"vacant"|"" }
 * Within one filter group "or" applies, between the groups "and".
 */
export function search(
  nodes: Map<string, TreeNode>,
  f: Partial<Filter> | null | undefined,
  symbolTexts: ReadonlyMap<string, string> = new Map(),
): Set<string> | null {
  if (!f || !hasCriterion(f)) return null;
  const words = String(f.text ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w): [string, string] => [normalize(w), normalizeUmlautAsE(w)]);
  const matches: string[] = [];
  const { departments, markers, symbols } = f;
  for (const node of nodes.values()) {
    if (departments?.size && !(node.department_id !== null && departments.has(node.department_id))) continue;
    if (markers?.size && !(node.marker && markers.has(node.marker.id))) continue;
    if (symbols?.size && !node.symbols.some((key) => symbols.has(key))) continue;
    if (f.status === "filled" && node.people.length === 0) continue;
    if (f.status === "vacant" && node.people.length > 0) continue;
    if (words.length) {
      const [text1, text2] = haystack(node, symbolTexts);
      if (!words.every(([w1, w2]) => text1.includes(w1) || text2.includes(w2))) continue;
    }
    matches.push(node.id);
  }
  return new Set(matches);
}

/** All leaders above the matches – they must be expanded so that the matches can be seen. */
export function ancestors(matchIds: Iterable<string>, parents: Map<string, string>): Set<string> {
  const result = new Set<string>();
  for (const id of matchIds) {
    let current = parents.get(id);
    let depth = 0;
    while (current && !result.has(current) && depth++ < 100) {
      result.add(current);
      current = parents.get(current);
    }
  }
  return result;
}
