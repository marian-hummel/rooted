# Roadmap – wie es weitergeht

> Stand: 14.12.2026 · Lizenz: EUPL 1.2
> Jede Phase endet mit etwas, das man **ausprobieren** kann. Vor jeder Phase mit neuen
> Bibliotheken: Vorschlag mit Begründung, Zustimmung abwarten (CLAUDE.md).
> Nach jeder größeren Phase: Sicherheitsdurchgang (Agent *sicherheits-pruefer* bzw. Auftrag C).

## Erledigt

| Phase | Ergebnis |
|---|---|
| 0 Grundlagen | Plan, Technikentscheidung, Projektregeln |
| 1 Kern | Baum, Rechte, Sicherheits- und Zufallstests |
| 1a Umbau auf Appwrite | Rechte = Team-Rollen, ein Schreibweg (`aenderung`), Zeilenrechte aus dem Kern, Schema als `appwrite.config.json`, automatische Prüfung (GitHub Actions). Siehe [`architektur.md`](architektur.md). |

## Als Nächstes: Entscheidungen der Auftraggeberin

Diese Punkte blockieren Phase 2. Bitte beantworten:

1. **Testprojekt:** Im Appwrite-Konto gibt es ein Projekt „rooted“. Ist das das **Test**projekt?
   Nach den Projektregeln muss die Projekt-ID auf `-test` enden. Vorschlag: neues Projekt mit
   der ID `rooted-test` anlegen (in der Appwrite-Konsole beim Anlegen „Project ID“ selbst
   setzen); „rooted“ bleibt dem späteren Live-Betrieb vorbehalten.
2. **Werkzeug `appwrite-cli`** (npm, BSD-3-Clause, offizielles Werkzeug von Appwrite) zum
   Übertragen von `appwrite.config.json`. Zustimmung?
3. **Rust-Bibliotheken für die Functions**: `openruntimes` (wird von der Appwrite-Laufzeit
   vorgegeben) und `appwrite` (offizielles Rust-SDK). Zustimmung?
4. Offene Fragen aus dem Umsetzungsplan, Abschnitt 13 (Selbst hosten oder Cloud Frankfurt,
   Atlantis-Export, Sprachen).
5. **Wer darf eine Einrichtung anlegen?** In Appwrite kann jeder angemeldete Nutzer ein Team
   erstellen. Vorschlag: Die Function `einrichtung-anlegen` legt Zeilen nur für Nutzer mit dem
   Label `betreiber` an (Label setzt der Betreiber in der Konsole).

## Phase 2 – Testprojekt lebt (klein, ca. 1 Tag)

- [ ] Testprojekt `rooted-test` anlegen (Auftraggeberin, Konsole).
- [ ] `appwrite push tables buckets` → Tabellen und Buckets stehen.
- [ ] Auth › Policies: Mitgliedschafts-Datenschutz an, Passwort-Mindestlänge, Sitzungsdauer.
- [ ] Testdaten hochladen: `scripts/testdaten_erzeugen.mjs --hochladen` (mit `fetch`, ohne
      Bibliothek). Weigert sich bei Projekt-IDs ohne `-test`. Setzt Zeilenrechte genau wie
      `kern::berechtigungen` (dafür die Rechte-Liste als JSON aus dem Kern ausgeben, damit es
      keine zweite Liste gibt).
- **Ausprobieren:** In der Appwrite-Konsole die erfundene Musterschule sehen.

## Phase 3 – Erste Function `aenderungen` (Rust)

- [ ] `funktionen/aenderungen/` als zweites Mitglied des Cargo-Arbeitsbereichs.
- [ ] Ablauf: Aufrufer aus `x-appwrite-user-id` → Team-Mitgliedschaft lesen →
      `Rolle::aus_team_rollen` → Datenquelle aus `einrichtungen` → Stellen laden →
      `kern::aenderung::wende_alle_an` → geänderte Zeilen in **einer Transaktion** schreiben →
      Eintrag in `aenderungen` (übernommen/abgelehnt mit Code).
- [ ] Dünn halten: keine Fachregel in der Function, alles im Kern.
- [ ] `appwrite.config.json` um den Eintrag `functions` ergänzen (Laufzeit Rust, `execute: users`,
      kurzlebiger Schlüssel mit den nötigen Scopes).
- [ ] Function `einrichtung-anlegen` (Ereignis `teams.*.create`): Zeilen `einrichtungen` und
      `erscheinungsbild` mit Zeilen-ID = Team-ID.
- **Ausprobieren:** Mit der Appwrite-Konsole eine Änderung als JSON schicken, Ergebnis ansehen.

