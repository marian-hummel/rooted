// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The labels in this form are shown to users (German UI text).

"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

export default function SignInForm() {
  const [state, action, isPending] = useActionState(signIn, { error: null });
  return (
    <form action={action} className="notice sign-in-form">
      <label>
        E-Mail
        <input name="email" type="email" autoComplete="username" required maxLength={320} />
      </label>
      <label>
        Passwort
        <input name="password" type="password" autoComplete="current-password" required maxLength={256} />
      </label>
      {state.error && <p role="alert">{state.error}</p>}
      <button type="submit" disabled={isPending}>Anmelden</button>
      <p><a href="/">Zurück zum Organigramm</a></p>
    </form>
  );
}
