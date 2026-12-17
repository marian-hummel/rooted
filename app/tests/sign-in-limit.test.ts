// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clientAddress, MAX_FAILURES_PER_CLIENT, MAX_FAILURES_PER_EMAIL, MAX_KEYS, SignInLimit, WINDOW_MS } from "../src/lib/sign-in-limit";

test("after too many failed attempts the email is blocked, other emails are not", () => {
  const limit = new SignInLimit();
  for (let i = 0; i < MAX_FAILURES_PER_EMAIL; i++) {
    assert.ok(limit.isAllowed("a@b.de", "1.2.3.4", 0));
    limit.recordFailure("a@b.de", "1.2.3.4", 0);
  }
  assert.equal(limit.isAllowed("a@b.de", "1.2.3.4", 1), false);
  assert.equal(limit.isAllowed(" A@B.de ", "9.9.9.9", 1), false, "case and spaces do not help, nor another address");
  assert.ok(limit.isAllowed("c@d.de", "1.2.3.4", 1));
});

test("the block ends after the time window", () => {
  const limit = new SignInLimit();
  for (let i = 0; i < MAX_FAILURES_PER_EMAIL; i++) limit.recordFailure("a@b.de", "x", 0);
  assert.equal(limit.isAllowed("a@b.de", "x", WINDOW_MS - 1), false);
  assert.ok(limit.isAllowed("a@b.de", "x", WINDOW_MS));
});

test("one client address cannot try many accounts", () => {
  const limit = new SignInLimit();
  for (let i = 0; i < MAX_FAILURES_PER_CLIENT; i++) limit.recordFailure(`user${i}@b.de`, "1.2.3.4", 0);
  assert.equal(limit.isAllowed("new@b.de", "1.2.3.4", 1), false);
  assert.ok(limit.isAllowed("new@b.de", "5.6.7.8", 1));
});

test("a successful sign-in clears the counter of the email", () => {
  const limit = new SignInLimit();
  for (let i = 0; i < MAX_FAILURES_PER_EMAIL - 1; i++) limit.recordFailure("a@b.de", "x", 0);
  limit.recordSuccess("a@b.de");
  limit.recordFailure("a@b.de", "x", 0);
  assert.ok(limit.isAllowed("a@b.de", "x", 0));
});

test("memory stays bounded", () => {
  const limit = new SignInLimit();
  for (let i = 0; i < MAX_KEYS + 50; i++) limit.recordFailure(`u${i}`, "c", 0);
  assert.ok((limit as unknown as { entries: Map<string, unknown> }).entries.size <= MAX_KEYS);
});

test("client address: last X-Forwarded-For entry (added by the proxy), otherwise X-Real-IP", () => {
  assert.equal(clientAddress(new Headers({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" })), "1.2.3.4");
  assert.equal(clientAddress(new Headers({ "x-real-ip": "5.5.5.5" })), "5.5.5.5");
  assert.equal(clientAddress(new Headers()), "unknown");
});

test("the sign-in action checks the limit before asking Appwrite and counts failures", () => {
  const action = readFileSync(new URL("../src/app/sign-in/actions.ts", import.meta.url), "utf8");
  const body = action.slice(action.indexOf("export async function signIn"), action.indexOf("export async function signOut"));
  assert.ok(body.indexOf("signInLimit.isAllowed") < body.indexOf("signInWithAppwrite("));
  assert.ok(body.includes("signInLimit.recordFailure"));
  assert.ok(body.includes("signInLimit.recordSuccess"));
});
