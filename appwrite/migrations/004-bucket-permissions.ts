// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Migration 004: bring the bucket permissions in Appwrite in line with appwrite.config.json (#171).
//
// Until now the buckets `photos` and `appearance` had the bucket permission `create("users")`:
// every signed-in user could upload and set the permissions of their own file (for example make
// it public) and fill up the storage. Uploading does not exist in the app yet (#42), so the
// buckets now have no bucket permissions at all. Only the server key can upload.
//
// The script only changes buckets whose permissions differ from appwrite.config.json. All other
// bucket settings are sent unchanged from the same file. It can be repeated: what is already
// right is skipped. Safety checks like the test data upload: ROOTED_ENVIRONMENT=test, without
// --write only a dry run, the project ID must be confirmed with --project=<ID>, and the target
// project may only contain the made-up test organizations.
// The key needs the scopes: tables.read, rows.read, buckets.read, buckets.write.
//
// Run it (in the project root, variables as in .env.example):
//   ROOTED_ENVIRONMENT=test bun appwrite/migrations/004-bucket-permissions.ts
//   ROOTED_ENVIRONMENT=test bun appwrite/migrations/004-bucket-permissions.ts --write --project=<ID>

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { Abort, checkEnvironment, checkTargetProject } from "../../scripts/upload-test-data.ts";
import type { Config } from "../../scripts/upload-test-data.ts";

/** Part of appwrite.config.json that this migration reads. */
export interface AppwriteConfig {
  buckets: ({ $id: string; $permissions: string[] } & Record<string, unknown>)[];
}

type Bucket = AppwriteConfig["buckets"][number];

/**
 * Call of the REST interface: returns JSON, `null` for 404, or throws.
 * The answers differ per path, so they are typed openly (`any`) on purpose.
 */
export type Api = (method: string, path: string, body?: unknown) => Promise<any>;

/** Small wrapper around the REST interface (only fetch, no extra library). */
function connect(config: Config): Api {
  const headers = { "x-appwrite-project": config.project ?? "", "x-appwrite-key": config.apiKey ?? "", "content-type": "application/json" };
  return async (method, path, body) => {
    const response = await fetch(`${config.endpoint}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
    return response.status === 204 ? {} : response.json();
  };
}

/** One planned change: bucket ID and the body for "update bucket". */
export interface BucketUpdate {
  id: string;
  body: Record<string, unknown>;
}

const samePermissions = (a: unknown, b: string[]): boolean =>
  Array.isArray(a) && a.length === b.length && [...a].sort().join("\n") === [...b].sort().join("\n");

/**
 * Plans the updates: for every bucket of appwrite.config.json whose permissions in Appwrite differ.
 * `current`: the bucket as Appwrite returns it, or null if it does not exist (then stop: this
 * migration does not create buckets).
 */
export function planBucketUpdates(wanted: Bucket[], current: Record<string, { $permissions?: unknown } | null>): BucketUpdate[] {
  const plan: BucketUpdate[] = [];
  for (const bucket of wanted) {
    const now = current[bucket.$id];
    if (!now) throw new Abort(`Bucket "${bucket.$id}" does not exist – wrong project?`);
    if (samePermissions(now.$permissions, bucket.$permissions)) continue;
    const { $id, $permissions, ...settings } = bucket;
    plan.push({ id: $id, body: { ...settings, permissions: $permissions } });
  }
  return plan;
}

/** Runs the migration. Without `write`, it only reads and reports. Returns the planned or done steps. */
export async function run(api: Api, o: { db: string; write: boolean; config: AppwriteConfig }): Promise<string[]> {
  const organizations = await api("GET", `/tablesdb/${o.db}/tables/organizations/rows`);
  if (organizations === null) throw new Abort("Table organizations does not exist – wrong database or project?");
  checkTargetProject(organizations);
  const current: Record<string, { $permissions?: unknown } | null> = {};
  for (const b of o.config.buckets) current[b.$id] = await api("GET", `/storage/buckets/${b.$id}`);
  const log: string[] = [];
  for (const u of planBucketUpdates(o.config.buckets, current)) {
    log.push(`bucket ${u.id}: permissions → [${(u.body.permissions as string[]).join(", ")}]`);
    if (o.write) await api("PUT", `/storage/buckets/${u.id}`, u.body);
  }
  return log;
}

async function main(): Promise<void> {
  const settings = checkEnvironment(process.env, process.argv.slice(2), [], { connectInDryRun: true });
  const config: AppwriteConfig = JSON.parse(readFileSync(new URL("../../appwrite.config.json", import.meta.url), "utf8"));
  const api = connect(settings);
  const log = await run(api, { db: settings.database, write: settings.write, config });
  for (const line of log) console.log(`  ${line}`);
  console.log(
    log.length === 0
      ? "Nothing to do – the bucket permissions are already right."
      : settings.write
        ? `Done: ${log.length} buckets updated.`
        : `Dry run – nothing written (${log.length} buckets to update). To run it: --write --project=<ID of the test project>`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e instanceof Abort ? `Stopped: ${e.message}` : e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
