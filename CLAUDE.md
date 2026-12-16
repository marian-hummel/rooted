## Rahmen: Dieses Projekt wird im VEBS-Code-Pool geteilt

Dieses Projekt wird später öffentlich im Code-Pool des VEBS (Verband Evangelischer
Bekenntnisschulen und Kitas) unter der Lizenz EUPL 1.2 bereitgestellt. Andere Schulen
und Kitas sollen es verstehen, übernehmen und mit KI für sich anpassen können.
Die Nutzer haben etwas Vorwissen, sind aber meist keine Entwickler.
Behalte das bei jeder Änderung im Hinterkopf.

### Dokumentation (verpflichtend, laufend pflegen)
- README.md auf Deutsch, verständlich für Nicht-Entwickler, mit diesen Abschnitten:
  Was macht die Anwendung, für wen ist sie gedacht; Voraussetzungen; Installation
  Schritt für Schritt; Konfiguration; Bedienung; Datenschutzhinweis (welche Daten
  werden wo verarbeitet); bekannte Grenzen; Pflegestatus; Lizenz; Ansprechpartner.
- CHANGELOG.md: Jede Änderung mit Datum, was und warum.
- docs/entstehung.md: Halte die wesentlichen Anforderungen, Prompts und
  Entscheidungen fest, damit andere es mit KI nachbauen oder anpassen können.
- Kommentiere den Code auf Deutsch dort, wo die Absicht nicht offensichtlich ist.
- Aktualisiere die Dokumentation im selben Schritt wie den Code, nie nachträglich.

### Externe KI-Dienste
- Gib in der README an, ob und wohin Daten an externe Dienste fließen
  (z. B. KI-APIs in die USA).
- Biete wenn möglich eine Variante ohne echte personenbezogene Daten an.

### Trennung von Test- und Live-Daten (verpflichtend)
- Jedes Projekt hat eine Testdatenbank mit ausschließlich erfundenen Daten.
  Lege dafür ein Skript an: scripts/testdaten_erzeugen.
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
  einen kurzen Lizenzhinweis ein.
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
  als WebAssembly im Browser (gemeinsames Modul `kern`).
- **Offline-first:** Bearbeiten ohne Internet, späterer Abgleich über eine
  Appwrite-Function.
- **Sprache für App, Website und Hilfsskripte:** TypeScript (nicht JavaScript),
  vom Auftraggeber am 14.12.2026 festgelegt – gilt auch für die Astro-Website.
  Typprüfung: `cd anwendung && bun run typen`. Begründung in docs/entstehung.md.
- Build-Schritte (npm, cargo) sind dafür ausdrücklich erlaubt.
- **Datenbank-Engine: PostgreSQL (vom Auftraggeber am 14.12.2026 festgelegt).** Grundsatz: In
  Appwrite wird, wenn kein anderer Grund aus Leistung, Sicherheit o. Ä. dagegen spricht, nur
  PostgreSQL verwendet (wegen der Kompatibilität). Konkret: Appwrite selbst läuft mit
  `_APP_DB_ADAPTER=postgresql` (nicht MariaDB/MongoDB); Datenzugriff weiter über die
  Appwrite-Schicht TablesDB. Die rohe „Managed PostgreSQL“ von Appwrite wird nur gewählt, wenn
  ein Grund dokumentiert ist (siehe docs/entstehung.md und docs/datenbank-postgresql.md). Ohne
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
Servern nachladen, jede neue Bibliothek nur nach Zustimmung.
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
- Schlage jede neue Bibliothek mit Begründung vor und warte auf meine
  Zustimmung. Gibt es den Agenten bibliotheken-pruefer, lass ihn prüfen.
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

### Pflegestatus
- Trage in der README ein, ob das Projekt aktiv betreut wird und wann
  es zuletzt aktualisiert wurde.
- Aktualisiere diesen Eintrag bei jeder Änderung.

