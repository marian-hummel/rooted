// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Pure preparation of the data for display (no server, no Appwrite) – so it is easy to
// test. The binding rules (no cycles, permissions …) live in the Rust core (core/); here we
// only display defensively: even if the data were broken, the display does not hang or crash.

import { readSymbolKeys, symbolPath } from "./symbols";
import type {
  DepartmentView,
  MarkerView,
  OrgChartData,
  OrganizationRow,
  PersonView,
  RawData,
  SymbolView,
  Tables,
  TreeNode,
  TreeResult,
} from "./types";

/** Multilingual text: language code → text. */
export type I18n = Record<string, string>;

const ROOT_ID = "jesus";
const MAX_DEPTH = 60; // protects against absurdly deep trees

/** Reads a multilingual text (JSON text like {"de":"…","en":"…"}). */
export function readI18n(value: unknown): I18n {
  if (value && typeof value === "object") return value as I18n;
  if (typeof value !== "string" || value.trim() === "") return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { de: String(value) };
  } catch {
    return { de: value }; // not JSON: treat as plain text in the default language
  }
}

/** Picks the matching language; if it is missing, the default language, then any. */
export function pickText(value: unknown, language: string, defaultLanguage: string): string {
  const texts = readI18n(value);
  const isNotEmpty = (s: unknown): s is string => typeof s === "string" && s.trim() !== "";
  const wanted = texts[language];
  if (isNotEmpty(wanted)) return wanted;
  const fallback = texts[defaultLanguage];
  if (isNotEmpty(fallback)) return fallback;
  const first = Object.values(texts).find(isNotEmpty);
  return first ?? "";
}

/**
 * Decides the display language from the request (e.g. ?language=en), the browser's
 * Accept-Language header and the active languages of the organization.
 */
export function chooseLanguage(
  requested: unknown,
  acceptLanguage: string | null | undefined,
  active: string[],
  defaultLanguage: string,
  remembered?: unknown,
): string {
  const allowed = new Set(active);
  const candidates: string[] = [];
  if (typeof requested === "string") candidates.push(requested.toLowerCase());
  if (typeof remembered === "string") candidates.push(remembered.toLowerCase()); // cookie of the last choice
  if (typeof acceptLanguage === "string") {
    for (const part of acceptLanguage.split(",")) {
      const code = (part.split(";")[0] ?? "").trim().toLowerCase();
      if (code) candidates.push(code, code.split("-")[0] ?? code);
    }
  }
  return candidates.find((c) => allowed.has(c)) ?? defaultLanguage;
}

/** Active languages of the organization (list column `languages`, falls back to German). */
export function activeLanguages(organization: OrganizationRow | null | undefined): { languages: string[]; defaultLanguage: string } {
  // The column is a list; check anyway, in case older or foreign data has something else.
  const raw: unknown = organization?.languages;
  const languages = Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string") : [];
  const defaultLanguage = organization?.default_language || "de";
  if (!languages.includes(defaultLanguage)) languages.unshift(defaultLanguage);
  return { languages, defaultLanguage };
}

/** Only allow a color if it really is a hex color (it comes from the database!). */
export function safeColor(color: unknown, fallback = "#6b7280"): string {
  return typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color) ? color : fallback;
}

/**
 * Builds the tree for display.
 * Result: { roots: [TreeNode], departments, positionCount, peopleCount, vacantCount, unreachable }
 * TreeNode: { id, title, departmentId, color, people: [{firstName, lastName}], children: [TreeNode] }
 * "Roots" are the positions directly below Jesus.
 */
