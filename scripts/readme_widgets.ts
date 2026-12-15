// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Erzeugt die „Widgets“ der README als SVG-Grafiken unter docs/widgets/:
//   teststand.svg   – Anzahl Tests je Bereich und Zahl der automatischen Prüfschritte
//   testanteil.svg  – Anteil Testcode am Code je Bereich (KEINE Zeilenabdeckung, siehe unten)
//   commits.svg     – Commit-Heatmap der letzten 53 Wochen (aus der Git-Geschichte)
//   fortschritt.svg – Roadmap-Fortschritt (aus GitHub-Meilensteinen) und Releases
//
// Warum SVG-Dateien im Projekt und kein Dienst wie shields.io? GitHub führt in der README kein
// JavaScript aus, und rooted lädt nichts von fremden Servern nach (CLAUDE.md). Die Grafiken
// entstehen deshalb hier, aus dem Projekt selbst, und werden mit eingecheckt. Die „Bewegung“
// (Balken wachsen, Zellen blenden ein) ist reines CSS im SVG und funktioniert auch in der README.
//
// Aufruf (ohne Zusatzbibliothek, mit Bun):
//   bun scripts/readme_widgets.ts            schreibt docs/widgets/*.svg
//   bun scripts/readme_widgets.ts --pruefen  schreibt nichts, meldet nur, ob etwas veraltet wäre
//
// Das Ergebnis hängt nur vom Repository ab (nicht von der Uhrzeit): „heute“ ist das Datum des
// letzten Commits. Läuft regelmäßig in .github/workflows/widgets.yml.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ausgabe = resolve(wurzel, "docs/widgets");

// ---------------------------------------------------------------------------
// Rohdaten einsammeln
// ---------------------------------------------------------------------------

