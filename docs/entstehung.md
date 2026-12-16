# Entstehung von „rooted“

Lizenz: EUPL 1.2 · Die Aufträge (Prompts) an die KI und die dabei getroffenen Entscheidungen, damit
andere Einrichtungen rooted mit KI nachbauen oder anpassen können. Je Auftrag: Prompt, dann die
Entscheidungen in Stichpunkten. Grundsätzliche Entscheidungen stehen ausführlich in
[`entscheidungen/`](entscheidungen/), Einzelheiten jeder Änderung im [CHANGELOG](../CHANGELOG.md)
und in der Git-Geschichte.

## 14.12.2026 – Ausgangsauftrag
> Ich will eine Organigramm-Software für christliche Organisationen erstellen. Dabei soll das
> System verfolgt werden, dass der Leiter unter dem Mitarbeiter steht, also das Organigramm soll
> wie ein Baum aufgebaut sein mit einer Wurzel, die Jesus heißt, und dann Dingen, die darüber
> stehen. Man soll dort ganz einfach neue Mitarbeiter hinzufügen, Rollen setzen, Mitarbeiter
> suchen und filtern können. Es soll richtig schnell laden, am liebsten mit SSR, und nur im Web
> laufen (keine Desktop- oder Mobile-App). Zum Vorstellen soll es eine Website mit Astro geben,
> mit Dokumentation und Login zur eigentlichen App, die mit Next.js programmiert wird. Als BaaS
> eine Appwrite-Instanz. Alles, was sonst Backend ist, soll in Rust programmiert sein – als
> Appwrite-Functions, aber auch lokal. Wichtig ist ein Local-first-Ansatz: ohne Internet
> erstellen und bearbeiten, später synchronisieren, dabei Appwrite-Funktionen nutzen. Eine
> umschaltbare Integration einer HR-Software wäre toll: entweder alles manuell oder alles von
> außen eingespeist. Erstelle einen Plan zur Umsetzung und überlege dir einen guten Namen.

Beigefügt: Gestaltungsvorlage einer Personenkarte (`docs/vorlagen/personenkarte.png`, Platzhalter).

**Antworten auf Rückfragen:** HR-Anbindung offen und standardisiert (SCIM; z. B. Atlantis wird vorher
umgewandelt) · Betrieb auf Appwrite, Abweichung vom Technik-Standard der CLAUDE.md ausdrücklich
gewünscht · Jesus als Wurzel ist immer da · Abteilungen/Gruppen schön darstellen · Fotos dürfen
synchronisiert und per Recht bearbeitet werden · Standardrecht: nur lesen · öffentlich teilen mit
Auswahl der Inhalte · Name: **rooted** (Kol 2,7).
**Nachtrag:** Schriften und Farben je Organisation (CI) und Mehrsprachigkeit der Inhalte.

**Entscheidungen:** Fachkonzept in [`umsetzungsplan.md`](umsetzungsplan.md); Technik Astro, Next.js,
Appwrite, Rust ([0001](entscheidungen/0001-appwrite-als-backend.md),
[0002](entscheidungen/0002-rust-kern-doppelt-uebersetzt.md)); SCIM 2.0 statt Einzelanbindungen
(`manager` → Leitung, `department` → Abteilung); Sperre im Sync-Modus auf dem Server; öffentliche
Links filtert der Server, Einwilligung je Person (Standard aus); Schriften aus dem eigenen
Dateispeicher; Mehrsprachigkeit ohne Bibliothek.
**Annahmen:** Normalfall eine Einrichtung mit mehreren Abteilungen; Appwrite bevorzugt selbst
gehostet; Übersetzungen auch im Sync-Modus pflegbar; Startsprachen Deutsch und Englisch.

## 14.12.2026 – Baubeginn
> Fange an zu bauen. Nutze das Appwrite online MCP … Arbeite ganz gründlich. / arbeite immer weiter,
> ohne Rückfragen / erstelle auch gleich Tests für Sicherheit und mehr

- Kennungen nur `a-z A-Z 0-9 . - _`, 1–36 Zeichen; „jesus“ in jeder Schreibweise reserviert.
- Kreisprüfung linear (gegen absichtlich riesige Eingaben); Entfernen lässt Unterstellte aufrücken.
- SCIM darf nur im synchronisierten Modus schreiben; mehrsprachige Felder als JSON-Spalte `…_i18n`.
- Tests prüfen Zusicherungen für *alle* Kombinationen, mit Gegenprobe durch eingebaute Fehler.
- Das Appwrite-MCP kann kein Projekt anlegen; ein fremdes Projekt im Konto blieb unberührt.

