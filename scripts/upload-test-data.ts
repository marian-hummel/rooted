// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Uploads the MADE-UP sample organization (scripts/test-data/sample-org.json) to the Appwrite
// TEST project – with exactly the row permissions from the Rust core (scripts/row-permissions.json,
// made with `cargo run -q --locked -p rooted-core --example row_permissions`).
//
// No extra library (only fetch). Settings ONLY through environment variables:
//   ROOTED_ENVIRONMENT=test           (required; with anything else the script stops)
//   APPWRITE_ENDPOINT=https://…/v1    (https; http only for localhost)
//   APPWRITE_PROJECT_ID=…             (the test project)
//   APPWRITE_API_KEY=…                (key of the test project with rows.read and rows.write)
//   ROOTED_DATABASE_ID=rooted         (optional)
// The team of an organization has the same ID as the organization (target schema, issue #11).
//
// Run it:
//   bun scripts/upload-test-data.ts                  dry run: only shows what would be written
//   bun scripts/upload-test-data.ts --write --project=<ID>
//                                                     writes (upsert: existing rows are replaced)
//
// Safety checks, so that nothing is ever written to a live project:
//   1. ROOTED_ENVIRONMENT must say "test" explicitly.
//   2. To write, the project ID must be confirmed a second time by hand
//      (--project=<ID> equal to APPWRITE_PROJECT_ID) – protects against an old .env file.
//   3. Before writing, the script reads the organizations in the target project. If there is
//      any organization other than the made-up test organizations, it stops: then it is
//      probably not a test project.
// The key is never printed.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/; // like core::tree::is_valid_id
export const PLACEHOLDER = "TEAM__PLACEHOLDER";

/** Key in sample-org.json → table in Appwrite. Order = order of the upload. */
export const TABLES: [key: string, table: string][] = [
  ["organization", "organizations"],
  ["departments", "departments"],
  ["symbols", "symbols"],
  ["markers", "markers"],
  ["positions", "positions"],
  ["people", "people"],
  ["assignments", "assignments"],
];

/** A planned stop with a message for people (bad settings, unsafe target …). */
export class Abort extends Error {}

/** Checked settings; address, project and key only when we connect to the project. */
export interface Config {
  write: boolean;
  database: string;
  /** Values of the extra allowed options (`--name=value`). */
  options: Record<string, string>;
  endpoint?: string;
  project?: string;
  apiKey?: string;
}

/** Content of test-data/sample-org.json: a list of rows per table. */
export type TestData = Record<string, { $id: string; organization_id?: string; [column: string]: unknown }[]>;

/** One planned write. */
export interface WriteStep {
  table: string;
  id: string;
  data: Record<string, unknown>;
  permissions: string[];
}

/**
 * Checks the environment and the command line. Throws `Abort` with a clear message.
 * `extraOptions`: extra allowed options of the form `--name=value` (e.g. ["step"]);
 * their values are returned in `options`.
 * `connectInDryRun`: the dry run also reads the target project (e.g. for migrations);
 * the project ID must then only be confirmed for writing.
 */
export function checkEnvironment(
  env: Record<string, string | undefined>,
  argv: string[],
  extraOptions: string[] = [],
  { connectInDryRun = false }: { connectInDryRun?: boolean } = {},
): Config {
  const environment = (env.ROOTED_ENVIRONMENT ?? "").toLowerCase();
  if (environment !== "test") {
    throw new Abort(`ROOTED_ENVIRONMENT must be "test" (is: "${environment || "empty"}"). This script never writes to a live project.`);
  }
  const write = argv.includes("--write");
  const confirmed = argv.find((a) => a.startsWith("--project="))?.slice("--project=".length) ?? "";
  const options: Record<string, string> = {};
  const unknown: string[] = [];
  for (const a of argv.filter((x) => x.startsWith("-") && x !== "--write" && !x.startsWith("--project="))) {
    const [, name, value] = /^--([a-z]+)=(.*)$/.exec(a) ?? [];
    if (name && value !== undefined && extraOptions.includes(name)) options[name] = value;
    else unknown.push(a);
  }
  if (unknown.length) throw new Abort(`Unknown option: ${unknown.join(" ")}`);
  const database = env.ROOTED_DATABASE_ID || "rooted";
  if (!ID_PATTERN.test(database)) throw new Abort("ROOTED_DATABASE_ID is not a valid ID.");
  const config: Config = { write, database, options };
  if (!write && !connectInDryRun) return config; // the dry run needs no connection
  const endpoint = (env.APPWRITE_ENDPOINT ?? "").replace(/\/+$/, "");
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Abort("APPWRITE_ENDPOINT is missing or not an address.");
  }
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) {
    throw new Abort("APPWRITE_ENDPOINT must use https (http only for localhost).");
  }
  const project = env.APPWRITE_PROJECT_ID ?? "";
  if (!ID_PATTERN.test(project)) throw new Abort("APPWRITE_PROJECT_ID is missing or invalid.");
  if (write && confirmed !== project) {
    throw new Abort(`Please confirm the target project explicitly: --project=${project} (only if this really is the test project).`);
  }
  const apiKey = env.APPWRITE_API_KEY ?? "";
  if (!apiKey || apiKey === "placeholder") throw new Abort("APPWRITE_API_KEY is missing.");
  return { ...config, endpoint, project, apiKey };
}

