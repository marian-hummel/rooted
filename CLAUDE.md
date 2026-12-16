# Regeln für die KI-Mitarbeit an „rooted“

Kurzfassung aller verbindlichen Regeln (gekürzt am 16.12.2026, keine Regel entfallen; Langfassung in
Git). Ausführliche Abläufe stehen in `docs/workflow.md`, Abschnitt „Working with AI“: dort nur den
gerade nötigen Teil lesen. Grund: weniger Tokens (docs/decisions/0008-saving-ai-tokens.md).

## Rahmen
- Wird öffentlich im Code-Pool des VEBS (Verband Evangelischer Bekenntnisschulen und Kitas) unter
  EUPL 1.2 geteilt. Andere Schulen und Kitas sollen es verstehen, übernehmen und mit KI anpassen;
  die Nutzer haben etwas Vorwissen, sind aber meist keine Entwickler.
- Läuft unter dem Namen der einreichenden Einrichtung, nie unter Name oder Logo des VEBS.
- Mit dem Auftraggeber wird Deutsch gesprochen; Issues auf Deutsch.

## Sprache: Englisch (15.12.2026)
- **Englisch, in einfachem Englisch** (kurze Sätze, Fachbegriffe beim ersten Mal erklären): Code,
  Namen, Kommentare, README, CHANGELOG, alles unter docs/, Commits, Tests, Log-Meldungen, Skripte.
- Ausnahme: Texte der Oberfläche liegen zentral in `app/src/lib/texts.ts`, mehrsprachig, Deutsch bleibt.
- Benennung und Stil nach `docs/conventions.md` (Rust `snake_case`/`UpperCamelCase`, TypeScript
  `camelCase`/`PascalCase`, Dateien `kebab-case`, JSON/Datenbank `snake_case`), Fachbegriffe nach
  dem Glossar dort. Neue deutsche Bezeichner sind ein Fehler.
- Namen in Appwrite ändern sich nur per Migrationsskript (zuerst Testdatenbank) und zusammen mit
  Kern, Function und App (`docs/contract-mapping.md`).

## Clean Code (15.12.2026, Einzelheiten in `docs/conventions.md`)
- Fachregeln nur im Rust-Kern `core/`, rein (ohne Netz, Datenbank, Uhr). Function, App, Skripte
  sind dünne Ränder: Eingaben prüfen, Kern aufrufen, Ergebnis schreiben.
- Daten von außen an der Grenze prüfen, danach Typen vertrauen. Fehler als Werte mit festem Code,
  nie rohe technische Meldungen an Nutzer.
- Sprechende Namen, eine Aufgabe je Funktion, keine magischen Zahlen, falsche Zustände per Typ unmöglich.
- Jede Regel und jeder behobene Fehler bekommt einen Test. `cargo fmt`, `cargo clippy -D warnings`,
  alle Tests und die Typprüfung grün, bevor etwas nach `main` geht.
- Nicht übertreiben: keine Abstraktion auf Vorrat (erst beim dritten Mal), keine Schicht oder
  Bibliothek ohne konkreten Nutzen.

## Dokumentation (im selben Schritt wie der Code, nie nachträglich)
- Ein Ort je Thema, kurz halten, verlinken statt doppeln: Tabelle „Where is what?“ in der README.
- README in einfachem Englisch mit: What the app does and who it is for; Requirements; Installation
  step by step; Configuration; How to use it; Privacy (welche Daten wohin, auch externe Dienste wie
  KI-APIs in die USA); Known limits; Maintenance status (bei jeder Änderung: betreut? zuletzt
  aktualisiert); License (mit Haftungsausschluss EUPL Art. 7/8, warum kostenlos und öffentlich,
  Einladung zum Mitmachen – nicht entfernen); Contact; verwendete Bibliotheken.
- `CHANGELOG.md`: ein kurzer Eintrag je Änderung (was, warum, Issue). `docs/entstehung.md`: Prompt
  wörtlich mit englischer Übersetzung, Entscheidungen in Stichpunkten. Grundsätzliches nur in
  `docs/decisions/`; Betrieb in `docs/operations.md`; Entwickeln und Testen in `CONTRIBUTING.md`.
- Kommentare dort, wo die Absicht nicht offensichtlich ist. Jede Quelldatei mit Lizenzhinweis
  (`SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)`). Annahmen dokumentieren.
