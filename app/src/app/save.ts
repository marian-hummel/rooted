// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Server action "Save": calls the Appwrite Function `changes` with the session of the
// signed-in user. The Function has the final say (permissions, rules); the app only sends.

"use server";

import { cookies, headers } from "next/headers";
import { readConfig } from "../lib/config";
import type { CoreMessage } from "../lib/core";
import type { SaveRequest } from "../lib/save";
import { COOKIE_NAME } from "../lib/session";

/** Upper limit for the request body (characters). */
const MAX_BODY_LENGTH = 200_000;

export interface SaveResult {
  ok: boolean;
  /** Messages of the core about rejected changes (codes, see error-messages.ts). */
  rejected: CoreMessage[];
  /** Short error code if the whole request failed. */
  error?: string;
}

export async function saveChanges(request: SaveRequest): Promise<SaveResult> {
  const secret = (await cookies()).get(COOKIE_NAME)?.value;
  if (!secret) return { ok: false, rejected: [], error: "not_signed_in" };
  let config;
  try {
    config = readConfig(await headers());
  } catch {
    return { ok: false, rejected: [], error: "server_error" };
  }
  // The organization is fixed – never trust what the browser says.
  const body = JSON.stringify({ ...request, organization_id: config.organizationId });
  if (body.length > MAX_BODY_LENGTH) return { ok: false, rejected: [], error: "request_too_large" };
  try {
    const response = await fetch(`${config.endpoint}/functions/changes/executions`, {
      method: "POST",
      headers: { "X-Appwrite-Project": config.project, "X-Appwrite-Session": secret, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ body, async: false, path: "/", method: "POST" }),
      cache: "no-store",
    });
    if (response.status === 401) return { ok: false, rejected: [], error: "not_signed_in" };
    if (!response.ok) return { ok: false, rejected: [], error: "server_error" };
    const execution = (await response.json()) as { responseStatusCode?: number; responseBody?: string };
    const answer = JSON.parse(execution.responseBody || "{}") as { results?: { ok: boolean; reason?: CoreMessage }[]; error?: string | { code?: string } };
    if ((execution.responseStatusCode ?? 500) >= 400) return { ok: false, rejected: [], error: typeof answer.error === "string" ? answer.error : (answer.error?.code ?? "server_error") };
    const rejected = (answer.results ?? []).flatMap((r) => (r.ok || !r.reason ? [] : [r.reason]));
    return { ok: rejected.length === 0, rejected };
  } catch (e) {
    console.error("Saving failed:", e instanceof Error ? e.message : e);
    return { ok: false, rejected: [], error: "server_error" };
  }
}
