// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Server actions for signing in and out. Next.js checks the origin of the request for
// actions itself (protection against foreign forms).

"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { readConfig } from "../../lib/config";
import { clientAddress, signInLimit } from "../../lib/sign-in-limit";
import { m } from "../../lib/i18n";
import { requestLocale } from "../../lib/request-locale";
import { COOKIE_MAX_AGE, COOKIE_NAME, LEGACY_COOKIE_NAME, signIn as signInWithAppwrite, signOut as signOutOfAppwrite } from "../../lib/session";

export interface SignInState {
  /** Message for the user (from app/messages) or null. */
  error: string | null;
}

export async function signIn(_previous: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const requestHeaders = await headers();
  const locale = await requestLocale();
  const client = clientAddress(requestHeaders);
  // Appwrite does not limit requests made with the server key, so the app limits failed
  // attempts itself (Issue #165). Same message for every account: it does not reveal which exist.
  if (!signInLimit.isAllowed(email, client, Date.now())) {
    return { error: m.too_many_sign_in_attempts({}, { locale }) };
  }
  let secret: string | null;
  let isSecure: boolean;
  try {
    const config = readConfig(requestHeaders);
    isSecure = config.endpoint.startsWith("https://");
    secret = await signInWithAppwrite(config, email, password, fetch, requestHeaders.get("user-agent") ?? "");
  } catch (e) {
    console.error("Sign-in not possible:", e instanceof Error ? e.message : e);
    return { error: m.sign_in_unavailable({}, { locale }) };
  }
  if (!secret) {
    signInLimit.recordFailure(email, client, Date.now());
    return { error: m.wrong_credentials({}, { locale }) };
  }
  signInLimit.recordSuccess(email);
  (await cookies()).set(COOKIE_NAME, secret, { httpOnly: true, secure: isSecure, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
  redirect("/");
}

export async function signOut(): Promise<void> {
  const cookieStore = await cookies();
  const secret = cookieStore.get(COOKIE_NAME)?.value;
  if (secret) {
    try {
      await signOutOfAppwrite(readConfig(await headers()), secret);
    } catch {
      /* configuration missing: the cookie is deleted anyway */
    }
  }
  cookieStore.delete(COOKIE_NAME);
  // Also delete the cookie from before the English renaming, so no old session stays in the browser.
  cookieStore.delete(LEGACY_COOKIE_NAME);
  redirect("/");
}
