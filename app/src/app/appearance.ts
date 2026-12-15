// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Server action "Save for everyone": writes the appearance of the organization.
// Checked in three layers: (1) permission from the team role with the Rust core, (2) contrast
// with the Rust core, (3) Appwrite itself through the row permissions – it is written with the
// user's session, not with the server key.

"use server";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cookies, headers } from "next/headers";
import { fetchRows } from "../lib/appwrite";
import { readConfig } from "../lib/config";
import { type Core, loadCoreFromBytes } from "../lib/core";
import { errorText } from "../lib/error-texts";
import { COOKIE_NAME, loadUser } from "../lib/session";
import { readSettings, toServerText } from "../lib/settings";

/** Size of the column `appearance.theme_json` (characters). */
const MAX_THEME_LENGTH = 2000;

export interface AppearanceResult {
  ok: boolean;
  /** Readable message (when refused) or a short code, otherwise empty. */
  message: string;
}

let core: Core | null = null;
async function serverCore(): Promise<Core> {
  core ??= loadCoreFromBytes(await readFile(join(process.cwd(), "public", "core", "core_bg.wasm")));
  return core;
}

export async function saveAppearance(raw: string, language = "de"): Promise<AppearanceResult> {
  const secret = (await cookies()).get(COOKIE_NAME)?.value;
  let config;
  try {
    config = readConfig(await headers());
  } catch {
    return { ok: false, message: "server_error" };
  }
  try {
    const user = await loadUser(config, secret);
    if (!user) return { ok: false, message: "not_signed_in" };
    const c = await serverCore();
    const decision = c.can(user.roles, "edit_appearance");
    if (!("allowed" in decision) || !decision.allowed) return { ok: false, message: errorText("reason" in decision ? decision.reason : null, language) };

    // Only save what is allowed: first read strictly, then write again.
    const settings = readSettings(raw);
    const findings = c.checkColors(settings.colors);
    if (findings.length > 0) return { ok: false, message: errorText(findings[0], language) };
    const text = toServerText(settings);
    if (text.length > MAX_THEME_LENGTH) return { ok: false, message: "request_too_large" };

    const row = (await fetchRows<{ $id: string }>(config, "appearance", config.organizationId))[0];
    if (!row) return { ok: false, message: "server_error" };
    const response = await fetch(`${config.endpoint}/tablesdb/${encodeURIComponent(config.database)}/tables/appearance/rows/${encodeURIComponent(row.$id)}`, {
      method: "PATCH",
      headers: { "X-Appwrite-Project": config.project, "X-Appwrite-Session": secret ?? "", "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ data: { theme_json: text } }),
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, message: response.status === 401 || response.status === 403 ? "not_allowed" : "server_error" };
    return { ok: true, message: "" };
  } catch (e) {
    console.error("Saving the appearance failed:", e instanceof Error ? e.message : e);
    return { ok: false, message: "server_error" };
  }
}