const git = (...args: string[]): string => execFileSync("git", args, { cwd: wurzel, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const lies = (d: string): string => readFileSync(resolve(wurzel, d), "utf8");
const dateien = git("ls-files").split("\n").filter(Boolean).filter((d) => existsSync(resolve(wurzel, d)));

/** Ein Bereich des Projekts: welche Dateien zählen als Code, welche als Test? */
type Bereich = {
  name: string;
  /** Wie wird ein Test erkannt? */
  sprache: "rust" | "ts";
  /** Dateien (Pfad) dieses Bereichs */
  gehoert: (pfad: string) => boolean;
  /** Ist die ganze Datei Testcode? */
  istTestDatei: (pfad: string) => boolean;
};

const BEREICHE: Bereich[] = [
  { name: "Rust-Kern", sprache: "rust", gehoert: (p) => /^kern\/.*\.rs$/.test(p), istTestDatei: (p) => p.startsWith("kern/tests/") },
  { name: "Function", sprache: "rust", gehoert: (p) => /^funktionen\/.*\.rs$/.test(p), istTestDatei: (p) => p.includes("/tests/") },
  { name: "Kern im Browser", sprache: "rust", gehoert: (p) => /^kern-wasm\/.*\.rs$/.test(p), istTestDatei: (p) => p.includes("/tests/") },
  {
    name: "App",
    sprache: "ts",
    // Das vom Werkzeug erzeugte Bindeglied zum Kern zählt nicht als eigener Code.
    gehoert: (p) => /^anwendung\/(src|tests)\/.*\.tsx?$/.test(p) && !p.startsWith("anwendung/src/lib/kern-wasm/"),
    istTestDatei: (p) => p.startsWith("anwendung/tests/"),
  },
  {
    name: "Skripte, Schema, Regeln",
    sprache: "ts",
    gehoert: (p) => /^(scripts|appwrite)\/.*\.ts$/.test(p),
    istTestDatei: (p) => p.includes("/tests/") || /\.test\.ts$/.test(p),
  },
];

type Zahlen = { name: string; tests: number; testZeilen: number; codeZeilen: number };

/** Nicht leere Zeilen zählen – Leerzeilen sagen nichts über den Umfang. */
const zeilen = (text: string): number => text.split("\n").filter((z) => z.trim() !== "").length;

function zaehle(b: Bereich): Zahlen {
  let tests = 0;
  let testZeilen = 0;
  let codeZeilen = 0;
  for (const d of dateien.filter(b.gehoert)) {
    const text = lies(d);
    if (b.sprache === "rust") {
      tests += (text.match(/^\s*#\[test\]/gm) ?? []).length;
      if (b.istTestDatei(d)) {
        testZeilen += zeilen(text);
      } else {
        // Rust-Regel: Tests direkt in der Quelldatei stehen im Block `#[cfg(test)]` am Dateiende.
        const i = text.search(/^#\[cfg\(test\)\]/m);
        if (i >= 0) {
          testZeilen += zeilen(text.slice(i));
          codeZeilen += zeilen(text.slice(0, i));
        } else {
          codeZeilen += zeilen(text);
        }
      }
    } else {
      // Bun-Tests: test("…") oder it("…") am Zeilenanfang (auch eingerückt in describe).
      tests += (text.match(/^\s*(test|it)\(/gm) ?? []).length;
      if (b.istTestDatei(d)) testZeilen += zeilen(text);
      else codeZeilen += zeilen(text);
    }
  }
  return { name: b.name, tests, testZeilen, codeZeilen };
}

const zahlen = BEREICHE.map(zaehle);
const testsGesamt = zahlen.reduce((s, z) => s + z.tests, 0);

/** Automatische Prüfschritte: die „- name:“-Zeilen der Prüf-Workflow-Datei. */
const pruefschritte = (lies(".github/workflows/pruefen.yml").match(/^\s+- name:/gm) ?? []).length;

// --- Commits ---------------------------------------------------------------
// Ein Tag pro Commit (Datum des Autors, als JJJJ-MM-TT). Reihenfolge der Ausgabe ist egal.
const commitTage = git("log", "--format=%ad", "--date=short").split("\n").filter(Boolean);
const proTag = new Map<string, number>();
for (const t of commitTage) proTag.set(t, (proTag.get(t) ?? 0) + 1);
const heute = commitTage.slice().sort().at(-1) ?? "1970-01-01"; // Datum des letzten Commits

// --- Roadmap ---------------------------------------------------------------
// Die Roadmap liegt auf GitHub (Issues, Meilensteine, Projekt-Tafel), nicht im Projekt.
// Gezählt werden die Issues mit Meilenstein; eine Phase gilt als abgeschlossen, wenn ihr
// Meilenstein Issues hat und keines mehr offen ist. Ohne Zugriff auf GitHub (kein `gh`,
// kein Netz) bleibt das Roadmap-Widget unverändert, die anderen werden trotzdem erzeugt.
let roadmapGesamt = 0;
let roadmapErledigt = 0;
let phasenErledigt = 0;
let roadmapVerfuegbar = false;
try {
  const remote = git("remote", "get-url", "origin").trim();
  const repo = /github\.com[:/]([^/]+\/[^/.\s]+)/.exec(remote)?.[1];
  if (!repo) throw new Error("kein GitHub-Repository");
  const ms = JSON.parse(
    execFileSync("gh", ["api", "--paginate", "--slurp", `repos/${repo}/milestones?state=all&per_page=100`], { encoding: "utf8" }),
  ) as { open_issues: number; closed_issues: number }[][];
  for (const m of ms.flat()) {
    roadmapGesamt += m.open_issues + m.closed_issues;
    roadmapErledigt += m.closed_issues;
    if (m.closed_issues > 0 && m.open_issues === 0) phasenErledigt++;
  }
  roadmapVerfuegbar = roadmapGesamt > 0;
} catch {
  console.log("Hinweis: GitHub nicht erreichbar, fortschritt.svg bleibt unverändert.");
}

// --- Releases ---------------------------------------------------------------
// Release-Texte liegen unter docs/releases/vX.Y.Z.md (siehe CHANGELOG).
const versionen = (existsSync(resolve(wurzel, "docs/releases")) ? readdirSync(resolve(wurzel, "docs/releases")) : [])
  .map((n) => /^v(\d+)\.(\d+)\.(\d+)\.md$/.exec(n))
  .filter((m): m is RegExpExecArray => m !== null)
  .sort((a, b) => Number(a[1]) - Number(b[1]) || Number(a[2]) - Number(b[2]) || Number(a[3]) - Number(b[3]))
  .map((m) => `v${m[1]}.${m[2]}.${m[3]}`);

// ---------------------------------------------------------------------------
// Zeichenhilfen
// ---------------------------------------------------------------------------

const FARBEN = {
  karte: "#10241b", // dunkles Waldgrün: gut lesbar auf hellem und dunklem GitHub-Hintergrund
  rand: "#2c4a3b",
  text: "#e8f3ec",
  leise: "#9ab8a8",
  akzent: "#5fd38d",
  akzent2: "#f2c75c",
  leer: "#1d3a2c",
};
// Kontrast Text auf Karte: #e8f3ec auf #10241b ≈ 13:1, #9ab8a8 auf #10241b ≈ 7:1 (beides über WCAG AA).

const SCHRIFT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const zahl = (n: number): string => n.toLocaleString("de-DE");
const prozent = (a: number, b: number): number => (b === 0 ? 0 : (a / b) * 100);

/** Rahmen eines Widgets: Karte, Titel, Untertitel, gemeinsames CSS (Animationen). */
function rahmen(b: number, h: number, titel: string, untertitel: string, beschreibung: string, inhalt: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${b}" height="${h}" viewBox="0 0 ${b} ${h}" role="img" aria-labelledby="t d">
  <title id="t">${esc(titel)}</title>
  <desc id="d">${esc(beschreibung)}</desc>
  <style>
    text { font-family: ${SCHRIFT}; fill: ${FARBEN.text}; }
    .leise { fill: ${FARBEN.leise}; }
    .titel { font-size: 17px; font-weight: 700; }
    .unter { font-size: 12px; }
    .gross { font-size: 34px; font-weight: 800; fill: ${FARBEN.akzent}; }
    .klein { font-size: 12px; }
    .wert { font-size: 12px; font-weight: 700; }
    .balken { transform-box: fill-box; transform-origin: left center; animation: wachsen 1.1s cubic-bezier(.2,.8,.2,1) both; }
    .zelle { animation: einblenden .5s ease-out both; }
    .puls { animation: puls 2.4s ease-in-out infinite; }
    @keyframes wachsen { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes einblenden { from { opacity: 0; } to { opacity: 1; } }
    @keyframes puls { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
    /* Wer Bewegung abgeschaltet hat, bekommt das fertige Bild sofort. */
    @media (prefers-reduced-motion: reduce) { .balken, .zelle, .puls { animation: none; } }
  </style>
  <rect x=".5" y=".5" width="${b - 1}" height="${h - 1}" rx="12" fill="${FARBEN.karte}" stroke="${FARBEN.rand}"/>
  <text x="20" y="30" class="titel">${esc(titel)}</text>
  <text x="20" y="48" class="unter leise">${esc(untertitel)}</text>
${inhalt}
</svg>
`;
}

// ---------------------------------------------------------------------------
// Widget 1: Teststand
// ---------------------------------------------------------------------------

function teststand(): string {
  const b = 600;
  const maxTests = Math.max(...zahlen.map((z) => z.tests), 1);
  const zeilenH = 30;
  const startY = 84;
  const balkenX = 170;
  const balkenB = 330;
  let inhalt = `  <text x="${b - 20}" y="44" class="gross" text-anchor="end">${zahl(testsGesamt)}</text>
  <text x="${b - 20}" y="62" class="klein leise" text-anchor="end">Tests insgesamt</text>\n`;
  zahlen.forEach((z, i) => {
    const y = startY + i * zeilenH;
    const w = Math.max(3, (z.tests / maxTests) * balkenB);
    inhalt += `  <text x="20" y="${y + 13}" class="klein">${esc(z.name)}</text>
  <rect x="${balkenX}" y="${y}" width="${balkenB}" height="16" rx="4" fill="${FARBEN.leer}"/>
  <rect class="balken" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="${balkenX}" y="${y}" width="${w.toFixed(1)}" height="16" rx="4" fill="${FARBEN.akzent}"/>
  <text x="${balkenX + balkenB + 12}" y="${y + 13}" class="wert">${zahl(z.tests)}</text>\n`;
  });
  const yFuss = startY + zahlen.length * zeilenH + 10;
  inhalt += `  <circle class="puls" cx="26" cy="${yFuss - 4}" r="4" fill="${FARBEN.akzent}"/>
  <text x="38" y="${yFuss}" class="klein leise">${pruefschritte} automatische Prüfschritte bei jedem Push (Tests, clippy, Format, Typen, Bau)</text>`;
  const h = yFuss + 22;
  const beschr = zahlen.map((z) => `${z.name}: ${z.tests}`).join("; ");
  return rahmen(b, h, "Teststand", "Zahl der Testfunktionen im Quelltext – gezählt, nicht ausgeführt", `${testsGesamt} Tests. ${beschr}.`, inhalt);
}

// ---------------------------------------------------------------------------
// Widget 2: Testanteil (bewusst NICHT „Testabdeckung“)
// ---------------------------------------------------------------------------
// Echte Zeilenabdeckung (welche Codezeilen ein Test wirklich durchläuft) braucht ein zusätzliches
// Werkzeug (z. B. cargo-llvm-cov). Das wäre eine neue Abhängigkeit und wartet auf Zustimmung.
// Bis dahin zeigt dieses Widget ehrlich nur, wie viel Testcode neben dem Code steht.

function testanteil(): string {
  const b = 600;
  const zeilenH = 30;
  const startY = 84;
  const balkenX = 170;
  const balkenB = 330;
  let inhalt = "";
  zahlen.forEach((z, i) => {
    const gesamt = z.testZeilen + z.codeZeilen;
    const anteil = prozent(z.testZeilen, gesamt);
    const y = startY + i * zeilenH;
    const wTest = (z.testZeilen / Math.max(gesamt, 1)) * balkenB;
    inhalt += `  <text x="20" y="${y + 13}" class="klein">${esc(z.name)}</text>
  <rect x="${balkenX}" y="${y}" width="${balkenB}" height="16" rx="4" fill="${FARBEN.leer}"/>
  <rect class="balken" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="${balkenX}" y="${y}" width="${wTest.toFixed(1)}" height="16" rx="4" fill="${FARBEN.akzent2}"/>
  <text x="${balkenX + balkenB + 12}" y="${y + 13}" class="wert">${Math.round(anteil)} %</text>\n`;
  });
  const yFuss = startY + zahlen.length * zeilenH + 10;
  inhalt += `  <rect x="20" y="${yFuss - 9}" width="10" height="10" rx="2" fill="${FARBEN.akzent2}"/>
  <text x="36" y="${yFuss}" class="klein leise">Testcode</text>
  <rect x="100" y="${yFuss - 9}" width="10" height="10" rx="2" fill="${FARBEN.leer}" stroke="${FARBEN.rand}"/>
  <text x="116" y="${yFuss}" class="klein leise">übriger Code</text>
  <text x="${b - 20}" y="${yFuss}" class="klein leise" text-anchor="end">keine Zeilenabdeckung – siehe README</text>`;
  const h = yFuss + 22;
  const gesamtTest = zahlen.reduce((s, z) => s + z.testZeilen, 0);
  const gesamtAlles = gesamtTest + zahlen.reduce((s, z) => s + z.codeZeilen, 0);
  const beschr = zahlen.map((z) => `${z.name}: ${Math.round(prozent(z.testZeilen, z.testZeilen + z.codeZeilen))} Prozent`).join("; ");
  return rahmen(
    b,
    h,
    "Testanteil am Code",
    `${Math.round(prozent(gesamtTest, gesamtAlles))} % aller Codezeilen sind Testcode (ohne Leerzeilen)`,
    `Anteil Testcode je Bereich. ${beschr}. Das ist keine Zeilenabdeckung.`,
    inhalt,
  );
}

// ---------------------------------------------------------------------------
// Widget 3: Commit-Heatmap
// ---------------------------------------------------------------------------

const tagText = (d: Date): string => d.toISOString().slice(0, 10);

function commits(): string {
  const WOCHEN = 53;
  const ZELLE = 11;
  const ABSTAND = 3;
  const links = 52;
  const oben = 82;
  const b = links + WOCHEN * (ZELLE + ABSTAND) + 14;

  // Das Raster endet in der Woche des letzten Commits (Wochenanfang = Montag), alles in UTC.
  const ende = new Date(`${heute}T00:00:00Z`);
  const wochentagEnde = (ende.getUTCDay() + 6) % 7; // Mo = 0
  const letzterMontag = new Date(ende.getTime() - wochentagEnde * 86400000);
  const ersterMontag = new Date(letzterMontag.getTime() - (WOCHEN - 1) * 7 * 86400000);

  const werte: number[] = [];
  for (let w = 0; w < WOCHEN; w++)
    for (let t = 0; t < 7; t++) {
      const tag = new Date(ersterMontag.getTime() + (w * 7 + t) * 86400000);
      werte.push(tag > ende ? -1 : (proTag.get(tagText(tag)) ?? 0)); // -1 = liegt in der Zukunft
    }
  const maxWert = Math.max(...werte, 1);
  // Fünf Stufen; die Grenzen richten sich nach dem fleißigsten Tag.
  const stufe = (n: number): number => (n <= 0 ? 0 : Math.min(4, Math.ceil((n / maxWert) * 4)));
  const STUFEN = [FARBEN.leer, "#1f6b45", "#2f9a62", "#45c47c", "#8cf0b2"];

  let zellen = "";
  werte.forEach((n, i) => {
    if (n < 0) return;
    const w = Math.floor(i / 7);
    const t = i % 7;
    const x = links + w * (ZELLE + ABSTAND);
    const y = oben + t * (ZELLE + ABSTAND);
    const tag = tagText(new Date(ersterMontag.getTime() + i * 86400000));
    // Die Wellen-Verzögerung lässt das Raster von links nach rechts „aufwachen“.
    zellen += `  <rect class="zelle" style="animation-delay:${(w * 0.015).toFixed(2)}s" x="${x}" y="${y}" width="${ZELLE}" height="${ZELLE}" rx="2" fill="${STUFEN[stufe(n)]}"><title>${tag}: ${n} ${n === 1 ? "Commit" : "Commits"}</title></rect>\n`;
  });

  // Monatsbeschriftung über der ersten Woche, in der ein neuer Monat beginnt.
  const MONATE = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
  let monate = "";
  let letzterMonat = -1;
  for (let w = 0; w < WOCHEN; w++) {
    const m = new Date(ersterMontag.getTime() + w * 7 * 86400000).getUTCMonth();
    if (m !== letzterMonat) {
      // Zu dicht am rechten Rand würde das Wort abgeschnitten.
      if (w < WOCHEN - 2) monate += `  <text x="${links + w * (ZELLE + ABSTAND)}" y="${oben - 8}" class="klein leise">${MONATE[m]}</text>\n`;
      letzterMonat = m;
    }
  }
  const tageName = [
    [0, "Mo"],
    [2, "Mi"],
    [4, "Fr"],
  ] as const;
  const tageSpalte = tageName
    .map(([t, n]) => `  <text x="${links - 8}" y="${oben + t * (ZELLE + ABSTAND) + 10}" class="klein leise" text-anchor="end">${n}</text>`)
    .join("\n");

  // Kennzahlen
  const gesamt = commitTage.length;
  const aktiveTage = proTag.size;
  const besterTag = [...proTag.entries()].sort((a, c) => c[1] - a[1] || (a[0] < c[0] ? -1 : 1))[0];
  const yUnten = oben + 7 * (ZELLE + ABSTAND) + 16;
  const legendeX = b - 20 - 5 * (ZELLE + ABSTAND) - 60;
  const legende =
    `  <text x="${legendeX}" y="${yUnten + 9}" class="klein leise" text-anchor="end">weniger</text>\n` +
    STUFEN.map((f, i) => `  <rect x="${legendeX + 8 + i * (ZELLE + ABSTAND)}" y="${yUnten}" width="${ZELLE}" height="${ZELLE}" rx="2" fill="${f}"/>`).join("\n") +
    `\n  <text x="${legendeX + 8 + 5 * (ZELLE + ABSTAND) + 4}" y="${yUnten + 9}" class="klein leise">mehr</text>`;
  const kennzahlen = `  <text x="20" y="${yUnten + 9}" class="klein leise">${zahl(gesamt)} Commits an ${aktiveTage} ${aktiveTage === 1 ? "Tag" : "Tagen"}${
    besterTag ? ` · aktivster Tag: ${besterTag[0].split("-").reverse().join(".")} (${besterTag[1]})` : ""
  }</text>`;
  const h = yUnten + 30;
  return rahmen(
    b,
    h,
    "Commit-Heatmap",
    `Eine Zelle = ein Tag, die letzten ${WOCHEN} Wochen bis ${heute.split("-").reverse().join(".")} – je heller, desto mehr Commits`,
    `Commit-Aktivität: ${gesamt} Commits an ${aktiveTage} Tagen, aktivster Tag ${besterTag?.[0] ?? "keiner"}.`,
    `${monate}${tageSpalte}\n${zellen}${legende}\n${kennzahlen}`,
  );
}

// ---------------------------------------------------------------------------
// Widget 4: Fortschritt der Roadmap und Releases
// ---------------------------------------------------------------------------

function fortschritt(): string {
  const b = 600;
  const p = prozent(roadmapErledigt, roadmapGesamt);
  const balkenB = b - 40;
  // Segmente statt eines Balkens: je Schritt der Roadmap ein Kästchen (erledigt = grün).
  const lueckeS = 4;
  const segB = (balkenB - (roadmapGesamt - 1) * lueckeS) / Math.max(roadmapGesamt, 1);
  let segmente = "";
  for (let i = 0; i < roadmapGesamt; i++) {
    const fertig = i < roadmapErledigt;
    segmente += `  <rect class="${fertig ? "zelle" : ""}" style="animation-delay:${(i * 0.06).toFixed(2)}s" x="${(20 + i * (segB + lueckeS)).toFixed(1)}" y="92" width="${segB.toFixed(1)}" height="18" rx="4" fill="${fertig ? FARBEN.akzent : FARBEN.leer}"/>\n`;
  }
  const releaseChips = versionen.length
    ? versionen.map((v, i) => `<tspan dx="${i === 0 ? 0 : 12}">${esc(v)}</tspan>`).join("")
    : "";
  const inhalt = `  <text x="${b - 20}" y="44" class="gross" text-anchor="end">${Math.round(p)} %</text>
  <text x="${b - 20}" y="62" class="klein leise" text-anchor="end">der Roadmap-Schritte erledigt</text>
  <text x="20" y="84" class="klein">${roadmapErledigt} von ${roadmapGesamt} Schritten (Issues) · ${phasenErledigt} Phasen abgeschlossen</text>
${segmente}  <text x="20" y="144" class="klein leise">Letzte Version</text>
  <text x="20" y="166" class="wert" style="font-size:16px" >${versionen.length ? esc(versionen[versionen.length - 1]) : "noch keine"}</text>
  <text x="170" y="144" class="klein leise">Alle Versionen</text>
  <text x="170" y="166" class="wert">${releaseChips || "–"}</text>
  <text x="${b - 20}" y="166" class="klein leise" text-anchor="end">Stand: ${heute.split("-").reverse().join(".")}</text>`;
  return rahmen(
    b,
    190,
    "Roadmap und Releases",
    "Gezählt aus den GitHub-Meilensteinen und docs/releases/",
    `${roadmapErledigt} von ${roadmapGesamt} Roadmap-Schritten erledigt, ${phasenErledigt} Phasen abgeschlossen. Versionen: ${versionen.join(", ") || "keine"}.`,
    inhalt,
  );
}

// ---------------------------------------------------------------------------
// Schreiben (oder nur prüfen)
// ---------------------------------------------------------------------------

const ergebnis: Record<string, string> = {
  "teststand.svg": teststand(),
  "testanteil.svg": testanteil(),
  "commits.svg": commits(),
  ...(roadmapVerfuegbar ? { "fortschritt.svg": fortschritt() } : {}),
};

const nurPruefen = process.argv.includes("--pruefen");
let veraltet = 0;
if (!nurPruefen) mkdirSync(ausgabe, { recursive: true });
for (const [name, inhalt] of Object.entries(ergebnis)) {
  const pfad = resolve(ausgabe, name);
  const alt = existsSync(pfad) ? readFileSync(pfad, "utf8") : null;
  if (alt === inhalt) continue;
  veraltet++;
  if (nurPruefen) console.log(`veraltet: docs/widgets/${name}`);
  else {
    writeFileSync(pfad, inhalt);
    console.log(`geschrieben: docs/widgets/${name}`);
  }
}
if (nurPruefen && veraltet > 0) process.exit(1);
if (veraltet === 0) console.log("alles aktuell");
