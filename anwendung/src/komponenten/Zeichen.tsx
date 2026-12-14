// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Zeichnet ein Symbol aus geprüften Pfaddaten (siehe lib/symbole.ts). Der Pfad wird
// nur als Attribut ausgegeben – nie als HTML.

export function Zeichen({ pfad }: { pfad: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={pfad} />
    </svg>
  );
}
