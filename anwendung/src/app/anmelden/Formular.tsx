// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)

"use client";

import { useActionState } from "react";
import { anmelden } from "./aktionen";

export default function AnmeldeFormular() {
  const [zustand, aktion, laeuft] = useActionState(anmelden, { fehler: null });
  return (
    <form action={aktion} className="hinweis anmeldung">
      <label>
        E-Mail
        <input name="email" type="email" autoComplete="username" required maxLength={320} />
      </label>
      <label>
        Passwort
        <input name="passwort" type="password" autoComplete="current-password" required maxLength={256} />
      </label>
      {zustand.fehler && <p role="alert">{zustand.fehler}</p>}
      <button type="submit" disabled={laeuft}>Anmelden</button>
      <p><a href="/">Zurück zum Organigramm</a></p>
    </form>
  );
}