## 14.12.2026 – Erste Anwendung und Auto-Deploy
- Appwrite-Site mit GitHub-Anbindung (Next.js, SSR, Root `anwendung`, nur Lese-Scopes); Zugang über
  den kurzlebigen Schlüssel, den Sites je Anfrage mitschickt; Site-Statistik aus.
- Projekt „rooted“ gilt als Testumgebung; Standard ist immer `UMGEBUNG=test`.
- Lehre: Ohne Framework und Root-Verzeichnis baut die Site im Repo-Stamm und findet nichts.

## 14.12.2026 – Redesign der Arbeitsfläche
> Kein Header, nur der Canvas. Oben Mitte eine magische Suchleiste … Legende unten rechts …
> Einstellungen oben rechts … Bearbeiten unten links, wenn man das Recht hat. Modern, smooth, intuitiv.

- Zoomen/Ziehen per CSS-Transform am Element (kein Neuzeichnen); Detailgrad je Zoomstufe.
- Sprache automatisch aus dem Browser; Suche als reine, getestete Funktion (ä/ae gleichwertig).
- Einstellungen zunächst nur auf dem Gerät, streng geprüft; Profilbilder erzeugt (keine fremden Server).

## 14.12.2026 – Umbau auf Appwrite-Funktionen
> gehe den kompletten Code in Github durch und prüfe, was wirklich relevant ist. Prüfe was gelöst
> wurde durch eigenen Code, obwohl man es viel einfacher in appwrite hätte lösen können. Prüfe
> allgemein alle funktionen von Appwrite und nutze sie alle … Baue jetzt das Grundgerüst so um, dass
> man richtig gut weiterentwickeln kann … Clean-Code … Dann erstelle eine Roadmap.

- Jede Appwrite-Funktion geprüft; genutzt wird, was eigenen Code ersetzt (Übersicht:
  [`architektur.md`](architektur.md), Abschnitt 6).
- Rechte = Team-Rollen ([0005](entscheidungen/0005-team-rollen-statt-rollentabelle.md)); ein
  Schreibweg ([0003](entscheidungen/0003-ein-schreibweg-aenderung.md)); Zeilenrechte zentral aus dem
  Kern; Schema als `appwrite.config.json`; Fehler als Codes; keine Relationships.
- Lehre: Wird der Produktionszweig umgestellt, muss `anwendung/` dort schon liegen – sonst entsteht
  ohne Fehlermeldung kein Deployment.

## 14.12.2026 – Bun, TypeScript, nur Bun
> ich habe jetzt bun benutzt in appwrite … Stelle das im projekt um / Dann baue alles in typescript
> um, das will ich dann auch in astro nutzen / ich will kein nodejs!

- [0004](entscheidungen/0004-bun-und-typescript.md). TypeScript 6.0.3 (letzte JS-basierte Fassung,
  keine Zusatzpakete) statt 7.x; App mit `strict` + `noUncheckedIndexedAccess`.
- Befehle als `bun --bun …`, sonst zöge `bun run` ein installiertes Node.js vor; `node:`-Module sind
  Bun-eigen. Ein Test meldet jede neue `.js`-Datei (Ausnahme: erzeugtes `kern.js`).

## 14.12.2026 – Zusammenführen, Feature-Issues, Umsetzung
> merge alle pull requests in github, sodass es funktioniert. erstelle dann issues mit feature
> request … und dann eine roadmap und führe dann eins nach dem anderen aus.

- Schema = Wirklichkeit: Bei Widerspruch gewinnt das Testprojekt (ein `push` würde sonst Daten löschen).
- #4 Kontrast: Linien des Baums werden nicht geprüft (Annahme); Werte abgerundet gemeldet.
- #5 Freigabe: öffentliche Ansicht wird neu aufgebaut statt gefiltert; fehlende Einwilligung = keine.
- #6 Abgleich: hybride logische Uhr, höchstens 5 Minuten Vorlauf (Annahme); „Löschen gewinnt“.
- #7 Fehlercodes aus dem Kern erzeugt, Übersetzungen in der App.
- #8 Testdaten-Upload verlangt `UMGEBUNG=test` ausdrücklich und die bestätigte Projekt-ID; keine
  feste Projekt-ID im Code (Teilbarkeit).

