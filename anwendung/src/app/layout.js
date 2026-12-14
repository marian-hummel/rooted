// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)

import "./globals.css";

export const metadata = {
  title: "rooted – Organigramm",
  description: "Organigramm für christliche Einrichtungen: verwurzelt in Jesus, Leitung dient.",
  robots: { index: false, follow: false }, // Testumgebung: nicht in Suchmaschinen aufnehmen
};

export default function Layout({ children }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
