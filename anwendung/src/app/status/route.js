// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Kleine Gesundheitsprüfung: zeigt nur, ob die Anwendung läuft und in welcher
// Umgebung (test/live). Gibt bewusst keine Daten und keine Einstellungen preis.

export const dynamic = "force-dynamic";

export function GET() {
  const umgebung = (process.env.UMGEBUNG || "test").toLowerCase() === "live" ? "live" : "test";
  return Response.json({ ok: true, anwendung: "rooted", umgebung });
}