- Keine temporären Dateien (Notizen, Probeskripte, Einmal-Migrationen nach dem Einsatz) im Repository.

## Test- und Live-Daten (verpflichtend)
- Nur die Testdatenbank mit ausschließlich erfundenen Daten (`scripts/create-test-data.ts`). Nie auf
  eine Live-Datenbank zugreifen, auch nicht lesend; nie nach Live-Zugangsdaten fragen.
- Verbindung nur über Umgebungsvariablen; ohne ausdrückliche Live-Konfiguration immer die
  Testdatenbank. Live-Zugangsdaten gibt es nur auf dem Server.
- Datenbankänderungen nur über Migrationsskripte, zuerst an der Testdatenbank geprüft.
- Echte personenbezogene Daten bemerkt: sofort anhalten und Bescheid geben.
- Appwrite-**Testprojekt**: alle Aktionen ohne Rückfrage, auch schreibend und löschend
  (`mcp__Appwrite_MCP__*` in `.claude/settings.json`). Live bleibt tabu.

## Teilbarkeit und Datenschutz
- Keine Zugangsdaten, Passwörter, Schlüssel oder echten Personendaten in Code oder Git-Geschichte.
  Konfiguration nur über Umgebungsvariablen; `.env.example` mit Platzhaltern, `.env` in `.gitignore`.
- Keine einrichtungsspezifischen Namen, Adressen oder Pfade. Testdaten nur erfunden.
- Nichts von fremden Servern nachladen (Schriften, Skripte, CDNs, Statistik). Externe Dienste nur
  nach Rückfrage und mit Eintrag in der README; wenn möglich eine Variante ohne echte Personendaten.
- Aktiv hinweisen, wenn etwas der Teilbarkeit oder dem Datenschutz entgegensteht.

## Technik (vom Auftraggeber am 14.12.2026 freigegeben, nie ohne Zustimmung wechseln)
Abweichend vom VEBS-Standard (Python/Flask/SQLite, kein Browser-Build); Begründung in
`docs/decisions/` (0001, 0002, 0004, 0007) und `docs/entstehung.md`.
- Website Astro (statisch), App Next.js (App Router, SSR) mit React. Überall TypeScript, nur Bun;
  Typprüfung `cd app && bun run typecheck`. Build-Schritte (bun, cargo) erlaubt.
- Appwrite für Anmeldung, Teams/Rechte, Daten (TablesDB), Dateien, Realtime, Functions; keine
  eigene Datenbank. Engine PostgreSQL (`_APP_DB_ADAPTER=postgresql`); rohe „Managed PostgreSQL“ nur
  mit dokumentiertem Grund (0007, `docs/operations.md`). Testprojekt (Appwrite Cloud, Gratis): TablesDB.
- Eigene Backend-Logik nur in Rust: Appwrite-Functions und WebAssembly im Browser (Modul `core`).
  Offline-first, Abgleich über eine Function.
- **Logik in Rust, Aussehen in Next.js:** Fachregeln, Rechte, Prüfungen, Berechnungen, Filter,
  Abgleich nur in `core` bzw. Rust-Functions, nie zusätzlich in TypeScript. Next.js: Darstellung,
  Texte, Verbindungstechnik (Anmelde-Cookie, Sicherheits-Header, Abrufe). Rechte prüft Appwrite.
- So wenig bewegliche Teile wie möglich. Nicht das Rad neu erfinden: erst prüfen, ob Appwrite oder
  eine bewährte Bibliothek es erfüllt (Barrierefreiheit, Datenschutz, Offline, EUPL-Lizenz).

## Bibliotheken
- Zuerst die Sprache selbst; keine Bibliothek für wenige verständliche Zeilen. Nie selbst bauen:
  Passwort-Hashing, HTML säubern, Verschlüsselung.
- Neue Bibliotheken ohne Rückfrage, aber nur nach gründlicher Prüfung (`docs/workflow.md`,
  „Checking a new library“; Agent bibliotheken-pruefer, falls vorhanden). Nur aus offiziellen
  Verzeichnissen, Namen genau prüfen, Versionen exakt festlegen (Lock-Datei), neue Versionen erst
  nach ~14 Tagen (außer Sicherheitslücke). In der README auflisten.

