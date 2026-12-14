// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Erlaubt eigene CSS-Variablen (z. B. style={{ "--ring": farbe }}) in React-Stilen.
// Ohne diese Zeilen hielte TypeScript solche Namen für Tippfehler.

import "react";

declare module "react" {
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
  }
}
