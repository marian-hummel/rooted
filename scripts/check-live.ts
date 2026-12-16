// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks after a release (Appwrite Site, auto-deploy from `main`) whether the test
// environment answers on the internet: start page, sign-in page and /status.
// Only public pages are loaded – no credentials, no database.
//
// Run it:
//   ROOTED_SITE_URL=https://my-site.appwrite.network bun scripts/check-live.ts
//   bun scripts/check-live.ts https://my-site.appwrite.network
// A deployment takes about 2–4 minutes, so the script tries up to 12 times,
// 20 seconds apart (with `--once` only one try).
// Exit code 0 = all fine, 1 = something is wrong (the message says what).

const args = process.argv.slice(2);
const once = args.includes("--once");
const base = (args.find((a) => !a.startsWith("--")) ?? process.env.ROOTED_SITE_URL ?? "").replace(/\/+$/, "");

/** Only https (or localhost) – the address comes from the environment, not from the code. */
export function checkAddress(address: string): string {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    throw new Error("Address is missing or invalid (ROOTED_SITE_URL or first argument).");
  }
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) {
    throw new Error("Only https addresses are allowed (http only for localhost).");
  }
  return url.origin;
}

/** Loads one page; returns status code and text. */
async function load(url: string): Promise<{ status: number; text: string }> {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  return { status: response.status, text: await response.text() };
}

/** Runs all checks once; returns the list of problems (empty = good). */
export async function checkOnce(origin: string): Promise<string[]> {
  const problems: string[] = [];
  for (const path of ["/", "/sign-in"]) {
    try {
      const { status } = await load(origin + path);
      if (status !== 200) problems.push(`${path}: HTTP ${status} instead of 200`);
    } catch (e) {
      problems.push(`${path}: not reachable (${(e as Error).message})`);
    }
  }
  try {
    const { status, text } = await load(`${origin}/status`);
    const data = JSON.parse(text) as { ok?: boolean; environment?: string };
    if (status !== 200 || data.ok !== true) problems.push(`/status: does not report "ok" (HTTP ${status})`);
    // Safety: this project only works with the test environment.
    if (data.environment !== "test") problems.push(`/status: environment is "${data.environment}" instead of "test"`);
  } catch (e) {
    problems.push(`/status: unreadable (${(e as Error).message})`);
  }
  return problems;
}

if (import.meta.main) {
  const origin = checkAddress(base);
  const tries = once ? 1 : 12;
  let problems: string[] = [];
  for (let i = 1; i <= tries; i++) {
    problems = await checkOnce(origin);
    if (problems.length === 0) break;
    if (i < tries) await new Promise((r) => setTimeout(r, 20_000));
  }
  if (problems.length > 0) {
    console.error("Live check failed:\n- " + problems.join("\n- "));
    process.exit(1);
  }
  console.log(`Live check passed: ${origin} (start, sign-in, /status, environment "test").`);
}
