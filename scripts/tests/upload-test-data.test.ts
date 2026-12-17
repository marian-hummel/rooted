// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks the safety checks of the upload script – without network, only the pure functions.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Abort, PLACEHOLDER, TABLES, type TestData, checkData, checkEnvironment, checkTargetProject, planWrites } from "../upload-test-data.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const sample: TestData = read("../test-data/sample-org.json");
const permissions = read("../row-permissions.json");
const ok = { ROOTED_ENVIRONMENT: "test" };

test("only in the test environment – live, empty or typos stop the script", () => {
  for (const ROOTED_ENVIRONMENT of [undefined, "", "live", "Live", "prod", "test "]) {
    assert.throws(() => checkEnvironment({ ...ok, ROOTED_ENVIRONMENT }, []), Abort, `ROOTED_ENVIRONMENT=${ROOTED_ENVIRONMENT}`);
  }
  // The old German variable name no longer counts.
  assert.throws(() => checkEnvironment({ UMGEBUNG: "test" }, []), Abort);
  assert.equal(checkEnvironment(ok, []).write, false, "without --write only a dry run");
});

test("writing needs https, a project and a real key; IDs are checked", () => {
  const full = { ...ok, APPWRITE_ENDPOINT: "https://fra.cloud.appwrite.io/v1", APPWRITE_PROJECT_ID: "rooted-test", APPWRITE_API_KEY: "secret" };
  const yes = ["--write", "--project=rooted-test"];
  assert.equal(checkEnvironment(full, yes).write, true);
  assert.equal(checkEnvironment({ ...full, APPWRITE_ENDPOINT: "http://localhost/v1" }, yes).endpoint, "http://localhost/v1");
  // The project must be confirmed explicitly (protects against an old .env with a live project).
  assert.throws(() => checkEnvironment(full, ["--write"]), Abort);
  assert.throws(() => checkEnvironment(full, ["--write", "--project=other"]), Abort);
  for (const broken of [
    { APPWRITE_ENDPOINT: "http://example.invalid/v1" },
    { APPWRITE_ENDPOINT: "not-a-url" },
    { APPWRITE_PROJECT_ID: "" },
    { APPWRITE_PROJECT_ID: "../x" },
    { APPWRITE_API_KEY: "" },
    { APPWRITE_API_KEY: "placeholder" },
    { ROOTED_DATABASE_ID: "db?x=1" },
  ]) {
    assert.throws(() => checkEnvironment({ ...full, ...broken }, yes), Abort, JSON.stringify(broken));
  }
  assert.throws(() => checkEnvironment(ok, ["--write-not"]), Abort);
  // The old German flags are unknown now.
  assert.throws(() => checkEnvironment(ok, ["--wirklich"]), Abort);
  // Extra options only if the script allows them explicitly.
  assert.throws(() => checkEnvironment(ok, ["--step=expand"]), Abort);
  assert.deepEqual(checkEnvironment(ok, ["--step=expand"], ["step"]).options, { step: "expand" });
});

test("Sample data passes the check; a foreign organization or e-mail addresses do not", () => {
  assert.equal(checkData(sample), "sample_org");
  const foreign = structuredClone(sample);
  foreign.positions![0]!.organization_id = "other";
  assert.throws(() => checkData(foreign), Abort);
  const mail = structuredClone(sample);
  mail.people![0]!.first_name = "someone@example.invalid";
  assert.throws(() => checkData(mail), Abort);
});

test("plan: every row with the permissions from the core, team filled in, $id not in the data", () => {
  const plan = planWrites(sample, permissions, "team-test");
  const expected = TABLES.reduce((n, [key]) => n + (sample[key]?.length ?? 0), 0);
  assert.equal(plan.length, expected);
  for (const s of plan) {
    assert.ok(!("$id" in s.data));
    assert.ok(s.permissions.length > 0 && s.permissions.every((p) => p.includes("team:team-test") && !p.includes(PLACEHOLDER)));
  }
  assert.deepEqual(plan.find((s) => s.table === "positions")?.permissions, ['read("team:team-test")']);
  assert.throws(() => planWrites(sample, {}, "team-test"), Abort, "without permissions from the core nothing is planned");
});

test("target project: written only with made-up test organizations (or empty)", () => {
  checkTargetProject({ total: 0, rows: [] });
  checkTargetProject({ total: 2, rows: [{ $id: "sample_org" }, { $id: "sample_school" }] });
  for (const broken of [
    { total: 1, rows: [{ $id: "real-school" }] },
    { total: 2, rows: [{ $id: "sample_org" }, { $id: "other" }] },
    { total: 300, rows: [{ $id: "sample_org" }] }, // more organizations than were read
    { rows: [] },
    null,
  ]) {
    assert.throws(() => checkTargetProject(broken), Abort, JSON.stringify(broken));
  }
});
