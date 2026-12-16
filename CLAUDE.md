## Rahmen: Dieses Projekt wird im VEBS-Code-Pool geteilt

Dieses Projekt wird später öffentlich im Code-Pool des VEBS (Verband Evangelischer
Bekenntnisschulen und Kitas) unter der Lizenz EUPL 1.2 bereitgestellt. Andere Schulen
und Kitas sollen es verstehen, übernehmen und mit KI für sich anpassen können.
Die Nutzer haben etwas Vorwissen, sind aber meist keine Entwickler.
Behalte das bei jeder Änderung im Hinterkopf.

### Sprache: Englisch (vom Auftraggeber am 15.12.2026 festgelegt, gilt für „rooted“)
Ab jetzt wird in rooted alles auf **Englisch** geschrieben, so wie man es bei
Software erwartet – damit Schulen, Kitas und Entwickler auch außerhalb des
deutschen Sprachraums das Projekt verstehen und mitarbeiten können.
- **Englisch:** Code (Namen von Variablen, Funktionen, Typen, Dateien, Ordnern),
  Code-Kommentare, README.md, CHANGELOG.md, alles unter docs/, Commit-Nachrichten,
  Testnamen, Fehlermeldungen in Logs, Hilfsskripte.
- **Einfaches Englisch (Plain English):** kurze Sätze, gebräuchliche Wörter,
  Fachbegriffe beim ersten Auftreten kurz erklären. Ziel: Auch jemand ohne
  Entwicklerwissen und mit Schulenglisch versteht es.
- **Ausnahme Oberfläche:** Texte, die Nutzer in der App sehen, sind kein Code.
  Sie liegen zentral (`app/src/lib/texts.ts`) und werden in mehreren
  Sprachen angeboten; Deutsch bleibt als Sprache der App erhalten.
- **Anerkannte Konventionen:** Benennung, Aufbau und Stil nach
  `docs/conventions.md` (Rust: `snake_case`/`UpperCamelCase`, TypeScript:
  `camelCase`/`PascalCase`, Dateien `kebab-case`, JSON und Datenbank `snake_case`).
  Fachbegriffe nur nach dem Glossar dort – dasselbe Ding heißt überall gleich.
- Die Umbenennung des Bestands ist am 15.12.2026 abgeschlossen worden
  (Namen alt → neu: docs/contract-mapping.md). Neue deutsche Bezeichner sind ein Fehler.
- **Namen in Appwrite** (Tabellen, Spalten, Buckets, Functions, Team-Rollen)
  ändern sich nur über ein Migrationsskript, das zuerst an der Testdatenbank
  geprüft wird, und nur zusammen mit Kern, Function und App
  (Liste der gemeinsamen Namen: docs/contract-mapping.md).

### Clean Code (vom Auftraggeber am 15.12.2026 festgelegt)
Ziel: rooted soll sich leicht erweitern und skalieren lassen und dabei sicher
bleiben. Regeln im Einzelnen: `docs/conventions.md`.
- **Fachregeln nur im Rust-Kern (`core/`)**, rein und ohne Netz, Datenbank oder
  Uhr. Function, App und Skripte sind dünne Ränder: Eingaben prüfen, Kern
  aufrufen, Ergebnis schreiben.
- **Daten von außen an der Grenze prüfen**, danach Typen vertrauen. Fehler als
  Werte mit festem Code, nie rohe technische Meldungen an Nutzer.
- **Sprechende Namen, eine Aufgabe je Funktion, keine magischen Zahlen**,
  falsche Zustände durch Typen unmöglich machen.
- **Jede Regel hat einen Test**, jeder behobene Fehler bekommt einen Test.
  `cargo fmt`, `cargo clippy -D warnings`, alle Tests und die Typprüfung
  müssen grün sein, bevor etwas nach `main` geht.
- **Nicht übertreiben:** keine Abstraktion auf Vorrat (erst beim dritten Mal),
  keine Schicht, kein Interface und keine Bibliothek ohne konkreten Nutzen.
  Kleine Wiederholung ist billiger als die falsche Abstraktion.
