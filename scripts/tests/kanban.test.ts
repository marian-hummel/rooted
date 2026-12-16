// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Guards the Kanban and release automation (.github/scripts/kanban.sh, kanban.yml, release.yml).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../..");
const read = (f: string) => readFileSync(resolve(root, f), "utf8");

describe("Kanban automation", () => {
  test("the script is valid bash", () => {
    const r = Bun.spawnSync(["bash", "-n", resolve(root, ".github/scripts/kanban.sh")]);
    expect(r.exitCode).toBe(0);
  });

  test("every stage of the board has a label in the script", () => {
    const script = read(".github/scripts/kanban.sh");
    for (const stage of ["backlog", "triage", "ready", "in progress", "in review", "blocked", "done"]) {
      expect(script).toContain(`status: ${stage}`);
    }
  });

  test("workflows use no third-party actions and never put issue text into commands", () => {
    for (const f of [".github/workflows/kanban.yml", ".github/workflows/release.yml"]) {
      const text = read(f);
      const uses = [...text.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]);
      for (const u of uses) expect(u.startsWith("actions/")).toBe(true);
      expect(text).not.toMatch(/run:[^\n]*\$\{\{\s*github\.event\.(issue|pull_request)\.(title|body)/);
    }
  });

  test("only version-like milestone titles produce releases", () => {
    const script = read(".github/scripts/kanban.sh");
    expect(script).toContain("^[0-9]+\\.[0-9]+(\\.[0-9]+)?$");
  });
});