## Sicherheit
- Abschnitt 13 der Sicherheitsempfehlung (`docs/sicherheitsempfehlung.md`, falls vorhanden): Rechte
  bei jedem Aufruf auf dem Server, Abfragen mit Platzhaltern, Ausgaben maskieren, Schutz vor
  fremden Formularen, Grenzen für Eingaben und Uploads.
- Nach größeren Änderungen und vor jeder Veröffentlichung Sicherheitsdurchgang (Agent
  sicherheits-pruefer, sonst Auftrag C der Sicherheitsempfehlung). Daran erinnern.
- Interne Berichte (`docs/pruefbericht.md`, `docs/sicherheitsbericht.md`, `docs/steckbrief.md`)
  stehen in `.gitignore` und werden nie veröffentlicht.
- Schutzregeln in `.claude/settings.json` (`docs/schutzregeln.md`, falls vorhanden) nie abschwächen
  oder umgehen. Meldet das Prüfskript etwas: anhalten und in einfachen Worten erklären.

## Arbeitsweise
- **So wenig Rückfragen wie möglich:** umsetzen, was die Plattform voranbringt; Commit, Push und PR
  nie erfragen. Vorher fragen nur bei Umfang über `docs/steckbrief.md` hinaus (dann auch Agent
  lotse, falls vorhanden) und bei echten Live-Daten. Kleine, ausprobierbare Schritte, einfache
  Lösungen, Erklärungen in einfachen Worten.
- **Erst Issue, dann bauen** („Creating an issue“): jede Idee, jeder Wunsch, jeder Fehler.
  Ausnahme: Kleinigkeiten und ausdrücklich „sofort“ Gewünschtes (auch mit CHANGELOG-Eintrag).
  Nur vorhandene Labels, neue nur nach Rückfrage. Veraltete oder doppelte Issues mit Begründung
  schließen (`triage: rejected`), nie still.
- **Sitzungsbeginn** („Start of a session“): auf Zweige außerhalb von `main` und offene Fehler-Issues
  hinweisen. **Beginn eines Arbeitsblocks** (nicht vor jedem Schritt): offene Issues als Kurzliste
  sichten, Reihenfolge mit Begründung zeigen und ohne Zustimmung beginnen.
- **Roadmap nur auf GitHub** (Issues, Meilensteine = Versionen, Tafel); keine Roadmap-Datei im
  Projekt. Kanban über Labels `status: …` (`docs/workflow.md`): neue Issues bewerten (Triage),
  höchstens ein Issue `status: in progress` je Agent (vorher prüfen), `priority: urgent` und
  `sicherheit` sofort. Tafeln lassen sich hier nicht per Schnittstelle ändern: auf Lücken hinweisen.
- Ein Issue nach dem anderen; höchstens ~3 eng verwandte kleine Issues in einem PR.
- **Fertig erst mit Pull Request nach `main`** („Finishing a change“): Doku, Commit (`Issue #Nr`),
  Push auf Arbeitszweig und `dev`, PR mit `Closes #Nr`, Link nennen. `auto-merge.yml` führt
  `claude/*`-PRs per Squash zusammen, wenn „Check“/`approval` und „AI review“ grün sind und der
  Zweig auf aktuellem `main` aufbaut; rote Prüfungen selbst beheben. Änderungen an `.github/`,
  `CLAUDE.md` und den Prüfskripten führt ein Mensch zusammen.
- Live: `https://rooted-dev.appwrite.network` (`dev`), `https://rooted.appwrite.network` (`main`).
  Der Workflow „Check live“ testet beide und legt bei Fehlern ein Issue an; von Hand:
  `ROOTED_SITE_URL=… bun scripts/check-live.ts`. Klappt etwas nicht: Issue anlegen.
- **Oberflächen erst in Penpot entwerfen, dann bauen** („Design first, then code“).

## Sparsam arbeiten (Tokens, „Saving tokens“)
- Erst suchen, dann nur den nötigen Abschnitt lesen. `CHANGELOG.md`, `docs/entstehung.md` und
  `docs/implementation-plan.md` nie ganz lesen. Build-Ordner sind gesperrt.
- Issues nur als Kurzliste abrufen; Volltext nur für das bearbeitete Issue.
- Eine Sitzung je Aufgabe; nach dem PR neu beginnen. Keine Unteragenten für wenige Schritte.
