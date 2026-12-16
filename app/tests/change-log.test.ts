// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { loadChangeLog, readChangeLog } from "../src/lib/change-log";

test("change log is read strictly: only known fields, cut, without control characters", () => {
  const r = readChangeLog({ rows: [{ $id: "x", $createdAt: "2026-12-15T10:00:00.000+00:00", type: "position_person", object_id: "a\nb", actor: "user:" + "u".repeat(300), source: "manual", result: "applied", secret: "no" }] });
  assert.equal(r.length, 1);
  assert.equal(r[0]!.object, "a b");
  assert.equal(r[0]!.actor.length, 128);
  assert.equal(r[0]!.type, "position_person");
  assert.ok(!("secret" in r[0]!));
  assert.deepEqual(readChangeLog(null), []);
  assert.deepEqual(readChangeLog({ rows: "x" }), []);
});

test("change log is loaded with the user's session, not with the server key", async () => {
  let sentHeaders: Record<string, string> = {};
  let address = "";
  const fetcher = async (u: string | URL, init?: RequestInit) => {
    address = String(u);
    sentHeaders = init?.headers as Record<string, string>;
    return new Response(JSON.stringify({ rows: [] }), { status: 200 });
  };
  const config = { endpoint: "https://x.invalid/v1", project: "p", apiKey: "SECRET", database: "rooted" };
  assert.deepEqual(await loadChangeLog(config, "session", "e1", 5000, fetcher), []);
  assert.equal(sentHeaders["X-Appwrite-Session"], "session");
  assert.equal(sentHeaders["X-Appwrite-Key"], undefined);
  assert.ok(address.includes("/tables/change_log/rows"));
  assert.ok(address.includes("organization_id") && address.includes("e1"));
  assert.ok(address.includes("limit") && address.includes("100"));
  await assert.rejects(loadChangeLog(config, "s", "e1", 5, async () => new Response("", { status: 401 })));
});
