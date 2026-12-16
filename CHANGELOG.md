# Änderungsprotokoll

## 16.12.2026 – Tests auf Linux, Windows und macOS in der CI
- **Neu:** Der Job `plattformen` in `.github/workflows/pruefen.yml` führt den Rust-Kern und die
  App-Tests auf drei Betriebssystemen aus. Er gehört zur Sammelprüfung `freigabe`, die Zweigschutz
  und Auto-Merge steuern. Warum: Pfade, Zeilenenden und Dateinamen unterscheiden sich je System;
  Fehler sollen dort auffallen, nicht erst bei den Nutzern.
- **Bewusst nicht enthalten:** Android und iOS. Dafür braucht es native Apps (Roadmap #26, #32);
  bis dahin gibt es dort nichts zu testen. Bauten auf macOS/Windows folgen mit den Apps.
- **Kosten:** Das Repository ist privat. Windows- und macOS-Minuten zählen dort mehrfach gegen das
  Kontingent; deshalb nur schnelle Tests und kein Bauen.

## 16.12.2026 (40) – Roadmap auf GitHub, Kanban, Releases aus Meilensteinen
- **Was:** `docs/roadmap.md` entfällt; Roadmap = GitHub-Issues, Meilensteine und Tafel. Neu: Kanban-Stufen als Labels
  (`status: backlog/triage/ready/in progress/in review/blocked/done`, `priority: urgent`, `needs info`), Workflow
  `kanban.yml` (Issues und Pull Requests bewegen sich selbst, Duplikathinweis, Nachfrage bei zu kurzen Issues),
  `release.yml` (Meilenstein „1.0“ ohne offene Issues → Release `v1.0.0`), Skript `.github/scripts/kanban.sh`, Test, `docs/workflow.md`.
- **Meilensteine umbenannt** in Versionen: 0.1 bis 0.5, 1.0, 1.1, 2.0 und „Quality (ongoing)“ (kein Release).
- **Warum:** Reihenfolge und Status sollen dynamisch und für alle gleich automatisch laufen; kein Mensch nötig, später möglich.
- **Fortschrittsbild** zählt aus den GitHub-Meilensteinen (Workflow „README-Grafiken“ braucht dafür `GH_TOKEN`).
- **Offen:** Spiegelung in die Projekt-Tafel braucht Secret `PROJECT_TOKEN` und Variable `PROJECT_NUMBER` (docs/workflow.md).

## 15.12.2026 (39) – Anzeige-Aufbereitung und Einwilligungsfilter im Rust-Kern (Issue #119)
- **Was:** Neues Kern-Modul `kern/src/anzeige.rs`. Es enthält den Einwilligungsfilter und die Datensparsamkeit (`reduziere`),
  den Aufbau des Baums für die Anzeige (`baue_baum`), die Sprachwahl (`aktive_sprachen`, `bestimme_sprache`) und die
  Prüfung von Farben und eigenen Symbolpfaden mit den eingebauten Symbol-Formen. Bisher lag das in TypeScript
  (`anwendung/src/lib/baumdaten.ts`, `lib/symbole.ts`).
- **So arbeitet die App jetzt:** Der Server filtert mit dem Kern und schickt den ersten fertigen Baum mit, die Seite kommt also
  weiter fertig an. Im Browser lädt die App den Kern (WebAssembly) und baut den Baum damit neu, wenn sich Sprache oder Entwurf
  ändern. Der Bearbeiten-Knopf erscheint erst, wenn der Kern geladen ist.
- **Warum:** Grundsatz „Logik in Rust“ (38); die Einwilligungsregel steht nur noch an einer Stelle.
- **Kleine Unterschiede:** Abteilungen und Stellen werden ohne Rücksicht auf Umlaute sortiert („Ärzte“ bei „A“). Fehlt ein
  Text in Wunsch- und Standardsprache, gilt der alphabetisch erste Sprachcode. Doppelte Stellen-Zeilen zählen einmal.
- **Größe:** Der Kern im Browser wächst von rund 280 auf 420 KB (übertragen gepackt von rund 96 auf 142 KB). Er wird nur
  einmal geladen.
- **Tests:** 13 neue Rust-Tests, ein neuer WebAssembly-Test; die bisherigen App-Tests prüfen jetzt den Kern.
- **Zusammenspiel mit der installierbaren Web-App (36):** Der Service Worker kann nach einer neuen Version kurz noch den
  alten Kern liefern. Die App prüft den Kern deshalb mit einem Probeaufruf. Ist er veraltet, zeigt sie bis zum nächsten Laden
  den Baum vom Server und blendet das Bearbeiten aus. Die saubere Lösung ist Issue #127.

## 15.12.2026 (38) – Grundsatz „Logik in Rust, Aussehen in Next.js“ und „Fertiges vor Eigenbau“
- **Was:** Neuer Grundsatz in der `CLAUDE.md`: Alle Fachlogik gehört in den Rust-Kern, Next.js macht nur das
  Aussehen. Vor jedem Eigenbau wird geprüft, ob Appwrite oder eine bekannte Bibliothek es fertig kann.
- **Warum:** Wunsch der Auftraggeberin (Rust ist stabil, sicher und zukunftsfähig; nicht das Rad neu erfinden).
- **Folge:** Bestandsaufnahme der Logik, die noch in TypeScript liegt, als Issues #119, #120, #121; Vorschläge
  für fertige Oberflächen-Bausteine als #122 (React Aria Components) und #123 (React Flow), beide warten auf
  Zustimmung. Roadmap Abschnitt G, `docs/entstehung.md` ergänzt. Code noch nicht geändert.

## 16.12.2026 – Auto-Merge startet die Live-Prüfung
- **Behoben:** Führt `auto-merge.yml` zusammen, startet es danach die Live-Prüfung für `main`. Warum: Ein Zusammenführen mit dem Workflow-Schlüssel löst keine Push-Workflows aus, die Hauptadresse wäre sonst ungeprüft geblieben.

## 15.12.2026 (3) – Testdaten mit Sonderfällen, vollständig im Testprojekt
- **Neu in den FES-Testdaten** (`scripts/testdaten_fes.ts`, jetzt 110 Stellen, 103 Personen, 107 Besetzungen):
  eine Person mit mehreren Stellen (Datenschutz 30 %, Referent 30 %, MINT 40 %), Leitung mit zwei Stellen
  (60/40), **eine Person auf vier Stellen zu je 25 %**, geteilte Stelle (Jobsharing 50/50), Teilzeit,
  inaktive Person, Personen ohne Stelle, Sonderzeichen und sehr lange Namen/Titel (ä, ç, å, 伟 张),
  neun Ebenen tiefe Kette, Stelle ohne Abteilung, 14 Honorarkräfte unter einer Leitung (Breite),
  zweite Wurzel (Elternbeirat), Stelle mit allen 12 Symbolen.
- **Tests:** Die App-Tests lesen die Zahlen aus den Daten statt sie festzuschreiben; neuer Test für die
  Sonderfälle.
- **Hochgeladen** ins Testprojekt (alle Tabellen jetzt vollständig). Der Upload lief über den
  Appwrite-MCP, weil dieser Sitzung kein API-Schlüssel für `testdaten_hochladen.ts` zur Verfügung steht;
  Transaktionen liefen bei Neustarts ab, daher direktes Einfügen.
- Die Einrichtung `musterschule` ist weiterhin nicht wiederhergestellt (wird nicht gebraucht).

## 15.12.2026 (36) – Installierbare Web-App (PWA), Stufe 1 (#27, Teil von #13)
**Was:** rooted lässt sich auf Handy, Tablet und Desktop wie eine App installieren (Manifest, Symbole,
`/offline.html`). Ein Service Worker (`anwendung/src/sw/`, TypeScript, beim Bauen zu `public/sw.js`)
speichert Programmcode (`/_next/static`) und den Rust-Kern (`/kern/`) zwischen; ohne Netz erscheint die
Offline-Seite. Beim Abmelden wird der Zwischenspeicher mitgelöscht.
**Warum:** Grundlage für das Offline-Arbeiten (#13) und die Installation (#27).
**Datenschutz:** HTML-Seiten und Daten der Einrichtung werden nie zwischengespeichert (nur öffentliche Dateien).
Das Bearbeiten ohne Netz (lokale Daten, Warteschlange) fehlt noch und bleibt in #13 offen.

## 15.12.2026 (36) – Appwrite-Aktionen im Testprojekt ohne Rückfrage
- **Was:** `.claude/settings.json` erlaubt alle Appwrite-MCP-Werkzeuge (`mcp__Appwrite_MCP__*`) dauerhaft; Hinweis in der CLAUDE.md.
- **Warum:** Auftraggeber-Entscheidung – es ist eine Testumgebung, Rückfragen bremsen nur. Die Live-Datenbank bleibt tabu.
- **Weniger Rückfragen:** Commit, Push und Pull Request ohne Nachfrage; neue Bibliotheken nach gründlicher Prüfung
  (Stabilität, Sicherheit, Zukunftsfähigkeit, Lizenz) ohne Zustimmung.
- **Automatisch zusammenführen:** Neuer Workflow `auto-merge.yml` führt `claude/*`-Pull-Requests per Squash zusammen,
  sobald alle GitHub-Prüfungen grün sind (GitHubs eigene Auto-Merge-Einstellung ist aus und per API nicht änderbar).

## 15.12.2026 (35) – Speicher wieder voll (402): Appwrite baut nur noch `main` und `dev`
- **Fehler:** Beide Adressen antworteten mit 402 „This project has reached its resource limit“. Mehrere
  Sitzungen hatten parallel viele Arbeitszweige gepusht; jede Site-Version belegt rund 160 MB, der
  Gratis-Tarif hat 2 GB. Die Function `aufraeumen` konnte nicht mehr helfen: Bei vollem Speicher sperrt
  Appwrite auch ihre API-Aufrufe.
- **Außerdem:** `main` hatte die CSP-Änderung (32) ohne die Korrektur (34) übernommen und wäre beim Start
  abgestürzt (502).
- **Behoben (in Appwrite, Testprojekt):** `main` vorübergehend auf die letzte funktionierende Version
  (`b76193d`) gestellt; 12 alte und fehlerhafte Site-Versionen von Hand gelöscht; die Site baut
  automatisch nur noch die Zweige `main` und `dev` (Einstellung „Branches“).
- **Behoben (im Code):** Dieser Zweig bringt die Korrektur (34) nach `main`.

## 15.12.2026 (34) – Korrektur: Dev-Adresse stürzte nach (32) ab
- **Fehler:** `rooted-dev` antwortete mit 502 („runtime crashed“). `next.config.ts` importierte die
  Header aus `src/lib/sicherheit.ts`; Appwrite Sites startet den Server aber nur mit `.next` und
  `next.config.ts`, ohne `src/`. Lokal fiel das nicht auf.
- **Behoben:** Die festen Header stehen wieder direkt in `next.config.ts` (`festeHeader`). Ein neuer
  Test verbietet lokale Importe in `next.config.ts`.

## 15.12.2026 (32) – Mitmach-Dateien und Entscheidungsnotizen (#59, #55)
- **Neu:** `CONTRIBUTING.md`, `SECURITY.md` (vertraulicher Meldeweg), Issue-Vorlagen (Fehler, Wunsch) und
  Pull-Request-Vorlage mit Prüfliste; `docs/entscheidungen/` mit Vorlage und sechs Notizen
  (Appwrite, Rust-Kern, Änderungsliste, Bun/TypeScript, Team-Rollen, Desktop/Mobil).
- **Warum:** Andere Schulen und Kitas sollen mitmachen und die Beweggründe verstehen können.
- **Hinweis für den Betreiber:** In den GitHub-Einstellungen „Private vulnerability reporting“ einschalten.

## 15.12.2026 (31) – Liegengebliebene Änderungen nachgetragen und Regel „Pull Request am Ende“
- **Problem:** Mehrere Arbeitszweige (`claude/*`) wurden gepusht, aber nie per Pull Request nach `main` gebracht.
  Ihre Änderungen waren deshalb nicht im Projekt (Regel „Ideen zuerst als Issue“, KI-Review, Roadmap,
  README-Grafiken, Wurzel-Emblem, Ein-/Ausklappen ohne Verrutschen).
- **Nachgetragen (dieser Pull Request):** `intelligent-ramanujan-c3p6w7`, `focused-euler-u7mqdg`,
  `zealous-hamilton-0v1hgt`, `zealous-mayer-uuyx0t`. Doppelte Nummern im CHANGELOG haben ein „a“ bekommen.
- **Neu in der CLAUDE.md:** Eine Änderung ist erst fertig, wenn ein Pull Request nach `main` existiert; zu Beginn
  einer Sitzung wird auf liegengebliebene Zweige geprüft.
- **Bewusst nicht angefasst:** `serene-carson-vsstxy` (Live-Prüfung, Aufräum-Function, Sicherheits-Header; Sitzung läuft noch),
  `funny-mccarthy-ojtxfc` und `quirky-heisenberg-bh9xjq` (ältere Fassungen der Aufräum-Function, von `serene-carson` ersetzt),
  `eloquent-noether-ib0gl2` (Umbenennung des Projekts ins Englische – wartet auf Entscheidung).
## 15.12.2026 (31) – Anmeldung gehärtet (#64, erster Teil)
- **Testprojekt (Appwrite):** Wörterbuch- und Personendaten-Prüfung für Passwörter, Passwort-Verlauf (5),
  Sitzungsdauer 7 Tage, höchstens 5 Sitzungen, Passwortwechsel beendet alle Sitzungen; anonyme, Telefon-,
  Magic-URL- und E-Mail-Code-Anmeldung abgeschaltet (nur E-Mail/Passwort und Einladungen bleiben).
- **Warum:** Weniger Angriffsfläche und bessere Passwörter, ohne Änderung am Code.
- **Noch offen:** Zwei-Faktor für Verwalter (braucht Oberfläche), Abgleich mit den Einstellungen beim Selbst-Hosting.

## 15.12.2026 (30) – Baum-Stil: Jesus als Wurzel mit Wurzelwerk und Bibelvers
- **Neu:** Das Organigramm kann wie ein echter Baum aussehen: Die Wurzel „Jesus“ steht in einem
  geschwungenen Schriftzug (Systemschrift, nichts wird nachgeladen), darunter ein gezeichnetes Wurzelwerk
  und der Vers aus Offenbarung 22,16 (Luther 1912 bzw. KJV – beide gemeinfrei). Die Leitungen sind braune
  Äste, an jeder Verbindung sitzen zwei kleine Blätter.
- **Neu:** Einstellung „Aussehen des Organigramms“ (Einstellungen, oben rechts): *Wie ein Baum* (Standard)
  oder *Schlicht* (wie bisher: Linien, Wurzel als dunkle Kapsel, kein Vers). Gespeichert wie die übrigen
  Einstellungen auf dem Gerät; ungültige Werte fallen auf den Standard zurück.
- **Warum:** Der Name „rooted“ soll sichtbar werden; der Baum-Stil ist reine Optik (CSS/SVG), ändert keine Daten
  und keine Rechte.
- Vers und Quellenangabe stehen in `lib/texte.ts` (`wurzelVers`, `wurzelStelle`) und lassen sich dort anpassen.
- **Nachgetragen aus dem Branch `claude/amazing-cannon-nyzpei` (wurde nie in `main` übernommen), jetzt in TypeScript:**
  - **Ein-/Ausklappen ohne Verrutschen:** Die angeklickte Karte (bei „alle ein/aus“ die Wurzel) bleibt an derselben
    Stelle im Bild, statt zur Seite wegzurutschen, weil sich die Breite des zentrierten Baums ändert.
  - **Wurzel-Emblem:** rundes Zeichen (Kreuz auf dem Hügel, offenes Grab, aufgehende Sonne) über dem Namen – als
    reine Vektorgrafik, nichts wird nachgeladen. Im Stil „schlicht“ mit Serifen-Namen und goldener Linie, im
    Stil „baum“ mit dem Schreibschrift-Namen.
- Tests: Prüfung der neuen Einstellung in `tests/suche_bearbeiten.test.ts`.
## 15.12.2026 (30) – Änderungsprotokoll für Verwalter (#46)
- **Neu:** Seite `/protokoll` zeigt die letzten 100 Änderungen (Zeit, Art, Objekt, Nutzer-Kennung, Quelle).
  Der Link „Protokoll“ erscheint nur für Verwalter (Eigentümer oder Recht „Nutzer verwalten“).
- **Sicherheit:** Das Leserecht der Tabelle `aenderungen` ist jetzt auf Eigentümer und Nutzer-Verwalter
  beschränkt (vorher alle Mitglieder). Die Seite liest mit der Sitzung des Nutzers, nicht mit dem
  Server-Schlüssel; zusätzlich prüft der Rust-Kern das Recht. Es wird nur eine Nutzer-Kennung gezeigt.
- **Hinweis Testprojekt:** Schon vorhandene Protokollzeilen behalten ihre alten (weiteren) Leserechte;
  neue Zeilen bekommen die engeren.
- Tests: Kern (Leserecht), App (strenges Lesen, Sitzung statt Schlüssel).

## 15.12.2026 (29) – Neue Leitung wählen (#41, erster Teil)
- **Neu:** Im Bearbeiten-Fenster gibt es das Feld „Leitung“: Auswahl der direkten Vorgesetzten oder
  „Direkt unter Jesus“. Nicht wählbar sind die Stelle selbst und alle ihre Unterstellten (kein Kreis);
  der Rust-Kern prüft das beim Speichern noch einmal.
- **Warum:** Barrierefreie Alternative zum Ziehen (Tastatur, Screenreader, Touch). „Speichern“ sendet
  `stelle_verschieben`, das es bereits gab.
- **Noch nicht:** Verschieben durch Ziehen der Karte (bleibt in #41 offen).
- Tests: Verschieben, Kreisschutz, Auswahlliste, Änderungsliste.

## 15.12.2026 (28) – Unbekannte Nutzerkennung ist kein Serverfehler
- **Behoben:** Ruft jemand `/einrichtung-anlegen` mit einer Kennung auf, die es im Projekt nicht gibt
  (z. B. aus der Konsole), antwortet die Function jetzt mit 403 `kein_betreiber` statt 500.
  Gefunden beim Test im Testprojekt.
- **Hinweis:** Ein kurzzeitiges 402 „Speicherlimit des Tarifs“ im Testprojekt war eine verzögerte
  Zählung; alte, inaktive Deployments wurden vorsorglich gelöscht (Issue #86).

## 15.12.2026 (33) – Ein Prüfbefehl für lokal und CI (#56)
- **Neu:** `bun scripts/pruefen.ts` führt alle Prüfungen der CI aus (`--schnell`, `--teil=kern|anwendung`).
  Die CI (`.github/workflows/pruefen.yml`) ruft dasselbe Skript auf; ein Test stellt das sicher.
- **Warum:** Lokal und CI können nicht mehr auseinanderlaufen. Der erste Lauf fand gleich einen Fehler
  aus (32): Der Projektregel-Test suchte die Header noch in `next.config.ts` und fand „eval(“ in einem
  Kommentar. Test angepasst (prüft jetzt `sicherheit.ts` und `proxy.ts`, strenger als vorher), Kommentar umformuliert.

## 15.12.2026 (32) – Sicherheits-Header und Content-Security-Policy (#61)
- **Neu:** `anwendung/src/proxy.ts` gibt jeder Seite eine eigene CSP mit Einmal-Nummer (Nonce):
  Skripte nur vom eigenen Server und mit Nonce (`strict-dynamic`), WebAssembly erlaubt, kein `eval`,
  `connect-src 'self'`, `frame-ancestors 'none'`, `object-src`/`base-uri 'none'`, https-Zwang.
- **Geändert:** Feste Header aus `src/lib/sicherheit.ts`: `Referrer-Policy: no-referrer` (vorher
  `same-origin`), HSTS (ein Jahr), `Cross-Origin-Opener-Policy`, erweiterte `Permissions-Policy`.
- **Geändert:** Alle Seiten werden pro Anfrage erzeugt (`dynamic = "force-dynamic"` im Layout), damit
  sie die Nonce tragen. `/anmelden` war vorher statisch.
- **Warum:** Schutz gegen eingeschleuste Skripte, Klick-Täuschung und Datenabfluss (Sicherheitsempfehlung).
- Tests: 6 neue (Richtlinie, Nonce, Header). Geprüft in Chromium: keine CSP-Fehler in der Konsole.
- **Bibliotheken:** keine neuen.

## 15.12.2026 (31) – Live-Prüfung für `dev` repariert (#88, #91)
- **Fehler 1:** Der Workflow „Live-Prüfung“ wertete den Appwrite-Check „neutral“ als Fehler. So meldet
  Appwrite die Function `aenderungen`, die nur aus `main` baut, bei jedem Push auf `dev`. Jetzt zählen
  nur „failure“, „cancelled“ und „timed_out“.
- **Fehler 2:** `scripts/tests/live_pruefen.test.ts` nutzte `bun:test`; die Typprüfung der Anwendung
  kennt diese Typen nicht (CI-Job „anwendung“ rot). Umgestellt auf `node:test` wie die übrigen
  Skript-Tests.

## 15.12.2026 (30) – Aufräumen: 5 Deployments behalten, `main` und `dev` bleiben immer online
- **Auftrag:** „Es soll immer die letzten 5 Deploys behalten … und trotzdem dev und main branch immer
  online stellen, damit sie getestet werden kann.“
- **Geändert:** `BEHALTEN` = 5 (statt 3). Neu geschützt: je Zweig `main` und `dev` das neueste
  *fertige* Deployment (`GESCHUETZTE_ZWEIGE`), auch wenn es älter ist als die 5 neuesten. Ältere
  Stände dieser Zweige werden normal gelöscht. Vier neue Tests (u. a. der Fall vom 15.12.2026).
- **Warum:** Nur `main` wird in Appwrite aktiviert; der Dev-Stand ist nie „aktiv“ und wäre nach fünf
  Pushes auf Arbeitszweige gelöscht worden – die Dev-Adresse wäre wieder leer.

## 15.12.2026 (29) – Speicher frei halten: Deployments je Site und Function begrenzen (zuerst 3)
- **Anlass:** Appwrite meldete „plan limit for Storage … API access to this project is suspended“.
  Jeder Push erzeugt ein Deployment (Site rund 160 MB); die Speicher-Anzeige stand zeitweise bei 2,8 GB.
- **Neu:** Appwrite-Function `aufraeumen` (Rust, `funktionen/aufraeumen`), alle 60 Minuten: löscht bei
  jeder Site **und jeder Function** alle Deployments außer den 3 neuesten. Aktives Deployment und
  laufende Bauten bleiben immer. Übernommen aus einem nie gemergten Zweig (dort 5, nur Sites).
- **Warum bisher nichts aufgeräumt wurde:** Die Function war in Appwrite angelegt, ihr Code aber nicht
  auf `main` und ohne Build-Befehl – alle 16 Bauten schlugen fehl. Build-Befehl, Scopes
  (`functions.read`/`functions.write` neu) und „nur aus `main` bauen“ sind in Appwrite jetzt gesetzt.
- **Einmalig bereinigt:** 6 fehlgeschlagene Deployments der Function `aufraeumen` gelöscht.
- **Geändert:** `scripts/function_packen.ts` packt auch Functions ohne Kern; CI baut die neue Function mit.
- **Bibliotheken:** keine neuen (dieselben wie `aenderungen`).

## 15.12.2026 (28) – Dev-Adresse repariert: `dev` auf Stand von `main`
- **Fehler:** `https://rooted-dev.appwrite.network` zeigte nur „This page is empty, activate a deployment“.
  Die Domainregel in Appwrite verweist auf ein Deployment des Zweigs `dev`, das gelöscht wurde
  (Speicher des Tarifs war voll, Deployments wurden entfernt). Seit 14.12. abends wurde `dev` nicht
  mehr gepusht, also entstand kein neues Deployment, dem die Regel hätte folgen können.
- **Außerdem:** `dev` hing 3 Merges hinter `main` und enthielt einen nicht aufgelösten Merge-Konflikt
  im README. Die Live-Prüfung (Workflow, Skript, Test) lag nur auf `dev`, nicht auf `main`.
- **Behoben:** `main` und `dev` zusammengeführt (Konflikte in README, CHANGELOG, `docs/entstehung.md`
  aufgelöst, beide Seiten behalten) und auf `dev` geschoben → Appwrite baut neu, die Domain folgt.
- **Hinweis:** Die geplante Function `aufraeumen` (Zweig `claude/quirky-heisenberg-bh9xjq`, noch nicht
  auf `main`) behält nur das aktive und die 3 neuesten Deployments. Das Dev-Deployment ist nie
  „aktiv“ und würde nach drei Pushes auf andere Zweige wieder gelöscht. Vor dem Merge muss sie
  Deployments verschonen, auf die eine Domainregel zeigt.

## 15.12.2026 (27) – Personen an Stellen speichern (#40, Teil 2)
- **Neu:** „Speichern“ übernimmt auch Vor- und Nachname der Person einer Stelle. Neue Änderungsart
  `stelle_person` im Rust-Kern (Recht „Person ändern“, Längen- und Zeichenprüfung). Beide Namen leer
  macht die Stelle unbesetzt.
- Die Function legt Person und Besetzung an, ändert den Namen oder löscht beides – in derselben
  Transaktion wie Struktur, Inhalte und Protokoll.
- **Behoben (Fund beim Planen):** Wird eine Stelle entfernt, verschwinden jetzt auch ihre Besetzungen
  und Personen, die sonst nirgends eingesetzt sind (vorher blieben Waisen-Zeilen zurück).
- **Bekannt:** Eine Stelle hat genau eine Person; weitere Besetzungen bleiben unberührt, werden aber nicht bearbeitet.
- Tests: Kern (Rechte, Grenzen), Function (Planung inkl. Aufräumen), App (Differenz).

## 15.12.2026 (2) – TablesDB des Testprojekts gelöscht und wiederhergestellt
- **Auf Wunsch des Auftraggebers:** Schema gegen den Live-Stand geprüft (identisch mit
  `appwrite.config.json`), die TablesDB `rooted` im Testprojekt gelöscht, um eine PostgreSQL
  anzulegen. Das scheitert im Gratis-Tarif (Pro nötig).
- **Wiederhergestellt:** Datenbank und alle 10 Tabellen nach `appwrite.config.json`; FES-Einrichtung,
  Abteilungen, Symbole, Markierungen sind wieder da. Stellen, Personen, Besetzungen und die Einrichtung
  `musterschule` müssen mit `scripts/testdaten_hochladen.ts` nachgeladen werden (Schlüssel nötig).
- Einzelheiten und Stolperstein (eine Datenbank je Projekt): `docs/datenbank-postgresql.md`.

## 15.12.2026 – PostgreSQL: Stand geprüft und richtiggestellt
- **Geprüft:** Die rohe Managed PostgreSQL von Appwrite Cloud ist für das Testprojekt gesperrt
  (Gratis-Tarif, alle 12 Varianten `enabled: false`, ab 10 $/Monat). Es wurde nichts gebucht.
- **Neu:** `docs/datenbank-postgresql.md` – Unterschied TablesDB / Managed PostgreSQL, Einstellung
  `_APP_DB_ADAPTER=postgresql` für den Betrieb, Aufwand eines späteren Umstiegs auf rohe PostgreSQL.
- **Warum:** Die frühere Notiz klang, als liefe schon alles auf PostgreSQL. Das Testprojekt nutzt aber
  noch TablesDB; das steht jetzt offen in README, CLAUDE.md, Architektur und Entstehung.

## 14.12.2026 (26) – PostgreSQL als Datenbank-Engine festgelegt
- **Entscheidung (Auftraggeber):** Unter Appwrite wird grundsätzlich PostgreSQL verwendet (Kompatibilität),
  außer ein Grund aus Leistung oder Sicherheit spricht dagegen. Festgehalten in `CLAUDE.md`,
  `docs/architektur.md`, `docs/entstehung.md` und `README.md` (Voraussetzungen).
- **Umsetzung:** Zugriff bleibt über TablesDB (Zeilenrechte, Realtime, SDK); selbst gehostetes Appwrite
  läuft mit `_APP_DB_ADAPTER=postgresql`. Am Code und Schema (`appwrite.config.json`) ändert sich nichts,
  da TablesDB engine-unabhängig ist.
- **Warum nicht die rohe „Managed PostgreSQL“:** Ihr fehlt die Appwrite-Schicht (Zeilenrechte je Team,
  Realtime, Auth-Anbindung); das wäre ein dokumentierter Grund gegen reines Postgres und würde eigenen
  Rechte-Code erfordern.

## 14.12.2026 (25) – Inhalte von Stellen speichern (#40, Teil 1)
- **Neu:** „Speichern“ übernimmt jetzt auch Titel (je Sprache), Aufgaben, Symbole und Markierung einer
  Stelle auf dem Server. Neue Änderungsart `stelle_inhalt` im Rust-Kern, geprüft mit Recht, Sprachcode,
  Längen- und Zeilengrenzen, Steuerzeichen und Symbolanzahl (neuer Fehlercode `ungueltiger_inhalt`).
- **Warum:** Bisher ging alles außer der Struktur beim Neuladen verloren.
- Die Function schreibt die Felder in einer Transaktion zusammen mit dem Protokoll; Offline-Abgleich kennt
  das neue Feld (`Inhalt`).
- **Noch nicht:** Personen an Stellen setzen (#40, Teil 2).
- Tests: Kern (Rechte, Grenzen), Function (Schreibvorgaben), App (Differenz Entwurf/Stand).

## 14.12.2026 (24) – Erscheinungsbild für die ganze Einrichtung (#43)
- **Neu:** „Für alle speichern“ in den Einstellungen (nur mit dem Recht „Erscheinungsbild bearbeiten“).
  Schriften, Farben und angebotene Sprachen stehen dann in `erscheinungsbild.farben_json` und gelten
  auf jedem Gerät, das keine eigenen Geräte-Einstellungen hat (Gerätespeicher hat Vorrang als Offline-Kopie).
- **Sicherheit in drei Schichten:** Recht aus der Team-Rolle (Rust-Kern, auf dem Server), Kontrastprüfung
  (Rust-Kern; zu schwacher Kontrast wird abgelehnt) und Appwrite-Zeilenrechte – geschrieben wird mit der
  Sitzung des Nutzers, nicht mit dem Server-Schlüssel. Gelesene Werte werden streng geprüft.
- **Noch nicht:** Das Logo bleibt auf dem Gerät (passt nicht in die Spalte; Dateispeicher folgt, #42).
- Tests: Hin-und-Zurück des gespeicherten Texts, Rechtefrage im Kern.

## 14.12.2026 (25) – Statusanzeigen von GitHub, Live-Widgets vorbereitet

## 14.12.2026 (25a) – Statusanzeigen von GitHub, Live-Widgets vorbereitet
- **Neu:** Kopf der README mit den Statusanzeigen „Prüfen“ und „README-Grafiken“ (von GitHub selbst,
  aktualisieren sich bei jedem Lauf von allein, kein Drittdienst).
- **Vorbereitet, aber auskommentiert:** shields.io (letzter Commit, Commits/Monat, Release, Issues, Sterne)
  und star-history.com (Sternverlauf). **Warum aus:** Das Repository ist privat; diese Dienste
  können es nicht lesen und würden nur Fehlerbilder zeigen. Einschalten, sobald es öffentlich ist
  (Hinweis im README-Kopf). Eintrag zu externen Diensten im Datenschutzhinweis ergänzt.

## 14.12.2026 (24) – Interaktive Grafiken („Widgets“) in der README

## 14.12.2026 (24a) – Interaktive Grafiken („Widgets“) in der README
- **Neu:** Abschnitt „Auf einen Blick“ in der README mit vier Grafiken: **Teststand** (Tests je
  Bereich), **Testanteil am Code**, **Commit-Heatmap** (53 Wochen, aus der Git-Geschichte) und
  **Roadmap und Releases** (Fortschritt aus `docs/roadmap.md`, Versionen aus `docs/releases/`).
  Dazu ein **Mermaid-Diagramm** der Bausteine (GitHub zeichnet es selbst) und **einklappbare**
  Abschnitte für die Sicherheitstests und die Bibliothekslisten.
- **Wie:** `scripts/readme_widgets.ts` erzeugt SVG-Dateien unter `docs/widgets/`. Die Bewegung
  (wachsende Balken, einblendende Heatmap) ist CSS im SVG und lässt sich über die
  Systemeinstellung „Bewegung reduzieren“ abschalten. Jede Grafik hat Titel und Beschreibung für
  Screenreader; die Farben erreichen Kontrast nach WCAG AA.
- **Warum selbst erzeugt:** GitHub führt in der README kein JavaScript aus, und fertige Dienste
  (z. B. shields.io, Heatmap-Dienste) wären Nachladen von fremden Servern – das verbietet
  CLAUDE.md. Außerdem sieht jede Einrichtung, die rooted übernimmt, ihre eigenen Zahlen.
- **Bewusst nicht „Testabdeckung“:** Echte Zeilenabdeckung braucht ein zusätzliches Werkzeug
  (`cargo-llvm-cov`) – das wartet auf Zustimmung. Das Widget heißt deshalb „Testanteil“ und sagt
  das offen dazu.
- **Aktuell halten:** `.github/workflows/widgets.yml` läuft täglich, schreibt aber nie auf `main`,
  sondern legt den Zweig `automatik/widgets` und einen Pull Request an.
- Fehlerbehebung nebenbei: In der Bibliotheksliste stand eine Tabellenzeile außerhalb der Tabelle.
- Tests: `scripts/tests/readme_widgets.test.ts` (3 neue).

## 14.12.2026 (23) – Einrichtung anlegen (#15)
- **Neu:** `POST /einrichtung-anlegen` in der Function `aenderungen` (`funktionen/aenderungen/src/einrichtung.rs`).
  Nur Nutzer mit dem Appwrite-Label `betreiber` (setzt der Betreiber in der Konsole) können damit
  eine Einrichtung anlegen: Team (Kennung = Einrichtungs-Kennung), Anleger als `owner`, Zeilen
  `einrichtungen` und `erscheinungsbild` mit den Zeilenrechten aus dem Kern. Scheitert ein Schritt,
  wird alles wieder entfernt. Antworten: 401 nicht angemeldet, 403 `kein_betreiber`, 400 ungültig,
  409 `id_vergeben`. 3 neue Tests.
- **Warum nicht als eigene Function:** Der Appwrite-Tarif des Testprojekts erlaubt nur zwei Functions
  (die zweite ist die Platzhalter-Function `aufraeumen`). Die Logik ist getrennt gehalten und lässt
  sich später abspalten. Preis: Die Function `aenderungen` braucht dafür die zusätzlichen Scopes
  `users.read` und `teams.write`; geprüft wird im Code (Label bzw. Teamrolle).
- **Release-Texte** liegen unter `docs/releases/` (GitHub-Releases kann diese Sitzung nicht anlegen).

## 14.12.2026 (Zweig dev, 2) – Zwei Live-Adressen: dev und main
- **Neu:** `rooted-dev.appwrite.network` zeigt den letzten Stand des Zweigs `dev`,
  `rooted.appwrite.network` nur `main` (Appwrite-Domainregeln je an einen Zweig gebunden – eine Domain
  kann nur einen Zweig verfolgen, deshalb der feste Zweig `dev`). Die Live-Prüfung läuft für beide
  (Workflow bei Push auf `dev` und `main`; Skript mit Adresse). Warum: Änderungen erst auf dem
  Dev-Stand praktisch testen, bevor sie nach `main` kommen.

## 14.12.2026 (Zweig dev, 1) – Auto-Deploy geprüft, Live-Prüfung nach jedem Update
- **Geprüft:** Das neueste Deployment von `main` ist in Appwrite aktiv, die Domain der Site folgt ihm.
  Deployments von Entwicklungszweigen bleiben Vorschau (`activate: false`) – das ist Appwrites
  Verhalten und gewollt: Live ist, was nach Prüfung auf `main` landet. Auftraggeberin hat am
  14.12.2026 bestätigt, dass es dabei bleibt (Issue #78).
- **Neu:** `scripts/live_pruefen.ts` ruft nach einem Update Start, Anmeldung und `/status` der Site
  ab und prüft, dass die Umgebung „test“ ist. Mit kleinem Test (`scripts/tests/live_pruefen.test.ts`).
  Warum: Nach jedem Update soll praktisch bestätigt sein, dass die Seite wirklich funktioniert.
- **Neu:** Workflow „Live-Prüfung“ prüft bei jedem Push auf `main` automatisch praktisch über die URL (nach Tests und Sicherheitsprüfungen, die schon vorher laufen); bei Fehler entsteht ein Issue.
- **Regel:** In `CLAUDE.md` steht, dass nach jedem Update die Live-Prüfung läuft und bei Abweichung
  ein Issue angelegt wird.

## 14.12.2026 (22) – Speichern der Struktur über die Function (#10, Teil 2) und Git-Deployment
- **Neu:** Angemeldete Nutzer mit Recht sehen im Bearbeiten-Modus den Knopf „Speichern“. Die App
  vergleicht den Entwurf mit dem letzten gespeicherten Stand (`lib/speichern.ts`) und schickt die
  Änderungen (anlegen, verschieben, Abteilung zuordnen, entfernen) über eine Server-Aktion
  (`app/speichern.ts`) an die Appwrite-Function `aenderungen`. Die Function prüft Rechte und
  Baum-Regeln mit dem Rust-Kern; die App zeigt abgelehnte Änderungen als übersetzten Text.
  Die Einrichtung setzt der Server fest – nie die Angabe aus dem Browser.
- **Neu:** Angemeldete sehen immer frische Daten (kein 20-Sekunden-Zwischenspeicher).
- **Function im Testprojekt:** Sie ist per Git mit `main` verbunden. Weil Appwrite nur einen Ordner
  baut, der Kern aber daneben liegt, setzt ihr Build-Befehl (siehe README) beim Bauen eine
  eigenständige `Cargo.toml` zusammen; das Paket muss für die Rust-Laufzeit `handler` heißen.
- **Noch nicht gespeichert:** Titel, Aufgaben, Symbole, Personen (die Function kennt nur Struktur).
- Tests: `anwendung/tests/speichern.test.ts` (3 neue).

## 14.12.2026 (22a) – Baum-Stil: Jesus als Wurzel mit Wurzelwerk und Bibelvers
- **Neu:** Das Organigramm kann wie ein echter Baum aussehen: Die Wurzel „Jesus“ steht in einem
  geschwungenen Schriftzug (Systemschrift, nichts wird nachgeladen), darunter ein gezeichnetes Wurzelwerk
  und der Vers aus Offenbarung 22,16 (Luther 1912 bzw. KJV – beide gemeinfrei). Die Leitungen sind braune
  Äste, an jeder Verbindung sitzen zwei kleine Blätter.
- **Neu:** Einstellung „Aussehen des Organigramms“ (Einstellungen, oben rechts): *Wie ein Baum* (Standard)
  oder *Schlicht* (wie bisher: Linien, Wurzel als dunkle Kapsel, kein Vers). Gespeichert wie die übrigen
  Einstellungen auf dem Gerät; ungültige Werte fallen auf den Standard zurück.
- **Warum:** Der Name „rooted“ soll sichtbar werden; der Baum-Stil ist reine Optik (CSS/SVG), ändert keine Daten
  und keine Rechte.
- Vers und Quellenangabe stehen in `lib/texte.ts` (`wurzelVers`, `wurzelStelle`) und lassen sich dort anpassen.
- Tests: Prüfung der neuen Einstellung in `tests/suche_bearbeiten.test.ts`.

## 14.12.2026 (22) – KI-Review und Freigabeprüfung auf GitHub

## 14.12.2026 (22a) – KI-Review und Freigabeprüfung auf GitHub
- **Neu:** `.github/workflows/review.yml` – bei jedem Pull Request (nicht Entwurf, nicht Fork) kommentiert
  Claude den PR gegen `CLAUDE.md` und Appwrite-Besonderheiten (Rechte, Scopes, Test/Live, Pflege). Es ändert
  nichts am Code. Warum: Das Review soll auch laufen, wenn das Appwrite-Guthaben aufgebraucht ist.
  Braucht das GitHub-Secret `ANTHROPIC_API_KEY`; ohne Secret wird es übersprungen.
- **Neu:** Job `abhaengigkeiten` (`bun audit --audit-level=high`) und Sammelprüfung **`freigabe`** in
  `pruefen.yml`. `freigabe` besteht nur, wenn alle Prüfungen bestehen; sie wird in GitHub als
  erforderliche Prüfung für `main` eingetragen (Zweigschutz, von Hand, siehe README). Warum: Appwrite
  veröffentlicht jeden Push auf `main`; die Sperre muss davor sitzen.
- **Neu:** `scripts/tests/workflows.test.ts` (2 Tests): `freigabe` deckt jeden Prüf-Job ab; das Review hat
  feste Version, kein Klartext-Schlüssel, nur eigene PRs.
- **Datenschutz:** Der Code der PRs geht beim Review an die Anthropic-API (USA); in README vermerkt.
- **Geändert:** Neuer Push bricht ältere Prüfläufe desselben Zweigs ab (`concurrency`).

## 14.12.2026 (21) – Anmeldung mit E-Mail und Passwort (#10, erster Teil)
- **Neu:** Seite `/anmelden` und Knopf „Anmelden“/„Abmelden“ oben rechts. Die Anmeldung läuft über
  Appwrite (`/account/sessions/email`, ohne Zusatzbibliothek). Das Sitzungsgeheimnis liegt nur in einem
  `httpOnly`-Cookie (`rooted_sitzung`, `SameSite=Lax`, bei https `Secure`), nie im Browser-Code.
- **Neu:** Der Bearbeiten-Knopf erscheint nur noch mit dem Recht `stelle_anlegen`. Die Rollen liest der
  Server bei jedem Aufruf aus der **bestätigten** Team-Mitgliedschaft der Einrichtung; die Regel selbst
  kommt aus dem Rust-Kern (WebAssembly). Eine bloße Einladung gibt keine Rechte.
- **Neu:** Beim Abmelden werden die lokalen Daten des Geräts gelöscht (Einstellungen, IndexedDB).
- **Datenschutz:** Fehlermeldung bei falscher Anmeldung unterscheidet nicht zwischen „Konto unbekannt“
  und „Passwort falsch“.
- **Noch offen in #10:** Speichern des Bearbeitens (Function `aenderungen` einrichten) und
  organisationsweites Speichern des Erscheinungsbilds. Auth-Richtlinien (Passwortlänge, Sitzungsdauer)
  sind eine Einstellung in der Appwrite-Konsole des Testprojekts.
- Tests: `anwendung/tests/sitzung.test.ts` (4 neue).

## 14.12.2026 (20) – Zusammengeführt: Zielschema (#11) + TypeScript/Bun
- **Zusammengeführt:** Der Pull Request zum Zielschema (Eintrag 17) und die Umstellung auf TypeScript
  und Bun (Einträge 18 und 19) sind jetzt in einem Stand vereint.
- **Geändert:** Die Migration heißt jetzt `appwrite/migrationen/002_zielschema.ts`, ihre Tests
  `scripts/tests/migration_002.test.ts` – beide in TypeScript, Aufruf mit `bun`. Die Typprüfung
  (`bun run typen`) erfasst auch `appwrite/migrationen/`. Warum: Vorgabe „alles in TypeScript, nur Bun“.
- **Typen angepasst:** `sprachen` (Einrichtung) und `symbole` (Stelle) sind in
  `anwendung/src/lib/typen.ts` jetzt Listen (`string[]`) statt JSON-Text.
- **Neue Prüfregel:** `scripts/tests/repo_sicherheit.test.ts` meldet jede JavaScript-Datei (außer dem
  von wasm-bindgen erzeugten `kern-wasm/kern.js`), damit es bei „nur TypeScript“ bleibt.
- Inhalt und Verhalten der Migration sind unverändert; alle 7 Migrationstests laufen mit Bun.

## 14.12.2026 (19) – Nur noch Bun, kein Node.js
- **Geändert:** Alles läuft ausschließlich mit Bun. Die Befehle in `anwendung/package.json` starten
  Next.js und TypeScript mit `bun --bun`, damit nie ein installiertes Node.js benutzt wird; `engines`
  nennt nur noch Bun. Alle Hinweise auf Node.js als Alternative sind aus README, Skripten und
  Kommentaren entfernt. Warum: Wunsch der Auftraggeberin – eine Laufzeit, lokal und in Appwrite.
- Geprüft ohne erreichbares Node.js: Typprüfung, App-Tests, Skript-Tests, Testdaten und Bauen der App.
- Bleibt: `node:`-Standardmodule und `@types/node` – das sind Bun-Bestandteile bzw. ihre
  Typbeschreibung, kein Node.js.

## 14.12.2026 (18) – Umstellung auf TypeScript
- **Geändert:** Die App (`anwendung/`) und alle Hilfsskripte (`scripts/`) sind jetzt in **TypeScript**
  geschrieben statt in JavaScript (`.ts`/`.tsx` statt `.js`/`.mjs`). Warum: Entscheidung der
  Auftraggeberin. TypeScript findet Flüchtigkeitsfehler (falsche Feldnamen, vergessene leere Werte,
  falsche Aufrufe) schon beim Schreiben – besonders an der Grenze zwischen App und Rust-Kern. Im Betrieb
  läuft weiterhin dasselbe JavaScript; Daten von außen werden wie bisher im Code und im Kern geprüft.
- **Neu:** `anwendung/src/lib/typen.ts` beschreibt die Tabellenzeilen (wie in `appwrite.config.json`),
  Baumknoten und Filter an einer Stelle. Der Kern liefert seine Typbeschreibung jetzt mit
  (`kern-wasm/kern.d.ts`, von wasm-bindgen erzeugt); der Kern selbst ist byte-gleich geblieben.
- **Neu:** `bun run typen` (im Ordner `anwendung`) prüft App, App-Tests und Skripte; die automatische
  Prüfung auf GitHub macht das bei jedem Push. Strenge Einstellungen (`strict`,
  `noUncheckedIndexedAccess` in der App); in Tests und Skripten etwas lockerer, weil dort `assert`
  ohnehin jeden Wert prüft.
- **Skripte** laufen direkt mit Bun (`bun scripts/testdaten_erzeugen.ts`) oder mit Node.js ab 22.18 –
  ohne Übersetzungsschritt. Die automatische Prüfung nutzt dafür jetzt Bun. Die erzeugten Testdaten sind
  bis auf den Dateinamen im Hinweistext unverändert.
- **Bibliotheken (Zustimmung vom 14.12.2026, nur für die Entwicklung):** `typescript` 6.0.3
  (Apache-2.0), `@types/react` 19.2.18, `@types/react-dom` 19.2.7, `@types/node` 22.20.7 (je MIT);
  mittelbar `csstype` 3.2.4 und `undici-types` 6.21.0 (MIT). Die Prüfregel für Pakete kennt sie.
- **Prüfregel erweitert:** Die Suche nach gefährlichen Konstrukten (`eval`, `innerHTML` …) in
  `scripts/tests/repo_sicherheit.test.ts` erfasst jetzt `.ts`/`.tsx` – sonst wäre die App nach der
  Umstellung nicht mehr geprüft worden.
- `.gitignore`: von TypeScript/Next.js erzeugte Dateien (`*.tsbuildinfo`, `next-env.d.ts`).
- **Festgehalten:** Auch die geplante Website (Astro) wird in TypeScript geschrieben (siehe
  `docs/entstehung.md` und CLAUDE.md).

## 14.12.2026 (17) – Zielschema im Testprojekt (Issue #11)
- **Neu: `appwrite/migrationen/002_zielschema.mjs`** (nur `fetch`, keine Bibliothek) in zwei Schritten:
  `--schritt=erweitern` legt Listenspalten an (`einrichtungen.sprachen`, `stellen.symbole`,
  `freigaben.abteilungen`, `freigaben.sprachen`), ergänzt das Protokoll um `geraet` und `ergebnis`,
  legt **je Einrichtung ein Appwrite-Team mit derselben Kennung** an, kopiert die Daten aus den alten
  JSON-Spalten und setzt die Zeilenrechte aus dem Rust-Kern. `--schritt=aufraeumen` löscht danach die
  alten JSON-Spalten und die leere Tabelle `rollen` – nur, wenn alle Daten übertragen sind. Warum:
  Bisher hatten die Zeilen gar keine Rechte, und Rechte sollen nur noch über Teams laufen.
  Sicherungen wie beim Testdaten-Upload (nur `UMGEBUNG=test`, Probelauf, Projekt-ID bestätigen, nur
  erfundene Einrichtungen im Zielprojekt). 7 Tests mit einem nachgebauten Appwrite.
- **Im Testprojekt angewendet:** Schritt „erweitern“ (Teams `musterschule` und `fes`, Rechte auf allen
  Zeilen, Sprachen und Symbole übertragen). Mangels API-Schlüssel in dieser Sitzung über das
  Appwrite-MCP mit denselben Schritten statt über das Skript; ein späterer Lauf des Skripts mit
  Testschlüssel sollte „Nichts zu tun“ melden. „aufraeumen“ wurde nach dem Merge und dem Ausrollen der
  App ebenfalls angewendet: alte JSON-Spalten und die leere Tabelle `rollen` sind gelöscht.
- **App, Testdaten, Schema:** lesen und schreiben jetzt `sprachen` und `symbole` als Listen;
  `appwrite.config.json` ohne `rollen`, mit den neuen Spalten. Die Function trägt im Protokoll
  `ergebnis: "uebernommen"` ein.
- **Testdaten-Upload:** `ROOTED_TEAM_ID` entfällt – das Team heißt wie die Einrichtung.
- **`.claude/settings.json`:** Appwrite-MCP-Aufrufe ohne Rückfrage (Wunsch des Auftraggebers; es gibt
  nur ein Testprojekt). Hinweis in der README, die Freigabe bei einer Live-Datenbank zu entfernen.

## 14.12.2026 (16) – Rust-Kern im Browser (WebAssembly, Issue #12)
- **Neu: `kern-wasm/`** macht den Rust-Kern als WebAssembly für die App nutzbar: Änderungen vorab
  prüfen (`wende_an`), Rechte für Knöpfe (`darf`) und Kontrastprüfung (`pruefe_farben`). Warum: Die App
  soll sofort und auch ohne Internet dieselben Regeln anwenden wie der Server.
- **Neu in der App:** `lib/kern.js` lädt den Kern bei Bedarf vom eigenen Server (rund 250 KB). Erste
  Anwendung: In den **Einstellungen** erscheint ein Hinweis, wenn Text- oder Akzentfarben schlecht
  lesbar sind (WCAG AA). Der Hinweis hat feste, immer lesbare Farben.
- **Neu: `scripts/kern_wasm_bauen.mjs`** baut den Kern mit Rust 1.83 und `wasm-bindgen-cli` 0.2.130.
  Das Ergebnis ist eingecheckt, weil Appwrite Sites kein Rust hat; die automatische Prüfung baut es nach
  und schlägt an, wenn es nicht mehr zum Kern passt. Lokale Ordnerpfade werden beim Bauen ersetzt
  (gleiches Ergebnis auf jedem Rechner, keine Pfade in der veröffentlichten Datei).
- **Bibliothek (Zustimmung vom 14.12.2026):** `wasm-bindgen` 0.2.130 (MIT oder Apache-2.0); dazu das
  Bauwerkzeug `wasm-bindgen-cli` derselben Version.
- Release-Bauten sind jetzt auf Größe optimiert (`opt-level = "s"`, LTO).
- **Tests:** 5 Rust-Tests für die Hülle, 6 App-Tests (dieselben Regeln in JavaScript; alle
  Farbvorlagen bestehen), 3 Tests für das Bauskript.

## 14.12.2026 (15) – Function `aenderungen` in Rust (Issue #9)
- **Neu: `funktionen/aenderungen/`** – der eine Schreibweg für die Struktur auf dem Server. Die Function
  erkennt den Aufrufer, liest seine Team-Rollen in der Einrichtung, prüft jede Änderung mit **demselben
  Rust-Kern** wie der Browser und speichert alle geänderten Stellen samt Protokoll in **einer**
  Appwrite-Transaktion (alles oder nichts). Gleichzeitige Änderungen derselben Einrichtung werden als
  Konflikt erkannt und neu geprüft – so entstehen keine Kreise. Warum: Ohne Serverprüfung könnte jeder
  mit Schreibrecht die Baum-Regeln umgehen.
- **Neu im Kern: `Anfragefehler`** (`nicht_angemeldet`, `kein_mitglied`, `anfrage_ungueltig`,
  `anfrage_zu_gross`, `einrichtung_unbekannt`, `serverfehler`) mit Texten auf Deutsch und Englisch.
- **Neu: `scripts/function_packen.mjs`** packt die Function mit einer Kopie des Kerns, weil Appwrite
  nur den Function-Ordner baut. Die automatische Prüfung baut das Paket mit **Rust 1.83**.
- **Bibliotheken (Zustimmung vom 14.12.2026):** `openruntimes-types-for-rust` 1.0.3 (MIT; das Paket
  heißt so, im Code `openruntimes` – ein gleichnamiges Paket `openruntimes` ist zurückgezogen und wird
  **nicht** verwendet), `appwrite` 0.20.0 (BSD-3) und `tokio` 1.53.3 (MIT, kommt ohnehin mit dem SDK).
  Warum diese älteren Versionen: Appwrite bietet nur Rust 1.83 an; neuere appwrite- und
  tokio-Versionen verlangen Rust 1.88 bzw. 1.85. Dazu `rust-version = "1.83"` in den Paketen und
  `.cargo/config.toml`, damit `cargo update` nur passende Versionen wählt.
- Die Prüfregel für Bibliotheken (`scripts/tests/repo_sicherheit.test.mjs`) kennt die drei neuen
  Bibliotheken; eigene Pakete mit Pfadangabe zählen nicht als fremde Bibliothek.
- `appwrite.config.json`: Eintrag `functions` mit Laufzeit, Scopes (`rows.read`, `rows.write`,
  `teams.read`) und Ausführrecht für angemeldete Nutzer.
- **Noch offen:** Einrichten im Testprojekt und Speichern aus der App (folgt mit #11 und #10).

## 14.12.2026 (15) – Roadmap erweitert: Qualität, Sicherheit, Local-First, Desktop und Mobil

## 14.12.2026 (15a) – Roadmap erweitert: Qualität, Sicherheit, Local-First, Desktop und Mobil
- **Neu auf GitHub:** 46 Issues (#26–#71), Meilensteine „6 – Desktop und Mobil“, „7 – Betrieb und
  Pflege“, „Q – Qualität und Sicherheit (laufend)“, „Später (nach Version 1)“ und die Labels
  `qualität`, `sicherheit`, `datenschutz`, `offline`, `desktop/mobil`, `betrieb`.
- **Inhalt:** Tests (Teststrategie, End-to-End inkl. Offline/Konflikt, Abdeckung, Barrierefreiheit,
  Vertragstests Kern nativ/WASM/Function), Clean Code (Linting, Typprüfung, ein Prüfbefehl,
  Dependabot mit 14 Tagen Wartezeit), Dokumentation (ADR, Handbuch, CONTRIBUTING/SECURITY),
  Security by Design (Bedrohungsmodell, CSP, CodeQL, Zwei-Faktor, Schutz lokaler Daten, SBOM),
  Local-First (Speicher-Schnittstelle, sichtbarer Abgleich, Fotos offline), fehlende Funktionen
  für Version 1 und Betrieb (Anleitung, Backups, Releases, Leistung).
- **Desktop und Mobil:** Empfehlung „erst installierbare Web-App, dann Tauri 2“ als
  Entscheidungs-Issue #26 – **noch nicht freigegeben**, keine Bibliothek eingebaut.
- `docs/roadmap.md` um die Abschnitte C–F, Q und „Später“ ergänzt; Bibliotheksliste im
  Umsetzungsplan um die vorgeschlagenen Werkzeuge erweitert. Warum: Wunsch der Auftraggeberin
  nach Best Practices und Desktop-/Mobil-Unterstützung für echtes Offline-Arbeiten.

## 14.12.2026 (14) – Ruhigere Suchleiste im Glas-Look
- **Geändert:** Die Suchleiste hat keinen bunten, drehenden Regenbogenrand mehr. Stattdessen:
  milchig-transparentes Glas mit Unschärfe dahinter, feine helle Lichtkante, weicher Schatten.
  Im Fokus nur ein dezenter Schimmer und eine zarte Kontur in der Akzentfarbe der Einrichtung.
  Warum: Wunsch der Auftraggeberin – weniger aufdringlich, einfarbig, ruhig und hochwertig.
- Keine Animation im Ruhezustand mehr (spart Rechenleistung, ruhiger für die Augen).

## 14.12.2026 (13) – Testdaten ins Testprojekt hochladen (Issue #8)
- **Neu: `scripts/testdaten_hochladen.mjs`** lädt die erfundenen FES-Beispieldaten per Upsert ins Appwrite-Testprojekt – ohne Bibliothek, nur `fetch`. Standard ist ein **Probelauf**, der nur zeigt, was geschrieben würde; geschrieben wird erst mit `--wirklich`.
- **Sicherungen:** Abbruch, wenn `UMGEBUNG` nicht ausdrücklich `test` ist, die Projekt-ID nicht zusätzlich mit `--projekt=<ID>` bestätigt wurde, im Zielprojekt andere als die erfundenen Einrichtungen stehen (nach Code-Review ergänzt: der Schalter allein bindet das Ziel nicht), die Adresse nicht https verwendet (außer localhost), Kennungen ungültig sind, Zeilen zu einer anderen Einrichtung gehören oder ein „@“ (E-Mail-Adresse) in den Daten steht. Der Schlüssel wird nie ausgegeben.
- **Zeilenrechte aus dem Kern:** Das Beispielprogramm `zeilenrechte` schreibt `scripts/zeilenrechte.json`; das Skript setzt nur die Team-Kennung ein. Die automatische Prüfung erzeugt die Datei neu und schlägt an, wenn sie nicht zum Kern passt. Warum: keine zweite Rechte-Liste in JavaScript.
- README „Installation“ mit dem Ablauf ergänzt; `.env.example` um `ROOTED_TEAM_ID`.

## 14.12.2026 (12) – Fehlercodes des Kerns in der App übersetzt (Issue #7)
- **Neu: `kern::codes`** und das Beispielprogramm `fehlercodes` geben alle Codes des Kerns (Baum, Rechte, Abgleich, Kontrast, Freigabe-Links), alle Rechte und Farbrollen als JSON aus → `anwendung/src/lib/fehlercodes.json`. Ein Compiler-Wächter erzwingt, dass neue Fehlerarten in die Liste kommen.
- **Neu in der App: `lib/fehlertexte.js`** mit `fehlertext(meldung, sprache)` auf Deutsch und Englisch, Rückfall auf Deutsch, `abgelehnt` wird ausgepackt, Rechte und Farben werden verständlich benannt.
- **Prüfung:** Ein App-Test verlangt für jeden Code in jeder Sprache einen Text; die automatische Prüfung erzeugt die Codeliste neu und schlägt an, wenn sie nicht zum Kern passt. Warum: Ablehnungen sollen in der Sprache der Nutzerin verständlich sein, und kein Code darf vergessen werden.

## 14.12.2026 (11) – Offline-Abgleich im Kern: hybride logische Uhr und Konfliktregeln (Issue #6)
- **Neu: `kern::abgleich`** – jede Änderung im Ausgang eines Geräts bekommt einen Zeitstempel aus einer hybriden logischen Uhr (Zeit + Zähler + Gerät; steigt auch, wenn die Geräte-Uhr zurückgeht). `fuehre_zusammen` sortiert alle Änderungen und wendet sie über den einen Schreibweg an. Konfliktregeln aus dem Umsetzungsplan 4.2: verschiedene Felder → beide bleiben; dasselbe Feld → spätere gewinnt (`ueberholt`); Löschen gewinnt (`geloescht`); Kreis und synchronisierter Modus → `abgelehnt`. Doppelt gesendete Änderungen (gleicher Zeitstempel, Inhalt und Kontext) zählen einmal; verschiedene Änderungen mit gleichem Zeitstempel – etwa aus zwei Browser-Tabs mit derselben Geräte-Kennung – bleiben beide erhalten (Hinweis aus dem Code-Review). Warum: Grundlage für Offline-Arbeiten – alle Geräte kommen immer zum selben Ergebnis.
- **Sicherheit:** Zeitstempel mehr als 5 Minuten vor der Server-Uhr werden abgelehnt (`zeit_in_der_zukunft`), sonst könnte ein Gerät mit falscher oder manipulierter Uhr jeden Konflikt gewinnen.
- **Tests:** Einzelfälle je Regel und Zufallstest über 1500 Abläufe mit drei Geräten: gleiche Änderungen in beliebiger Reihenfolge ergeben denselben Baum, der Baum bleibt immer gültig.

## 14.12.2026 (10) – Filter für öffentliche Freigabe-Links im Kern (Issue #5)
- **Neu: `kern::freigabe`** erzeugt die öffentliche Ansicht eines Links als **neue, kleine** Datenstruktur: nur freigegebene Abteilungen, Felder und Sprachen; Namen und Fotos nur mit Einwilligung der Person (`oeffentlich_erlaubt`); inaktive Personen nie; E-Mail und Personen-Kennungen gar nicht erst. Gesperrte und abgelaufene Links liefern nichts. Ausgeblendete Stellen werden übersprungen, Unterstellte hängen an der nächsten sichtbaren Leitung. Warum: Datenschutz-Grundsatz „ausgeblendete Daten verlassen nie den Server“ an einer Stelle festlegen und prüfen.
- **Tests:** Einzelfälle plus Zufallstest über 3000 zufällige Einrichtungen und Link-Einstellungen. Der Zufallstest fand dabei einen Fehler (bei fehlerhaften Daten mit Kreis konnte eine Stelle als ihre eigene Leitung erscheinen) – behoben.

## 14.12.2026 (9) – Kontrastprüfung ergänzt (Hinweis aus dem Code-Review)
- **Behoben:** Die Prüfung übersah die weiße Schrift auf Akzent-Knöpfen. Neu geprüft: Weiß auf
  Akzent mindestens 4,5 : 1. Warum: Ein heller Akzent bestand bisher, obwohl die Knopfschrift
  schlecht lesbar war.
- **Geändert:** Farbvorlage „Abend“ in der App: Akzent `#7b55ec` statt `#a78bfa` (weiße
  Knopfschrift vorher nur 2,7 : 1, jetzt 4,8 : 1; zum dunklen Hintergrund weiter über 3 : 1).

## 14.12.2026 (9) – Arbeitsweise: Ideen zuerst als GitHub-Issue
- **Neu in `CLAUDE.md`:** Jeder Feature-Wunsch, jede Idee und jeder Fehler wird zuerst als
  GitHub-Issue mit fester Gliederung (Warum, Was genau, Fertig wenn, Hängt ab von, Hinweise)
  angelegt. Vor jedem Arbeitsschritt werden alle offenen Issues geprüft und eine Reihenfolge mit
  Begründung vorgeschlagen (Sicherheit/Fehler → Abhängigkeiten → Nutzen/Aufwand → Bündeln →
  Roadmap-Phase); umgesetzt wird erst nach Zustimmung. Warum: Ideen gehen nicht verloren, die
  Reihenfolge ist nachvollziehbar, und andere Einrichtungen sehen, was geplant ist.

## 14.12.2026 (8) – Kontrastprüfung im Kern (Issue #4)
- **Neu: `kern::erscheinungsbild`** prüft die Farben eines Erscheinungsbilds nach WCAG AA: Text auf Hintergrund mindestens 4,5 : 1, Akzent auf Hintergrund mindestens 3 : 1. Ungültige Farbangaben werden gemeldet statt still ersetzt. Ergebnisse als Codes (`kontrast_zu_gering`, `ungueltige_farbe`) für die Übersetzung. Warum: Barrierefreiheit – Einrichtungen sollen keine unlesbaren Farben einstellen können.
- Die vier Farbvorlagen der App bestehen die Prüfung (Test).

## 14.12.2026 (8) – Korrekturen aus der Code-Prüfung von Appwrite (PR 2)
- **Behoben (Datenschutz): Namen nur mit Einwilligung.** Außerhalb der Testumgebung schickt der
  Server Vor- und Nachnamen nur noch, wenn bei der Person „Öffentliche Anzeige erlaubt“ gesetzt ist;
  sonst bleibt die Karte ohne Namen. Vorher hätte eine Live-Konfiguration alle Namen öffentlich
  gezeigt (Hinweis der automatischen Code-Prüfung von Appwrite, Umsetzungsplan Abschnitt 8).
- **Behoben:** Profilbilder bekamen bei manchen Kennungen keinen Hautton (negativer Index).
- **Behoben:** FES-Testdaten versehen jetzt auch Symbole und Markierungen mit der Vorsilbe `fes_`,
  damit sie neben anderen Beispieldaten importiert werden können. Achtung: Bereits in Appwrite
  importierte FES-Daten haben noch die alten Kennungen und müssten neu eingespielt werden.

## 14.12.2026 (7) – Alle Entwicklungszweige zusammengeführt
- **Zusammengeführt:** Umbau auf Appwrite-Funktionen (Rust-Kern, `appwrite.config.json`,
  automatische Prüfung), erste Anwendung mit Auto-Deploy, Redesign der Arbeitsfläche mit
  FES-Beispieldaten und die Umstellung auf Bun. Warum: Vier parallele Stände sollen ein
  gemeinsamer, lauffähiger Stand auf `main` werden.
- **Angepasst:** `appwrite.config.json` beschreibt jetzt genau die Tabellen, die im Testprojekt
  wirklich existieren und die die App liest (u. a. `sprachen_json`, `symbole`, `markierungen`,
  `aufgaben_i18n`); die Tabelle `rollen` ist als veraltet markiert. Der Rust-Kern kennt dieselben
  Tabellen (Test erzwingt das). Warum: Ein `push` des Schemas darf keine Daten löschen und die
  laufende App nicht brechen. Der Umbau auf das Zielschema folgt als eigener Schritt.
- **Entfernt:** `appwrite/migrationen/002_symbole_aufgaben.json` – Inhalt steckt jetzt in
  `appwrite.config.json`.
- **Neu:** Die automatische Prüfung (GitHub Actions) testet und baut auch die App (`anwendung/`,
  mit Bun 1.4.4 und `bun install --frozen-lockfile` wie in Appwrite) und prüft, dass die FES-Beispieldaten reproduzierbar sind.

## 14.12.2026 (6b) – Auto-Deploy repariert, Anwendung läuft mit Bun
- **Behoben: Neue Versionen gingen nicht mehr automatisch live.** Ursache: Die Appwrite-Site
  baut den Zweig `main` aus dem Ordner `anwendung/`. Dieser Ordner war aber nie nach `main`
  zusammengeführt worden (nur auf Entwicklungszweigen). Auf `main` entstand deshalb gar kein
  Deployment; Zweige ohne den Ordner schlugen mit „No files found … root directory“ fehl.
  Lösung: Anwendung, Redesign und Bun-Umstellung in einem Stand zusammengeführt, der nach `main`
  geht.
- **Geändert: Anwendung nutzt Bun.** `anwendung/bun.lock` ersetzt `package-lock.json`
  (von Bun übernommen, alle 54 Pakete mit identischen Versionen und Prüfsummen). Tests mit
  `bun test`, Build mit `bun --bun run build`. Warum: dieselbe Laufzeit lokal und in Appwrite.
- **Geändert in Appwrite (Site „rooted“):** Installationsbefehl `bun install --frozen-lockfile`,
  Build-Befehl `bun --bun run build` (vorher `npm install` / `npm run build`, obwohl schon Bun
  eingestellt war). Site-Statistik abgeschaltet – sie war entgegen der Doku eingeschaltet.
- **Projektprüfung:** verlangt jetzt `bun.lock` und verbietet eine zusätzliche `package-lock.json`.
## 14.12.2026 (6) – Umstellung auf Bun
- **Geändert:** JavaScript-Laufzeit ist jetzt **Bun** statt Node.js – passend zur Einstellung in
  Appwrite. Warum: Bun ist schneller; lokal und auf dem Server läuft dieselbe Laufzeit.
- Befehle in README und Skript-Kommentaren angepasst: `bun scripts/testdaten_erzeugen.mjs`,
  `bun test scripts/tests/`. Am Code selbst war nichts zu ändern; mit Bun 1.4.4 geprüft
  (Testdaten byte-gleich, 17 von 17 Tests bestanden). Node.js funktioniert weiterhin.
- Umsetzungsplan und `docs/entstehung.md`: Bun als Laufzeit, spätere Pakete über `bun install`
  mit Lock-Datei `bun.lock`.

## 14.12.2026 (5) – Auto-Deploy auf Appwrite repariert
- **Behoben: Neue Versionen wurden nicht mehr automatisch veröffentlicht.** Ursache: Die
  Appwrite-Site wurde (wie vorgesehen) auf den Produktionszweig `main` umgestellt, die Anwendung
  im Ordner `anwendung/` war aber nur auf dem Entwicklungszweig `claude/happy-mayer-cg95ei` und
  nie nach `main` zusammengeführt worden. Auf `main` fand Appwrite daher nichts zu bauen.
  Lösung: Die Anwendung wird mit diesem Stand nach `main` zusammengeführt; danach löst jeder Push
  auf `main` wieder ein Deployment aus.
- **Merksatz:** Pushes auf andere Zweige erzeugen in Appwrite nur Vorschau-Deployments, die nicht
  live geschaltet werden. Live geht nur, was auf `main` landet.

## 14.12.2026 (4) – Umbau auf Appwrite-Funktionen, Grundgerüst zum Weiterentwickeln
Warum: Prüfung des gesamten Codes darauf, was selbst gebaut war, obwohl Appwrite es fertig
mitbringt. Ergebnis und Begründungen: `docs/architektur.md`.
- **Rechte = Appwrite-Team-Rollen** statt eigener Tabelle `rollen`. Einladen, Rollen vergeben,
  Entfernen übernimmt Appwrite. Neu im Kern: `Rolle::aus_team_rollen`, `Recht::team_rolle`,
  `owner` = alle Rechte, `abt_<id>` = Abteilungsbeschränkung.
- **Neu: `kern::aenderung`** – ein einziger Weg für alle Strukturänderungen (online und offline):
  erst Rechte, dann Baum-Regeln, dann ändern. Beim Zuordnen zu einer Abteilung wird das Recht für
  die alte *und* die neue Abteilung geprüft. Unbekannte Felder im JSON werden abgelehnt.
- **Neu: `kern::berechtigungen`** – legt an einer Stelle fest, welche Appwrite-Zeilen- und
  Dateirechte jede Zeile/Datei bekommt. Lesen direkt aus Appwrite (dadurch SSR und Realtime ohne
  eigene Schnittstelle); Erscheinungsbild und Fotos schreibt die App direkt, Appwrite prüft.
- **Fehler als Codes**: Ablehnungen kommen als JSON-Code (`{"code":"kreis","wert":"gf"}`),
  damit die Oberfläche sie in jede Sprache übersetzen kann. Deutsche Fehlertexte nennen Rechte
  jetzt verständlich („Fotos bearbeiten“ statt „FotosBearbeiten“).
- **Schema ersetzt:** `appwrite/migrationen/001_grundschema.json` (eigenes Format, ohne Werkzeug)
  → `appwrite.config.json` im offiziellen Format der Appwrite-CLI, inklusive Speicher-Buckets
  (Fotos; Logo/Schriften) mit Größengrenze, erlaubten Dateitypen, Virenscan, Verschlüsselung.
  Tabelle `rollen` entfällt; `einrichtungen`/`erscheinungsbild` haben die Team-ID als Zeilen-ID;
  Listen als echte Listenspalten statt JSON-Text; Farben als einzelne Spalten; Protokoll um
  Gerät und Ergebnis (übernommen/abgelehnt) erweitert.
- **Tests:** 87 Rust-Tests (vorher 57), u. a. Zufallsprüfung des Änderungswegs, feindliche
  Team-Rollen, feindliche Team-Kennungen in Berechtigungen, Abgleich Kern ↔ Appwrite-Konfiguration;
  Vollständigkeitsprüfung der Rechte-/Aktionslisten. Schema-Tests auf das neue Format umgestellt.
- **Neu: automatische Prüfung** bei jedem Push (`.github/workflows/pruefen.yml`): Tests, clippy,
  Formatierung, Testdaten aktuell, Projektregeln.
- **Dokumentation:** neu `docs/architektur.md` (Appwrite-Funktionsübersicht, Bausteine, Rezepte
  zum Erweitern) und `docs/roadmap.md`; Umsetzungsplan auf Version 3, README, `entstehung.md`.
- **Hinweis:** Im Appwrite-Konto gibt es inzwischen ein Projekt „rooted“. Es wurde nicht
  angefasst, weil seine ID nicht auf `-test` endet (Trennung Test/Live). Siehe Roadmap.

## 14.12.2026 (5) – Redesign der Arbeitsfläche, Symbole, Markierungen, FES-Beispieldaten
- **Neu: Komplettes Redesign.** Nur noch die Arbeitsfläche (Canvas, Figma-Stil, auch per Touch);
  kein Kopfbereich mehr. Alles Weitere schwebt in Glas-Optik darüber: oben Mitte die Suche, oben
  rechts die Einstellungen, unten links „Bearbeiten“ (nur mit Recht), unten rechts die ausblendbare
  Legende. Warum: ruhige, moderne, intuitive Oberfläche.
- **Neu: Suche mit Leuchtrand** (Namen, Positionen, Abteilungen, Aufgaben, Symbole, Markierungen,
  Umlaute egal) und Filter (Abteilung, Markierung, Symbol, Besetzt/Unbesetzt). Treffer werden
  hervorgehoben, der Rest tritt zurück, verdeckte Leitungen klappen auf, Enter fliegt zum Treffer.
  Tasten: `/` oder Strg+K, Esc.
- **Neu: Einstellungen** (Schriften, Farben/Vorlagen, Logo, angebotene Sprachen). Gelten vorerst nur
  auf diesem Gerät (localStorage, streng geprüft); für alle speichern folgt mit der Anmeldung.
- **Geändert: Sprache automatisch** nach Browser-Einstellung (kein Umschalter, kein Cookie mehr).
  Der Server schickt nur die angezeigten Rohdatenfelder (Datensparsamkeit, `reduziere()`), der Baum
  wird im Browser gebaut – Wechsel und Bearbeiten sind sofort da.
- **Neu: Bearbeiten als Entwurf** im Browser (Stelle hinzufügen, Name, Position, Abteilung,
  Aufgaben, Markierung, Symbole, löschen). Wird noch NICHT gespeichert: das kommt mit Anmeldung,
  Rechteprüfung auf dem Server und den Rust-Functions. Der Knopf erscheint nur, wenn
  `ROOTED_BEARBEITEN_VORSCHAU=ja` in der Testumgebung gesetzt ist.
- **Neu: Symbole und Markierungen** je Einrichtung frei definierbar (Tabellen `symbole`,
  `markierungen`, Migration 002), Alternativtext beim Darüberfahren, Aufgaben je Stelle.
- **Neu: Erzeugte Profilbilder** (bunte SVG-Gesichter aus der Personen-Kennung, ohne Tokenverbrauch).
  Unsplash bewusst nicht verwendet (Regel „nichts von fremden Servern“, Bildrechte/Datenschutz).
- **Neu: FES-Beispieldaten** (erfunden: 75 Stellen, 71 Personen, 8 Abteilungen) mit Generator
  `scripts/testdaten_fes.mjs`; in der Testdatenbank unter der Einrichtung `fes`.
- **Tests:** Projektprüfung 26, Anwendung 45; Schematest prüft spätere Migrationen nur für ihre
  neuen Tabellen; Konstante `SPEICHER_SCHLUESSEL` in `SPEICHER_NAME` umbenannt (Geheimnis-Muster).

## 14.12.2026 (4) – Erste Anwendung (Next.js, nur lesen) und Auto-Deploy auf Appwrite
- **Neu: `anwendung/`** (Next.js 16, SSR). Zeigt das Organigramm als umgekehrten Baum mit
  Jesus als Wurzel, Abteilungsfarben, Gruppenrahmen bei vielen Mitarbeitenden, Sprachumschalter
  und Testhinweis. Daten kommen per REST aus Appwrite; ohne ausdrückliche Live-Bestätigung
  (`ROOTED_LIVE_BESTAETIGT=ja`) gilt immer die Testumgebung. Warum: schnelles Laden (SSR) und
  eine erste, sichtbare Version.
- **Neu: Bibliotheken** `next`, `react`, `react-dom` (exakte Versionen, Lock-Datei; transitive
  Pakete jünger als 14 Tage per `overrides` auf ältere Versionen festgelegt).
- **Neu: Tests** (24 in der Anwendung) und erweiterte Projektprüfung (21): npm-Bibliotheken nur
  freigegebene, exakte Versionen, Lock-Datei, keine gefährlichen Konstrukte, Sicherheitskopfzeilen.
- **Behoben: Deployment schlug fehl** („package.json nicht gefunden“). Ursache: Die Appwrite-Site
  war auf Framework „other“/statisch, Root-Verzeichnis `./` und Branch `main` eingestellt; die App
  liegt aber im Unterordner `anwendung/`. Jetzt: Framework Next.js, Adapter SSR, Root
  `anwendung`, Scopes nur lesend (`databases/tables/rows.read`), Analytik der Site abgeschaltet
  (keine Statistik-Dienste).
- **Auto-Deploy:** Jeder Push auf den Produktionszweig löst ein Deployment aus. Vorläufig ist das
  `claude/happy-mayer-cg95ei`; nach dem Zusammenführen nach `main` in der Site auf `main` umstellen.

## 14.12.2026 (3) – Bau beginnt: Rust-Kern, Schema, Testdaten, Tests
- **Neu: Rust-Kern** (`kern/`, Phase 1 des Plans). Enthält den umgekehrten Baum mit der festen
  Wurzel „Jesus“ (Einfügen, Verschieben, Entfernen mit Nachrücken, Kreisschutz) und die
  Rechteprüfung (Rollen, manueller/synchronisierter Modus, Abteilungsgrenzen, Schnittstelle).
  Warum: Diese Regeln müssen im Browser (offline) und auf dem Server identisch gelten.
- **Neu: Datenbankschema** `appwrite/migrationen/001_grundschema.json` (9 Tabellen). Nutzer haben
  keine Schreibrechte auf Tabellen; geschrieben wird nur von geprüften Rust-Functions.
- **Neu: Testdaten** `scripts/testdaten_erzeugen.mjs` → erfundene „Evangelische Musterschule
  Beispielstadt“ (4 Abteilungen, 45 Stellen, 44 Personen, 1 unbesetzte Stelle, Leitung über
  Abteilungsgrenzen).
- **Neu: Tests** (57 Rust-Tests, 17 Node-Tests): Rechte-Vollprüfung, feindliche Eingaben,
  Überlastung, Zufallsprüfung, Schema-, Testdaten- und Projektprüfung. Mit absichtlich eingebauten
  Fehlern gegengeprüft: 8 von 9 Fehlern ließen Tests fehlschlagen, der neunte (Kreisprüfung entfernt)
  erzeugte eine Endlosschleife, der Test hängt also – auch das fällt sofort auf.
- **Gehärtet:** Kennungen dürfen nur aus Buchstaben, Ziffern, `.`, `-`, `_` bestehen (max. 36
  Zeichen, wie bei Appwrite). „Jesus“ ist in jeder Schreibweise gesperrt. Die Kreisprüfung ist
  jetzt linear statt quadratisch (sonst wäre Überlastung mit riesigen Eingaben möglich).
- **Bibliotheken:** `serde` 1.0.228 und `serde_json` 1.0.154 (bewusst nicht die neuesten, die
  jünger als 14 Tage sind); `memchr` im Lock-File auf 2.8.3 festgelegt, aus demselben Grund.
- README um „Entwickeln und Testen“ und die Bibliotheksliste ergänzt.
- **Offen:** Das Appwrite-MCP kann keine Projekte anlegen. Das Testprojekt `rooted-test` muss
  einmal in der Appwrite-Konsole angelegt werden, danach wird das Schema angewendet.

## 14.12.2026 (2)
- **Name festgelegt:** Die Anwendung heißt **rooted** (Wunsch des Auftraggebers).
- **Technik freigegeben:** Astro, Next.js, Appwrite und Rust als projektspezifische Abweichung
  mit Begründung in `CLAUDE.md` eingetragen, damit spätere Arbeitsschritte sich daran halten.
- **Plan Version 2** (`docs/umsetzungsplan.md`), eingearbeitet nach den Antworten des Auftraggebers:
  - HR-Anbindung offen über den Standard **SCIM 2.0** plus CSV-Import und Umwandlungsskript,
    damit praktisch jede Software (z. B. Atlantis) angeschlossen werden kann.
  - **Abteilungen** als Gruppen im Baum; Jesus ist immer die Wurzel.
  - **Rechte** pro Rolle, neue Konten nur „Lesen“; Fotos auch im synchronisierten Modus per
    Recht bearbeitbar.
  - **Öffentliches Teilen** mit Auswahl der sichtbaren Inhalte.
  - **Erscheinungsbild (CI)**: Schriften, Farben, Logo pro Einrichtung.
  - **Mehrsprachigkeit** für Oberfläche und Inhalte nach Nutzersprache.
- `docs/entstehung.md`, README und `.env.example` entsprechend aktualisiert.

Je Änderung eine Zeile: was und warum, mit Issue. Einzelheiten stehen im Pull Request und in der
Git-Geschichte (`git log`), Aufträge und Entscheidungen in `docs/entstehung.md`. Neueste oben.

## 15.12.2026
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