- Mit mir (dem Auftraggeber) wird weiterhin auf Deutsch gesprochen.

### Dokumentation (verpflichtend, laufend pflegen)
- README.md auf Englisch (einfaches Englisch, siehe oben), verständlich für
  Nicht-Entwickler, mit diesen Abschnitten: What the app does and who it is for;
  Requirements; Installation step by step; Configuration; How to use it;
  Privacy (which data is processed where); Known limits; Maintenance status;
  License (inkl. Haftungsausschluss und Einladung zum Mitmachen); Contact.
- CHANGELOG.md: Jede Änderung mit Datum, was und warum (auf Englisch).
- docs/entstehung.md: Halte die wesentlichen Anforderungen, Prompts und
  Entscheidungen fest, damit andere es mit KI nachbauen oder anpassen können
  (neue Einträge auf Englisch; Prompts des Auftraggebers wörtlich im Original
  und mit englischer Übersetzung).
- Kommentiere den Code auf Englisch dort, wo die Absicht nicht offensichtlich ist.
- Aktualisiere die Dokumentation im selben Schritt wie den Code, nie nachträglich.
- **Projektspezifisch „rooted“ (Auftraggeber, 15.12.2026): ein Ort je Thema, kurz halten.**
  Was wo steht, regelt die Tabelle „Where is what?“ in der README – nichts doppelt festhalten,
  sondern verlinken. CHANGELOG: ein kurzer Eintrag je Änderung (was, warum, Issue); entstehung.md:
  Prompt (wörtlich mit Übersetzung) + Entscheidungen in Stichpunkten; grundsätzliche Entscheidungen
  nur in docs/decisions/; Betrieb in docs/operations.md, Entwickeln und Testen in CONTRIBUTING.md.
  Keine temporären Dateien (Notizen, Probeskripte, Einmal-Migrationen nach dem Einsatz) im
  Repository lassen.

### Externe KI-Dienste
- Gib in der README an, ob und wohin Daten an externe Dienste fließen
  (z. B. KI-APIs in die USA).
- Biete wenn möglich eine Variante ohne echte personenbezogene Daten an.

### Trennung von Test- und Live-Daten (verpflichtend)
- Jedes Projekt hat eine Testdatenbank mit ausschließlich erfundenen Daten.
  Lege dafür ein Skript an: scripts/testdaten_erzeugen (in rooted:
  `scripts/create-test-data.ts`).
- Du arbeitest ausschließlich mit der Testdatenbank. Greife niemals auf eine
  Live-Datenbank zu, auch nicht lesend, und frage nicht nach ihren Zugangsdaten.
- Die Verbindung wird nur über Umgebungsvariablen gesteuert. Die
  Live-Zugangsdaten existieren nur auf dem Server, nie in diesem Projekt.
- Baue den Code so, dass er ohne ausdrückliche Live-Konfiguration immer
  die Testdatenbank verwendet.
- Datenbankänderungen nur über Migrationsskripte, die zuerst an der
  Testdatenbank geprüft werden.
- Wenn du echte personenbezogene Daten bemerkst, halte sofort an und
  weise mich darauf hin.

### Teilbarkeit
- Keine Zugangsdaten, Passwörter, API-Schlüssel oder echten personenbezogenen
  Daten im Code oder in der Versionsgeschichte. Konfiguration nur über
  Umgebungsvariablen; lege eine .env.example mit Platzhaltern an,
  trage .env in .gitignore ein.
- Keine einrichtungsspezifischen Namen, Adressen oder Pfade fest einbauen.
- Testdaten nur erfunden.
- Lege eine LICENSE-Datei mit der EUPL 1.2 an und füge in jede Quelldatei
  einen kurzen Lizenzhinweis ein (auf Englisch, z. B.
  `SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)`).
