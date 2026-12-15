// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Display settings: fonts, colors, tree style, logo, offered languages.
// They are stored on this device (localStorage); with the permission "edit appearance" the
// fonts, colors and languages can also be saved for the whole organization
// (column `appearance.theme_json`).
//
// All values are strictly checked when they are read – even if someone edits the stored
// text by hand, no foreign fonts, scripts or addresses can be injected. Fonts are system
// fonts; the organization's own fonts will later come from our own file storage (never
// from foreign servers).

export const STORAGE_KEY = "rooted:settings";
/** Key used before the English renaming (Dec 2026); moved once to STORAGE_KEY. */
export const LEGACY_STORAGE_KEY = "rooted:einstellungen";
export const MAX_LOGO_BYTES = 300 * 1024;

/** Display stored on this device (see readSettings). Keys = keys of the stored JSON. */
export interface Settings {
  title_font: FontId;
  name_font: FontId;
  colors: ColorSet;
  /** Look of the org chart: "tree" (branches, leaves, roots) or "plain" (classic). */
  tree_style: TreeStyle;
  /** Logo as a data: address (only PNG/JPG/WebP/SVG) or null. */
  logo: string | null;
  /** Offered languages; null = all languages of the organization. */
  languages: string[] | null;
}

export const TREE_STYLES = ["tree", "plain"] as const;
export type TreeStyle = (typeof TREE_STYLES)[number];

export interface ColorSet {
  accent: string;
  background: string;
  lines: string;
  text: string;
}