## Phase 4 – Anzeige (Next.js, nur lesen)

- [ ] `app/` mit Next.js (App Router), `appwrite` (Web-SDK) und `node-appwrite` (SSR).
      Bibliotheken vorher zur Zustimmung.
- [ ] Anmeldung (E-Mail/Passwort; Microsoft-Anmeldung als Option), Sitzung per Cookie für SSR.
- [ ] Umgekehrter Baum mit Abteilungsrahmen und Personenkarte nach Vorlage; Fotos über die
      Storage-Vorschau (WebP, passende Größe).
- [ ] Realtime-Abo auf die Tabellen der Einrichtung.
- [ ] Veröffentlichung über **Appwrite Sites**.
- **Ausprobieren:** Musterschule im Browser, Änderung in der Konsole erscheint sofort.

## Phase 5 – Bearbeiten und Rechte in der Oberfläche

- [ ] `kern` als WebAssembly (`wasm-bindgen`, zur Zustimmung): Knöpfe nur zeigen, wenn
      `pruefe` erlaubt; Änderungen vorab prüfen.
- [ ] Anlegen, Verschieben (Ziehen), Entfernen → `Aenderung` → Function `aenderungen`.
- [ ] Weitere `Aenderung`-Arten: Person anlegen/ändern, Besetzung, Texte je Sprache,
      Abteilungen. (Rezept: `architektur.md`, Abschnitt 8.)
- [ ] Mitglieder einladen und Rollen-Vorlagen über **Appwrite Teams** (kein eigener Code).
- [ ] Erscheinungsbild direkt in die Tabelle schreiben; Kontrastprüfung (WCAG AA) im Kern.

## Phase 6 – Suche, Filter, Offline

- [ ] Suche und Filter im Kern (über alle aktiven Sprachen), im Browser per WebAssembly.
- [ ] Service Worker + IndexedDB: Daten und Ausgang lokal; Ausgang = Liste von `Aenderung`.
- [ ] Hybride logische Uhr und Feld-Konfliktregeln (Umsetzungsplan 4.2) im Kern, mit
      Zufallstests wie beim Baum.
- [ ] Beim Abmelden lokale Daten löschen.
- **Ausprobieren:** WLAN aus, bearbeiten, WLAN an – Änderungen kommen an, Abgelehntes erscheint
  unter „Nicht übernommen“.

## Phase 7 – Mehrsprachigkeit

- [ ] Oberfläche: `app/sprachen/de.json`, `en.json`; Nutzersprache in den Account-Prefs.
- [ ] Fehlercodes aus dem Kern übersetzen.
- [ ] Übersicht „Fehlende Übersetzungen“.

## Phase 8 – Öffentliches Teilen

- [ ] Function `teilen` (`execute: any`): Code prüfen (Hash, `sha2` zur Zustimmung), nur
      freigegebene Felder und nur Personen mit Einwilligung ausliefern. Filter im Kern, mit
      Tests „ausgeblendete Daten verlassen nie den Server“.
- [ ] Fotos über **Datei-Tokens** statt öffentlicher Buckets.
- [ ] SSR-Seite `/teilen/<code>` und Einbettung per `<iframe>`.

## Phase 9 – Synchronisierter Modus (SCIM, Import)

- [ ] Function `scim` (`/Users`, `/Groups`), Schlüssel je Einrichtung nur als Hash.
- [ ] CSV/JSON-Import mit derselben Logik; Massen-Upsert in Appwrite.
- [ ] Beispiel-Umwandlungsskript (erfundener Export → SCIM).
- [ ] Umschalten mit Vorschau „Was würde sich ändern?“.
- [ ] Optional: E-Mail an Admins über **Appwrite Messaging**, wenn ein Abgleich scheitert.

## Phase 10 – Website und Betrieb

- [ ] Astro-Website (Vorstellung, Doku aus `docs/`, Anmelden-Knopf) über Appwrite Sites.
- [ ] Function `aufraeumen` (Zeitplan, täglich): abgelaufene Links, Protokolleinträge nach
      Löschfrist, verwaiste Uploads.
- [ ] Betriebsanleitung: Appwrite selbst hosten oder Cloud Frankfurt, Backups, Domains.
- [ ] Sicherheitsdurchgang, dann Veröffentlichung im VEBS-Code-Pool.

## Dauerhaft

- README, CHANGELOG, `entstehung.md` und diese Roadmap im selben Schritt wie den Code pflegen.
- Bibliotheken nur nach Zustimmung, exakt festgelegt, mindestens 14 Tage alt.
- Neue Fachregeln immer zuerst im Kern, mit Test – nie nur in der Oberfläche oder der Function.
