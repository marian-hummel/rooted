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

export const SCHRIFTEN = {
  system: { name: "Systemschrift", stack: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
  serif: { name: "Serifenschrift", stack: 'Georgia, "Times New Roman", Times, serif' },
  rund: { name: "Abgerundet", stack: 'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Quicksand, Nunito, system-ui, sans-serif' },
  schmal: { name: "Schmal", stack: '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", system-ui, sans-serif' },
  mono: { name: "Schreibmaschine", stack: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
  hand: { name: "Handschrift", stack: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive' },
};

export const VORLAGEN = {
  hell: { name: "Hell", akzent: "#4f46e5", hintergrund: "#fafafa", linien: "#9ca3af", text: "#000000" },
  wald: { name: "Wald", akzent: "#2e7d32", hintergrund: "#f3f7f1", linien: "#8aa387", text: "#14210f" },
  ozean: { name: "Ozean", akzent: "#0277bd", hintergrund: "#eef5fa", linien: "#8fa9bd", text: "#0b2233" },
  abend: { name: "Abend", akzent: "#a78bfa", hintergrund: "#111827", linien: "#4b5563", text: "#f3f4f6" },
};

export const STANDARD = {
  schriftTitel: "system",
  schriftNamen: "system",
  farben: { akzent: VORLAGEN.hell.akzent, hintergrund: VORLAGEN.hell.hintergrund, linien: VORLAGEN.hell.linien, text: VORLAGEN.hell.text },
  logo: null,
  sprachen: null, // null = alle Sprachen der Einrichtung
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const LOGO = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

/** Liest gespeicherte Einstellungen defensiv; alles Ungültige fällt auf den Standard zurück. */
export function leseEinstellungen(roh) {
  let e = {};
  try {
    e = JSON.parse(roh ?? "{}");
  } catch {
    e = {};
  }
  if (!e || typeof e !== "object" || Array.isArray(e)) e = {};
  const farbe = (k) => (HEX.test(e.farben?.[k]) ? e.farben[k] : STANDARD.farben[k]);
  return {
    schriftTitel: Object.hasOwn(SCHRIFTEN, e.schriftTitel) ? e.schriftTitel : STANDARD.schriftTitel,
    schriftNamen: Object.hasOwn(SCHRIFTEN, e.schriftNamen) ? e.schriftNamen : STANDARD.schriftNamen,
    farben: { akzent: farbe("akzent"), hintergrund: farbe("hintergrund"), linien: farbe("linien"), text: farbe("text") },
    logo: typeof e.logo === "string" && e.logo.length <= MAX_LOGO_BYTES * 1.4 && LOGO.test(e.logo) ? e.logo : null,
    sprachen: Array.isArray(e.sprachen) ? e.sprachen.filter((s) => typeof s === "string" && /^[a-z]{2,3}$/.test(s)).slice(0, 20) : null,
  };
}

/** Helligkeit 0…1 einer Hex-Farbe (für „dunkel oder hell“). */
export function helligkeit(hex) {
  const n = HEX.test(hex) ? parseInt(hex.slice(1), 16) : 0xffffff;
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** CSS-Variablen für die Bühne. */
export function alsStil(e) {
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
export function waehleBrowserSprache(browserSprachen, verfuegbar, standard) {
  for (const roh of browserSprachen ?? []) {
    const code = String(roh).toLowerCase();
    for (const k of [code, code.split("-")[0]]) if (verfuegbar.includes(k)) return k;
  }
  return verfuegbar.includes(standard) ? standard : verfuegbar[0] ?? standard;
}
