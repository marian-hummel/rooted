// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { type Fetcher, fetchRows, loadAppearance, loadOrgChart, readableByTeam } from "../src/lib/appwrite";

/** One recorded request. */
interface Call {
  url: URL;
  options: RequestInit & { headers: Record<string, string> };
}

/** Real response with JSON content (like from Appwrite). */
const response = (status: number, content: unknown) => new Response(JSON.stringify(content), { status });

const config = { endpoint: "https://x.example/v1", project: "proj", apiKey: "SECRET-KEY", database: "rooted", organizationId: "sample" };

/** Pretends to be Appwrite: returns `total` rows page by page. */
function fakeApi(total: number, calls: Call[] = []): Fetcher {
  return async (url, options) => {
    calls.push({ url: new URL(url), options: options as Call["options"] });
    const u = new URL(url);
    const queries = u.searchParams.getAll("queries[]").map((s) => JSON.parse(s) as { method: string; values: string[] });
    const after = queries.find((q) => q.method === "cursorAfter")?.values[0];
    const start = after ? Number(after.slice(1)) + 1 : 0;
    const rows = Array.from({ length: Math.min(100, total - start) }, (_, i) => ({ $id: `r${start + i}` }));
    return response(200, { total, rows });
  };
}

test("loading page by page gets all rows (250 → 3 requests)", async () => {
  const calls: Call[] = [];
  const rows = await fetchRows(config, "positions", "sample", fakeApi(250, calls));
  assert.equal(rows.length, 250);
  assert.equal(calls.length, 3);
  assert.equal(new Set(rows.map((r) => r.$id)).size, 250);
});

test("exactly 100 rows: one more request makes sure nothing else comes", async () => {
  const calls: Call[] = [];
  const rows = await fetchRows(config, "positions", "sample", fakeApi(100, calls));
  assert.equal(rows.length, 100);
  assert.equal(calls.length, 2);
});

test("every query is limited to the organization; key only in the header, never in the address", async () => {
  const calls: Call[] = [];
  await fetchRows(config, "people", "sample", fakeApi(5, calls));
  const { url, options } = calls[0];
  assert.ok(url.pathname.endsWith("/tablesdb/rooted/tables/people/rows"));
  const queries = url.searchParams.getAll("queries[]").map((s) => JSON.parse(s));
  assert.deepEqual(queries[0], { method: "equal", attribute: "organization_id", values: ["sample"] });
  assert.ok(!url.href.includes("SECRET-KEY"));
  assert.equal(options.headers["X-Appwrite-Key"], "SECRET-KEY");
  assert.equal(options.headers["X-Appwrite-Project"], "proj");
});

test("IDs in the address are escaped", async () => {
  const calls: Call[] = [];
  await fetchRows({ ...config, database: "a/../b" }, "t?x=1", "sample", fakeApi(1, calls));
  assert.ok(!calls[0].url.pathname.includes("/../"));
  assert.ok(calls[0].url.pathname.includes("a%2F..%2Fb"));
});

test("upper limit: one row over the core limit (so it is refused, not cut), no endless loop", async () => {
  const calls: Call[] = [];
  const rows = await fetchRows(config, "positions", "sample", fakeApi(1_000_000, calls));
  assert.equal(rows.length, 10_001);
  assert.equal(calls.length, 101);
});

test("error from Appwrite: message without key and without address", async () => {
  const broken: Fetcher = async () => response(401, { message: "SECRET-KEY invalid" });
  await assert.rejects(fetchRows(config, "positions", "sample", broken), (e: Error) => {
    assert.match(e.message, /HTTP 401/);
    assert.ok(!e.message.includes("SECRET-KEY") && !e.message.includes("x.example"));
    return true;
  });
});

test("unexpected answer (without rows) gives an empty list instead of a crash", async () => {
  const odd: Fetcher = async () => response(200, { unexpected: true });
  assert.deepEqual(await fetchRows(config, "positions", "sample", odd), []);
});

test("unknown organization (404) → null", async () => {
  const f: Fetcher = async (url) => {
    if (String(url).includes("/tables/organizations/rows/")) return response(404, {});
    return response(200, { rows: [] });
  };
  const r = await loadOrgChart(config, f);
  assert.equal(r.organization, null);
});

