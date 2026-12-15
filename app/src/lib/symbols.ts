// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Symbols for positions (e.g. "has cloud access", "works with personal data"). Every
// organization defines its own symbols (table `symbols`): it picks a built-in shape OR
// gives its own SVG path data. The text shown on hover (alternative text) is free and
// multilingual.
//
// All built-in shapes are drawn by us (24×24 grid, lines only).
// Important: path data comes from the database – it is strictly checked and only written
// as attribute "d" of a <path>, never as HTML.

/** Keys are the values of the column `symbols.shape`. */
export const BUILT_IN_SHAPES: Record<string, string> = {
  cloud: "M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z",
  mail: "M4 6h16v12H4z M4 7l8 6 8-6",
  shield: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z M9.5 11h5v4h-5z M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11",
  person: "M12 4a3 3 0 1 0 .01 0z M5 20c0-3.5 3-6 7-6s7 2.5 7 6z",
  key: "M8 8a3.5 3.5 0 1 0 .01 0z M10.5 10.5L20 20 M16 16l3-3",
  laptop: "M5 6h14v9H5z M3 19h18",
  phone: "M8 3h8v18H8z M11 18h2",
  group: "M9 7a3 3 0 1 0 .01 0z M3 19c0-3 2.5-5 6-5s6 2 6 5 M16 5a3 3 0 0 1 0 6 M18 14c2 .6 3 2 3 5",
  first_aid: "M4 8h16v11H4z M9 8V5h6v3 M12 11v5 M9.5 13.5h5",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9.5a2.5 2.5 0 1 0 .01 0z",
  money: "M3 7h18v10H3z M12 9.5a2.5 2.5 0 1 0 .01 0z",
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  book: "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h10",
};

const FALLBACK_PATH = BUILT_IN_SHAPES.person ?? "";
// Only characters that occur in SVG path data are allowed (no "<", no quotes …).
const ALLOWED_PATH = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]{1,1000}$/;

/** Returns the path data of a symbol – own paths only if they are strictly valid. */
export function symbolPath(symbol: { path?: unknown; shape?: unknown } | null | undefined): string {
  if (typeof symbol?.path === "string" && ALLOWED_PATH.test(symbol.path)) return symbol.path;
  const shape = typeof symbol?.shape === "string" ? symbol.shape : "";
  return (Object.hasOwn(BUILT_IN_SHAPES, shape) ? BUILT_IN_SHAPES[shape] : undefined) ?? FALLBACK_PATH;
}

/** Reads the list of symbol keys of a position (JSON text like ["cloud","mail"]). */
export function readSymbolKeys(value: unknown): string[] {
  const onlyStrings = (list: unknown[]) => list.filter((s): s is string => typeof s === "string").slice(0, 12);
  if (Array.isArray(value)) return onlyStrings(value);
  if (typeof value !== "string" || value.trim() === "") return [];
  try {
    const list: unknown = JSON.parse(value);
    return Array.isArray(list) ? onlyStrings(list) : [];
  } catch {
    return [];
  }
}