/** Throws `Abort` if the data does not look like made-up test data of one organization. */
export function checkData(data: TestData): string {
  const organization = data.organization?.[0]?.$id;
  if (!organization || data.organization?.length !== 1) throw new Abort("Expected exactly one organization.");
  for (const [key] of TABLES) {
    for (const row of data[key] ?? []) {
      if (!ID_PATTERN.test(row.$id ?? "")) throw new Abort(`${key}: invalid ID ${JSON.stringify(row.$id)}`);
      if (key !== "organization" && row.organization_id !== organization) {
        throw new Abort(`${key}/${row.$id}: does not belong to the organization "${organization}".`);
      }
      // Rough protection against real contact data: test data contains no e-mail addresses.
      if (JSON.stringify(row).includes("@")) throw new Abort(`${key}/${row.$id}: contains "@" – do not upload real contact data.`);
    }
  }
  return organization;
}

/** Plans all writes: table, row ID, data (without $id) and permissions from the core. */
export function planWrites(data: TestData, permissionTemplate: Record<string, unknown>, team: string): WriteStep[] {
  const plan: WriteStep[] = [];
  for (const [key, table] of TABLES) {
    const template = permissionTemplate[table];
    if (!Array.isArray(template)) throw new Abort(`No row permissions for table "${table}" in the core.`);
    const permissions = template.map((p) => String(p).replaceAll(PLACEHOLDER, team));
    for (const { $id, ...values } of data[key] ?? []) {
      plan.push({ table, id: $id, data: values, permissions });
    }
  }
  return plan;
}

/** IDs of the made-up test organizations that may exist in the test project. */
export const TEST_ORGANIZATIONS = new Set(["sample_org", "sample_school"]);

/**
 * Throws `Abort` if the target project contains organizations other than the made-up ones.
 * `response` is Appwrite's answer to "list rows of a table of organizations"
 * (`organizations`, or `einrichtungen` before migration 003).
 */
export function checkTargetProject(response: { rows?: unknown; total?: unknown } | null | undefined): void {
  const rows: { $id?: unknown }[] | null = Array.isArray(response?.rows) ? response.rows : null;
  if (!rows || !response || typeof response.total !== "number") throw new Abort("Unexpected answer while checking the target project.");
  if (response.total > rows.length) throw new Abort(`The target project contains ${response.total} organizations – probably not a test project.`);
  const foreign = rows.map((r) => String(r.$id)).filter((id) => !TEST_ORGANIZATIONS.has(id));
  if (foreign.length) {
    throw new Abort(`The target project contains other organizations (${foreign.length}) – probably not a test project. Nothing written.`);
  }
}

function headers(config: Config): Record<string, string> {
  return { "content-type": "application/json", "x-appwrite-project": config.project ?? "", "x-appwrite-key": config.apiKey ?? "" };
}

async function readOrganizations(config: Config) {
  const address = `${config.endpoint}/tablesdb/${config.database}/tables/organizations/rows`;
  const response = await fetch(address, { headers: headers(config) });
  if (!response.ok) throw new Abort(`Target project not readable (HTTP ${response.status}).`);
  return (await response.json()) as { rows?: unknown; total?: unknown };
}

async function writeRow(config: Config, step: WriteStep) {
  const address = `${config.endpoint}/tablesdb/${config.database}/tables/${step.table}/rows/${step.id}`;
  const response = await fetch(address, {
    method: "PUT", // upsert: create or replace
    headers: headers(config),
    body: JSON.stringify({ data: step.data, permissions: step.permissions }),
  });
  if (!response.ok) {
    const text = (await response.text()).slice(0, 300);
    throw new Error(`${step.table}/${step.id}: HTTP ${response.status} ${text}`);
  }
}

async function main() {
  const config = checkEnvironment(process.env, process.argv.slice(2));
  const data: TestData = JSON.parse(readFileSync(resolve(here, "test-data", "sample-org.json"), "utf8"));
  const permissions = JSON.parse(readFileSync(resolve(here, "row-permissions.json"), "utf8"));
  const organization = checkData(data);
  const plan = planWrites(data, permissions, organization); // team ID = organization ID

  console.log(`Organization "${organization}" (= team), database "${config.database}"`);
  for (const [, table] of TABLES) {
    const steps = plan.filter((s) => s.table === table);
    const first = steps[0];
    if (first) console.log(`  ${table}: ${steps.length} rows, permissions ${first.permissions.join(", ")}`);
  }
  if (!config.write) {
    console.log("Dry run – nothing written. To write: --write --project=<ID of the test project>");
    return;
  }
  checkTargetProject(await readOrganizations(config));
  console.log(`Writing ${plan.length} rows to project "${config.project}" …`);
  for (const step of plan) await writeRow(config, step);
  console.log("Done.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e: unknown) => {
    console.error(e instanceof Abort ? `Stopped: ${e.message}` : e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
