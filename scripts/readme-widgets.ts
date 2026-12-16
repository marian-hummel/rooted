// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Creates the README "widgets" as SVG pictures in docs/widgets/:
//   test-status.svg – number of tests per area and number of automatic check steps
//   test-share.svg  – share of test code in the code per area (NOT line coverage, see below)
//   commits.svg     – commit heatmap of the last 53 weeks (from the Git history)
//   progress.svg    – roadmap progress (from the GitHub milestones) and releases
//
// Why SVG files in the project and not a service like shields.io? GitHub runs no JavaScript in
// the README, and rooted loads nothing from other servers (CLAUDE.md). So the pictures are made
// here, from the project itself, and are checked in. The "movement" (bars grow, cells fade in)
// is plain CSS inside the SVG and also works in the README.
//
// Run (no extra library, with Bun):
//   bun scripts/readme-widgets.ts          writes docs/widgets/*.svg
//   bun scripts/readme-widgets.ts --check  writes nothing, only reports if something is out of date
//
// The result depends only on the repository (not on the clock): "today" is the date of the
// last commit. Runs regularly in .github/workflows/widgets.yml.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputFolder = resolve(root, "docs/widgets");

// ---------------------------------------------------------------------------
// Collect the raw data
// ---------------------------------------------------------------------------

const GIT_OUTPUT_LIMIT_BYTES = 64 * 1024 * 1024;
const git = (...args: string[]): string => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: GIT_OUTPUT_LIMIT_BYTES });
const read = (path: string): string => readFileSync(resolve(root, path), "utf8");
const files = git("ls-files").split("\n").filter(Boolean).filter((f) => existsSync(resolve(root, f)));

/** One area of the project: which files count as code, which as tests? */
type Area = {
  name: string;
  /** How is a test recognized? */
  language: "rust" | "ts";
  /** Files (path) of this area */
  contains: (path: string) => boolean;
  /** Is the whole file test code? */
  isTestFile: (path: string) => boolean;
};

const AREAS: Area[] = [
  { name: "Rust core", language: "rust", contains: (p) => /^core\/.*\.rs$/.test(p), isTestFile: (p) => p.startsWith("core/tests/") },
  { name: "Functions", language: "rust", contains: (p) => /^functions\/.*\.rs$/.test(p), isTestFile: (p) => p.includes("/tests/") },
  { name: "Core in browser", language: "rust", contains: (p) => /^core-wasm\/.*\.rs$/.test(p), isTestFile: (p) => p.includes("/tests/") },
  {
    name: "App",
    language: "ts",
    // The link to the core that the tool generates does not count as our own code.
    contains: (p) => /^app\/(src|tests)\/.*\.tsx?$/.test(p) && !p.startsWith("app/src/lib/core-wasm/"),
    isTestFile: (p) => p.startsWith("app/tests/"),
  },
  {
    name: "Scripts, schema, rules",
    language: "ts",
    contains: (p) => /^(scripts|appwrite)\/.*\.ts$/.test(p),
    isTestFile: (p) => p.includes("/tests/") || /\.test\.ts$/.test(p),
  },
];

type Counts = { name: string; tests: number; testLines: number; codeLines: number };

/** Count lines that are not empty – empty lines say nothing about the size. */
const countLines = (text: string): number => text.split("\n").filter((l) => l.trim() !== "").length;

