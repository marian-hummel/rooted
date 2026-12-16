// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft die GitHub-Workflows auf die Regeln, die den Zweigschutz tragen:
// Die Sammelprüfung „Freigabe“ muss alle Prüf-Jobs abdecken, und das KI-Review
// darf keinen beweglichen Verweis und kein Klartext-Geheimnis enthalten.
//   bun test scripts/tests/

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const lies = (d: string) => readFileSync(resolve(wurzel, d), "utf8");

// Namen der Jobs auf der obersten Ebene unter „jobs:“ (zwei Leerzeichen Einrückung).
function jobNamen(text: string): string[] {
  const ab = text.split(/^jobs:\s*$/m)[1] ?? "";
  return [...ab.matchAll(/^ {2}([a-z0-9_-]+):\s*$/gm)].map((m) => m[1]);
}

test("Sammelprüfung „freigabe“ wartet auf alle anderen Jobs in pruefen.yml", () => {
  const text = lies(".github/workflows/pruefen.yml");
  const jobs = jobNamen(text);
  assert.ok(jobs.includes("freigabe"), "Job „freigabe“ fehlt");
  const needs = text.match(/freigabe:[\s\S]*?needs:\s*\[([^\]]*)\]/)?.[1] ?? "";
  const genannt = needs.split(",").map((s) => s.trim()).filter(Boolean);
  for (const j of jobs.filter((x) => x !== "freigabe")) {
    assert.ok(genannt.includes(j), `„freigabe“ muss auf Job „${j}“ warten (needs ergänzen)`);
  }
  assert.match(text, /freigabe:[\s\S]*?if:\s*always\(\)/, "„freigabe“ braucht if: always(), sonst gilt ein Fehler als übersprungen");
});

test("KI-Review: feste Version, Schlüssel nur als Secret, nur eigene PRs", () => {
  const text = lies(".github/workflows/review.yml");
  for (const m of text.matchAll(/uses:\s*([^\s#]+)/g)) {
    const [, ref] = m[1].split("@");
    if (m[1].startsWith("actions/")) continue; // offizielle GitHub-Aktionen mit Hauptversion sind in pruefen.yml üblich
    assert.match(ref ?? "", /^[0-9a-f]{40}$/, `Aktion ${m[1]} muss auf einen Commit festgelegt sein`);
  }
  assert.match(text, /secrets\.ANTHROPIC_API_KEY/);
  assert.ok(!/sk-ant-[A-Za-z0-9_-]{10,}/.test(text), "Schlüssel im Klartext");
  assert.match(text, /head\.repo\.full_name == github\.repository/, "Forks dürfen den Schlüssel nie sehen");
  assert.ok(!/pull_request_target/.test(text), "pull_request_target gibt fremdem Code Zugriff auf Secrets");
});

test("Auto-Merge: nur eigene claude/*-Zweige, kein Auschecken von Fremdcode", () => {
  const text = lies(".github/workflows/auto-merge.yml");
  assert.match(text, /head_repository\.full_name == github\.repository/, "Forks dürfen nie zusammengeführt werden");
  assert.match(text, /startsWith\(github\.event\.workflow_run\.head_branch, 'claude\/'\)/);
  assert.ok(!/actions\/checkout/.test(text), "Auto-Merge darf keinen PR-Code auschecken");
  assert.ok(!/pull_request_target/.test(text));
  assert.match(text, /workflow_run\.conclusion == 'success'/);
});

test("Bun wird ohne Node.js/npm installiert, Version fest (Issue #112)", () => {
  for (const datei of ["pruefen.yml", "live-pruefen.yml", "widgets.yml"]) {
    const text = lies(`.github/workflows/${datei}`);
    assert.ok(!/\bnpm\s+(install|i|ci)\b/.test(text), `${datei}: Bun darf nicht über npm installiert werden`);
    assert.match(text, /uses:\s*oven-sh\/setup-bun@v2/, `${datei}: Bun kommt über oven-sh/setup-bun`);
    assert.match(text, /bun-version:\s*1\.4\.4/, `${datei}: Bun-Version muss fest sein`);
  }
});
