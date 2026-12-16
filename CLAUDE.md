# Regeln für die KI-Mitarbeit an „rooted“

Kurzfassung aller verbindlichen Regeln. Ausführliche Abläufe stehen als Skills in `.claude/skills/`
und werden nur bei Bedarf geladen. Das spart Tokens (Entscheidung
docs/entscheidungen/0008-sparsamer-tokenverbrauch.md). Gekürzt am 16.12.2026, keine Regel entfallen.

## Rahmen
- Wird öffentlich im Code-Pool des VEBS (Verband Evangelischer Bekenntnisschulen und Kitas) unter
  EUPL 1.2 geteilt. Andere Schulen und Kitas sollen es verstehen, übernehmen und mit KI anpassen
  können; die Nutzer haben etwas Vorwissen, sind aber meist keine Entwickler.
- Läuft unter dem Namen der einreichenden Einrichtung, nie unter Name oder Logo des VEBS.

## Dokumentation (im selben Schritt wie der Code, nie nachträglich)
- Ein Ort je Thema, kurz halten. Was wo steht, regelt „Wo steht was?“ in der README: verlinken statt doppeln.
- README auf Deutsch, für Nicht-Entwickler, mit: Was/für wen; Voraussetzungen; Installation Schritt
  für Schritt; Konfiguration; Bedienung; Datenschutzhinweis (welche Daten wohin, auch externe Dienste
  wie KI-APIs in die USA); bekannte Grenzen; Pflegestatus (betreut? zuletzt aktualisiert, bei jeder
  Änderung); Lizenz; Ansprechpartner; verwendete Bibliotheken.
- `CHANGELOG.md`: eine Zeile je Änderung (Datum, was, warum, Issue). `docs/entstehung.md`: Prompt und
  Entscheidungen in Stichpunkten. Grundsätzliches nur in `docs/entscheidungen/`.
- Code auf Deutsch kommentieren, wo die Absicht nicht offensichtlich ist. Jede Quelldatei mit kurzem
  Lizenzhinweis (EUPL-1.2). Annahmen ausdrücklich dokumentieren.
- Keine temporären Dateien (Notizen, Probeskripte, Einmal-Migrationen nach dem Einsatz) im Repository.

## Test- und Live-Daten (verpflichtend)
- Nur die Testdatenbank mit ausschließlich erfundenen Daten (`scripts/testdaten_erzeugen`). Nie auf
  eine Live-Datenbank zugreifen, auch nicht lesend; nie nach Live-Zugangsdaten fragen.
- Verbindung nur über Umgebungsvariablen. Ohne ausdrückliche Live-Konfiguration immer die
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
Abweichend vom VEBS-Standard (Python/Flask/SQLite, kein Browser-Build). Begründung in
`docs/entscheidungen/` (0001, 0002, 0004, 0007) und `docs/entstehung.md`.
- Website Astro (statisch), App Next.js (App Router, SSR) mit React. Überall TypeScript, nur Bun;
  Typprüfung `cd anwendung && bun run typen`. Build-Schritte (bun, cargo) erlaubt.
- Appwrite für Anmeldung, Teams/Rechte, Daten (TablesDB), Dateien, Realtime, Functions; keine eigene
  Datenbank. Engine PostgreSQL (`_APP_DB_ADAPTER=postgresql`); rohe „Managed PostgreSQL“ nur mit
  dokumentiertem Grund (0007, `docs/betrieb.md`). Testprojekt (Appwrite Cloud, Gratis): TablesDB.
- Eigene Backend-Logik nur in Rust: Appwrite-Functions und WebAssembly im Browser (Modul `kern`).
  Offline-first, Abgleich über eine Function.
- **Logik in Rust, Aussehen in Next.js:** Fachregeln, Rechte, Prüfungen, Berechnungen, Filter und
  Abgleich nur in `kern` bzw. Rust-Functions, nie zusätzlich in TypeScript. Next.js: Darstellung,
  Texte, Verbindungstechnik (Anmelde-Cookie, Sicherheits-Header, Abrufe). Rechte prüft Appwrite.
- So wenig bewegliche Teile wie möglich. Nicht das Rad neu erfinden: erst prüfen, ob Appwrite oder
  eine bewährte Bibliothek es erfüllt (Barrierefreiheit, Datenschutz, Offline, EUPL-Lizenz).

## Bibliotheken
- Zuerst die Sprache selbst; keine Bibliothek für wenige verständliche Zeilen. Nie selbst bauen:
  Passwort-Hashing, HTML säubern, Verschlüsselung.