test("cache: the same request within the time limit does not call Appwrite again", async () => {
  const calls: Call[] = [];
  const api = fakeApi(3, calls);
  const time = 1000;
  const c = { ...config, organizationId: "cachetest", cacheSeconds: 10 };
  await loadOrgChart(c, api, () => time);
  const afterFirst = calls.length;
  await loadOrgChart(c, api, () => time + 5000);
  assert.equal(calls.length, afterFirst, "no new request within 10 s");
  await loadOrgChart(c, api, () => time + 11000);
  assert.equal(calls.length, afterFirst * 2, "after expiry it loads again");
});

test("cache: without cacheSeconds nothing is ever cached", async () => {
  const calls: Call[] = [];
  const api = fakeApi(1, calls);
  const c = { ...config, organizationId: "nocache" };
  await loadOrgChart(c, api);
  const n = calls.length;
  await loadOrgChart(c, api);
  assert.equal(calls.length, n * 2);
});

test("cache: separate per organization (no mixing of data)", async () => {
  const calls: Call[] = [];
  const api = fakeApi(1, calls);
  await loadOrgChart({ ...config, organizationId: "one", cacheSeconds: 10 }, api, () => 1);
  const n = calls.length;
  await loadOrgChart({ ...config, organizationId: "two", cacheSeconds: 10 }, api, () => 1);
  assert.equal(calls.length, n * 2);
});

// #169: a member of another organization can change `organization_id` of their own appearance
// row, but cannot give it the read permission of our team. Such a row must be ignored.
const ourRead = 'read("team:sample")';
const appearanceApi = (rows: unknown[]): Fetcher => async () => response(200, { total: rows.length, rows });

test("appearance: a foreign row with our organization_id but without our team permission is ignored", async () => {
  const foreign = { $id: "foreign", organization_id: "sample", $permissions: ['read("team:other")'], theme_json: "{\"evil\":1}" };
  const ours = { $id: "ours", organization_id: "sample", $permissions: [ourRead], theme_json: "{}" };
  assert.deepEqual(await loadAppearance(config, appearanceApi([foreign, ours])), { id: "ours", theme_json: "{}" });
  assert.equal(await loadAppearance(config, appearanceApi([foreign])), null);
});

test("appearance: only the team-wide read permission counts, not a role of the team or a look-alike", () => {
  assert.ok(readableByTeam({ $permissions: [ourRead] }, "sample"));
  assert.ok(!readableByTeam({ $permissions: ['read("team:sample/owner")'] }, "sample"));
  assert.ok(!readableByTeam({ $permissions: ['read("team:sample2")', 'update("team:sample")'] }, "sample"));
  assert.ok(!readableByTeam({ $permissions: "read(\"team:sample\")" }, "sample"));
  assert.ok(!readableByTeam({}, "sample"));
  assert.ok(!readableByTeam({ $permissions: ['read("team:")'] }, ""));
});

test("with columns, Appwrite sends only these columns; $id is always included (#146)", async () => {
  const calls: Call[] = [];
  await fetchRows(config, "people", "sample", fakeApi(150, calls), ["first_name", "public_allowed"]);
  for (const { url } of calls) {
    const select = url.searchParams.getAll("queries[]").map((s) => JSON.parse(s)).find((q) => q.method === "select");
    assert.deepEqual(select?.values, ["$id", "first_name", "public_allowed"]);
  }
  const plain: Call[] = [];
  await fetchRows(config, "people", "sample", fakeApi(1, plain));
  assert.ok(!plain[0].url.searchParams.getAll("queries[]").some((s) => s.includes('"select"')), "without columns: no select");
});

test("loadOrgChart asks each table only for its columns (#146)", async () => {
  const calls: Call[] = [];
  const api: Fetcher = async (url, options) => {
    calls.push({ url: new URL(url), options: options as Call["options"] });
    return new URL(url).pathname.includes("/organizations/") ? response(200, { $id: "sample" }) : response(200, { rows: [] });
  };
  await loadOrgChart(config, api, Date.now, { people: ["$id", "first_name"], positions: ["$id", "title_i18n"] });
  const selectOf = (table: string) =>
    calls
      .find((c) => c.url.pathname.endsWith(`/tables/${table}/rows`))
      ?.url.searchParams.getAll("queries[]")
      .map((s) => JSON.parse(s))
      .find((q) => q.method === "select")?.values;
  assert.deepEqual(selectOf("people"), ["$id", "first_name"]);
  assert.deepEqual(selectOf("positions"), ["$id", "title_i18n"]);
  assert.equal(selectOf("markers"), undefined, "a table without a list loads all columns");
});
