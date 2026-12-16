# Änderungsprotokoll

Je Änderung eine Zeile: was und warum, mit Issue. Einzelheiten stehen im Pull Request und in der
Git-Geschichte (`git log`), Aufträge und Entscheidungen in `docs/entstehung.md`. Neueste oben.

## 16.12.2026
- **Roadmap nur noch auf GitHub, Kanban, Releases aus Meilensteinen (#135):** `docs/roadmap.md` entfällt;
  Status-Labels und `kanban.yml` bewegen Issues/PRs selbst, `release.yml` erstellt Releases aus Meilensteinen;
  Ablauf in `docs/workflow.md`. Warum: Reihenfolge und Stand dynamisch und für alle gleich.
- **Behoben:** Auto-Merge startet nach dem Zusammenführen die Live-Prüfung für `main` (ein Merge mit
  dem Workflow-Schlüssel löst sonst keine Push-Workflows aus).

## 15.12.2026
- **Weniger Rückfragen, automatisches Zusammenführen (#115, über #129):** `auto-merge.yml` führt
  `claude/*`-Pull-Requests per Squash zusammen, sobald alle Prüfungen grün sind; Commit, Push und
  Pull Request ohne Nachfrage; neue Bibliotheken nach gründlicher Prüfung; alle Appwrite-Aktionen im
  Testprojekt ohne Rückfrage (`.claude/settings.json`).
- **Aufgeräumt (#126):** je Frage genau ein Doku-Ort (README, „Wo steht was?“); Betrieb in
  `docs/betrieb.md`, Entwickeln in `CONTRIBUTING.md`, PostgreSQL-Entscheidung als Notiz 0007;
  doppelte Abschnitte aus Merges entfernt, README, CHANGELOG und `entstehung.md` stark gekürzt.
  Entfernt: Migration 002 (einmalig, Testprojekt umgestellt), unveröffentlichter Release-Text
  `docs/releases/v0.1.0.md` (Versionen zählt die README-Grafik jetzt aus Git-Tags). Warum: weniger
  Kontext, leichter zurechtfinden, keine widersprüchlichen Stände.
- **Testdaten mit Sonderfällen (#114):** Person mit mehreren Stellen, Jobsharing, Teilzeit, inaktiv,
  9 Ebenen, Sonderzeichen, zweite Wurzel u. a.; vollständig im Testprojekt. App-Tests leiten Zahlen
  aus den Daten ab.
- **Installierbare Web-App (#27):** Manifest, Symbole, Offline-Seite, Service Worker nur für
  Programmdateien (nie Daten der Einrichtung); Abmelden löscht auch diesen Zwischenspeicher.
- **Speicher voll (402) verhindert:** Appwrite baut nur noch `main` und `dev`; fehlerhafte Versionen
  von Hand gelöscht.
- **Korrektur:** `next.config.ts` importiert nichts mehr aus `src/` (Absturz 502 auf Appwrite); ein
  Projektregel-Test verbietet das.
- **Mitmach-Dateien und Entscheidungsnotizen (#59, #55):** `CONTRIBUTING.md`, `SECURITY.md`,
  Issue-/PR-Vorlagen, `docs/entscheidungen/`.
- **Regel:** Jede Arbeit endet mit einem Pull Request nach `main`; liegengebliebene Zweige nachgetragen.
- **Anmeldung gehärtet (#64, Teil 1):** Passwort-Regeln, Sitzungsgrenzen, nur E-Mail/Passwort
  (Einstellungen im Testprojekt, Empfehlung in `docs/betrieb.md`).
- **Baum-Stil:** Wurzel „Jesus“ mit Schriftzug, Wurzelwerk und Offenbarung 22,16; umschaltbar
  *Wie ein Baum* / *Schlicht*; Karte bleibt beim Ein-/Ausklappen an ihrem Platz.
- **Änderungsprotokoll für Verwalter (#46):** Seite `/protokoll`, nur Nutzer-Kennung.
- **Neue Leitung wählen (#41, Teil 1):** Feld „Leitung“ im Bearbeiten-Fenster, Kreisschutz.
- **Behoben:** unbekannte Nutzerkennung bei `/einrichtung-anlegen` gibt 403 statt 500.
- **Ein Prüfbefehl (#56):** `bun scripts/pruefen.ts` – lokal dasselbe wie die CI.
- **Sicherheits-Header und CSP (#61):** CSP mit Nonce, HSTS, `nosniff`, strenge Permissions-Policy.
- **Live-Prüfung für `dev` repariert (#88, #91).**
- **Function `aufraeumen`:** hält 5 Deployments je Site/Function; aktive, laufende und die neuesten
  von `main`/`dev` bleiben (Speicher des Tarifs war voll, API gesperrt).
- **Dev-Adresse repariert:** `dev` auf Stand von `main` gebracht.
- **Personen an Stellen speichern (#40, Teil 2):** Vor-/Nachname, eine Person je Stelle.
- **PostgreSQL geprüft:** rohe Managed PostgreSQL im Gratis-Tarif gesperrt; TablesDB des
  Testprojekts dafür gelöscht und vollständig wiederhergestellt.

## 14.12.2026
- **PostgreSQL** als Datenbank-Engine unter Appwrite festgelegt (Notiz 0007).
- **Inhalte von Stellen speichern (#40, Teil 1):** Titel, Aufgaben, Symbole, Markierung.
- **Erscheinungsbild für die ganze Einrichtung (#43):** „Für alle speichern“ mit Rechte- und
  Kontrastprüfung im Kern.
- **README-Grafiken:** Teststand, Testanteil, Commit-Heatmap, Roadmap-Fortschritt (eigene SVGs);
  GitHub-Statusanzeigen; Drittanbieter-Anzeigen vorbereitet, aber aus.
- **Einrichtung anlegen (#15):** `/einrichtung-anlegen` in der Function, nur Label `betreiber`.
- **Zwei Adressen:** `rooted-dev` zeigt `dev`, `rooted` zeigt `main`; Live-Prüfung nach jedem Push.
- **Speichern der Struktur (#10, Teil 2):** App → Server-Aktion → Function; Function per Git deployt.
- **KI-Review und Freigabeprüfung:** Review jedes PR auf GitHub, Sammelprüfung „Freigabe“, `bun audit`.
- **Anmeldung (#10, Teil 1):** E-Mail/Passwort, httpOnly-Cookie, Rechte aus der Team-Mitgliedschaft.
- **TypeScript statt JavaScript, nur Bun statt Node.js** (Notiz 0004).
- **Zielschema im Testprojekt (#11):** Team je Einrichtung, Listenspalten, Zeilenrechte aus dem Kern.
- **Kern im Browser (#12):** WebAssembly über `wasm-bindgen`; zuerst für die Kontrastwarnung.
- **Function `aenderungen` (#9):** der eine Schreibweg in Rust, eine Transaktion je Anfrage.
- **Roadmap erweitert:** Qualität, Sicherheit, Local-First, Desktop und Mobil als Issues/Meilensteine.
- **Ruhigere Suchleiste** im Glas-Look.
- **Kern-Grundlagen:** Testdaten-Upload (#8), übersetzte Fehlercodes (#7), Offline-Abgleich mit
  hybrider logischer Uhr (#6), Freigabe-Filter (#5), Kontrastprüfung (#4).
- **Arbeitsweise:** Ideen und Wünsche zuerst als GitHub-Issue.
- **Korrekturen aus dem Code-Review:** Namen außerhalb der Testumgebung nur mit Einwilligung.
- **Zusammengeführt:** alle Entwicklungszweige auf `main`; Auto-Deploy repariert (Ordner `anwendung/`
  fehlte auf `main`).
- **Umbau auf Appwrite-Funktionen:** Rechte = Team-Rollen, ein Schreibweg, `appwrite.config.json`,
  automatische Prüfung (`docs/architektur.md`).
- **Redesign:** nur Arbeitsfläche, Suche, Einstellungen, Legende, Bearbeiten; FES-Beispieldaten.
- **Erste Anwendung:** Next.js (nur lesen), Auto-Deploy über Appwrite Sites.
- **Bau beginnt:** Rust-Kern (Baum, Rechte), Schema, erfundene Testdaten, Sicherheitstests.
- **Name und Technik:** rooted; Astro, Next.js, Appwrite, Rust als freigegebene Abweichung (CLAUDE.md).
- **Start:** Umsetzungsplan, Entstehungsdokument, Gestaltungsvorlage der Personenkarte.