- Die README erklärt, dass die Lizenz die Haftung der Entwickler bewusst
  ausschließt (EUPL Art. 7 und 8), warum rooted deshalb kostenlos und öffentlich
  ist, und lädt Nutzer und Einrichtungen ein, beizutragen (Code, Tests,
  Sicherheitsprüfungen, Erfahrungsberichte). Diesen Abschnitt nicht entfernen.
- Nutze nur Bibliotheken, deren Lizenz mit der EUPL vereinbar ist.
  Liste sie in der README auf.
- Projekte laufen nicht unter Name oder Logo des VEBS, sondern unter dem
  Namen der einreichenden Einrichtung.

### Technik
- Lege die Technik fest, bevor du Code schreibst, und richte sie nach dem
  Server, auf dem die Anwendung laufen soll (docs/steckbrief.md, „Technik und
  Rahmen“). Halte die Wahl mit Begründung in docs/entstehung.md fest und
  wechsle sie nie ohne meine Zustimmung.
- Standard: Python mit Flask und SQLite, auf dem Server mit Docker Compose.
  PostgreSQL erst, wenn SQLite nachweislich nicht reicht. Nur ein
  Webspace-Paket mit PHP: PHP ohne Framework, PDO mit Platzhaltern, MySQL
  bzw. MariaDB oder SQLite. Keine gemeinsamen Daten nötig: HTML, CSS und
  JavaScript ganz ohne Server.
- So wenig bewegliche Teile wie möglich: eine Anwendung, eine Datenbank,
  kein Build-Schritt für den Browser (etwa React mit npm), keine
  Zusatzdienste, solange es ohne geht.

#### Projektspezifische Abweichung „rooted“ (vom Auftraggeber am 14.12.2026 freigegeben)
Für dieses Projekt gilt abweichend vom Standard oben verbindlich:
- **Website:** Astro (statisch erzeugt) – Vorstellung, Dokumentation, Anmelden.
- **App:** Next.js (App Router, SSR) mit React.
- **Backend-as-a-Service:** Appwrite (Anmeldung, Teams/Rechte, Datenbank,
  Dateispeicher, Realtime, Functions). Datenzugriff läuft über Appwrite,
  nicht über eine eigene Datenbank.
- **Eigene Backend-Logik:** ausschließlich Rust – als Appwrite-Functions und
  als WebAssembly im Browser (gemeinsames Modul `core`).
- **Offline-first:** Bearbeiten ohne Internet, späterer Abgleich über eine
  Appwrite-Function.
- **Sprache für App, Website und Hilfsskripte:** TypeScript (nicht JavaScript),
  vom Auftraggeber am 14.12.2026 festgelegt – gilt auch für die Astro-Website.
  Typprüfung: `cd app && bun run typecheck`. Begründung in docs/entstehung.md.
- Build-Schritte (npm, cargo) sind dafür ausdrücklich erlaubt.
- **Datenbank-Engine: PostgreSQL (vom Auftraggeber am 14.12.2026 festgelegt).** Grundsatz: In
  Appwrite wird, wenn kein anderer Grund aus Leistung, Sicherheit o. Ä. dagegen spricht, nur
  PostgreSQL verwendet (wegen der Kompatibilität). Konkret: Appwrite selbst läuft mit
  `_APP_DB_ADAPTER=postgresql` (nicht MariaDB/MongoDB); Datenzugriff weiter über die
  Appwrite-Schicht TablesDB. Die rohe „Managed PostgreSQL“ von Appwrite wird nur gewählt, wenn
  ein Grund dokumentiert ist (siehe docs/decisions/0007-postgresql.md und docs/operations.md). Ohne
  Rückfrage umsetzen. Stand: Testprojekt in Appwrite Cloud (Gratis-Tarif) nutzt TablesDB, da die
  rohe PostgreSQL dort gesperrt ist; Betrieb selbst gehostet mit PostgreSQL.

Vorteile, die diese Abweichung rechtfertigen:
- Anmeldung, Rollen, Dateispeicher, Live-Aktualisierung und zeitgesteuerte
  Funktionen sind in Appwrite fertig und geprüft – weniger selbst gebauter,
  sicherheitskritischer Code.