export function buildTree(
  { departments = [], positions = [], people = [], assignments = [], symbols = [], markers = [] }: Partial<Tables>,
  language: string,
  defaultLanguage: string,
): TreeResult {
  const toNumber = (n: unknown): number => (typeof n === "number" && Number.isFinite(n) ? n : 0);
  // Symbols and markers of the organization (freely defined), already in the right language.
  const symbolById = new Map<string, SymbolView>(
    symbols.map((y) => [
      y.$id,
      {
        id: y.$id,
        text: pickText(y.label_i18n, language, defaultLanguage),
        path: symbolPath(y),
        color: safeColor(y.color, "#4b5563"),
        sortOrder: toNumber(y.sort_order),
      },
    ]),
  );
  const markerById = new Map<string, MarkerView>(
    markers.map((m) => [
      m.$id,
      { id: m.$id, text: pickText(m.label_i18n, language, defaultLanguage), color: safeColor(m.color, "#4b5563") },
    ]),
  );

  const departmentById = new Map<string, DepartmentView>();
  for (const d of departments) {
    departmentById.set(d.$id, {
      id: d.$id,
      name: pickText(d.name_i18n, language, defaultLanguage),
      color: safeColor(d.color),
      sortOrder: toNumber(d.sort_order),
    });
  }

  const personById = new Map(people.filter((p) => p.active !== false).map((p) => [p.$id, p]));
  const peopleByPosition = new Map<string, PersonView[]>();
  for (const a of assignments) {
    const p = personById.get(a.person_id);
    if (!p) continue;
    let list = peopleByPosition.get(a.position_id);
    if (!list) peopleByPosition.set(a.position_id, (list = []));
    list.push({
      id: p.$id,
      firstName: String(p.first_name ?? ""),
      lastName: String(p.last_name ?? ""),
    });
  }

  const nodes = new Map<string, TreeNode>();
  for (const s of positions) {
    const department = s.department_id ? departmentById.get(s.department_id) : undefined;
    nodes.set(s.$id, {
      id: s.$id,
      title: pickText(s.title_i18n, language, defaultLanguage),
      departmentId: department ? department.id : null,
      departmentName: department ? department.name : "",
      color: department ? department.color : "#6b7280",
      sortOrder: toNumber(s.sort_order),
      tasks: pickText(s.tasks_i18n, language, defaultLanguage)
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 20),
      symbols: readSymbolKeys(s.symbols)
        .map((k) => symbolById.get(k))
        .filter((y): y is SymbolView => y !== undefined),
      marker: (s.marker_id && markerById.get(s.marker_id)) || null,
      people: peopleByPosition.get(s.$id) ?? [],
      children: [],
      countBelow: 0,
    });
  }

  // Attach: who has no leader (or the root as leader) stands directly below Jesus.
  // An unknown leader is also treated like "directly below Jesus", so that nobody becomes
  // invisible – the Rust core prevents such data anyway.
  const roots: TreeNode[] = [];
  for (const s of positions) {
    const node = nodes.get(s.$id);
    if (!node) continue;
    const leader = s.led_by && s.led_by !== ROOT_ID ? nodes.get(s.led_by) : null;
    if (leader && leader !== node) leader.children.push(node);
    else roots.push(node);
  }
  const sortNodes = (list: TreeNode[]) => list.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  sortNodes(roots);
  for (const node of nodes.values()) sortNodes(node.children);

  // Number of all positions below each position (for the number on the collapse button).
  // Protected against cycles and absurd depth, in case the data is broken.
  const countBelow = (node: TreeNode, visited: Set<string>, depth: number): number => {
    if (visited.has(node.id) || depth > MAX_DEPTH) return 0;
    visited.add(node.id);
    let n = 0;
    for (const child of node.children) n += 1 + countBelow(child, visited, depth + 1);
    return n;
  };
  for (const node of nodes.values()) node.countBelow = countBelow(node, new Set(), 0);

  // Check which positions are reachable (protects against cycles in broken data).
  const seen = new Set<string>();
  const stack: [TreeNode, number][] = roots.map((node) => [node, 1]);
  for (let entry = stack.pop(); entry; entry = stack.pop()) {
    const [node, depth] = entry;
    if (seen.has(node.id) || depth > MAX_DEPTH) continue;
    seen.add(node.id);
    for (const child of node.children) stack.push([child, depth + 1]);
  }

  const allDepartments = [...departmentById.values()].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  );
  return {
    roots,
    departments: allDepartments,
    markers: [...markerById.values()],
    positionCount: positions.length,
    peopleCount: [...peopleByPosition.values()].reduce((n, list) => n + list.length, 0),
    vacantCount: [...nodes.values()].filter((node) => node.people.length === 0).length,
    unreachable: positions.length - seen.size,
  };
}

/** Copies only the named fields of a row (other fields never leave the server). */
function pick<T extends object>(row: T, fields: string[]): T {
  const r = row as Record<string, unknown>;
  return Object.fromEntries(fields.filter((f) => f in r).map((f) => [f, r[f]])) as T;
}

/**
 * Reduces the database rows to what the display needs, before they go to the browser.
 * Fields that are not shown (e.g. email addresses, timestamps, permissions) never leave the
 * server – data minimization.
 *
 * Consent: by default (`onlyWithConsent = true`) names only go to the browser if the person
 * has "public display allowed" (`public_allowed`) set; otherwise the card has no name (only
 * the position). Only the test environment with made-up data turns this off. So a live
 * configuration can never reveal names by accident.
 */
export function reduceForBrowser(d: Partial<RawData>, { onlyWithConsent = true } = {}): OrgChartData {
  const list = <T extends object>(rows: T[] | undefined, fields: string[]): T[] => (rows ?? []).map((row) => pick(row, ["$id", ...fields]));
  const people = (d.people ?? []).map((p) => {
    const row = pick(p, ["$id", "first_name", "last_name", "active"]);
    if (onlyWithConsent && p.public_allowed !== true) {
      row.first_name = "";
      row.last_name = "";
    }
    return row;
  });
  return {
    organization: pick(d.organization ?? { $id: "" }, ["$id", "name", "languages", "default_language", "root_label_i18n"]),
    departments: list(d.departments, ["name_i18n", "color", "sort_order"]),
    positions: list(d.positions, ["title_i18n", "led_by", "department_id", "sort_order", "tasks_i18n", "symbols", "marker_id"]),
    people,
    assignments: list(d.assignments, ["position_id", "person_id"]),
    symbols: list(d.symbols, ["label_i18n", "shape", "path", "color", "sort_order"]),
    markers: list(d.markers, ["label_i18n", "color", "sort_order"]),
  };
}
