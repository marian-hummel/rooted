// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Guards the Kanban and release automation (.github/scripts/kanban.sh, kanban.yml, release.yml).
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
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

test("release-check titles releases “Version X.Y.Z” for two- and three-part milestones (#164)", () => {
  // A fake `gh` in front of PATH: lists two finished milestones and records `release create`.
  const dir = mkdtempSync(join(tmpdir(), "kanban-"));
  const log = join(dir, "calls.log");
  const milestones = JSON.stringify([
    { number: 1, title: "0.2", open_issues: 0, closed_issues: 3, description: "" },
    { number: 2, title: "1.0.1", open_issues: 0, closed_issues: 1, description: "" },
  ]);
  writeFileSync(join(dir, "milestones.json"), milestones);
  writeFileSync(
    join(dir, "gh"),
    `#!/usr/bin/env bash
case "$1 $2" in
  "api --paginate") cat "${dir}/milestones.json" ;;
  "release view") exit 1 ;;
  "release create") shift 2; printf '%s\\n' "$@" >> "${log}" ;;
  *) ;;
esac
`,
  );
  chmodSync(join(dir, "gh"), 0o755);
  try {
    execFileSync("bash", [resolve(root, ".github/scripts/kanban.sh"), "release-check"], {
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_REPOSITORY: "owner/repo" },
      stdio: "pipe",
    });
    const args = readFileSync(log, "utf8").split("\n");
    const titles = args.flatMap((a, i) => (a === "--title" ? [args[i + 1]] : []));
    assert.deepEqual(titles, ["Version 0.2.0", "Version 1.0.1"]);
    assert.ok(args.includes("v0.2.0") && args.includes("v1.0.1"), "tags stay vX.Y.Z");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