- Offline-Arbeiten und SSR (schnelles Laden) sind mit Next.js + IndexedDB gut
  umsetzbar, mit Flask ohne Browser-Build kaum.
- Rust erlaubt dieselben Fachregeln im Browser und auf dem Server – App und
  Server können sich nie widersprechen.
- Appwrite ist quelloffen (BSD-3) und selbst hostbar: Daten bleiben bei der
  Einrichtung.

Weiterhin gilt: so wenig Zusatzbibliotheken wie möglich, nichts von fremden
Servern nachladen; neue Bibliotheken nur nach der gründlichen Prüfung (siehe „Bibliotheken“).

**Grundsatz „Logik in Rust, Aussehen in Next.js“ (Auftraggeberin, 15.12.2026):**
- Alles, was Logik ist (Fachregeln, Rechte, Prüfungen, Berechnungen, Filter, Abgleich), liegt im
  Rust-Kern `core` bzw. in Rust-Functions – nie zusätzlich in TypeScript. Next.js ist für das
  Aussehen zuständig und ruft den Kern nur auf (WebAssembly im Browser, Kern auf dem Server).
- Bleibt in Next.js: Darstellung, Texte, Verbindungstechnik zu Webserver und Appwrite
  (Anmelde-Cookie, Sicherheits-Header, Abrufe). Anmeldung, Teams und Rechte prüft Appwrite.
- **Nicht das Rad neu erfinden:** Vor jedem Eigenbau prüfen, ob Appwrite (Dienste) oder eine
  bekannte, aktiv gepflegte Bibliothek es fertig kann und unsere Erwartungen voll erfüllt
  (Barrierefreiheit, Datenschutz, Offline, Lizenz EUPL-verträglich, nichts von fremden Servern).
  Dann diese nehmen – nach der gründlichen Prüfung im Abschnitt „Bibliotheken“ (Schutz vor
  gefälschten Paketen).
- Nichts von fremden Servern nachladen (Schriften, Skripte, CDNs, Statistik):
  Alles liegt im Projekt. Externe Dienste nur nach Rückfrage und mit Eintrag
  in der README.

### Bibliotheken (Regel: docs/bibliotheken.md, falls vorhanden)
- Nimm zuerst, was die Programmiersprache selbst mitbringt. Keine Bibliothek
  für etwas, das sich in wenigen verständlichen Zeilen selbst schreiben lässt.
  Ausnahme: Passwörter hashen, HTML säubern und Verschlüsselung nie selbst
  bauen, dafür eine bewährte Bibliothek nehmen.
- Nur verbreitete, aktiv gepflegte Bibliotheken aus dem offiziellen
  Verzeichnis (pypi.org, npmjs.com, packagist.org), nie direkt von einer
  Adresse. Prüfe den Namen genau: Es gibt Fälschungen mit fast gleichem Namen,
  und erfundene Paketnamen sind ein bekanntes Risiko.
- **Neue Bibliotheken darfst du ohne Rückfrage aufnehmen (Auftraggeber, 15.12.2026)**, wenn du sie
  gründlich geprüft hast: Stabilität (Reife, Versionsgeschichte, offene Fehler), Sicherheit
  (bekannte Lücken, `bun audit`, Umgang mit Meldungen), Zukunftsfähigkeit (aktive Pflege, mehrere
  Betreuer, Verbreitung, Fahrplan), Lizenz (EUPL-kompatibel), Größe/Abhängigkeitsbaum, und ob das
  Problem nicht in wenigen eigenen Zeilen lösbar ist. Halte das Ergebnis mit Begründung in
  docs/bibliotheken.md bzw. docs/entstehung.md fest und trage die Bibliothek in der README ein.
  Gibt es den Agenten bibliotheken-pruefer, lass ihn zusätzlich prüfen. Was die Prüfung nicht
  besteht, wird nicht aufgenommen.
