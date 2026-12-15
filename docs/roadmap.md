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
5. Optional eine zweite Ansicht **Table**, gruppiert nach **Labels** (z. B. `sicherheit`, `offline`).

Die Tafel selbst kann nur im Browser angelegt werden (die GitHub-Schnittstelle dieser Arbeitsumgebung
erlaubt nur Issues, Meilensteine und Labels).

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

Danach: Betriebsanleitung (#65), Sicherheitsdurchgang, Veröffentlichung im VEBS-Code-Pool.

### C. Fehlende Funktionen für Version 1 (Meilensteine 2 und 4)

| Issue | Inhalt | Abhängig von |
|---|---|---|
| [#40](https://github.com/marian-hummel/rooted/issues/40) | Personen/Stellen bearbeiten **und speichern** | #9, #10 |
| [#41](https://github.com/marian-hummel/rooted/issues/41) | Verschieben per Ziehen und „Neue Leitung wählen“ (barrierefrei) | #40, #12 |
| [#42](https://github.com/marian-hummel/rooted/issues/42) | Fotos hochladen – nur mit Einwilligung | #10 |
| [#43](https://github.com/marian-hummel/rooted/issues/43) | Erscheinungsbild auf dem Server speichern | #10 |
| [#44](https://github.com/marian-hummel/rooted/issues/44) | Mitglieder und Rechte in der App verwalten | #10 |
| [#45](https://github.com/marian-hummel/rooted/issues/45) | Mehrsprachige Inhalte pflegen | #11 |
| [#46](https://github.com/marian-hummel/rooted/issues/46) | Änderungsprotokoll für Admins | #9, #18 |
| [#47](https://github.com/marian-hummel/rooted/issues/47) | Datenschutz-Paket (Auskunft, Export, Löschkonzept, Vorlagen) | – |
| [#61](https://github.com/marian-hummel/rooted/issues/61) | Sicherheits-Header und Content-Security-Policy | – |
| [#64](https://github.com/marian-hummel/rooted/issues/64) | Anmeldung härten (Zwei-Faktor für Admins) | #10 |

### D. Local-First (Meilenstein 3, ergänzt #12 und #13)

| Issue | Inhalt |
|---|---|
| [#36](https://github.com/marian-hummel/rooted/issues/36) | **Speicher-Schnittstelle**: ein Vertrag für IndexedDB (Browser) und SQLite (Apps) – Grundlage für alles Weitere |
| [#37](https://github.com/marian-hummel/rooted/issues/37) | Abgleich sichtbar machen: Status, „Nicht übernommen“ |
| [#38](https://github.com/marian-hummel/rooted/issues/38) | Lokale Daten schützen: Abmelden und Entzug der Mitgliedschaft löschen |
| [#39](https://github.com/marian-hummel/rooted/issues/39) | Fotos und Schriften offline (Cache mit Grenze) |

Leitlinie: **Appwrite bleibt die verbindliche Quelle** (Rechte, Regeln, Speicher); jedes Gerät
hat eine vollständige lokale Kopie seiner Einrichtung und einen Ausgang. Es gibt genau einen
Schreibweg (`Aenderung` → Function `aenderungen`), online wie offline.

### E. Desktop und Mobil (Meilenstein 6)

Empfehlung (wartet auf Entscheidung in [#26](https://github.com/marian-hummel/rooted/issues/26)):
**erst installierbare Web-App (PWA), dann Tauri 2** für Windows, macOS, Linux, Android und iOS.
Gründe: Der Rust-Kern läuft in Tauri **nativ** (dieselben Regeln wie auf dem Server), die
React-Oberfläche wird weiterverwendet, die Apps sind sehr klein (System-WebView statt
mitgeliefertem Browser), und Tauri verbietet standardmäßig alles, was nicht ausdrücklich
freigegeben ist. Verglichen wurden außerdem Capacitor/Ionic (gut für Mobil, Desktop nur über
Electron), React Native (Oberfläche müsste neu geschrieben werden) und Electron (groß, mehr
Sicherheitsfallstricke). Vergleichstabelle im Issue.

| Reihenfolge | Issue | Inhalt |
|---|---|---|
| 1 | [#26](https://github.com/marian-hummel/rooted/issues/26) | Entscheidung Tauri 2 (Zustimmung nötig) |
| 2 | [#27](https://github.com/marian-hummel/rooted/issues/27) | Installierbare Web-App (PWA) |
| 3 | [#33](https://github.com/marian-hummel/rooted/issues/33) | Touch- und Mobil-Oberfläche |
| 4 | [#28](https://github.com/marian-hummel/rooted/issues/28) | Oberfläche für statischen Export (eine Code-Basis) |
| 5 | [#29](https://github.com/marian-hummel/rooted/issues/29) | Tauri-Desktop-Grundgerüst mit strengen Sicherheitsregeln |
| 6 | [#30](https://github.com/marian-hummel/rooted/issues/30) | Native Datenhaltung (SQLite) und Abgleich in Rust |
| 7 | [#31](https://github.com/marian-hummel/rooted/issues/31) | Anmeldung in den Apps (System-Browser, Deep Link, Schlüsselbund) |
| 8 | [#32](https://github.com/marian-hummel/rooted/issues/32) | Tauri-Mobil (Android, iOS) |
| 9 | [#34](https://github.com/marian-hummel/rooted/issues/34) | Kompatibilitätsziele und Tests auf allen Engines |
| 10 | [#35](https://github.com/marian-hummel/rooted/issues/35) | Signieren, verteilen, sicher aktualisieren |

### F. Betrieb und Pflege (Meilenstein 7)

[#65](https://github.com/marian-hummel/rooted/issues/65) Betriebsanleitung ·
[#66](https://github.com/marian-hummel/rooted/issues/66) Backups mit Wiederherstellungstest ·
[#67](https://github.com/marian-hummel/rooted/issues/67) Versionen und Releases ·
[#68](https://github.com/marian-hummel/rooted/issues/68) Beobachten ohne Drittanbieter ·
[#69](https://github.com/marian-hummel/rooted/issues/69) Leistungsbudget (1.000+ Personen) ·
[#63](https://github.com/marian-hummel/rooted/issues/63) SBOM und Herkunftsnachweis

### Q. Qualität und Sicherheit – laufend, parallel zu allen Phasen (Meilenstein Q)

| Thema | Issues |
|---|---|
| **Tests** | [#48](https://github.com/marian-hummel/rooted/issues/48) Teststrategie · [#49](https://github.com/marian-hummel/rooted/issues/49) End-to-End inkl. Offline/Konflikt · [#50](https://github.com/marian-hummel/rooted/issues/50) Testabdeckung · [#51](https://github.com/marian-hummel/rooted/issues/51) Barrierefreiheit · [#52](https://github.com/marian-hummel/rooted/issues/52) Vertragstests Kern nativ/WASM/Function |
| **Clean Code** | [#53](https://github.com/marian-hummel/rooted/issues/53) Formatierung/Linting (Biome) · [#54](https://github.com/marian-hummel/rooted/issues/54) Typprüfung mit JSDoc · [#56](https://github.com/marian-hummel/rooted/issues/56) ein Prüfbefehl lokal = CI · [#57](https://github.com/marian-hummel/rooted/issues/57) Dependabot mit 14 Tagen Wartezeit, Lizenzprüfung |
| **Dokumentation** | [#55](https://github.com/marian-hummel/rooted/issues/55) Entscheidungsnotizen (ADR) · [#58](https://github.com/marian-hummel/rooted/issues/58) Handbuch für Nutzer, Admins, Entwickler · [#59](https://github.com/marian-hummel/rooted/issues/59) CONTRIBUTING, SECURITY, Vorlagen |
| **Security by Design** | [#60](https://github.com/marian-hummel/rooted/issues/60) Bedrohungsmodell · [#61](https://github.com/marian-hummel/rooted/issues/61) CSP und Sicherheits-Header · [#62](https://github.com/marian-hummel/rooted/issues/62) CodeQL, Geheimnis-Scan, Workflows härten · [#64](https://github.com/marian-hummel/rooted/issues/64) Zwei-Faktor für Admins · [#38](https://github.com/marian-hummel/rooted/issues/38) lokale Daten schützen |

**Vorschlag für die nächsten Schritte ohne neue Bibliothek:** #48, #55, #56, #59, #60, #61, #62
(Einstellungen), #36, #27 – sie machen alles Spätere sicherer und leichter.

### G. Logik in Rust, fertige Oberflächen-Bausteine (Grundsatz vom 15.12.2026)

| Issue | Warum |
|---|---|
| [#119](https://github.com/marian-hummel/rooted/issues/119) Anzeige-Aufbereitung und Einwilligungsfilter in den Kern | ✅ erledigt (15.12.2026) |
| [#120](https://github.com/marian-hummel/rooted/issues/120) Bearbeiten und Änderungsliste im Kern | Grundlage für Offline (#13) und Bearbeiten (#40) |
| [#121](https://github.com/marian-hummel/rooted/issues/121) Suche und Einstellungen prüfen im Kern | klein, gleiche Regeln für Apps |
| [#122](https://github.com/marian-hummel/rooted/issues/122) Komponentenbibliothek auswählen | wartet auf Entscheidung (Vorschlag React Aria Components) |
| [#123](https://github.com/marian-hummel/rooted/issues/123) React Flow für die Organigramm-Fläche prüfen | wartet auf Entscheidung |

Reihenfolge am 15.12.2026 mit der Auftraggeberin abgestimmt: #119 → #120 → #121; daneben #122 (React Aria Components zugestimmt), danach #123.

### Später (nach Version 1)
[#70](https://github.com/marian-hummel/rooted/issues/70) Druck/PDF-Export ·
[#71](https://github.com/marian-hummel/rooted/issues/71) Historie

### Labels
`qualität`, `sicherheit`, `datenschutz`, `offline`, `desktop/mobil`, `betrieb` (neu) sowie
`enhancement`, `documentation`, `accessibility` und `wartet auf Entscheidung` (braucht Zustimmung
zu einer Bibliothek oder eine Entscheidung).

## Dauerhaft

- README, CHANGELOG, `entstehung.md` und diese Roadmap im selben Schritt wie den Code pflegen.
- Bibliotheken nur nach Zustimmung, exakt festgelegt, mindestens 14 Tage alt.
- Neue Fachregeln immer zuerst im Kern, mit Test – nie nur in der Oberfläche oder der Function.
- Jede Änderung über einen Pull Request nach `main`; die automatische Prüfung muss grün sein.
- Zu jeder Änderung gehören Tests; jeder gefundene Fehler bekommt zuerst einen Test.
- Security by Design: Bei neuen Bausteinen zuerst das Bedrohungsmodell (#60) ergänzen.