function countArea(area: Area): Counts {
  let tests = 0;
  let testLines = 0;
  let codeLines = 0;
  for (const f of files.filter(area.contains)) {
    const text = read(f);
    if (area.language === "rust") {
      tests += (text.match(/^\s*#\[test\]/gm) ?? []).length;
      if (area.isTestFile(f)) {
        testLines += countLines(text);
      } else {
        // Rust rule: tests inside a source file are in the `#[cfg(test)]` block at the end of the file.
        const i = text.search(/^#\[cfg\(test\)\]/m);
        if (i >= 0) {
          testLines += countLines(text.slice(i));
          codeLines += countLines(text.slice(0, i));
        } else {
          codeLines += countLines(text);
        }
      }
    } else {
      // Bun tests: test("…") or it("…") at the start of a line (also indented inside describe).
      tests += (text.match(/^\s*(test|it)\(/gm) ?? []).length;
      if (area.isTestFile(f)) testLines += countLines(text);
      else codeLines += countLines(text);
    }
  }
  return { name: area.name, tests, testLines, codeLines };
}

const counts = AREAS.map(countArea);
const totalTests = counts.reduce((s, c) => s + c.tests, 0);

/** Automatic check steps: the "- name:" lines of the check workflow file. */
const checkSteps = (read(".github/workflows/check.yml").match(/^\s+- name:/gm) ?? []).length;

// --- Commits ---------------------------------------------------------------
// One day per commit (author date, as YYYY-MM-DD). The order of the output does not matter.
const commitDays = git("log", "--format=%ad", "--date=short").split("\n").filter(Boolean);
const commitsPerDay = new Map<string, number>();
for (const d of commitDays) commitsPerDay.set(d, (commitsPerDay.get(d) ?? 0) + 1);
const today = commitDays.slice().sort().at(-1) ?? "1970-01-01"; // date of the last commit

// --- Roadmap ---------------------------------------------------------------
// The roadmap lives on GitHub (issues, milestones, project board), not in the project.
// Counted are the issues with a milestone; a phase counts as finished when its milestone has
// issues and none of them is open. Without access to GitHub (no `gh`, no network) the roadmap
// picture stays as it is; the other pictures are still created.
let roadmapTotal = 0;
let roadmapDone = 0;
let phasesDone = 0;
let roadmapAvailable = false;
try {
  const remote = git("remote", "get-url", "origin").trim();
  const repository = /github\.com[:/]([^/]+\/[^/.\s]+)/.exec(remote)?.[1];
  if (!repository) throw new Error("no GitHub repository");
  const pages = JSON.parse(
    execFileSync("gh", ["api", "--paginate", "--slurp", `repos/${repository}/milestones?state=all&per_page=100`], { encoding: "utf8" }),
  ) as { open_issues: number; closed_issues: number }[][];
  for (const milestone of pages.flat()) {
    roadmapTotal += milestone.open_issues + milestone.closed_issues;
    roadmapDone += milestone.closed_issues;
    if (milestone.closed_issues > 0 && milestone.open_issues === 0) phasesDone++;
  }
  roadmapAvailable = roadmapTotal > 0;
} catch {
  console.log("Note: GitHub not reachable, progress.svg stays as it is.");
}

// --- Releases ---------------------------------------------------------------
// Release texts are in docs/releases/vX.Y.Z.md (see CHANGELOG).
const releasesFolder = resolve(root, "docs/releases");
const versions = (existsSync(releasesFolder) ? readdirSync(releasesFolder) : [])
  .map((n) => /^v(\d+)\.(\d+)\.(\d+)\.md$/.exec(n))
  .filter((m): m is RegExpExecArray => m !== null)
  .sort((a, b) => Number(a[1]) - Number(b[1]) || Number(a[2]) - Number(b[2]) || Number(a[3]) - Number(b[3]))
  .map((m) => `v${m[1]}.${m[2]}.${m[3]}`);

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

const COLORS = {
  card: "#10241b", // dark forest green: easy to read on light and dark GitHub backgrounds
  border: "#2c4a3b",
  text: "#e8f3ec",
  quiet: "#9ab8a8",
  accent: "#5fd38d",
  accent2: "#f2c75c",
  empty: "#1d3a2c",
};
// Contrast of text on card: #e8f3ec on #10241b ≈ 13:1, #9ab8a8 on #10241b ≈ 7:1 (both above WCAG AA).

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const MS_PER_DAY = 86400000;
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const escapeXml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const formatNumber = (n: number): string => n.toLocaleString("en-US");
const percent = (part: number, whole: number): number => (whole === 0 ? 0 : (part / whole) * 100);
/** "2026-12-15" → "15 Dec 2026" (the date style of the docs). */
const formatDate = (isoDay: string): string => {
  const [y, m, d] = isoDay.split("-").map(Number);
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
};

/** Frame of a widget: card, title, subtitle, shared CSS (animations). */
function frame(width: number, height: number, title: string, subtitle: string, description: string, content: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t d">
  <title id="t">${escapeXml(title)}</title>
  <desc id="d">${escapeXml(description)}</desc>
  <style>
    text { font-family: ${FONT}; fill: ${COLORS.text}; }
    .quiet { fill: ${COLORS.quiet}; }
    .title { font-size: 17px; font-weight: 700; }
    .subtitle { font-size: 12px; }
    .big { font-size: 34px; font-weight: 800; fill: ${COLORS.accent}; }
    .small { font-size: 12px; }
    .value { font-size: 12px; font-weight: 700; }
    .bar { transform-box: fill-box; transform-origin: left center; animation: grow 1.1s cubic-bezier(.2,.8,.2,1) both; }
    .cell { animation: fade-in .5s ease-out both; }
    .pulse { animation: pulse 2.4s ease-in-out infinite; }
    @keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
    /* Who turned off motion gets the finished picture at once. */
    @media (prefers-reduced-motion: reduce) { .bar, .cell, .pulse { animation: none; } }
  </style>
  <rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="12" fill="${COLORS.card}" stroke="${COLORS.border}"/>
  <text x="20" y="30" class="title">${escapeXml(title)}</text>
  <text x="20" y="48" class="subtitle quiet">${escapeXml(subtitle)}</text>
${content}
</svg>
`;
}

// Layout of the two bar widgets (one row per area).
const CARD_WIDTH = 600;
const ROW_HEIGHT = 30;
const FIRST_ROW_Y = 84;
const BAR_X = 170;
const BAR_WIDTH = 330;

// ---------------------------------------------------------------------------
// Widget 1: test status
// ---------------------------------------------------------------------------

function testStatus(): string {
  const maxTests = Math.max(...counts.map((c) => c.tests), 1);
  let content = `  <text x="${CARD_WIDTH - 20}" y="44" class="big" text-anchor="end">${formatNumber(totalTests)}</text>
  <text x="${CARD_WIDTH - 20}" y="62" class="small quiet" text-anchor="end">tests in total</text>\n`;
  counts.forEach((c, i) => {
    const y = FIRST_ROW_Y + i * ROW_HEIGHT;
    const w = Math.max(3, (c.tests / maxTests) * BAR_WIDTH);
    content += `  <text x="20" y="${y + 13}" class="small">${escapeXml(c.name)}</text>
  <rect x="${BAR_X}" y="${y}" width="${BAR_WIDTH}" height="16" rx="4" fill="${COLORS.empty}"/>
  <rect class="bar" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="${BAR_X}" y="${y}" width="${w.toFixed(1)}" height="16" rx="4" fill="${COLORS.accent}"/>
  <text x="${BAR_X + BAR_WIDTH + 12}" y="${y + 13}" class="value">${formatNumber(c.tests)}</text>\n`;
  });
  const footerY = FIRST_ROW_Y + counts.length * ROW_HEIGHT + 10;
  content += `  <circle class="pulse" cx="26" cy="${footerY - 4}" r="4" fill="${COLORS.accent}"/>
  <text x="38" y="${footerY}" class="small quiet">${checkSteps} automatic check steps on every push (tests, clippy, format, types, build)</text>`;
  const height = footerY + 22;
  const details = counts.map((c) => `${c.name}: ${c.tests}`).join("; ");
  return frame(CARD_WIDTH, height, "Test status", "Number of test functions in the source code – counted, not run", `${totalTests} tests. ${details}.`, content);
}

// ---------------------------------------------------------------------------
// Widget 2: test share (on purpose NOT "test coverage")
// ---------------------------------------------------------------------------
// Real line coverage (which lines of code a test really runs) needs an extra tool
// (for example cargo-llvm-cov). That would be a new dependency and waits for approval.
// Until then this widget honestly shows only how much test code there is next to the code.

function testShare(): string {
  let content = "";
  counts.forEach((c, i) => {
    const total = c.testLines + c.codeLines;
    const share = percent(c.testLines, total);
    const y = FIRST_ROW_Y + i * ROW_HEIGHT;
    const testWidth = (c.testLines / Math.max(total, 1)) * BAR_WIDTH;
    content += `  <text x="20" y="${y + 13}" class="small">${escapeXml(c.name)}</text>
  <rect x="${BAR_X}" y="${y}" width="${BAR_WIDTH}" height="16" rx="4" fill="${COLORS.empty}"/>
  <rect class="bar" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="${BAR_X}" y="${y}" width="${testWidth.toFixed(1)}" height="16" rx="4" fill="${COLORS.accent2}"/>
  <text x="${BAR_X + BAR_WIDTH + 12}" y="${y + 13}" class="value">${Math.round(share)} %</text>\n`;
  });
  const footerY = FIRST_ROW_Y + counts.length * ROW_HEIGHT + 10;
  content += `  <rect x="20" y="${footerY - 9}" width="10" height="10" rx="2" fill="${COLORS.accent2}"/>
  <text x="36" y="${footerY}" class="small quiet">test code</text>
  <rect x="100" y="${footerY - 9}" width="10" height="10" rx="2" fill="${COLORS.empty}" stroke="${COLORS.border}"/>
  <text x="116" y="${footerY}" class="small quiet">other code</text>
  <text x="${CARD_WIDTH - 20}" y="${footerY}" class="small quiet" text-anchor="end">not line coverage – see README</text>`;
  const height = footerY + 22;
  const allTestLines = counts.reduce((s, c) => s + c.testLines, 0);
  const allLines = allTestLines + counts.reduce((s, c) => s + c.codeLines, 0);
  const details = counts.map((c) => `${c.name}: ${Math.round(percent(c.testLines, c.testLines + c.codeLines))} percent`).join("; ");
  return frame(
    CARD_WIDTH,
    height,
    "Share of test code",
    `${Math.round(percent(allTestLines, allLines))} % of all code lines are test code (without empty lines)`,
    `Share of test code per area. ${details}. This is not line coverage.`,
    content,
  );
}

// ---------------------------------------------------------------------------
// Widget 3: commit heatmap
// ---------------------------------------------------------------------------

const dayText = (d: Date): string => d.toISOString().slice(0, 10);

function commitHeatmap(): string {
  const WEEKS = 53;
  const CELL = 11;
  const GAP = 3;
  const left = 52;
  const top = 82;
  const width = left + WEEKS * (CELL + GAP) + 14;

  // The grid ends in the week of the last commit (week starts on Monday), all in UTC.
  const end = new Date(`${today}T00:00:00Z`);
  const endWeekday = (end.getUTCDay() + 6) % 7; // Monday = 0
  const lastMonday = new Date(end.getTime() - endWeekday * MS_PER_DAY);
  const firstMonday = new Date(lastMonday.getTime() - (WEEKS - 1) * 7 * MS_PER_DAY);

  const values: number[] = [];
  for (let w = 0; w < WEEKS; w++)
    for (let d = 0; d < 7; d++) {
      const day = new Date(firstMonday.getTime() + (w * 7 + d) * MS_PER_DAY);
      values.push(day > end ? -1 : (commitsPerDay.get(dayText(day)) ?? 0)); // -1 = in the future
    }
  const maxValue = Math.max(...values, 1);
  // Five levels; the limits follow the busiest day.
  const level = (n: number): number => (n <= 0 ? 0 : Math.min(4, Math.ceil((n / maxValue) * 4)));
  const LEVEL_COLORS = [COLORS.empty, "#1f6b45", "#2f9a62", "#45c47c", "#8cf0b2"];

  let cells = "";
  values.forEach((n, i) => {
    if (n < 0) return;
    const w = Math.floor(i / 7);
    const d = i % 7;
    const x = left + w * (CELL + GAP);
    const y = top + d * (CELL + GAP);
    const day = dayText(new Date(firstMonday.getTime() + i * MS_PER_DAY));
    // The wave delay lets the grid "wake up" from left to right.
    cells += `  <rect class="cell" style="animation-delay:${(w * 0.015).toFixed(2)}s" x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="2" fill="${LEVEL_COLORS[level(n)]}"><title>${day}: ${n} ${n === 1 ? "commit" : "commits"}</title></rect>\n`;
  });

  // Month label above the first week in which a new month starts.
  let months = "";
  let lastMonth = -1;
  for (let w = 0; w < WEEKS; w++) {
    const m = new Date(firstMonday.getTime() + w * 7 * MS_PER_DAY).getUTCMonth();
    if (m !== lastMonth) {
      // Too close to the right edge the word would be cut off.
      if (w < WEEKS - 2) months += `  <text x="${left + w * (CELL + GAP)}" y="${top - 8}" class="small quiet">${MONTH_NAMES[m]}</text>\n`;
      lastMonth = m;
    }
  }
  const dayLabels = [
    [0, "Mon"],
    [2, "Wed"],
    [4, "Fri"],
  ] as const;
  const dayColumn = dayLabels
    .map(([d, n]) => `  <text x="${left - 8}" y="${top + d * (CELL + GAP) + 10}" class="small quiet" text-anchor="end">${n}</text>`)
    .join("\n");

  // Key figures
  const total = commitDays.length;
  const activeDays = commitsPerDay.size;
  const busiestDay = [...commitsPerDay.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  const bottomY = top + 7 * (CELL + GAP) + 16;
  const legendX = width - 20 - 5 * (CELL + GAP) - 60;
  const legend =
    `  <text x="${legendX}" y="${bottomY + 9}" class="small quiet" text-anchor="end">less</text>\n` +
    LEVEL_COLORS.map((c, i) => `  <rect x="${legendX + 8 + i * (CELL + GAP)}" y="${bottomY}" width="${CELL}" height="${CELL}" rx="2" fill="${c}"/>`).join("\n") +
    `\n  <text x="${legendX + 8 + 5 * (CELL + GAP) + 4}" y="${bottomY + 9}" class="small quiet">more</text>`;
  const figures = `  <text x="20" y="${bottomY + 9}" class="small quiet">${formatNumber(total)} commits on ${activeDays} ${activeDays === 1 ? "day" : "days"}${
    busiestDay ? ` · busiest day: ${formatDate(busiestDay[0])} (${busiestDay[1]})` : ""
  }</text>`;
  const height = bottomY + 30;
  return frame(
    width,
    height,
    "Commit heatmap",
    `One cell = one day, the last ${WEEKS} weeks up to ${formatDate(today)} – the lighter, the more commits`,
    `Commit activity: ${total} commits on ${activeDays} days, busiest day ${busiestDay?.[0] ?? "none"}.`,
    `${months}${dayColumn}\n${cells}${legend}\n${figures}`,
  );
}

// ---------------------------------------------------------------------------
// Widget 4: progress of the roadmap and releases
// ---------------------------------------------------------------------------

function progress(): string {
  const p = percent(roadmapDone, roadmapTotal);
  const barWidth = CARD_WIDTH - 40;
  // Segments instead of one bar: one box per roadmap step (done = green).
  const segmentGap = 4;
  const segmentWidth = (barWidth - (roadmapTotal - 1) * segmentGap) / Math.max(roadmapTotal, 1);
  let segments = "";
  for (let i = 0; i < roadmapTotal; i++) {
    const done = i < roadmapDone;
    segments += `  <rect class="${done ? "cell" : ""}" style="animation-delay:${(i * 0.06).toFixed(2)}s" x="${(20 + i * (segmentWidth + segmentGap)).toFixed(1)}" y="92" width="${segmentWidth.toFixed(1)}" height="18" rx="4" fill="${done ? COLORS.accent : COLORS.empty}"/>\n`;
  }
  const releaseChips = versions.map((v, i) => `<tspan dx="${i === 0 ? 0 : 12}">${escapeXml(v)}</tspan>`).join("");
  const content = `  <text x="${CARD_WIDTH - 20}" y="44" class="big" text-anchor="end">${Math.round(p)} %</text>
  <text x="${CARD_WIDTH - 20}" y="62" class="small quiet" text-anchor="end">of the roadmap steps done</text>
  <text x="20" y="84" class="small">${roadmapDone} of ${roadmapTotal} steps (issues) · ${phasesDone} phases finished</text>
${segments}  <text x="20" y="144" class="small quiet">Latest version</text>
  <text x="20" y="166" class="value" style="font-size:16px" >${versions.length ? escapeXml(versions[versions.length - 1]) : "none yet"}</text>
  <text x="170" y="144" class="small quiet">All versions</text>
  <text x="170" y="166" class="value">${releaseChips || "–"}</text>
  <text x="${CARD_WIDTH - 20}" y="166" class="small quiet" text-anchor="end">As of: ${formatDate(today)}</text>`;
  return frame(
    CARD_WIDTH,
    190,
    "Roadmap and releases",
    "Counted from the GitHub milestones and docs/releases/",
    `${roadmapDone} of ${roadmapTotal} roadmap steps done, ${phasesDone} phases finished. Versions: ${versions.join(", ") || "none"}.`,
    content,
  );
}

// ---------------------------------------------------------------------------
// Write (or only check)
// ---------------------------------------------------------------------------

const result: Record<string, string> = {
  "test-status.svg": testStatus(),
  "test-share.svg": testShare(),
  "commits.svg": commitHeatmap(),
};
const checkOnly = process.argv.includes("--check");
// The milestones change whenever an issue is closed, so `--check` does not compare this picture.
if (roadmapAvailable && !checkOnly) result["progress.svg"] = progress();

let outdated = 0;
if (!checkOnly) mkdirSync(outputFolder, { recursive: true });
for (const [name, content] of Object.entries(result)) {
  const path = resolve(outputFolder, name);
  const old = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (old === content) continue;
  outdated++;
  if (checkOnly) console.log(`out of date: docs/widgets/${name}`);
  else {
    writeFileSync(path, content);
    console.log(`written: docs/widgets/${name}`);
  }
}
if (checkOnly && outdated > 0) process.exit(1);
if (outdated === 0) console.log("everything up to date");