- Versionen exakt festlegen (requirements.txt mit ==, Lock-Datei bei npm und
  Composer). Neue Versionen erst nach etwa 14 Tagen, außer sie schließen eine
  Sicherheitslücke.

### Sicherheit
- Halte dich beim Code an Abschnitt 13 der Sicherheitsempfehlung
  (docs/sicherheitsempfehlung.md, falls vorhanden): Rechte bei jedem Aufruf
  auf dem Server prüfen, Datenbankabfragen mit Platzhaltern, Ausgaben
  maskieren, Schutz vor fremden Formularen, Grenzen für Eingaben und Uploads.
- Nach größeren Änderungen und vor jeder Veröffentlichung: Sicherheitsdurchgang
  mit dem Agenten sicherheits-pruefer (sonst Auftrag C der
  Sicherheitsempfehlung). Erinnere mich daran.
- Interne Berichte (docs/pruefbericht.md, docs/sicherheitsbericht.md,
  docs/steckbrief.md) stehen in der .gitignore und werden nie veröffentlicht.
- Die Schutzregeln in .claude/settings.json (docs/schutzregeln.md, falls
  vorhanden) nie abschwächen oder umgehen. Meldet das Prüfskript etwas,
  halte an und erkläre mir in einfachen Worten, was es gefunden hat.

### Pflegestatus (README: „Maintenance status“)
- Trage in der README ein, ob das Projekt aktiv betreut wird und wann
  es zuletzt aktualisiert wurde.
- Aktualisiere diesen Eintrag bei jeder Änderung.

### Arbeitsweise
- **So wenig Rückfragen wie möglich (Auftraggeber, 15.12.2026):** Setze um, was die Plattform
  voranbringt, ohne nachzufragen. Das gilt ausdrücklich für Commit, Push und den **Pull Request
  nach `main` am Ende jeder Arbeit** – nie mehr danach fragen, einfach anlegen und den Link nennen.
  Nur bei Änderungen über den Umfang im Steckbrief hinaus und bei echten Live-Daten (siehe oben,
  Abschnitt „Trennung von Test- und Live-Daten“) wird weiter vorher gefragt.
- **Zusammenführen in `main` läuft automatisch (Auftraggeber, 15.12.2026):** Der Workflow
  `.github/workflows/auto-merge.yml` führt einen Pull Request aus einem `claude/*`-Zweig per
  Squash zusammen, sobald alle Prüfungen auf GitHub („Check“/`approval`, „AI review“) bestanden sind
  und der Zweig auf dem aktuellen `main` aufbaut. Du musst nicht mehr auf eine Freigabe warten;
  achte aber darauf, dass die Prüfungen grün werden, und behebe Fehler selbst.
- **Appwrite-Operationen ohne Rückfrage (Auftraggeber, 15.12.2026):** Alle Appwrite-Aktionen
  (Datenbank, Tabellen, Dateispeicher, Functions, Sites usw.) im Testprojekt dürfen ohne
  Einwilligung ausgeführt werden, auch schreibend/löschend – es ist eine Testumgebung. Technisch
  hinterlegt in `.claude/settings.json` (`mcp__Appwrite_MCP__*`). Gilt nur fürs Testprojekt;
  die Live-Datenbank bleibt tabu.
- **Penpot ohne Rückfrage (Auftraggeber, 16.12.2026):** Alles in Penpot über das MCP
  (`mcp__Penpot_MCP__*`: Dateien, Seiten, Entwürfe anlegen, ändern, löschen, exportieren) darfst du
  ohne Nachfrage tun. Technisch hinterlegt in `.claude/settings.json`. Nur erfundene Daten in Entwürfen.
