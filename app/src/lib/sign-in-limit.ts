// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Limit on failed sign-ins (Issue #165). The app signs users in with the server key, and
// Appwrite does not rate-limit requests made with a key. Without this limit anyone could
// try unlimited passwords through the sign-in page.
// Failed attempts are counted per email address and per client address (IP). The counter
// lives in the server's memory: it protects each server instance (assumption, see #165).
// The clock is passed in, so the rule can be tested without waiting.

/** Time window in which failed attempts are counted (15 minutes). */
export const WINDOW_MS = 15 * 60 * 1000;
/** Failed attempts per email address within the window before sign-in is blocked. */
export const MAX_FAILURES_PER_EMAIL = 5;
/** Failed attempts per client address within the window (higher: schools share one address). */
export const MAX_FAILURES_PER_CLIENT = 30;
/** Most keys kept in memory; protects the server from filling up its memory. */
export const MAX_KEYS = 10_000;

interface Entry {
  failures: number;
  /** When the window of this entry started (milliseconds). */
  since: number;
}

export class SignInLimit {
  private readonly entries = new Map<string, Entry>();

  /** True when a sign-in for this email from this client may be tried now. */
  isAllowed(email: string, client: string, now: number): boolean {
    return (
      this.failures(emailKey(email), now) < MAX_FAILURES_PER_EMAIL &&
      this.failures(clientKey(client), now) < MAX_FAILURES_PER_CLIENT
    );
  }

  /** Counts one failed attempt for the email and the client. */
  recordFailure(email: string, client: string, now: number): void {
    this.add(emailKey(email), now);
    this.add(clientKey(client), now);
  }

  /** A successful sign-in clears the counter of the email (not of the client). */
  recordSuccess(email: string): void {
    this.entries.delete(emailKey(email));
  }

  private failures(key: string, now: number): number {
    const entry = this.entries.get(key);
    if (!entry || now - entry.since >= WINDOW_MS) return 0;
    return entry.failures;
  }

  private add(key: string, now: number): void {
    const entry = this.entries.get(key);
    if (entry && now - entry.since < WINDOW_MS) {
      entry.failures += 1;
      return;
    }
    this.entries.delete(key);
    if (this.entries.size >= MAX_KEYS) this.dropExpiredOrOldest(now);
    this.entries.set(key, { failures: 1, since: now });
  }

  private dropExpiredOrOldest(now: number): void {
    for (const [key, entry] of this.entries) {
      if (now - entry.since >= WINDOW_MS) this.entries.delete(key);
    }
    // Map keeps insertion order: the first key is the oldest one.
    if (this.entries.size >= MAX_KEYS) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
  }
}

const emailKey = (email: string) => `email:${email.trim().toLowerCase()}`;
const clientKey = (client: string) => `client:${client}`;

/**
 * Address of the browser from the request headers. Takes the last entry of
 * `X-Forwarded-For`, which the hosting proxy adds; earlier entries can be faked by the
 * client. Faking it only weakens the per-client limit, never the per-email limit.
 */
export function clientAddress(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for");
  const last = forwarded?.split(",").map((part) => part.trim()).filter(Boolean).pop();
  return last || headers.get("x-real-ip")?.trim() || "unknown";
}

/** One shared limit for the whole server process. */
export const signInLimit = new SignInLimit();
