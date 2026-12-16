// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks the GitHub workflows for the rules that the branch protection relies on:
// the summary check "approval" must cover all check jobs, and the AI review
// must not contain a moving reference or a secret in plain text.
//   bun test scripts/tests/

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

// Names of the top-level jobs under "jobs:" (indented by two spaces).
function jobNames(text: string): string[] {
  const jobsPart = text.split(/^jobs:\s*$/m)[1] ?? "";
  return [...jobsPart.matchAll(/^ {2}([a-z0-9_-]+):\s*$/gm)].map((m) => m[1]);
}

test("summary check \"approval\" waits for all other jobs in check.yml", () => {
  const text = read(".github/workflows/check.yml");
  const jobs = jobNames(text);
  assert.ok(jobs.includes("approval"), "job \"approval\" is missing");
  const needs = text.match(/approval:[\s\S]*?needs:\s*\[([^\]]*)\]/)?.[1] ?? "";
  const listed = needs.split(",").map((s) => s.trim()).filter(Boolean);
  for (const j of jobs.filter((x) => x !== "approval")) {
    assert.ok(listed.includes(j), `"approval" must wait for job "${j}" (add it to needs)`);
  }
  assert.match(text, /approval:[\s\S]*?if:\s*always\(\)/, "\"approval\" needs if: always(), otherwise a failure counts as skipped");
});

test("AI review: fixed version, key only as a secret, only own pull requests", () => {
  const text = read(".github/workflows/review.yml");
  for (const m of text.matchAll(/uses:\s*([^\s#]+)/g)) {
    const [, ref] = m[1].split("@");
    if (m[1].startsWith("actions/")) continue; // official GitHub actions with a major version are usual in check.yml
    assert.match(ref ?? "", /^[0-9a-f]{40}$/, `action ${m[1]} must be fixed to a commit`);
  }
  assert.match(text, /secrets\.ANTHROPIC_API_KEY/);
  assert.ok(!/sk-ant-[A-Za-z0-9_-]{10,}/.test(text), "key in plain text");
  assert.match(text, /head\.repo\.full_name == github\.repository/, "forks must never see the key");
  assert.ok(!/pull_request_target/.test(text), "pull_request_target gives code from others access to secrets");
});

test("auto-merge: only own claude/* branches, no checkout of outside code", () => {
  const text = read(".github/workflows/auto-merge.yml");
  assert.match(text, /head_repository\.full_name == github\.repository/, "forks must never be merged");
  assert.match(text, /startsWith\(github\.event\.workflow_run\.head_branch, 'claude\/'\)/);
  assert.ok(!/actions\/checkout/.test(text), "auto-merge must not check out code of the pull request");
  assert.ok(!/pull_request_target/.test(text));
  assert.match(text, /workflow_run\.conclusion == 'success'/);
});

test("auto-merge: requires 'approval' and leaves changes to the check rules to a person", () => {
  const text = read(".github/workflows/auto-merge.yml");
  assert.match(text, /\.name == "approval" and \.conclusion == "success"/, "'approval' must be required explicitly");
  assert.match(text, /pulls\/\$pr\/files/, "the file list of the pull request must be checked");
  assert.match(text, /\^\(\\\\\.github\//, "changes to .github/ must not be merged automatically");
});

test("auto-merge: security gate – owner's approval for exactly this state (issue #137)", () => {
  const text = read(".github/workflows/auto-merge.yml");
  assert.match(text, /issue_comment:/, "the approval comment must be able to start the run");
  assert.match(text, /github\.event\.comment\.user\.login == github\.repository_owner/);
  assert.match(text, /select\(\.user\.login == \$owner\)/, "only comments by the owner count");
  assert.match(text, /"Sicherheitsprüfung bestanden: " \+ \$sha/, "the approval must name exactly this SHA");
  assert.match(text, /previous_filename/, "moving a protected file away must count as changing it");
  assert.match(text, /-f sha="\$SHA"/, "the merge must be bound to the reviewed state");
  assert.ok(!/\$\{\{ github\.event\.comment\.body/.test(text.split("run: |")[1] ?? ""), "no comment text in the script");
});