### Arbeitsweise
- **Zwei Live-Adressen (Auftraggeber, 14.12.2026):** `https://rooted-dev.appwrite.network` zeigt den
  letzten Stand des Zweigs `dev`, `https://rooted.appwrite.network` nur `main`. Ablauf bei jeder
  Änderung: Arbeitszweig prüfen (Tests, Sicherheit) → denselben Stand auf `dev` schieben
  (`git push origin HEAD:dev`) → warten, bis das Deployment fertig ist → mit
  `ROOTED_SITE_URL=https://rooted-dev.appwrite.network bun scripts/live_pruefen.ts` live testen.
  Nach dem Merge auf `main` ebenso mit `https://rooted.appwrite.network`. Der GitHub-Workflow
  „Live-Prüfung“ macht dasselbe bei jedem Push auf `dev` und `main` und legt bei Fehlern ein Issue an.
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
  - **Hinweise:** betroffene Teile (`kern`, App, Website, Appwrite-Function, Schema),
    Datenschutz, neue Bibliotheken (brauchen meine Zustimmung), Annahmen.
- Labels passend setzen (z. B. `feature`, `fehler`, `idee`, `doku`, `sicherheit`)
  und, wenn klar, einem Meilenstein (Phase der Roadmap) zuordnen.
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
2. Abhängigkeiten: Grundlagen (z. B. `kern`, Schema) vor dem, was darauf aufbaut.
3. Großer Nutzen bei kleinem Aufwand zuerst.
4. Zusammengehöriges bündeln, damit Teile nicht mehrfach angefasst werden.
5. Passend zur Phase (Meilenstein) und zum Umfang im Steckbrief.

Die Reihenfolge entscheidest du (Auftraggeber, 16.12.2026) und nennst sie mir kurz mit
Begründung; du musst nicht auf Zustimmung warten. Ausnahmen, bei denen du fragst: neue Bibliotheken,
Entscheidungen (Label `wartet auf Entscheidung`) und Wünsche über den Steckbrief hinaus.
Halte die Reihenfolge **auf GitHub** fest (siehe „Kanban“ unten).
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

### Kanban statt Termine (Auftraggeber, 16.12.2026)
Die Roadmap wird als **Kanban** geführt, ohne Termine und Sprints: Es zählt, was als Nächstes dran,
was fertig und was geprüft ist. Spalten der Projekt-Tafel (Feld „Status“), von links nach rechts:
**Backlog → Bereit → In Arbeit → Zur Prüfung → Geprüft (Fertig)**. Ganz oben in „Bereit“ steht, was
als Nächstes kommt; dringende Dinge (z. B. Sicherheitslücke, Label `dringend`) stehen ganz oben.
- **Spiegel per Label** (damit du den Stand ohne Tafel-Zugriff pflegen kannst): `status: bereit`,
  `status: in arbeit`, `status: zur prüfung`, `status: blockiert`. Backlog = kein Status-Label.
  Beim Wechsel das alte Label entfernen. „Geprüft“ = Issue geschlossen.
- **WIP-Grenze:** höchstens **ein** Issue `in arbeit`. Erst abschließen, dann das nächste holen.
  Ausnahme: `dringend` darf vorgezogen werden; das unterbrochene Issue bleibt `in arbeit` sichtbar.
- **Qualitätssicherung vor „Geprüft“** (Checkliste steht in `.github/pull_request_template.md`):
  Tests und `bun scripts/pruefen.ts` grün; Rechte serverseitig; bei Sicherheits-/Rechte-Änderungen
  Sicherheitsdurchgang (Agent sicherheits-pruefer oder Skill code-review); Doku im selben Schritt;
  auf `dev` live geprüft. Erst dann Label `status: zur prüfung` entfernen und das Issue schließen
  (der Pull Request mit `Closes #Nummer` tut das beim Merge). Fehler, die bei der Prüfung auffallen,
  werden als neues Issue angelegt, nicht stillschweigend mitgebaut.
- Die Tafel selbst (Spalten, Sortierung per Ziehen) pflegt der Auftraggeber im Browser; die
  Projekt-Workflows „Item closed → Done“ und „Pull request merged → Done“ sollen eingeschaltet sein.