## 14.12.2026 – Nächste Issues (#9, #12, #11, #10, #15)
> setze die nächsten issues um

Antworten: Rust-Bibliotheken `openruntimes-types-for-rust` und `appwrite` „Ja, beide“; WebAssembly
mit `wasm-bindgen`; Testprojekt per Skript umbauen; Anmeldung E-Mail/Passwort; Einrichtungen anlegen
nur mit Label `betreiber`.

- Function: Logik (`logik.rs`) und Anschluss (`lib.rs`) getrennt; Rust 1.83 (einzige Version bei
  Appwrite) → ältere `appwrite`/`tokio`; Kern wird beim Packen kopiert; höchstens 40 Änderungen.
- Paketname genau geprüft: `openruntimes` ist ein anderes, zurückgezogenes Paket.
- Gleichzeitige Änderungen: jede Transaktion „berührt“ die Einrichtungszeile (Annahme: Appwrite
  meldet dann einen Konflikt).
- WebAssembly: eigene Hülle `kern-wasm`, JSON als Schnittstelle, Ergebnis eingecheckt und in der CI
  byte-genau nachgebaut.
- Zielschema in zwei Schritten (erst erweitern, dann aufräumen); Team-ID = Einrichtungs-ID.
- Anmeldung per `fetch` und Server-Aktionen, Sitzung im `httpOnly`-Cookie, Rollen bei jedem Aufruf
  aus der Mitgliedschaft; Abmelden löscht lokale Daten.
- Prompt dazu: „mache, dass alle aktionen in appwrite mcp automatisch immer erlaubt werden“ →
  `.claude/settings.json` (bei Live-Datenbank entfernen).

## 14.12.2026 – Freie Hand, Speichern, PostgreSQL
> ich will, dass du mich nie mehr fragst, wenn du etwas in appwrite machst, bis wir die ersten
> offiziellen releases haben … implementiere einfach ein feature nach dem anderen …

> Ich will grundsätzlich Postgres als Datenbank, weil die Kompatibilität so gut ist … (sinngemäß)

- Freie Hand im **Testprojekt**; Live-Zugriff bleibt ausgeschlossen.
- PostgreSQL unter TablesDB, nicht die rohe Managed PostgreSQL ([0007](entscheidungen/0007-postgresql.md)).
- Functions per Git-Anbindung mit Build-Befehl, der ein eigenständiges Paket `handler` baut.
- #15 zweiter Weg in derselben Function (Tarif: zwei Functions); #43 Aussehen in
  `erscheinungsbild.farben_json`, geschrieben mit der Nutzersitzung; #40 Änderungsarten
  `stelle_inhalt` und `stelle_person` (eine Person je Stelle).

## 14.12.2026 – Ideen zuerst als Issue
> Verändere das CLAUDE.md so, dass jeder neue Feature-Wunsch oder eine Idee erstmal als sinnvolles
> Issue in Github angelegt wird …

- Neuer Abschnitt in `CLAUDE.md`; Kleinigkeiten und „sofort“-Wünsche ohne Issue (Annahme);
  Reihenfolge erst nach Zustimmung.

## 14.12.2026 – KI-Review und Freigabeprüfung
> ich will das appwrite review von claude machen lassen für jeden PR … auch wenn die credits bei
> appwrite aus sind … baue in github außerdem sonst noch wichtige tests …

- Review auf GitHub (`anthropics/claude-code-action`, feste Version), nur kommentierend, nie für
  Forks; blockieren dürfen nur wiederholbare Prüfungen.
- Sammelprüfung **Freigabe** + Zweigschutz auf `main`, weil Appwrite nicht auf GitHub wartet;
  neu `bun audit --audit-level=high`.

## 14.12.2026 – Roadmap mit Best Practices, Desktop und Mobil
> erstelle in github die rooted roadmap … Tests, Clean Code, gute Dokumentation, Security by Design,
> Local-First … Desktop und Mobile support … Tauri … oder React Native … ionic …

