# Mitmachen bei rooted

Schön, dass du mithelfen möchtest! rooted ist ein Organigramm für christliche Einrichtungen
(Schulen, Kitas) und wird im Code-Pool geteilt. Du musst kein Entwickler sein: Auch Fehlermeldungen,
Wünsche und Verbesserungen an der Dokumentation helfen.

## Fehler melden oder etwas wünschen
Lege ein **Issue** an (Vorlagen sind vorbereitet). Beschreibe in einfachen Worten, was du erwartest
und was passiert ist. **Keine echten Personendaten, Passwörter oder internen Adressen** in Issues,
Screenshots oder Beispielen – nimm erfundene Daten (siehe `scripts/testdaten/`).

**Sicherheitslücken** bitte nicht als öffentliches Issue, sondern vertraulich (siehe `SECURITY.md`).

## Etwas ändern
1. Kleine Schritte, die man einzeln ausprobieren kann – ein Issue, ein Pull Request.
2. Arbeite nur mit der **Testdatenbank** (erfundene Daten). Zugangsdaten gehören nie ins Projekt:
   Konfiguration nur über Umgebungsvariablen (`.env.example`), `.env` bleibt außerhalb von Git.
3. **Tests und Prüfungen** laufen mit einem Befehl: `bun scripts/pruefen.ts` (dasselbe wie in der CI).
4. **Dokumentation im selben Schritt:** `README.md` (inkl. Pflegestatus-Datum), `CHANGELOG.md`
   (Datum, was, warum) und – bei Entscheidungen – `docs/entstehung.md` bzw. `docs/entscheidungen/`.
5. **Lizenzhinweis** in jede neue Quelldatei (Kopfzeile `SPDX-License-Identifier: EUPL-1.2`).
6. **Neue Bibliotheken** nur nach Absprache: Name genau prüfen (Verwechslungsgefahr), Lizenz
   EUPL-kompatibel, Version exakt festlegen, nichts von fremden Servern nachladen.
7. Fachregeln (Rechte, Baum-Regeln) stehen **nur im Rust-Kern** (`kern/`) – App und Function nutzen
   denselben Code. Neue Änderungsart = neue Variante in `Aenderung`; der Compiler zeigt dann alle Stellen.
8. Rechte werden auf dem Server bei **jedem** Aufruf geprüft, Eingaben begrenzt, Ausgaben maskiert.

## Pull Request
Beschreibe kurz, was sich ändert und warum, und hake die Liste der Vorlage ab. Zusammengeführt wird
erst, wenn alle Prüfungen grün sind.

## Verhalten
Wir gehen respektvoll und freundlich miteinander um – gerade weil hier Einrichtungen mit
unterschiedlichem Vorwissen zusammenarbeiten.

## Lizenz
Mit deinem Beitrag stimmst du zu, dass er unter der **EUPL 1.2** (siehe `LICENSE`) veröffentlicht wird.