- **Zwei Live-Adressen (Auftraggeber, 14.12.2026):** `https://rooted-dev.appwrite.network` zeigt den
  letzten Stand des Zweigs `dev`, `https://rooted.appwrite.network` nur `main`. Ablauf bei jeder
  Änderung: Arbeitszweig prüfen (Tests, Sicherheit) → denselben Stand auf `dev` schieben
  (`git push origin HEAD:dev`) → warten, bis das Deployment fertig ist → mit
  `ROOTED_SITE_URL=https://rooted-dev.appwrite.network bun scripts/check-live.ts` live testen.
  Nach dem Merge auf `main` ebenso mit `https://rooted.appwrite.network`. Der GitHub-Workflow
  „Check live“ (`.github/workflows/check-live.yml`) macht dasselbe bei jedem Push auf `dev` und `main` und legt bei Fehlern ein Issue an.
  Klappt etwas nicht wie erwartet, ein Issue anlegen.
- Gibt es docs/steckbrief.md (Startgespräch), halte dich an den dort
  vereinbarten Umfang. Geht ein Wunsch darüber hinaus, sag es mir, bevor du
  baust, und frag den Agenten lotse, falls vorhanden.
- Arbeite in kleinen Schritten, die ich ausprobieren kann, und erkläre in
  einfachen Worten, was du geändert hast.
- Bevorzuge einfache, gut wartbare Lösungen gegenüber komplexen und undurchsichtigen.
- Wenn du Annahmen triffst, dokumentiere sie ausdrücklich.
- Weise mich aktiv hin, wenn etwas der Teilbarkeit oder dem Datenschutz
  entgegensteht.
- **Änderungen müssen in `main` ankommen (verpflichtend).** Eine Änderung ist erst fertig,
  wenn es dafür einen Pull Request nach `main` gibt. Lege ihn am Ende jeder Arbeit selbst an
  (Vorlage der Repository-Beschreibung beachten) und nenne mir den Link. Nur auf einen
  Arbeitszweig zu pushen reicht nicht – so sind früher Änderungen liegen geblieben. Das
  Zusammenführen in `main` macht der Workflow `auto-merge.yml`, sobald die Prüfungen grün sind;
  prüfe vorher, dass der Zweig auf dem aktuellen `main` aufbaut. Zu Beginn jeder Sitzung kurz prüfen, ob noch
  Zweige mit Commits existieren, die nicht in `main` sind, und mich darauf hinweisen.

### Erst Entwurf in Penpot, dann bauen (verpflichtend, Auftraggeber, 16.12.2026)
Penpot ist die Entwurfs-Plattform (Mockups). Bevor ein Feature mit sichtbarer Oberfläche oder
neuem Verhalten programmiert wird, entsteht **zuerst der Entwurf in Penpot** und wird **von mir
freigegeben** (Mensch in der Schleife). So ist vorher klar, wie es aussieht und sich verhält, und
beim Programmieren wird nichts doppelt gebaut. Ablauf und Aufbau der Penpot-Datei: `docs/workflow.md`
(„Design first“), Begründung: `docs/decisions/0008-design-first-in-penpot.md`.
- Nach der Triage kommt das Issue auf `status: design`. Du legst den Entwurf in Penpot an (eine Seite
  je Issue `#Nummer Titel`; Zustände wie leer, Laden, Fehler, offline, Handy/Desktop; Verhalten als
  Notiz daneben), schreibst den Link und ein Bild-Export-Fazit ins Issue und **wartest**.
- **Freigabe gebe nur ich:** Label `design: approved` (dann geht das Issue automatisch auf
  `status: ready`) oder „freigegeben“ im Issue. Änderungswünsche setzt du im Entwurf um, nicht im Code.
- Erst nach der Freigabe programmieren – genau nach Entwurf. Weicht etwas beim Bauen ab, zuerst
  den Entwurf anpassen und neu freigeben lassen.
- **Kein Entwurf nötig** (Label `design: not needed`, Begründung ins Issue): Fehler ohne neue
  Oberfläche, reine Technik/Sicherheit, Doku, Kleinigkeiten.
- Ist Penpot nicht verbunden (MCP-Plugin in Penpot nicht geöffnet), sag mir Bescheid und arbeite an
  einem anderen Issue weiter – nie ohne Freigabe drauflosbauen.