// `name` is shown in the app (German UI text).
export const FONTS = {
  system: { name: "Systemschrift", stack: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
  serif: { name: "Serifenschrift", stack: 'Georgia, "Times New Roman", Times, serif' },
  rounded: { name: "Abgerundet", stack: 'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Quicksand, Nunito, system-ui, sans-serif' },
  narrow: { name: "Schmal", stack: '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", system-ui, sans-serif' },
  mono: { name: "Schreibmaschine", stack: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
  handwriting: { name: "Handschrift", stack: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive' },
};

/** ID of a font, e.g. "serif". */
export type FontId = keyof typeof FONTS;

// `name` is shown in the app (German UI text).
export const PRESETS: Record<"light" | "forest" | "ocean" | "evening", ColorSet & { name: string }> = {
  light: { name: "Hell", accent: "#4f46e5", background: "#fafafa", lines: "#9ca3af", text: "#000000" },
  forest: { name: "Wald", accent: "#2e7d32", background: "#f3f7f1", lines: "#8aa387", text: "#14210f" },
  ocean: { name: "Ozean", accent: "#0277bd", background: "#eef5fa", lines: "#8fa9bd", text: "#0b2233" },
  evening: { name: "Abend", accent: "#7b55ec", background: "#111827", lines: "#4b5563", text: "#f3f4f6" },
};

export const DEFAULT_SETTINGS: Settings = {
  title_font: "system",
  name_font: "system",
  colors: { accent: PRESETS.light.accent, background: PRESETS.light.background, lines: PRESETS.light.lines, text: PRESETS.light.text },
  tree_style: "tree",
  logo: null,
  languages: null, // null = all languages of the organization
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const LOGO = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

/** Reads stored settings defensively; everything invalid falls back to the default. */
export function readSettings(raw: string | null | undefined): Settings {
  // Stored text can contain anything – so on purpose "any object" here.
  let e: Record<string, any> = {};
  try {
    e = JSON.parse(raw ?? "{}");
  } catch {
    e = {};
  }
  if (!e || typeof e !== "object" || Array.isArray(e)) e = {};
  const color = (key: keyof ColorSet): string => {
    const value: unknown = e.colors?.[key];
    return typeof value === "string" && HEX.test(value) ? value : DEFAULT_SETTINGS.colors[key];
  };
  const font = (value: unknown, fallback: FontId): FontId =>
    typeof value === "string" && Object.hasOwn(FONTS, value) ? (value as FontId) : fallback;
  return {
    title_font: font(e.title_font, DEFAULT_SETTINGS.title_font),
    name_font: font(e.name_font, DEFAULT_SETTINGS.name_font),
    colors: { accent: color("accent"), background: color("background"), lines: color("lines"), text: color("text") },
    tree_style: TREE_STYLES.find((t) => t === e.tree_style) ?? DEFAULT_SETTINGS.tree_style,
    logo: typeof e.logo === "string" && e.logo.length <= MAX_LOGO_BYTES * 1.4 && LOGO.test(e.logo) ? e.logo : null,
    languages: Array.isArray(e.languages)
      ? e.languages.filter((s: unknown): s is string => typeof s === "string" && /^[a-z]{2,3}$/.test(s)).slice(0, 20)
      : null,
  };
}

/**
 * The part of the display that is saved for the whole organization (column `theme_json`,
 * at most 2000 characters). The logo stays on the device (it does not fit into the column;
 * own file storage follows). It is read again with `readSettings` – so strictly checked.
 */
export function toServerText(s: Settings): string {
  return JSON.stringify({ title_font: s.title_font, name_font: s.name_font, colors: s.colors, languages: s.languages });
}

/** Old (German) font IDs → new IDs. Fonts that kept their ID are not listed. */
const LEGACY_FONT_IDS: Record<string, string> = { rund: "rounded", schmal: "narrow", hand: "handwriting" };

/** Old (German) tree style values → new values. */
const LEGACY_TREE_STYLES: Record<string, string> = { baum: "tree", schlicht: "plain" };

/**
 * Translates settings stored before the English renaming (German keys such as
 * `schriftTitel`, `farben.akzent`) into the current format. Unknown values are passed on
 * unchanged; `readSettings` checks them afterwards.
 */
export function fromLegacySettings(raw: string): string {
  let old: Record<string, any>;
  try {
    old = JSON.parse(raw);
  } catch {
    return raw;
  }
  if (!old || typeof old !== "object" || Array.isArray(old)) return raw;
  const font = (value: unknown) => (typeof value === "string" && Object.hasOwn(LEGACY_FONT_IDS, value) ? LEGACY_FONT_IDS[value] : value);
  const colors = old.farben && typeof old.farben === "object" ? old.farben : {};
  return JSON.stringify({
    title_font: font(old.schriftTitel),
    name_font: font(old.schriftNamen),
    colors: { accent: colors.akzent, background: colors.hintergrund, lines: colors.linien, text: colors.text },
    tree_style: typeof old.baumstil === "string" && Object.hasOwn(LEGACY_TREE_STYLES, old.baumstil) ? LEGACY_TREE_STYLES[old.baumstil] : undefined,
    logo: old.logo,
    languages: old.sprachen,
  });
}

/** The parts of `localStorage` that are needed (makes tests easier). */
export type SettingsStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Reads the stored settings text. If only the old key exists, its value is translated,
 * stored under the new key and the old key is deleted – so devices keep their settings.
 */
export function loadStoredSettings(storage: SettingsStorage): string | null {
  const current = storage.getItem(STORAGE_KEY);
  if (current !== null) return current;
  const legacy = storage.getItem(LEGACY_STORAGE_KEY);
  if (legacy === null) return null;
  const migrated = fromLegacySettings(legacy);
  storage.setItem(STORAGE_KEY, migrated);
  storage.removeItem(LEGACY_STORAGE_KEY);
  return migrated;
}

/** Brightness 0…1 of a hex color (for "dark or light"). */
export function brightness(hex: string): number {
  const n = HEX.test(hex) ? parseInt(hex.slice(1), 16) : 0xffffff;
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** CSS variables (names like "--accent") with their values. */
export type CssVariables = Record<`--${string}`, string>;

/** CSS variables for the stage (see globals.css). */
export function toCssVariables(s: Settings): CssVariables {
  const isDark = brightness(s.colors.background) < 0.45;
  return {
    "--accent": s.colors.accent,
    "--canvas-bg": s.colors.background,
    "--line": s.colors.lines,
    "--text": s.colors.text,
    "--muted": isDark ? "#9ca3af" : "#6b7280",
    "--dots": isDark ? "#2d3748" : "#d4d4d8",
    "--paper": isDark ? "#1f2937" : "#ffffff",
    "--font-title": FONTS[s.title_font].stack,
    "--font-names": FONTS[s.name_font].stack,
  };
}

/** Picks the display language: first matching browser language, else the default language. */
export function pickBrowserLanguage(browserLanguages: readonly string[] | null | undefined, available: string[], defaultLanguage: string): string {
  for (const raw of browserLanguages ?? []) {
    const code = String(raw).toLowerCase();
    for (const candidate of [code, code.split("-")[0] ?? code]) if (available.includes(candidate)) return candidate;
  }
  return available.includes(defaultLanguage) ? defaultLanguage : available[0] ?? defaultLanguage;
}
