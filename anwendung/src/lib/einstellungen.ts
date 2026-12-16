// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Darstellungs-Einstellungen: Schriften, Farben, Logo, verfügbare Sprachen.
// Vorerst werden sie nur auf diesem Gerät gespeichert (localStorage). Für die ganze
// Einrichtung kommt das Speichern in Appwrite zusammen mit der Anmeldung (Phase 6a).
//
// Alle Werte werden beim Lesen streng geprüft – auch wenn jemand den gespeicherten Text
// von Hand verändert, können keine fremden Schriften, Skripte oder Adressen eingeschleust
// werden. Schriften sind Systemschriften; eigene Schriften der Einrichtung werden später
// aus dem eigenen Dateispeicher geladen (nie von fremden Servern).

export const SPEICHER_NAME = "rooted:einstellungen";
export const MAX_LOGO_BYTES = 300 * 1024;

/** Auf diesem Gerät gespeicherte Darstellung (siehe leseEinstellungen). */
export interface Einstellungen {
  schriftTitel: Schrift;
  schriftNamen: Schrift;
  farben: Farbsatz;
  /** Aussehen des Organigramms: „baum“ (Äste, Blätter, Wurzelwerk) oder „schlicht“ (klassisch). */
  baumstil: Baumstil;
  /** Logo als data:-Adresse (nur PNG/JPG/WebP/SVG) oder null. */
  logo: string | null;
  /** Angebotene Sprachen; null = alle Sprachen der Einrichtung. */
  sprachen: string[] | null;
}

export const BAUMSTILE = ["baum", "schlicht"] as const;
export type Baumstil = (typeof BAUMSTILE)[number];

export interface Farbsatz {
  akzent: string;
  hintergrund: string;
  linien: string;
  text: string;
}

export const SCHRIFTEN = {
  system: { name: "Systemschrift", stack: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
  serif: { name: "Serifenschrift", stack: 'Georgia, "Times New Roman", Times, serif' },
  rund: { name: "Abgerundet", stack: 'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Quicksand, Nunito, system-ui, sans-serif' },
  schmal: { name: "Schmal", stack: '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", system-ui, sans-serif' },
  mono: { name: "Schreibmaschine", stack: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
  hand: { name: "Handschrift", stack: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive' },
};

/** Kennung einer Schrift, z. B. "serif". */
export type Schrift = keyof typeof SCHRIFTEN;

export const VORLAGEN: Record<"hell" | "wald" | "ozean" | "abend", Farbsatz & { name: string }> = {
  hell: { name: "Hell", akzent: "#4f46e5", hintergrund: "#fafafa", linien: "#9ca3af", text: "#000000" },
  wald: { name: "Wald", akzent: "#2e7d32", hintergrund: "#f3f7f1", linien: "#8aa387", text: "#14210f" },
  ozean: { name: "Ozean", akzent: "#0277bd", hintergrund: "#eef5fa", linien: "#8fa9bd", text: "#0b2233" },
  abend: { name: "Abend", akzent: "#7b55ec", hintergrund: "#111827", linien: "#4b5563", text: "#f3f4f6" },
};

export const STANDARD: Einstellungen = {
  schriftTitel: "system",
  schriftNamen: "system",
  farben: { akzent: VORLAGEN.hell.akzent, hintergrund: VORLAGEN.hell.hintergrund, linien: VORLAGEN.hell.linien, text: VORLAGEN.hell.text },
  baumstil: "baum",
  logo: null,
  sprachen: null, // null = alle Sprachen der Einrichtung
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const LOGO = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

/** Liest gespeicherte Einstellungen defensiv; alles Ungültige fällt auf den Standard zurück. */
export function leseEinstellungen(roh: string | null | undefined): Einstellungen {
  // Gespeicherter Text kann alles enthalten – darum hier bewusst „irgendein Objekt“.
  let e: Record<string, any> = {};
  try {
    e = JSON.parse(roh ?? "{}");
  } catch {
    e = {};
  }
  if (!e || typeof e !== "object" || Array.isArray(e)) e = {};
  const farbe = (k: keyof Farbsatz): string => {
    const wert: unknown = e.farben?.[k];
    return typeof wert === "string" && HEX.test(wert) ? wert : STANDARD.farben[k];
  };
  const schrift = (wert: unknown, ersatz: Schrift): Schrift =>
    typeof wert === "string" && Object.hasOwn(SCHRIFTEN, wert) ? (wert as Schrift) : ersatz;
  return {
    schriftTitel: schrift(e.schriftTitel, STANDARD.schriftTitel),
    schriftNamen: schrift(e.schriftNamen, STANDARD.schriftNamen),
    farben: { akzent: farbe("akzent"), hintergrund: farbe("hintergrund"), linien: farbe("linien"), text: farbe("text") },
    baumstil: BAUMSTILE.find((b) => b === e.baumstil) ?? STANDARD.baumstil,
    logo: typeof e.logo === "string" && e.logo.length <= MAX_LOGO_BYTES * 1.4 && LOGO.test(e.logo) ? e.logo : null,
    sprachen: Array.isArray(e.sprachen)
      ? e.sprachen.filter((s: unknown): s is string => typeof s === "string" && /^[a-z]{2,3}$/.test(s)).slice(0, 20)
      : null,
  };
}

/**
 * Der Teil der Darstellung, der für die ganze Einrichtung gespeichert wird (Spalte `farben_json`,
 * höchstens 2000 Zeichen). Das Logo bleibt auf dem Gerät (es passt nicht in die Spalte; eigener
 * Dateispeicher folgt). Gelesen wird es wieder mit `leseEinstellungen` – also streng geprüft.
 */
export function alsServerText(e: Einstellungen): string {
  return JSON.stringify({ schriftTitel: e.schriftTitel, schriftNamen: e.schriftNamen, farben: e.farben, sprachen: e.sprachen });
}

/** Helligkeit 0…1 einer Hex-Farbe (für „dunkel oder hell“). */
export function helligkeit(hex: string): number {
  const n = HEX.test(hex) ? parseInt(hex.slice(1), 16) : 0xffffff;
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** CSS-Variablen für die Bühne. */
/** CSS-Variablen (Namen wie "--akzent") mit ihren Werten. */
export type CssVariablen = Record<`--${string}`, string>;

export function alsStil(e: Einstellungen): CssVariablen {
  const dunkel = helligkeit(e.farben.hintergrund) < 0.45;
  return {
    "--akzent": e.farben.akzent,
    "--canvas-bg": e.farben.hintergrund,
    "--linie": e.farben.linien,
    "--text": e.farben.text,
    "--leise": dunkel ? "#9ca3af" : "#6b7280",
    "--punkte": dunkel ? "#2d3748" : "#d4d4d8",
    "--papier": dunkel ? "#1f2937" : "#ffffff",
    "--schrift-titel": SCHRIFTEN[e.schriftTitel].stack,
    "--schrift-namen": SCHRIFTEN[e.schriftNamen].stack,
  };
}

/** Wählt die Anzeigesprache: erste passende Browsersprache, sonst die Standardsprache. */
export function waehleBrowserSprache(browserSprachen: readonly string[] | null | undefined, verfuegbar: string[], standard: string): string {
  for (const roh of browserSprachen ?? []) {
    const code = String(roh).toLowerCase();
    for (const k of [code, code.split("-")[0] ?? code]) if (verfuegbar.includes(k)) return k;
  }
  return verfuegbar.includes(standard) ? standard : verfuegbar[0] ?? standard;
}