### Ideen und Wünsche: erst Issue, dann bauen (verpflichtend)
Jeder neue Feature-Wunsch, jede Idee und jeder gefundene Fehler wird **zuerst als
GitHub-Issue** im Repository angelegt – nicht sofort umgesetzt. Ausnahme: reine
Kleinigkeiten (Tippfehler, eine Zeile Doku) und Änderungen, die ich ausdrücklich
„sofort“ haben will; auch die bekommen ihren Eintrag im CHANGELOG.

**1. Issue anlegen** (über `gh api`, auf Deutsch, verständlich für Nicht-Entwickler):
- Titel: kurz, was am Ende anders ist (z. B. „Kontrastprüfung für eigene Farben“).
- Inhalt mit diesen Abschnitten:
  - **Worum geht es / Warum:** Nutzen für Einrichtung, Lehrkräfte oder Eltern.
  - **Was genau:** Umfang in Stichpunkten; was ausdrücklich *nicht* dazugehört.
  - **Fertig, wenn:** prüfbare Kriterien, die man ausprobieren kann.
  - **Hängt ab von:** andere Issues (`#Nummer`), sonst „nichts“.
  - **Hinweise:** betroffene Teile (`core`, App, Website, Appwrite-Function, Schema),
    Datenschutz, neue Bibliotheken (brauchen meine Zustimmung), Annahmen.
- Nur vorhandene Labels setzen (z. B. `enhancement` für Wünsche, `bug` für Fehler,
  `doku`, `sicherheit`, `datenschutz`, `accessibility`, `offline`,
  `wartet auf Entscheidung`); neue Labels nur nach Rückfrage. Und, wenn klar, einem Meilenstein (Phase der Roadmap) zuordnen.
- Vorher nach doppelten Issues suchen; gibt es schon eins, dort ergänzen statt neu anlegen.
- Große Wünsche in mehrere kleine Issues teilen, die jeweils einzeln ausprobierbar sind.
- Geht ein Wunsch über den Umfang in docs/steckbrief.md hinaus, im Issue vermerken
  und mich darauf hinweisen.
- Keine echten personenbezogenen Daten, Zugangsdaten oder internen Adressen in Issues –
  Issues werden mit dem Projekt öffentlich.
- Danach mit Link zum Issue Bescheid geben.

**2. Vor jeder Umsetzung: offene Issues prüfen und Reihenfolge vorschlagen.**
Bevor du mit einem neuen Arbeitsschritt beginnst, lies alle offenen Issues und
Feature-Requests (`gh api "repos/{owner}/{repo}/issues?state=open&per_page=100"`;
Einträge mit `pull_request` sind Pull Requests, keine Issues) und schlage eine
sinnvolle Reihenfolge vor. Maßstäbe, in dieser Rangfolge:
1. Sicherheit, Datenschutz und Fehler, die Nutzer behindern.
2. Abhängigkeiten: Grundlagen (z. B. `core`, Schema) vor dem, was darauf aufbaut.
3. Großer Nutzen bei kleinem Aufwand zuerst.
4. Zusammengehöriges bündeln, damit Teile nicht mehrfach angefasst werden.
5. Passend zur Version (Meilenstein) und zum Umfang im Steckbrief.

Zeige mir die Reihenfolge kurz mit Begründung je Issue und beginne dann
(keine Zustimmung abwarten, siehe „So wenig Rückfragen wie möglich“). Halte sie **auf GitHub** fest (Tafel/Labels, siehe „Roadmap und Kanban“ unten).
Veraltete oder doppelte Issues schlage ich zum Schließen vor – schließe sie nicht
eigenmächtig.

**3. Umsetzen und abschließen.**
- Immer genau ein Issue nach dem anderen; Commits und Pull Request nennen das Issue
  (`Issue #Nummer`, im Pull Request `Closes #Nummer`).