- Roadmap = Issues + Meilensteine. Desktop/Mobil: erst PWA, dann Tauri 2 (Empfehlung,
  [0006](entscheidungen/0006-desktop-und-mobil-spaeter.md), Entscheidung in #26).
- Vorbereitend: Speicher-Schnittstelle (#36), statischer Export (#28); zusätzlich für wichtig
  gehalten: #38, #51, #47, #66, #69, #59.

## 14.12.2026 – README-Widgets
> baue in das readme file coole interaktive widgets ein … / ich will die widgets als richtige widgets
> wie in anderen projekten wo man die star-history sieht …

- Eigene SVGs aus `scripts/readme_widgets.ts` (nichts von fremden Servern); „Testanteil“ statt
  „Testabdeckung“, weil echte Abdeckung ein neues Werkzeug bräuchte.
- shields.io/star-history vorbereitet, aber auskommentiert, bis das Repository öffentlich ist.

## 14.12.2026 – Auto-Deploy, Live-Prüfung, zwei Adressen
> Prüfe bei jedem Update praktisch über die Site-URL, ob alles funktioniert … erstelle ein Issue. /
> rooted-dev.appwrite.network (letzter Dev-Stand), rooted.appwrite.network (nur main) …

- Nur `main` wird live; Zweig `dev` hat eine eigene Adresse. Ablauf: Arbeitszweig → `dev` → prüfen
  → `main` (CLAUDE.md, „Arbeitsweise“). Workflow „Live-Prüfung“ legt bei Fehlern ein Issue an.

## 14.12.2026 – Baum-Stil
> … das ganze Organigramm vom Stil her etwas einem Baum ähnlich, die Wurzel Jesus in einem schönen
> Schriftzug und die Bibelstelle darunter … einstellbar: wirklich wie ein Baum oder ganz normal

- Einstellung `baumstil` (`baum`/`schlicht`), nur CSS und ein kleines SVG; Schreibschrift aus
  Systemschriften; Offenbarung 22,16 (Luther 1912, KJV – gemeinfrei); Emblem über der Wurzel.

## 15.12.2026 – Speicher voll, Function `aufraeumen`
> … plan limit for Storage. API access to this project is suspended … automatisch bei Sites immer
> alles gelöscht werden außer die letzten 3-4 Deployments. / … es soll immer die letzten 5 deploys
> nur behalten … und trotzdem dev und main branch immer online stellen …

- Rust-Function im 60-Minuten-Intervall (Appwrite kennt nur eine Aufbewahrung in Tagen); behält 5
  Deployments je Site und Function, nie das aktive, laufende oder das neueste von `main`/`dev`.
- Zusätzlich baut Appwrite nur noch `main` und `dev` – bei vollem Speicher sperrt Appwrite auch die API
  der Function, darum vorbeugen.

## 15.12.2026 – Weiter Richtung Fertigstellung
> Arbeite Vollgas in Richtung Fertigstellung, alle Issues abarbeiten. (sinngemäß)

- #61 CSP mit Nonce in `src/proxy.ts`, alle Seiten dynamisch; Inline-**Stile** erlaubt (Farben als
  `style`-Attribut, kein Code), `'wasm-unsafe-eval'` nur für den Kern, `connect-src 'self'`.
- #56 ein Prüfbefehl `scripts/pruefen.ts` für lokal und CI; `--schnell` ohne langsame Bauten.
- #41 zuerst das Auswahlfeld „Leitung“ (barrierefrei), Ziehen später; #46 Protokoll nur für
  Verwalter (Zeilenrechte + Kern); #64 Anmeldung über Appwrite-Einstellungen gehärtet.
- #27 installierbare Web-App: Service Worker speichert nur Programmdateien, nie HTML oder Daten.
- Lehre: `next.config.ts` darf nichts aus `src/` importieren (Absturz 502 auf Appwrite).

## 15.12.2026 – Testdaten mit Sonderfällen
> Lade die restlichen Testdaten per Skript hoch … denke bei den Testdaten auch an ganz spannende
> Fälle, die eintreten können, sodass eine person viele positionen hat uvm.

- `testdaten_fes.ts` erweitert (Mehrfachstellen, Jobsharing, 9 Ebenen, Sonderzeichen …); App-Tests
  leiten Zahlen aus den Daten ab. Upload über das MCP, weil kein API-Schlüssel in der Sitzung lag.

## 15.12.2026 – Aufräumen (#126)
> Sei mein cleaning-agent. Ich will nicht, dass das Projekt sich riesig aufbläht … Es soll außerdem
> ganz klare Orte geben, wo Entscheidungen usw. festgehalten werden und keine Redundanzen … große
> lange files, die nur viel kontext fressen für die KI sollen vermieden werden …

- Je Frage genau ein Ort (README, „Wo steht was?“). Entscheidungen: grundsätzliche in
  `entscheidungen/`, Auftrag und kleine Entscheidungen hier, Änderungen im CHANGELOG.
- Betrieb in `betrieb.md`, Entwickeln in `CONTRIBUTING.md`; doppelte Abschnitte aus Merges entfernt;
  CHANGELOG je Eintrag auf das Wesentliche gekürzt (Details in Git).
- Entfernt: Migration 002 (Testprojekt ist umgestellt, Skript in Git erhalten), unveröffentlichter
  Release-Text (Versionen kommen künftig aus Git-Tags), `datenbank-postgresql.md` (→ `betrieb.md`, 0007).

## 16.12.2026 – Roadmap nur auf GitHub, Kanban, Releases (Prompt, sinngemäß)

> Die Roadmap soll nicht als .md im Projekt liegen, sondern in GitHub unter Projects (Kanban). Ich will es
> professionell: Backlog, Bewertung (ist es relevant/richtig?), To-do, Umsetzung, Qualitätssicherung, Abschluss,
> verbunden mit Meilensteinen, die erreicht werden müssen. Maximal automatisiert und transparent, egal wer Issues
> oder Pull Requests einbringt; erstmal kein Mensch in der Schleife, später an relevanten Stellen. Meilensteine
> wie Versionen (1.0 …) benennen; Release immer, wenn alles fertig ist. Doppelte Actions zusammenführen, alles Englisch.

Entscheidungen: Kanban statt Scrum (kein Termin, WIP-Grenze); Stufen als Labels, weil die Projekt-Tafel per
Schnittstelle nicht änderbar ist (Spiegelung optional per Token); keine Drittanbieter-Actions, nur `gh`/`jq`;
Releases aus Meilensteinen; Prüfungen laufen doppelt (Push und Pull Request) – Zusammenlegung und Englisch
gehören zum Umbenennungs-PR (#125), nicht hier, um Konflikte zu vermeiden.

## 16.12.2026 – Testgeräte in der Cloud, Appwrite-Betrieb (Prompt, sinngemäß)

> Appwrite nutzen wir jetzt noch Cloud, bald self-hosted und machen dort weiter. Apple Developer,
> Google Play und Windows-Code-Signing lassen wir noch unberührt. Erstelle für dich in der Cloud
> Linux-, Mac-, Windows-, Android- und iOS-Geräte, um alles dort zu testen. Später spielen wir es
> manuell auf echte Geräte bei der Auftraggeberin; nicht in die Stores pushen.

Entscheidungen:
- **Betrieb Appwrite:** Heute Appwrite Cloud, später selbst gehostet. Der Code bleibt gleich; nur die
  Adresse in der Umgebung ändert sich (wie in `architektur.md` beschrieben).
- **Store-Kosten** (Apple, Google, Windows-Signatur) bleiben ausgeklammert, bis sie anstehen (#35).
- **Testgeräte in der Cloud:** Ohne native Apps gibt es für Android und iOS noch keine Pakete, also
  nichts Sinnvolles zu testen. Umgesetzt wurde deshalb nur, was es jetzt gibt: Rust-Kern und App-Tests
  laufen auf Linux, Windows und macOS (Job `plattformen`). Android-Emulator und iOS-Simulator folgen
  mit der Tauri-Entscheidung (#26) und dem Mobil-Issue (#32).
- **Echte Geräte:** Die Prüfung auf echten Geräten erfolgt manuell bei der Auftraggeberin. Dafür
  liefern wir Installationsanleitungen, sobald Pakete existieren. Nichts wird in Stores hochgeladen.
- **Kosten:** Repository ist privat; Windows- und macOS-Minuten zählen mehrfach. Deshalb nur Tests.
- **Annahme:** Ein Cloud-Dienst für echte Gerätetests (z. B. Emulatoren-Anbieter) würde Code an
  Dritte geben. Das wäre nur nach Rückfrage und mit Eintrag in der README möglich – nicht verwendet.

