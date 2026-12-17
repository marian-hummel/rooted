// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Fetcher } from "../src/lib/appwrite";
import { COOKIE_NAME, LEGACY_COOKIE_NAME, loadUser, signIn, signOut } from "../src/lib/session";

const config = { endpoint: "https://a.example/v1", project: "p1", apiKey: "SECRET", database: "rooted", organizationId: "sample_school" };
const response = (status: number, data: unknown = {}) => new Response(JSON.stringify(data), { status });

test("the session cookie has the agreed name", () => {
  assert.equal(COOKIE_NAME, "rooted_session");
});

test("signing out also deletes the old session cookie from before the renaming", () => {
  assert.equal(LEGACY_COOKIE_NAME, "rooted_sitzung");
  // The server action needs Next.js to run, so we check its source: both cookies are deleted.
  const action = readFileSync(new URL("../src/app/sign-in/actions.ts", import.meta.url), "utf8");
  const signOutBody = action.slice(action.indexOf("export async function signOut"));
  assert.ok(signOutBody.includes("cookieStore.delete(COOKIE_NAME)"));
  assert.ok(signOutBody.includes("cookieStore.delete(LEGACY_COOKIE_NAME)"));
});

test("sign-in returns the secret, null for a wrong password", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const good: Fetcher = async (url, init) => { calls.push({ url: String(url), init }); return response(201, { secret: "abc" }); };
  assert.equal(await signIn(config, "a@b.de", "pw", good), "abc");
  assert.equal(calls[0]?.url, "https://a.example/v1/account/sessions/email");
  assert.equal(JSON.parse(String(calls[0]?.init?.body)).password, "pw");
  assert.equal(await signIn(config, "a@b.de", "pw", async () => response(401)), null);
  assert.equal(await signIn(config, "a@b.de", "pw", async () => response(429)), null);
  await assert.rejects(signIn(config, "a@b.de", "pw", async () => response(500)));
  assert.equal(await signIn(config, "", "pw", good), null); // do not even send empty input
});

test("sign-in passes the browser's user agent on to Appwrite", async () => {
  let sent: Headers | undefined;
  const fetcher: Fetcher = async (_url, init) => { sent = new Headers(init?.headers); return response(201, { secret: "abc" }); };
  await signIn(config, "a@b.de", "pw", fetcher, "Firefox/140");
  assert.equal(sent?.get("x-forwarded-user-agent"), "Firefox/140");
});

test("roles only come from confirmed memberships of the organization", async () => {
  const fetcher: Fetcher = async (url) => {
    const u = String(url);
    if (u.endsWith("/account")) return response(200, { $id: "u1", name: "Erika", labels: ["operator"] });
    assert.match(u, /\/teams\/sample_school\/memberships/);
    return response(200, { memberships: [{ userId: "u1", confirm: true, roles: ["owner", "dept_kita"] }] });
  };
  const user = await loadUser(config, "session", fetcher);
  assert.deepEqual(user, { id: "u1", name: "Erika", roles: ["owner", "dept_kita"], labels: ["operator"] });

  const onlyInvited: Fetcher = async (url) =>
    String(url).endsWith("/account") ? response(200, { $id: "u1", name: "E" }) : response(200, { memberships: [{ userId: "u1", confirm: false, roles: ["owner"] }] });
  assert.deepEqual((await loadUser(config, "s", onlyInvited))?.roles, []);
});

test("without or with an invalid session: not signed in", async () => {
  assert.equal(await loadUser(config, undefined, async () => response(200)), null);
  assert.equal(await loadUser(config, "x", async () => response(401)), null);
  assert.equal(await loadUser(config, "x", async () => response(200, { $id: "../evil" })), null);
});

test("signing out swallows network errors", async () => {
  await signOut(config, "x", async () => { throw new Error("offline"); });
});