- Neue Bibliotheken ohne Rückfrage, aber nur nach gründlicher Prüfung: **Skill `bibliothek-pruefen`**.
  Nur aus offiziellen Verzeichnissen, Namen genau prüfen, Versionen exakt festlegen (Lock-Datei),
  neue Versionen erst nach ~14 Tagen (außer Sicherheitslücke). In der README auflisten.

## Sicherheit
- Abschnitt 13 der Sicherheitsempfehlung (`docs/sicherheitsempfehlung.md`, falls vorhanden): Rechte
  bei jedem Aufruf auf dem Server prüfen, Abfragen mit Platzhaltern, Ausgaben maskieren, Schutz vor
  fremden Formularen, Grenzen für Eingaben und Uploads.
- Nach größeren Änderungen und vor jeder Veröffentlichung Sicherheitsdurchgang (Agent
  sicherheits-pruefer, sonst Auftrag C der Sicherheitsempfehlung). Daran erinnern.
- Interne Berichte (`docs/pruefbericht.md`, `docs/sicherheitsbericht.md`, `docs/steckbrief.md`)
  stehen in `.gitignore` und werden nie veröffentlicht.
- Schutzregeln in `.claude/settings.json` (`docs/schutzregeln.md`, falls vorhanden) nie abschwächen
  oder umgehen. Meldet das Prüfskript etwas: anhalten und in einfachen Worten erklären.

## Arbeitsweise
- **So wenig Rückfragen wie möglich:** umsetzen, was die Plattform voranbringt; Commit, Push und PR
  nie erfragen. Vorher fragen nur bei Umfang über `docs/steckbrief.md` hinaus (dann auch Agent lotse,
  falls vorhanden) und bei echten Live-Daten.
- **Erst Issue, dann bauen:** Jede Idee, jeder Wunsch und jeder Fehler wird zuerst ein Issue
  (**Skill `issue-anlegen`**). Ausnahme: Kleinigkeiten und ausdrücklich „sofort“ Gewünschtes (auch
  mit CHANGELOG-Eintrag). Veraltete oder doppelte Issues nur zum Schließen vorschlagen.
- **Zu Beginn jeder Sitzung:** auf Zweige mit Commits außerhalb von `main` und auf offene Fehler-Issues
  (z. B. aus der Live-Prüfung) hinweisen. **Zu Beginn eines Arbeitsblocks** (nicht vor jedem Schritt):
  offene Issues als Kurzliste sichten, Reihenfolge mit Begründung zeigen, in `docs/roadmap.md`
  festhalten und ohne Zustimmung beginnen.
- Ein Issue nach dem anderen; höchstens ~3 eng verwandte kleine Issues dürfen in einen PR. Kleine,
  ausprobierbare Schritte, einfache Lösungen, Erklärungen in einfachen Worten.
- **Fertig erst mit Pull Request nach `main`** (**Skill `aenderung-abschliessen`**): Doku, Commit
  (`Issue #Nr`), Push auf Arbeitszweig und `dev`, PR mit `Closes #Nr`, Link nennen. `auto-merge.yml`
  führt per Squash zusammen, wenn alle Prüfungen grün sind und der Zweig auf aktuellem `main` aufbaut;
  rote Prüfungen selbst beheben.
- Live-Adressen: `https://rooted-dev.appwrite.network` (Zweig `dev`), `https://rooted.appwrite.network`
  (`main`). Getestet werden sie vom Workflow „Live-Prüfung“; er legt bei Fehlern ein Issue an.
  Von Hand: `ROOTED_SITE_URL=… bun scripts/live_pruefen.ts`. Klappt etwas nicht: Issue anlegen.
- **Oberflächen erst in Penpot entwerfen, dann bauen:** **Skill `design-umsetzen`**.

## Sparsam arbeiten (Tokens)
- Gezielt lesen: suchen (`grep`) und Abschnitte lesen statt ganzer Dateien. `CHANGELOG.md`,
  `docs/entstehung.md` und `docs/umsetzungsplan.md` nie ganz lesen. Build-Ordner sind gesperrt.
- Issues nur als Kurzliste abrufen; den Volltext nur für das bearbeitete Issue.
- Eine Sitzung je Aufgabe bzw. Arbeitsblock; nach dem PR neu beginnen. Keine Unteragenten für
  Dinge, die mit wenigen Aufrufen selbst gehen.
