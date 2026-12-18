// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The labels come from app/messages; the page passes the locale of the request.

"use client";

import { useActionState } from "react";
import { type Locale, m } from "../../lib/i18n";
import { signIn } from "./actions";

export default function SignInForm({ locale }: { locale: Locale }) {
  const [state, action, isPending] = useActionState(signIn, { error: null });
  return (
    <form action={action} className="notice sign-in-form">
      <label>
        {m.email({}, { locale })}
        <input name="email" type="email" autoComplete="username" required maxLength={320} />
      </label>
      <label>
        {m.password({}, { locale })}
        <input name="password" type="password" autoComplete="current-password" required maxLength={256} />
      </label>
      {state.error && <p role="alert">{state.error}</p>}
      <button type="submit" disabled={isPending}>{m.sign_in({}, { locale })}</button>
      <p><a href="/">{m.back_to_org_chart({}, { locale })}</a></p>
    </form>
  );
}
