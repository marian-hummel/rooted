// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Change log (issue #46): reads the table `change_log` with the user's SESSION – Appwrite
// decides through the row permissions who may see the log (only admins).
// Only a user ID is stored, no name and no email.

import type { Fetcher, FetchConfig } from "./appwrite";
import type { m } from "./i18n";

export interface ChangeLogEntry {
  id: string;
  time: string;
  type: string;
  object: string;
  actor: string;
  source: string;
  result: string;
}

/** Appwrite returns at most 100 rows per request. */
const MAX_ENTRIES = 100;

/** Keeps only text, replaces control characters with spaces and cuts it to `max` characters. */
const short = (value: unknown, max = 64): string => (typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, " ").slice(0, max) : "");

/** Reads the answer of Appwrite strictly: only known fields, lengths limited (column sizes). */
export function readChangeLog(response: unknown): ChangeLogEntry[] {
  const rows = (response as { rows?: unknown } | null)?.rows;
  if (!Array.isArray(rows)) return [];
  return rows.map((row: Record<string, unknown>) => ({
    id: short(row.$id, 36),
    time: short(row.$createdAt, 40),
    type: short(row.type, 32),
    object: short(row.object_id, 36),
    actor: short(row.actor, 128),
    source: short(row.source, 32),
    result: short(row.result, 32),
  }));
}

/** The latest entries of the organization, newest first. */
export async function loadChangeLog(
  config: Pick<FetchConfig, "endpoint" | "project" | "database">,
  secret: string,
  organizationId: string,
  limit = MAX_ENTRIES,
  fetcher: Fetcher = fetch,
): Promise<ChangeLogEntry[]> {
  const url = new URL(`${config.endpoint}/tablesdb/${encodeURIComponent(config.database)}/tables/change_log/rows`);
  for (const q of [
    { method: "equal", attribute: "organization_id", values: [organizationId] },
    { method: "orderDesc", attribute: "$createdAt" },
    { method: "limit", values: [Math.min(Math.max(limit, 1), MAX_ENTRIES)] },
  ]) {
    url.searchParams.append("queries[]", JSON.stringify(q));
  }
  // With the user's session, NOT with the server key: Appwrite checks the row permissions.
  const response = await fetcher(url, {
    headers: { "X-Appwrite-Project": config.project, "X-Appwrite-Session": secret, Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Reading the change log failed (HTTP ${response.status}).`);
  return readChangeLog(await response.json());
}

/** Message key (app/messages) of each change type; unknown types are shown as plain text. */
export const TYPE_MESSAGE_KEYS: Record<string, "change_create_position" | "change_move_position" | "change_assign_department" | "change_remove_position" | "change_position_content" | "change_position_person"> = {
  create_position: "change_create_position",
  move_position: "change_move_position",
  assign_department: "change_assign_department",
  remove_position: "change_remove_position",
  position_content: "change_position_content",
  position_person: "change_position_person",
};
