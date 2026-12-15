# Roadmap – wie es weitergeht

> Stand: 14.12.2026 · Lizenz: EUPL 1.2
> Jeder Schritt ist ein GitHub-Issue (Feature-Request) und endet mit etwas, das man
> **ausprobieren** oder prüfen kann. Neue Bibliotheken nur nach Zustimmung (CLAUDE.md).
> Nach jeder größeren Phase: Sicherheitsdurchgang (Agent *sicherheits-pruefer* bzw. Auftrag C).

## Die Roadmap auf GitHub

Maßgeblich ist GitHub: Jeder Schritt ist ein Issue, die Phasen sind
[Meilensteine](https://github.com/marian-hummel/rooted/milestones). Diese Datei ist die
Übersicht zum Nachlesen und wird im selben Schritt mitgepflegt.

Als Projekt-Tafel (Reiter „Projects“) einrichten, einmalig, ca. 2 Minuten:
1. Im Repository den Reiter **Projects** öffnen → **New project** → Vorlage **Roadmap**.
2. Name z. B. „rooted Roadmap“ → **Create project**.
3. Unten auf **+ Add item** → `#` tippen → Repository `rooted` wählen → alle offenen Issues hinzufügen
   (oder in den Projekt-Einstellungen unter **Workflows** „Auto-add to project“ für dieses
   Repository einschalten, dann kommen neue Issues von selbst dazu).
4. Ansicht **Board** wählen und nach **Milestone** gruppieren – so entsteht die Reihenfolge unten.

## Erledigt

| Phase | Ergebnis |
|---|---|
| 0 Grundlagen | Plan, Technikentscheidung, Projektregeln |
| 1 Kern | Baum, Rechte, Sicherheits- und Zufallstests |
| 1a Umbau auf Appwrite | Rechte = Team-Rollen, ein Schreibweg (`aenderung`), Zeilenrechte aus dem Kern, Schema als `appwrite.config.json`, automatische Prüfung. Siehe [`architektur.md`](architektur.md). |
| 2 Erste Anwendung | Next.js-App (nur lesen) mit Suche, Einstellungen, Entwurf-Bearbeiten; Auto-Deploy aus `main` über Appwrite Sites; läuft mit Bun |
| 3 Kern-Grundlagen (Meilenstein 1) | Kontrastprüfung (#4), Freigabe-Filter (#5), Offline-Abgleich (#6), übersetzte Fehlercodes (#7), Testdaten-Upload (#8) |
| 4 Function `aenderungen` (#9) | Rust-Function: Mitgliedschaft → Rolle → Kern prüft → eine Transaktion; packen für Appwrite, Bau mit Rust 1.83 in der automatischen Prüfung. Im Testprojekt per Git eingerichtet; die App speichert die Struktur darüber |
| 5 Kern im Browser (#12) | `kern-wasm` mit wasm-bindgen; Bau mit Rust 1.83, Ergebnis eingecheckt und in der automatischen Prüfung nachgebaut; Kontrastwarnung in den Einstellungen. Knöpfe nach Recht und Vorabprüfung beim Bearbeiten folgen mit der Anmeldung (#10) und dem Offline-Arbeiten (#13) |
| 6b Erscheinungsbild (#43) | „Für alle speichern“: Farben, Schriften, Sprachen in `erscheinungsbild.farben_json`; Recht und Kontrast mit dem Kern, Schreiben mit der Nutzersitzung; Logo bleibt auf dem Gerät |
| 6a Anmeldung (#10) | E-Mail/Passwort über Appwrite, httpOnly-Cookie, Rollen aus der Team-Mitgliedschaft, Bearbeiten-Knopf nach Recht, Abmelden löscht lokale Daten; Speichern der Struktur über die Function (im Testprojekt per Git eingerichtet). Weiter in #40 (Inhalte speichern), #43 (Erscheinungsbild), #64 (Anmeldung härten) |
| 6 Zielschema (#11) | Migration 002 per `fetch`: Listenspalten, Team je Einrichtung, Zeilenrechte aus dem Kern, Tabelle `rollen` entfällt; im Testprojekt angewendet |
| 2a Zusammenführung | Alle Entwicklungszweige auf `main`; Schema = Wirklichkeit des Testprojekts; App in der automatischen Prüfung |

## Reihenfolge der Umsetzung

### A. Ohne neue Bibliothek – ✅ erledigt (14.12.2026)

| Nr. | Issue | Warum zuerst |
|---|---|---|
| 1 | [#4](https://github.com/marian-hummel/rooted/issues/4) Kontrastprüfung (WCAG AA) im Kern | Klein, reine Fachregel, Barrierefreiheit |
| 2 | [#5](https://github.com/marian-hummel/rooted/issues/5) Filter für Freigabe-Links im Kern | Datenschutz-Kern des Teilens, unabhängig von Appwrite testbar |
| 3 | [#6](https://github.com/marian-hummel/rooted/issues/6) Hybride logische Uhr und Konfliktregeln | Grundlage für Offline; schwierigste Logik zuerst gut testen |
| 4 | [#7](https://github.com/marian-hummel/rooted/issues/7) Fehlercodes übersetzen (de/en) | Damit Ablehnungen verständlich sind, sobald gespeichert wird |
| 5 | [#8](https://github.com/marian-hummel/rooted/issues/8) Testdaten ins Testprojekt hochladen | Testprojekt mit reproduzierbaren, erfundenen Daten |

### B. Wartet auf Zustimmung oder Entscheidung (Label „wartet auf Entscheidung“)

| Nr. | Issue | Was fehlt |
|---|---|---|
| 6 | [#9](https://github.com/marian-hummel/rooted/issues/9) Function `aenderungen` (Rust) | ✅ erledigt (14.12.2026) |
| 7 | [#10](https://github.com/marian-hummel/rooted/issues/10) Anmeldung in der App | ✅ erledigt (14.12.2026) |
| 8 | [#11](https://github.com/marian-hummel/rooted/issues/11) Testdatenbank auf Zielschema umbauen | ✅ erledigt (14.12.2026), auch „aufraeumen“ im Testprojekt |
| 9 | [#12](https://github.com/marian-hummel/rooted/issues/12) Kern als WebAssembly | ✅ erledigt (14.12.2026) |
| 10 | [#15](https://github.com/marian-hummel/rooted/issues/15) Function `einrichtung-anlegen` | ✅ erledigt (14.12.2026): nur Label `betreiber` |
| 11 | [#13](https://github.com/marian-hummel/rooted/issues/13) Offline arbeiten | baut auf 3, 6, 9 auf |
| 12 | [#14](https://github.com/marian-hummel/rooted/issues/14) Öffentliches Teilen | baut auf 2 und 6 auf; ggf. `sha2` |
| 13 | [#16](https://github.com/marian-hummel/rooted/issues/16) SCIM und CSV-Import | Klärung Atlantis-Export |
| 14 | [#18](https://github.com/marian-hummel/rooted/issues/18) Function `aufraeumen` | Löschfristen festlegen |
| 15 | [#17](https://github.com/marian-hummel/rooted/issues/17) Website mit Astro | Zustimmung: `astro` |

Danach: Betriebsanleitung (selbst hosten oder Cloud Frankfurt, Backups, Domains),
Sicherheitsdurchgang, Veröffentlichung im VEBS-Code-Pool.

## Dauerhaft

- README, CHANGELOG, `entstehung.md` und diese Roadmap im selben Schritt wie den Code pflegen.
- Bibliotheken nur nach Zustimmung, exakt festgelegt, mindestens 14 Tage alt.
- Neue Fachregeln immer zuerst im Kern, mit Test – nie nur in der Oberfläche oder der Function.
- Jede Änderung über einen Pull Request nach `main`; die automatische Prüfung muss grün sein.