- CHANGELOG-Eintrag mit Issue-Nummer und Pflegestatus im README im selben Schritt
  aktualisieren; Status des Issues bzw. der Projekt-Tafel auf GitHub nachziehen.
- Entsteht beim Umsetzen eine neue Idee, wird sie wieder erst ein Issue (Schritt 1).

### Roadmap liegt auf GitHub, nicht im Projekt (Auftraggeber, 15.12.2026)
- Die Roadmap gibt es **nur auf GitHub**: Issues + Meilensteine (Phasen) + eine **GitHub-Projekt-Tafel**
  („Projects“, Ansichten Roadmap und Board/Kanban). Es gibt **keine** `docs/roadmap.md` und keine
  Roadmap-Kopie im Repository; verweise in Dokumenten nur auf den GitHub-Link.
- Reihenfolge, Priorität und Status ändern sich dort dynamisch: Issue verschieben, Meilenstein
  zuweisen, Status setzen. Fällt eine Sicherheitslücke auf, wird sofort ein Issue mit Label
  `sicherheit` angelegt, in der Tafel ganz nach oben gesetzt und direkt umgesetzt.
- Lies vor jeder Arbeit die offenen Issues samt Tafel-Reihenfolge; die Tafel ist maßgeblich.
- Aus dieser Arbeitsumgebung lassen sich Projekt-Tafeln nicht per Schnittstelle anlegen oder
  ändern (nur Issues, Meilensteine, Labels). Weise den Auftraggeber darauf hin, wenn die Tafel
  fehlt oder Issues nicht darin sind; Auto-Add-Workflow der Tafel nimmt neue Issues selbst auf.
- Nutze das Beste aus GitHub (Issues, Tafel, Actions), Appwrite (Anmeldung, Daten, Functions,
  Sites) und der Entwicklung (Tests, Kern in Rust) – jedes Werkzeug für das, was es am besten kann.

### Roadmap und Kanban (Auftraggeber, 15./16.12.2026)
Der Ablauf steht in [`docs/workflow.md`](docs/workflow.md); kurz:
- **Kanban ohne Termine:** Backlog → Triage (Bewertung) → Design (Penpot, Freigabe) → Ready → In progress → In review → Done.
  Der Stand steht in Labels `status: …`; der Workflow `kanban.yml` setzt sie bei Issues und Pull Requests
  selbst (Pull Request mit `Closes #Nummer` verknüpfen!). Geschlossenes Issue = fertig und geprüft.
- **Du bewertest neue Issues (Triage):** relevant? wirklich ein Fehler (mit Testdaten nachstellen)? doppelt?
  im Umfang des Steckbriefs? klein genug? Begründung ins Issue schreiben, Meilenstein setzen, dann `status: design`
  (Entwurf in Penpot, siehe oben) oder mit `design: not needed` direkt `status: ready`.
  Nicht Relevantes mit Begründung schließen (`triage: rejected`), nie still.
- **WIP-Grenze:** höchstens ein Issue `status: in progress` je Agent. Bevor du eins holst: `gh api` auf offene
  Issues mit `status: in progress` ansehen, damit zwei Agenten nicht dasselbe bauen.
- **Dringend** (Sicherheitslücke, Ausfall): Issue mit Label `priority: urgent`, sofort umsetzen.
- **Meilensteine sind Versionen** (`0.2`, `1.0`, …; „Quality (ongoing)“ ist keine). Sind alle Issues eines
  Version-Meilensteins geschlossen, erstellt `release.yml` das Release `vX.Y.0` und schließt den Meilenstein.
- **Qualitätstor vor „Done“:** Checkliste in `.github/pull_request_template.md`; Probleme aus der Prüfung werden
  neue Issues. Änderungen an `.github/`, `CLAUDE.md` und den Prüfskripten führt weiterhin ein Mensch zusammen.
- Projekt-Tafeln lassen sich aus der Arbeitsumgebung nicht per Schnittstelle ändern; die Labels sind der Weg.
  Optionale Spiegelung in die Tafel: `docs/workflow.md`.
