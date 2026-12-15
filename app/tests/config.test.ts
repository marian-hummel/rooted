// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
import test from "node:test";
import assert from "node:assert/strict";
import { ConfigError, readConfig } from "../src/lib/config";

const headers = (values: Record<string, string> = {}) => ({ get: (n: string) => values[n.toLowerCase()] ?? null });
const base = {
  APPWRITE_SITE_API_ENDPOINT: "https://fra.cloud.appwrite.io/v1/",
  APPWRITE_SITE_PROJECT_ID: "proj123",
  ROOTED_ORGANIZATION_ID: "musterschule",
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
