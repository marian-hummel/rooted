// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Configuration only through environment variables (see .env.example).
// Most important rule: without an explicit live confirmation the app ALWAYS runs
// as the test environment (with made-up data).

/** Error with a message that is safe to show to visitors. */
export class ConfigError extends Error {}

/** The checked configuration. */
export interface Config {
  environment: "test" | "live";
  endpoint: string;
  project: string;
  apiKey: string;
  database: string;
  organizationId: string;
  cacheSeconds: number;
  editPreview: boolean;
  /** Show all (made-up) names without consent – only on purpose in the test environment (issue #145). */
  showAllNames: boolean;
}

/** Only the method `get` of the request headers is needed (makes tests easier). */
export interface RequestHeaders {
  get(name: string): string | null;
}

/** IDs of Appwrite projects, databases and organizations. */
const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;

/**
 * Old (German) variable names before the English renaming (Dec 2026) → new names.
 * If only the old name is set, the app refuses to start: otherwise a half-renamed live site
 * would quietly fall back to the test settings (and, for example, show all names).
 * If both are set, the new name is used (the hosted Site carries both for a short time).
 */
const LEGACY_VARIABLES: Record<string, string> = {
  UMGEBUNG: "ROOTED_ENVIRONMENT",
  ROOTED_EINRICHTUNG_ID: "ROOTED_ORGANIZATION_ID",
  ROOTED_DATENBANK_ID: "ROOTED_DATABASE_ID",
  ROOTED_LIVE_BESTAETIGT: "ROOTED_LIVE_CONFIRMED",
  ROOTED_CACHE_SEKUNDEN: "ROOTED_CACHE_SECONDS",
  ROOTED_BEARBEITEN_VORSCHAU: "ROOTED_EDIT_PREVIEW",
};

/**
 * Reads the settings. `headers` are the request headers: Appwrite Sites sends a
 * short-lived server key with every request (`x-appwrite-key`), which has only the
 * permissions allowed for the site. So no key has to be stored. Locally,
 * APPWRITE_API_KEY from the .env file can be used instead.
 */
export function readConfig(
  headers: RequestHeaders | null | undefined,
  environmentVariables: Record<string, string | undefined> = process.env,
): Config {
  const env = environmentVariables;

  for (const [oldName, newName] of Object.entries(LEGACY_VARIABLES)) {
    if (env[oldName] !== undefined && env[newName] === undefined) {
      throw new ConfigError(`The old setting ${oldName} is still used. Please rename it to ${newName} (values in English, e.g. “yes” instead of “ja”).`);
    }
  }

  const environment = (env.ROOTED_ENVIRONMENT || "test").toLowerCase();
  if (environment !== "test" && environment !== "live") {
    throw new ConfigError("ROOTED_ENVIRONMENT must be “test” or “live”.");
  }
  // Live only with an extra, deliberate confirmation (protects against mix-ups).
  if (environment === "live" && env.ROOTED_LIVE_CONFIRMED !== "yes") {
    throw new ConfigError("Live mode is not confirmed (ROOTED_LIVE_CONFIRMED).");
  }

  const endpoint = (env.APPWRITE_SITE_API_ENDPOINT || env.APPWRITE_ENDPOINT || "").replace(/\/+$/, "");
  const isAllowed = endpoint.startsWith("https://") || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(endpoint);
  if (!isAllowed) {
    throw new ConfigError("The Appwrite address is missing or not encrypted (https).");
  }

  const project = env.APPWRITE_SITE_PROJECT_ID || env.APPWRITE_PROJECT_ID || "";
  if (!ID_PATTERN.test(project)) {
    throw new ConfigError("The Appwrite project is missing or invalid.");
  }

  const apiKey = (headers && headers.get && headers.get("x-appwrite-key")) || env.APPWRITE_API_KEY || "";
  if (!apiKey) {
    throw new ConfigError("No access key for Appwrite is available.");
  }

  const database = env.ROOTED_DATABASE_ID || "rooted";
  const organizationId = env.ROOTED_ORGANIZATION_ID || "";
  if (!ID_PATTERN.test(database)) throw new ConfigError("ROOTED_DATABASE_ID is invalid.");
  if (organizationId && !ID_PATTERN.test(organizationId)) throw new ConfigError("ROOTED_ORGANIZATION_ID is invalid.");

  // Short cache for the data (seconds, 0 = off). Speeds up repeated requests, but may only
  // be used while the view is the same for everybody (not signed in).
  const cache = Number(env.ROOTED_CACHE_SECONDS ?? 20);
  const cacheSeconds = Number.isFinite(cache) ? Math.min(Math.max(cache, 0), 300) : 20;
  // Draft mode to try out editing – only in the test environment. Real permissions
  // (sign-in, roles) are checked on the server.
  const editPreview = environment === "test" && env.ROOTED_EDIT_PREVIEW === "yes";
  // Consent filter is ALWAYS on (issue #145). Before, a missing ROOTED_ENVIRONMENT meant "test" and
  // switched it off – a site with real data and a forgotten setting would have shown every name.
  // Only an explicit ROOTED_ENVIRONMENT=test plus ROOTED_TEST_ALL_NAMES=yes shows all made-up names.
  const showAllNames =
    environment === "test" && env.ROOTED_ENVIRONMENT?.toLowerCase() === "test" && env.ROOTED_TEST_ALL_NAMES === "yes";
  return { environment, endpoint, project, apiKey, database, organizationId, cacheSeconds, editPreview, showAllNames };
}
