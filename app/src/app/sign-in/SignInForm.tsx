// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The labels in this form come from lib/texts.ts (default language).

"use client";

import { useActionState } from "react";
import { DEFAULT_LANGUAGE, textsFor } from "../../lib/texts";
import { signIn } from "./actions";

const texts = textsFor(DEFAULT_LANGUAGE);

export default function SignInForm() {
  const [state, action, isPending] = useActionState(signIn, { error: null });
  return (
    <form action={action} className="notice sign-in-form">
      <label>
        {texts.email}
        <input name="email" type="email" autoComplete="username" required maxLength={320} />
      </label>
      <label>
        {texts.password}
        <input name="password" type="password" autoComplete="current-password" required maxLength={256} />
      </label>
      {state.error && <p role="alert">{state.error}</p>}
      <button type="submit" disabled={isPending}>{texts.signIn}</button>
      <p><a href="/">{texts.backToOrgChart}</a></p>
    </form>
  );
}
