// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Anmeldeseite (E-Mail und Passwort). Konten legt der Betreiber bzw. die Leitung in Appwrite an.

import AnmeldeFormular from "./Formular";

export default function Seite() {
  return (
    <main className="seite">
      <h1>rooted</h1>
      <AnmeldeFormular />
    </main>
  );
}
