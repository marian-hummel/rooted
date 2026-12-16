// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Sign-in through Appwrite (email and password) via REST, without an extra library.
// How it works: the app signs the user in with the server key; Appwrite returns the
// session secret in the response body. It is stored ONLY in an httpOnly cookie (scripts in
// the browser cannot read it). Roles come from the team membership in the organization
// (team ID = organization ID) and are read again from the server on every request.

import type { Fetcher, FetchConfig } from "./appwrite";

export const COOKIE_NAME = "rooted_session";
/** Name of the cookie before the English renaming (Dec 2026); only deleted on sign-out. */
export const LEGACY_COOKIE_NAME = "rooted_sitzung";
/** Lifetime of the cookie in seconds (7 days); Appwrite also limits the session itself. */
export const COOKIE_MAX_AGE = 7 * 24 * 60 * 60;

/** The signed-in user with their roles in the organization. */
export interface User {
  id: string;
  name: string;
  /** Roles in the organization's team, e.g. ["owner"] or ["edit_structure", "dept_kita"]. */
  roles: string[];
  /** Appwrite labels of the account, e.g. "operator". */
  labels: string[];
}

const encode = encodeURIComponent;
/** Longest user agent passed on to Appwrite (characters). */
const MAX_USER_AGENT_LENGTH = 512;
const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;
const headersFor = (config: FetchConfig, extra: Record<string, string> = {}) => ({
  "X-Appwrite-Project": config.project,
  Accept: "application/json",
  ...extra,
});
const asStrings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : []);

/**
 * Signs in. Result: the session secret, or null for wrong credentials.
 * On purpose NO difference between "unknown account" and "wrong password" (stops people
 * from finding out which accounts exist).
 */
export async function signIn(config: FetchConfig, email: string, password: string, fetcher: Fetcher = fetch, userAgent = ""): Promise<string | null> {
  if (email.length > 320 || password.length > 256 || !email || !password) return null;
  const response = await fetcher(`${config.endpoint}/account/sessions/email`, {
    method: "POST",
    headers: headersFor(config, {
      "X-Appwrite-Key": config.apiKey,
      "Content-Type": "application/json",
      // So the session in Appwrite shows the user's browser, not the server (Issue #165).
      ...(userAgent ? { "X-Forwarded-User-Agent": userAgent.slice(0, MAX_USER_AGENT_LENGTH) } : {}),
    }),
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });
  if (response.status === 401 || response.status === 400 || response.status === 429) return null;
  if (!response.ok) throw new Error(`Sign-in failed (HTTP ${response.status}).`);
  const data = (await response.json()) as { secret?: unknown };
  return typeof data.secret === "string" && data.secret ? data.secret : null;
}

/**
 * Reads the user and their roles for a session secret. null = not (or no longer) signed in.
 * Who is not a member of the organization's team has no roles (roles = []).
 */
export async function loadUser(config: FetchConfig, secret: string | undefined, fetcher: Fetcher = fetch): Promise<User | null> {
  if (!secret || secret.length > 512) return null;
  const organizationId = config.organizationId ?? "";
  const accountResponse = await fetcher(`${config.endpoint}/account`, { headers: headersFor(config, { "X-Appwrite-Session": secret }), cache: "no-store" });
  if (accountResponse.status === 401) return null;
  if (!accountResponse.ok) throw new Error(`Loading the account failed (HTTP ${accountResponse.status}).`);
  const account = (await accountResponse.json()) as { $id?: unknown; name?: unknown; labels?: unknown };
  if (typeof account.$id !== "string" || !ID_PATTERN.test(account.$id)) return null;

  let roles: string[] = [];
  if (ID_PATTERN.test(organizationId)) {
    const url = new URL(`${config.endpoint}/teams/${encode(organizationId)}/memberships`);
    url.searchParams.append("queries[]", JSON.stringify({ method: "equal", attribute: "userId", values: [account.$id] }));
    // Read with the server key: the roles must not depend on the privacy settings of the
    // member list.
    const membershipResponse = await fetcher(url, { headers: headersFor(config, { "X-Appwrite-Key": config.apiKey }), cache: "no-store" });
    if (!membershipResponse.ok) throw new Error(`Loading the membership failed (HTTP ${membershipResponse.status}).`);
    const memberships = ((await membershipResponse.json()) as { memberships?: { userId?: unknown; confirm?: unknown; roles?: unknown }[] }).memberships ?? [];
    // Only confirmed memberships count (an invitation alone gives no permissions).
    const own = memberships.find((m) => m.userId === account.$id && m.confirm === true);
    roles = own ? asStrings(own.roles) : [];
  }
  return { id: account.$id, name: typeof account.name === "string" ? account.name : "", roles, labels: asStrings(account.labels) };
}

/** Ends the session in Appwrite (errors here do no harm: the cookie is deleted anyway). */
export async function signOut(config: FetchConfig, secret: string, fetcher: Fetcher = fetch): Promise<void> {
  try {
    await fetcher(`${config.endpoint}/account/sessions/current`, { method: "DELETE", headers: headersFor(config, { "X-Appwrite-Session": secret }), cache: "no-store" });
  } catch {
    /* network error: the session expires in Appwrite by itself */
  }
}
