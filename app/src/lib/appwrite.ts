// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Lean access to the Appwrite database through its REST interface.
// On purpose without an extra library (only `fetch`), so that the code stays easy to follow.
// Every query is limited to ONE organization (tenant separation).

import type { Config } from "./config";
import type { LoadedColumns } from "./core";
import type { OrganizationRow, RawData, Tables } from "./types";

const PAGE_SIZE = 100; // Appwrite returns at most 100 rows per request
// Upper limit per table: ONE row more than the core accepts (10,000). So too big data reaches
// the core, which refuses it with a clear message – it is never cut off silently (issue #146).
const MAX_ROWS = 10_001;
const MAX_PAGES = Math.ceil(MAX_ROWS / PAGE_SIZE);

const encode = encodeURIComponent;

/** Like `fetch`; tests pass a fake. */
export type Fetcher = (url: string | URL, init?: RequestInit) => Promise<Response>;

/** The parts of the configuration that are needed for loading. */
export type FetchConfig = Pick<Config, "endpoint" | "project" | "apiKey" | "database"> &
  Partial<Pick<Config, "organizationId" | "cacheSeconds">>;

/**
 * Fetches ALL rows of a table for one organization (page by page). With `columns`, Appwrite sends
 * only these columns (`select`; it must contain `$id`, which paging needs) – issue #146.
 */
export async function fetchRows<T extends { $id: string } = { $id: string }>(
  config: FetchConfig,
  table: string,
  organizationId: string,
  fetcher: Fetcher = fetch,
  columns?: string[],
): Promise<T[]> {
  const rows: T[] = [];
  let lastId: string | null = null;

  for (let page = 0; page < MAX_PAGES; page++) {
    const queries: { method: string; attribute?: string; values: unknown[] }[] = [
      { method: "equal", attribute: "organization_id", values: [organizationId] },
      { method: "limit", values: [PAGE_SIZE] },
    ];
    if (lastId) queries.push({ method: "cursorAfter", values: [lastId] });
    if (columns) queries.push({ method: "select", values: columns.includes("$id") ? columns : ["$id", ...columns] });

    const url = new URL(
      `${config.endpoint}/tablesdb/${encode(config.database)}/tables/${encode(table)}/rows`,
    );
    for (const q of queries) url.searchParams.append("queries[]", JSON.stringify(q));

    const response = await fetcher(url, {
      headers: {
        "X-Appwrite-Project": config.project,
        "X-Appwrite-Key": config.apiKey,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!response.ok) {
      // No details to the outside: keys and addresses do not belong in error messages.
      throw new Error(`Appwrite request for table “${table}” failed (HTTP ${response.status}).`);
    }
    const data = (await response.json()) as { rows?: unknown };
    const newRows: T[] = Array.isArray(data.rows) ? data.rows : [];
    rows.push(...newRows);
    const lastRow = newRows[newRows.length - 1];
    if (newRows.length < PAGE_SIZE || !lastRow) break;
    lastId = lastRow.$id;
  }
  return rows.slice(0, MAX_ROWS);
}

// Cache in the server's memory: the same request within a few seconds needs no new
// database requests. The cache key never contains the secret.
const cache = new Map<string, { until: number; data: RawData }>();
const MAX_CACHE_ENTRIES = 20;

/**
 * Loads everything the tree view needs, in parallel (with a short cache). `columns` comes from the
 * core (`loadedColumns()`): per table only the columns the display needs, so unneeded data (email
 * addresses, photos, external IDs) is not loaded and does not count towards the size limit (#146).
 */
export async function loadOrgChart(
  config: FetchConfig,
  fetcher: Fetcher = fetch,
  now: () => number = Date.now,
  columns: LoadedColumns = {},
): Promise<RawData> {
  const seconds = config.cacheSeconds ?? 0;
  if (seconds <= 0) return loadOrgChartFresh(config, fetcher, columns);
  const key = `${config.endpoint}|${config.project}|${config.database}|${config.organizationId}`;
  const hit = cache.get(key);
  if (hit && hit.until > now()) return hit.data;
  const data = await loadOrgChartFresh(config, fetcher, columns);
  const oldest = cache.keys().next().value;
  if (cache.size >= MAX_CACHE_ENTRIES && oldest !== undefined) cache.delete(oldest);
  cache.set(key, { until: now() + seconds * 1000, data });
  return data;
}

async function loadOrgChartFresh(config: FetchConfig, fetcher: Fetcher, columns: LoadedColumns): Promise<RawData> {
  const id = config.organizationId ?? "";
  const [organization, departments, positions, people, assignments, symbols, markers] = await Promise.all([
    fetchOrganization(config, id, fetcher),
    fetchRows<Tables["departments"][number]>(config, "departments", id, fetcher, columns.departments),
    fetchRows<Tables["positions"][number]>(config, "positions", id, fetcher, columns.positions),
    fetchRows<Tables["people"][number]>(config, "people", id, fetcher, columns.people),
    fetchRows<Tables["assignments"][number]>(config, "assignments", id, fetcher, columns.assignments),
    fetchRows<Tables["symbols"][number]>(config, "symbols", id, fetcher, columns.symbols),
    fetchRows<Tables["markers"][number]>(config, "markers", id, fetcher, columns.markers),
  ]);
  return { organization, departments, positions, people, assignments, symbols, markers };
}

async function fetchOrganization(config: FetchConfig, id: string, fetcher: Fetcher): Promise<OrganizationRow | null> {
  const url = `${config.endpoint}/tablesdb/${encode(config.database)}/tables/organizations/rows/${encode(id)}`;
  const response = await fetcher(url, {
    headers: { "X-Appwrite-Project": config.project, "X-Appwrite-Key": config.apiKey, Accept: "application/json" },
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Appwrite request for the organization failed (HTTP ${response.status}).`);
  return (await response.json()) as OrganizationRow;
}

/**
 * True when the whole team of the organization may read the row (`read("team:<id>")`).
 * Team ID = organization ID. Only members of that team can give this permission: Appwrite allows
 * permissions only for roles you hold yourself. A member of another organization can change the
 * column `organization_id` of their own row, but cannot add this permission. So the check keeps
 * organizations apart even though the server key sees every row.
 */
export function readableByTeam(row: { $permissions?: unknown }, teamId: string): boolean {
  return teamId !== "" && Array.isArray(row.$permissions) && row.$permissions.includes(`read("team:${teamId}")`);
}

/** The appearance row of the organization: the first row its own team may read, or undefined. */
export async function findAppearanceRow<T extends { $id: string; $permissions?: unknown }>(
  config: FetchConfig,
  fetcher: Fetcher = fetch,
): Promise<T | undefined> {
  const id = config.organizationId ?? "";
  const rows = await fetchRows<T>(config, "appearance", id, fetcher);
  return rows.find((row) => readableByTeam(row, id));
}

/** The stored appearance of the organization (one row) or null. */
export async function loadAppearance(config: FetchConfig, fetcher: Fetcher = fetch): Promise<{ id: string; theme_json: string | null } | null> {
  const row = await findAppearanceRow<{ $id: string; $permissions?: unknown; theme_json?: string | null }>(config, fetcher);
  return row ? { id: row.$id, theme_json: typeof row.theme_json === "string" ? row.theme_json : null } : null;
}
