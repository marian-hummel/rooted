// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Guards the Kanban and release automation (.github/scripts/kanban.sh, kanban.yml, release.yml).
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (f: string) => readFileSync(resolve(root, f), "utf8");

test("the script is valid bash", () => {
  execFileSync("bash", ["-n", resolve(root, ".github/scripts/kanban.sh")]); // throws on a syntax error
});

test("every stage of the board has a label in the script", () => {
  const script = read(".github/scripts/kanban.sh");
  for (const stage of ["backlog", "triage", "design", "ready", "in progress", "in review", "blocked", "done"]) {
    assert.ok(script.includes(`status: ${stage}`), stage);
  }
});

test("workflows use no third-party actions and never put issue text into commands", () => {
  for (const f of [".github/workflows/kanban.yml", ".github/workflows/release.yml"]) {
    const text = read(f);
    for (const m of text.matchAll(/uses:\s*(\S+)/g)) assert.ok(m[1].startsWith("actions/"), `${f}: ${m[1]}`);
    assert.doesNotMatch(text, /run:[^\n]*\$\{\{\s*github\.event\.(issue|pull_request)\.(title|body)/);
  }
});

test("design first: approval label releases the issue, early pull requests are flagged", () => {
  const script = read(".github/scripts/kanban.sh");
  assert.ok(script.includes("design: approved") && script.includes("design: not needed"));
  assert.ok(script.includes("issue-labeled) on_issue_labeled"));
  assert.match(read(".github/workflows/kanban.yml"), /types: \[opened, reopened, closed, labeled\]/);
});

test("only version-like milestone titles produce releases", () => {
  assert.ok(read(".github/scripts/kanban.sh").includes("^[0-9]+\\.[0-9]+(\\.[0-9]+)?$"));
});
