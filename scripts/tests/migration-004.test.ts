// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Tests for appwrite/migrations/004-bucket-permissions.ts (#171) against a fake Appwrite in memory.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Abort } from "../upload-test-data.ts";
import { planBucketUpdates, run } from "../../appwrite/migrations/004-bucket-permissions.ts";
import type { Api, AppwriteConfig } from "../../appwrite/migrations/004-bucket-permissions.ts";

const config: AppwriteConfig = JSON.parse(readFileSync(new URL("../../appwrite.config.json", import.meta.url), "utf8"));

/** Fake Appwrite: one made-up organization and the buckets as given. Records every write. */
function fakeApi(buckets: Record<string, string[] | null>, writes: { method: string; path: string; body: unknown }[] = []): Api {
  return async (method, path, body) => {
    if (method === "GET" && path.endsWith("/tables/organizations/rows")) return { total: 1, rows: [{ $id: "sample_school" }] };
    const id = /^\/storage\/buckets\/([^/]+)$/.exec(path)?.[1];
    if (method === "GET" && id) return buckets[id] === null || buckets[id] === undefined ? null : { $id: id, $permissions: buckets[id] };
    if (method === "PUT" && id) {
      writes.push({ method, path, body });
      buckets[id] = (body as { permissions: string[] }).permissions;
      return {};
    }
    throw new Error(`unexpected call ${method} ${path}`);
  };
}

test("appwrite.config.json: no bucket lets every signed-in user upload", () => {
  for (const b of config.buckets) assert.deepEqual(b.$permissions, [], b.$id);
});

test("plan: only buckets with other permissions are updated, all other settings come from the config", () => {
  const old = ['create("users")'];
  const plan = planBucketUpdates(config.buckets, { photos: { $permissions: old }, appearance: { $permissions: [] } });
  assert.equal(plan.length, 1);
  assert.equal(plan[0].id, "photos");
  const photos = config.buckets.find((b) => b.$id === "photos");
  assert.equal(plan[0].body.fileSecurity, true);
  assert.equal(plan[0].body.antivirus, true);
  assert.deepEqual(plan[0].body, { ...Object.fromEntries(Object.entries(photos ?? {}).filter(([k]) => !k.startsWith("$"))), permissions: [] });
});

test("plan: a missing bucket stops the migration", () => {
  assert.throws(() => planBucketUpdates(config.buckets, { photos: null, appearance: { $permissions: [] } }), Abort);
});

test("dry run writes nothing; --write updates, and a second run has nothing to do", async () => {
  const buckets: Record<string, string[] | null> = { photos: ['create("users")'], appearance: ['create("users")'] };
  const writes: { method: string; path: string; body: unknown }[] = [];
  const api = fakeApi(buckets, writes);
  assert.equal((await run(api, { db: "rooted", write: false, config })).length, 2);
  assert.equal(writes.length, 0);
  assert.equal((await run(api, { db: "rooted", write: true, config })).length, 2);
  assert.deepEqual(writes.map((w) => w.path).sort(), ["/storage/buckets/appearance", "/storage/buckets/photos"]);
  assert.deepEqual(await run(api, { db: "rooted", write: true, config }), []);
});

test("a project with more organizations than the test data is refused", async () => {
  const api: Api = async (_m, path) => (path.endsWith("/rows") ? { total: 500, rows: [{ $id: "a" }] } : null);
  await assert.rejects(run(api, { db: "rooted", write: false, config }), Abort);
});
