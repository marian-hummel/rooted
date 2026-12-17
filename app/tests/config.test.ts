// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { ConfigError, readConfig } from "../src/lib/config";

const headers = (values: Record<string, string> = {}) => ({ get: (n: string) => values[n.toLowerCase()] ?? null });
const base = {
  APPWRITE_SITE_API_ENDPOINT: "https://fra.cloud.appwrite.io/v1/",
  APPWRITE_SITE_PROJECT_ID: "proj123",
  ROOTED_ORGANIZATION_ID: "sample_school",
};

test("the default is always the test environment", () => {
  const c = readConfig(headers({ "x-appwrite-key": "k" }), base);
  assert.equal(c.environment, "test");
  assert.equal(c.database, "rooted");
  assert.equal(c.endpoint, "https://fra.cloud.appwrite.io/v1"); // without a slash at the end
});

test("live only with explicit confirmation", () => {
  const env = { ...base, ROOTED_ENVIRONMENT: "live" };
  assert.throws(() => readConfig(headers({ "x-appwrite-key": "k" }), env), ConfigError);
  const ok = readConfig(headers({ "x-appwrite-key": "k" }), { ...env, ROOTED_LIVE_CONFIRMED: "yes" });
  assert.equal(ok.environment, "live");
  // Typos or other values do not unlock live mode:
  for (const v of ["Yes", "true", "1", "ja", ""]) {
    assert.throws(() => readConfig(headers({ "x-appwrite-key": "k" }), { ...env, ROOTED_LIVE_CONFIRMED: v }), ConfigError);
  }
});

test("an unknown environment is rejected", () => {
  for (const e of ["prod", "production", "dev", "LIVE ", "staging"]) {
    assert.throws(() => readConfig(headers({ "x-appwrite-key": "k" }), { ...base, ROOTED_ENVIRONMENT: e }), ConfigError, e);
  }
});

test("the address must be encrypted (except locally)", () => {
  const withEndpoint = (endpoint: string) => () => readConfig(headers({ "x-appwrite-key": "k" }), { ...base, APPWRITE_SITE_API_ENDPOINT: endpoint });
  assert.throws(withEndpoint("http://appwrite.example.org/v1"), ConfigError);
  assert.throws(withEndpoint("ftp://x"), ConfigError);
  assert.throws(withEndpoint(""), ConfigError);
  assert.throws(withEndpoint("http://localhost.evil.example/v1"), ConfigError);
  assert.doesNotThrow(withEndpoint("http://localhost:8080/v1"));
  assert.doesNotThrow(withEndpoint("http://127.0.0.1/v1"));
});

test("the key comes from the request header, otherwise from the .env file", () => {
  assert.equal(readConfig(headers({ "x-appwrite-key": "from-header" }), { ...base, APPWRITE_API_KEY: "from-env" }).apiKey, "from-header");
  assert.equal(readConfig(headers(), { ...base, APPWRITE_API_KEY: "from-env" }).apiKey, "from-env");
  assert.throws(() => readConfig(headers(), base), ConfigError);
});

test("invalid IDs are rejected", () => {
  const env = (extra: Record<string, string>) => ({ ...base, ...extra });
  const h = headers({ "x-appwrite-key": "k" });
  assert.throws(() => readConfig(h, env({ APPWRITE_SITE_PROJECT_ID: "a/b" })), ConfigError);
  assert.throws(() => readConfig(h, env({ APPWRITE_SITE_PROJECT_ID: "" })), ConfigError);
  assert.throws(() => readConfig(h, env({ ROOTED_DATABASE_ID: "../x" })), ConfigError);
  assert.throws(() => readConfig(h, env({ ROOTED_ORGANIZATION_ID: "a b" })), ConfigError);
});

test("error messages never contain the key", () => {
  try {
    readConfig(headers({ "x-appwrite-key": "SECRET-123" }), { ...base, ROOTED_ENVIRONMENT: "live" });
    assert.fail("should have thrown an error");
  } catch (e) {
    assert.ok(!String((e as Error).message).includes("SECRET-123"));
  }
});

test("an old (German) variable name without the new one stops the start and names the new variable", () => {
  const pairs: [string, string][] = [
    ["UMGEBUNG", "ROOTED_ENVIRONMENT"],
    ["ROOTED_EINRICHTUNG_ID", "ROOTED_ORGANIZATION_ID"],
    ["ROOTED_DATENBANK_ID", "ROOTED_DATABASE_ID"],
    ["ROOTED_LIVE_BESTAETIGT", "ROOTED_LIVE_CONFIRMED"],
    ["ROOTED_CACHE_SEKUNDEN", "ROOTED_CACHE_SECONDS"],
    ["ROOTED_BEARBEITEN_VORSCHAU", "ROOTED_EDIT_PREVIEW"],
  ];
  for (const [oldName, newName] of pairs) {
    const env: Record<string, string> = { ...base, APPWRITE_API_KEY: "k", [oldName]: "live" };
    delete env[newName];
    assert.throws(() => readConfig(headers(), env), (e: unknown) => e instanceof ConfigError && e.message.includes(newName), oldName);
  }
});

test("a half-renamed live site never falls back to test mode", () => {
  // Live with the old names only: must fail, not run as "test".
  assert.throws(() => readConfig(headers(), { ...base, APPWRITE_API_KEY: "k", UMGEBUNG: "live", ROOTED_LIVE_BESTAETIGT: "ja" }), ConfigError);
});

test("if old and new variable names are both set, the new one is used", () => {
  const c = readConfig(headers(), {
    ...base, APPWRITE_API_KEY: "k",
    UMGEBUNG: "test", ROOTED_ENVIRONMENT: "live", ROOTED_LIVE_BESTAETIGT: "ja", ROOTED_LIVE_CONFIRMED: "yes",
    ROOTED_EINRICHTUNG_ID: "old", ROOTED_DATENBANK_ID: "old", ROOTED_DATABASE_ID: "rooted2",
    ROOTED_CACHE_SEKUNDEN: "99", ROOTED_CACHE_SECONDS: "5",
  });
  assert.equal(c.environment, "live");
  assert.equal(c.organizationId, "sample_school");
  assert.equal(c.database, "rooted2");
  assert.equal(c.cacheSeconds, 5);
});

test("without any switch, names without consent stay hidden (issue #145)", () => {
  const key = headers({ "x-appwrite-key": "k" });
  assert.equal(readConfig(key, base).showAllNames, false);
  assert.equal(readConfig(key, { ...base, ROOTED_ENVIRONMENT: "test" }).showAllNames, false);
});

test("showing all names needs the explicit test switch and never works in live mode", () => {
  const key = headers({ "x-appwrite-key": "k" });
  assert.equal(readConfig(key, { ...base, ROOTED_TEST_SHOW_ALL_NAMES: "yes" }).showAllNames, true);
  assert.equal(readConfig(key, { ...base, ROOTED_TEST_SHOW_ALL_NAMES: "true" }).showAllNames, false);
  const live = { ...base, ROOTED_ENVIRONMENT: "live", ROOTED_LIVE_CONFIRMED: "yes", ROOTED_TEST_SHOW_ALL_NAMES: "yes" };
  assert.equal(readConfig(key, live).showAllNames, false);
});
