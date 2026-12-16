# Entstehung von „rooted“

Dieses Dokument hält Anforderungen, Prompts und Entscheidungen fest, damit andere Einrichtungen
das Projekt mit KI nachbauen oder anpassen können. Lizenz: EUPL 1.2

## 14.12.2026 – Ausgangsauftrag (Prompt, sinngemäß vollständig)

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

Beigefügt: Gestaltungsvorlage für eine Personenkarte → `docs/vorlagen/personenkarte.png`
(Platzhalter, keine echten Personendaten).

## 14.12.2026 – Antworten des Auftraggebers auf die Rückfragen

1. HR-Anbindung: z. B. Atlantis (Softwarehaus Heiner), aber so offen, dass praktisch alles
   angeschlossen werden kann – standardisiert, etwa über **SCIM**; andere Systeme werden vorher
   in das passende Format gebracht.
2. Betrieb auf **Appwrite**.
3. Abweichung vom Technik-Standard der CLAUDE.md **ausdrücklich gewünscht**; CLAUDE.md darf
   entsprechend geändert und begründet werden, auch die Nutzung von Appwrite als Backend.
4. **Jesus als Wurzel ist immer da.**
5. Es gibt **Abteilungen/Gruppen** (Realschule, Kita, Verwaltung …); schön darstellen, wer wem
   zugehört und wer wen leitet.
6. **Fotos** dürfen synchronisiert werden, zusätzliches Bearbeiten ist per Recht einstellbar.
   **Standardrecht: nur lesen.**
7. **Öffentlich teilen** mit Auswahl, was angezeigt wird (Abteilungen, Namen, Rollen, Bilder …).
8. Name: **rooted**.

Nachtrag desselben Tages:

> Man soll organisationsspezifisch festlegen können, welche Schriftart für die großen Namen
> wie Abteilungen etc. und für die Namen benutzt wird, genauso die Farben, damit es ganz
> einfach an die CI jeder Organisation angepasst werden kann. Außerdem soll man
> Mehrsprachigkeit einstellen können, sodass Titel usw. in verschiedenen Sprachen verfügbar
> sind, je nachdem, was der Nutzer als Standard hat.

## Ergebnis

- Umsetzungsplan: `docs/umsetzungsplan.md` (Version 2)
- Technik-Abweichung mit Begründung in `CLAUDE.md` eingetragen.

## Entscheidungen

| Thema | Entscheidung | Begründung |
|---|---|---|
| Name | **rooted** | Wunsch des Auftraggebers; Kol 2,7 „rooted and built up in him“. |
| Technik | Astro, Next.js, Appwrite, Rust | Ausdrücklich freigegeben. Vorteile: Anmeldung, Rechte, Dateien, Realtime fertig in Appwrite; SSR + Offline mit Next.js; gleiche Regeln in Browser und Server durch Rust. |
| Rust zweimal | Ein Modul `kern` → WebAssembly (Browser) + Appwrite-Functions | Offline und Server prüfen identisch. |
| Offline-Abgleich | Eigene Änderungs-Warteschlange + Function `sync`, „spätere Änderung gewinnt“ pro Feld, Kreis-Schutz | Appwrite hat keinen fertigen Offline-Abgleich fürs Web; einfache eigene Lösung ist verständlicher als ein CRDT-Framework. |
| HR-Anbindung | **SCIM 2.0** als Eingangsschnittstelle + CSV/JSON-Import + Beispiel-Umwandlungsskript | Offener Standard statt Einzelanbindungen; Anpassung an eine konkrete Software liegt außerhalb der App. |
| Baumstruktur aus HR | SCIM-Feld `manager` → Leitung, `department`/Gruppen → Abteilung | Im SCIM-Standard (Enterprise-Erweiterung) bereits vorgesehen. |
| Sperre im Sync-Modus | Server-seitig; Fotos, Darstellung und Übersetzungen bleiben per Recht bearbeitbar | Sperre darf nicht nur in der Oberfläche liegen. |
| Rechte | Rollen mit einzelnen Rechten, neue Konten automatisch „Lesen“ | Wunsch des Auftraggebers; sicherer Standard. |
| Öffentliches Teilen | Widerrufbare Links mit Feld- und Abteilungsauswahl; Server filtert; Einwilligung pro Person | Ausgeblendete Daten dürfen den Server nie verlassen (Datenschutz). |
| Wurzel | Fest im `kern`, kein löschbarer Datensatz | „Jesus als Wurzel soll immer da sein.“ |
| CI | Schriften als Upload in Appwrite Storage, Farben/Logo, CSS-Variablen, Kontrastprüfung | Keine externen Schriftdienste (Datenschutz); einfach ohne Programmierung anpassbar. |
| Mehrsprachigkeit | Oberfläche über JSON-Dateien je Sprache; Inhalte als Text je Sprache; Nutzersprache im Profil mit Rückfall auf Standardsprache | Ohne Zusatzbibliothek, leicht um weitere Sprachen erweiterbar. |

## Annahmen (bitte widersprechen, falls falsch)

- Normalfall: **eine Einrichtung mit mehreren Abteilungen**; mehrere Einrichtungen sind über
  Appwrite Teams möglich.
- Appwrite wird bevorzugt **selbst gehostet**; Appwrite Cloud (Frankfurt) ist ohne Codeänderung möglich.
- Öffentliche Anzeige von Name und Foto nur mit gesonderter Einwilligung der Person (Standard: aus).
- Übersetzungen dürfen auch im synchronisierten Modus in rooted gepflegt werden.
- Startsprachen der Oberfläche: Deutsch und Englisch.

## 14.12.2026 – Baubeginn (Prompt: „Fange an zu bauen. Nutze das Appwrite online MCP …
## Arbeite ganz gründlich“; danach „arbeite immer weiter, ohne Rückfragen“ und „erstelle auch gleich Tests für Sicherheit und mehr“)

Umgesetzt: Phase 1 (Rust-Kern) und Vorarbeiten für Phase 2 (Schema, Testdaten).

| Thema | Entscheidung | Begründung |
|---|---|---|
| Kennungen | Nur `a-z A-Z 0-9 . - _`, 1–36 Zeichen, erstes Zeichen Buchstabe/Ziffer | Gleiche Form wie Appwrite-Kennungen; schließt Steuer-, Leer- und Täuschungszeichen aus. |
| „jesus“ | In jeder Groß-/Kleinschreibung für die Wurzel reserviert | Keine Stelle darf mit der Wurzel verwechselt werden. |
| Kreisprüfung | Linear (jede Stelle einmal besucht) | Quadratischer Aufwand wäre mit absichtlich riesigen Eingaben ausnutzbar. |
| Entfernen einer Stelle | Unterstellte rücken zur Leitung der entfernten Stelle auf | Es entstehen nie „Waisen“. |
| Schnittstelle (SCIM) | Darf nur im synchronisierten Modus schreiben, nur Struktur und Fotos | Kleinste nötige Rechte. |
| Mehrsprachige Felder | JSON-Text in einer Spalte (`…_i18n`) | Appwrite-Tabellen ohne Extra-Tabelle je Sprache; einfach zu erweitern. |
| Testdaten-Skript | JavaScript ohne Bibliothek (heute mit Bun, siehe unten), Ergebnis immer gleich | Nachvollziehbare Tests, keine zusätzliche Abhängigkeit. |
| Tests | Zusicherungen für *alle* Kombinationen statt Einzelbeispiele; Gegenprobe durch absichtlich eingebaute Fehler | Zeigt, dass die Tests wirklich Fehler finden. |
| Bibliotheken | serde 1.0.228, serde_json 1.0.154 | Freigabe wurde mit der Baufreigabe angenommen (Annahme); neueste Versionen <14 Tage alt, daher ältere. |

Erkenntnis aus der Arbeit: Das Appwrite-MCP kann Tabellen, Funktionen und Speicher in einem
bestehenden Projekt verwalten, aber **kein neues Projekt anlegen**. Im Konto der Auftraggeberin
gab es nur ein fremdes Projekt („Beloved“), das bewusst nicht angefasst wurde (Trennung von
Test- und Live-Daten).

## Erste Anwendung und Veröffentlichung auf Appwrite (14.12.2026)

| Entscheidung | Wahl | Begründung |
|---|---|---|
| Sprache der App | JavaScript (kein TypeScript), REST per `fetch` statt `node-appwrite` | Weniger Bibliotheken und Build-Schritte; Rust-Kern deckt die strengen Regeln ab. **Am 14.12.2026 durch TypeScript ersetzt** (siehe Abschnitt „Umstellung auf TypeScript“). |
| Zugang der Site zu Appwrite | Kurzlebiger Schlüssel, den Appwrite Sites bei jeder Anfrage im Header `x-appwrite-key` mitschickt (nur Lese-Scopes) | Kein dauerhaftes Geheimnis im Projekt oder in Variablen. |
| Umgebung | Projekt „rooted“ gilt als **Testumgebung** (enthält nur erfundene Daten); Standard ist immer `UMGEBUNG=test` | Regel „ohne ausdrückliche Live-Konfiguration immer Testdatenbank“. Echte Daten gehören in ein eigenes Projekt. |
| Auto-Deploy | Appwrite-Site mit GitHub-Anbindung, Root-Verzeichnis `anwendung`, Framework Next.js (SSR) | Jeder Push löst ein Deployment aus. Produktionszweig ist `main` (seit 14.12.2026). Andere Zweige erzeugen nur Vorschau-Deployments. |
| Baum | Reines CSS (verschachtelte Listen), Blattgruppen ab 5 Personen im Rahmen | Kein Skript nötig, sehr schnelles Laden; breite Ebenen bleiben lesbar. |
| Analytik der Site | Abgeschaltet | Keine Statistik-Dienste (Datenschutz-Regel). |

Lehre aus dem ersten fehlgeschlagenen Deployment: Eine Appwrite-Site, die ohne Angabe von
Framework und Unterordner angelegt wird, baut im Repository-Stamm (Framework „other“, statisch) und
findet kein `package.json`. Nötig sind Framework **Next.js**, Adapter **SSR**, Root-Verzeichnis
**`anwendung`** und lesende Scopes (`databases.read`, `tables.read`, `rows.read`).

## Redesign der Arbeitsfläche (14.12.2026)
Prompt (sinngemäß): „Kein Header, nur der Canvas. Oben Mitte eine magische Suchleiste mit Glow, die auch
filtert und Treffer markiert. Legende unten rechts, ausblendbar. Oben rechts Einstellungen (Schrift, Logo,
Farben, verfügbare Sprachen; Anzeigesprache automatisch aus dem Browser). Unten links Bearbeiten, wenn man
das Recht hat, dynamisch gelöst. Modern, smooth, intuitiv.“ Davor: Symbole, Markierungen (neu/hört auf/gesucht),
Aufgaben je Stelle, Zoom wie Figma, Ein-/Ausklappen, FES-Dummy-Daten.

Entscheidungen:
- **Canvas per CSS-Transform direkt am Element** (kein React-Neuzeichnen beim Ziehen/Zoomen), weicher Flug
  zu Karten per kurzer CSS-Animation. Detailgrad je Zoomstufe.
- **Sprache automatisch aus dem Browser**, Umschalter entfällt (war langsam und ist nicht gewünscht).
  Server schickt reduzierte Rohdaten, Baum entsteht im Browser (`reduziere()`, `baueBaum`).
- **Suche als reine Funktion** (`lib/suche.js`), getestet; Umlaute (ä/ae) werden beide gefunden.
- **Einstellungen nur auf dem Gerät** (localStorage, streng validiert: Hex-Farben, bekannte Schrift-Schlüssel,
  Logo nur als geprüfte Bild-Datenadresse ≤ 300 KB). Org-weit speichern folgt mit der Anmeldung (Phase 6a).
- **Bearbeiten als Entwurf** (`lib/bearbeiten.js`, unveränderliche Funktionen), weil Speichern Rechteprüfung auf
  dem Server braucht (Appwrite-Function + Rust-Kern). Sichtbar nur mit `ROOTED_BEARBEITEN_VORSCHAU=ja` (Test).
- **Profilbilder erzeugt** statt Unsplash: keine fremden Server, keine Bildrechte, keine echten Personen.
- Kennungen je Tabelle sind projektweit eindeutig, daher tragen die FES-Daten die Vorsilbe `fes_`.

## 14.12.2026 – Umbau auf Appwrite-Funktionen (Prompt, wörtlich)

> gehe den kompletten Code in Github durch und prüfe, was wirklich relevant ist.
> Prüfe was gelöst wurde durch eigenen Code, obwohl man es viel einfacher in appwrite hätte
> lösen können. Prüfe allgemein alle funktionen von Appwrite und nutze sie alle, damit die
> Entwicklung immer besser wird. Baue jetzt das Grundgerüst so um, dass man richtig gut
> weiterentwickeln kann. Plane die Dinge so, dass alles dem Prinzip Clean-Code folgt und einfach
> erweiterbar ist. Prüfe die Sinnhaftigkeit von dem, was du gemacht hast, das das Repo einfach
> richtig aufgeräumt und dokumentiert ist. Dann erstelle eine Roadmap, wie man weitermachen kann.

Vorgehen: Den ganzen Code gelesen, die Appwrite-Dokumentation (über das Appwrite-MCP) zu
CLI-Konfiguration, Teams, Functions (Rust-Laufzeit, kurzlebige Schlüssel), Storage und Sites
geprüft, dann umgebaut. Vollständige Funktionsübersicht: `docs/architektur.md`, Abschnitt 3.

| Thema | Entscheidung | Begründung |
|---|---|---|
| „Alle Appwrite-Funktionen nutzen“ | Jede Funktion geprüft; genutzt wird, was eigenen Code ersetzt oder Datenschutz/Sicherheit verbessert. Bewusst nicht: Relationships, Team-Prefs, weitere Datenbank-Arten, SMS/Push, GraphQL, Webhooks. | Jede zusätzliche Funktion ist ein beweglicher Teil mehr (CLAUDE.md). Begründung je Funktion in der Architektur. |
| Rechte | Appwrite-Team-Rollen statt Tabelle `rollen`; Rollen-Namen = Rechte-Namen im Kern | Einladungen und Rollenvergabe fertig in Appwrite; dieselben Namen in Kern und Appwrite-Berechtigungen. |
| Admin | Team-Rolle `owner` = alle Rechte | Nur `owner` darf in Appwrite einladen; so passt das Modell ohne Sonderweg. |
| Lesen | Direkt aus Appwrite über Zeilenrechte `read("team:<id>")` | SSR und Realtime ohne eigene Lese-Function. |
| Schreiben | Struktur nur über Function + Kern; Erscheinungsbild/Fotos direkt mit Team-Rollen-Rechten | Kreisschutz und Sync-Sperre kann Appwrite nicht prüfen; einfache Einstellungen schon. |
| Ein Schreibweg | `kern::aenderung::Aenderung` für online *und* offline | Kein doppelter Code; neue Änderungsart = eine Enum-Variante, der Compiler zeigt den Rest. |
| Berechtigungen | Zentral in `kern::berechtigungen` erzeugt, Test gleicht mit `appwrite.config.json` ab | Keine zweite, abweichende Liste; Schutz gegen eingeschleuste Rechte über Team-Kennungen. |
| Schema | `appwrite.config.json` (CLI-Format) statt eigenem Migrationsformat | Mit einem Befehl übertragbar; deklarativ, Änderungen in Git nachvollziehbar. |
| Fehler | JSON-Codes statt deutscher Texte als Schnittstelle | Mehrsprachigkeit: Die Oberfläche übersetzt. |
| Relationships | Nicht genutzt | „Entfernen mit Nachrücken“ passt zu keiner Lösch-Regel; flache Zeilen sind offline einfacher. |
| Hosting | Appwrite Sites für Website und App | Eine Plattform statt eigenem Docker-Betrieb. |
| CI | GitHub Actions mit vorhandenen Werkzeugen, nur `actions/checkout` | Prüfungen laufen automatisch, keine neue Bibliothek im Projekt. |
| Baum-Code | Nicht umgebaut | Funktioniert, ist getestet; ein Umbau hätte nur Tests umgeworfen. |
| Vorhandenes Appwrite-Projekt „rooted“ | Nicht angefasst | ID endet nicht auf `-test`; ob es Test oder Live ist, entscheidet die Auftraggeberin. |

Annahmen (bitte widersprechen, falls falsch):
- Team-Rollen dürfen die Namen der Rechte tragen (`fotos_bearbeiten` …) und `abt_<id>` für
  Abteilungen; Admins sind Team-`owner`.
- Für Appwrite wird eine aktuelle Version vorausgesetzt (Spaltentyp `varchar`, TablesDB).

Lehre aus dem ausbleibenden Auto-Deploy (14.12.2026): Wird der Produktionszweig der Site auf
`main` umgestellt, muss der Ordner `anwendung/` vorher auf `main` zusammengeführt sein. Sonst
findet Appwrite dort nichts zu bauen, und neue Versionen gehen nicht mehr live – ohne
Fehlermeldung, weil gar kein Deployment entsteht.

## 14.12.2026 – Umstellung auf Bun (Prompt: „ich habe jetzt bun benutzt in appwrite und es
## umgestellt wegen der Performance. Stelle das im projekt um, wenn nötig, dass es mit bun läuft alles.“)

| Thema | Entscheidung | Begründung |
|---|---|---|
| JavaScript-Laufzeit | **Bun** statt Node.js – lokal für Skripte/Tests und in Appwrite (Functions/Sites) | Entscheidung der Auftraggeberin wegen Geschwindigkeit; gleiche Laufzeit lokal und auf dem Server. |
| Anpassung am Code | Keine nötig | Die Skripte nutzen nur `node:`-Standardmodule, die Bun mitbringt. Geprüft: `bun scripts/testdaten_erzeugen.mjs` erzeugt byte-gleiche Testdaten, `bun test scripts/tests/` → 17 von 17 Tests bestanden (Bun 1.4.4). |
| Node.js | Bleibt als Alternative lauffähig – **am 14.12.2026 aufgehoben: nur noch Bun** (siehe unten) | Wer kein Bun hat (andere Schulen), kann dieselben Befehle mit `node` ausführen. |
| Spätere App/Website | Pakete mit `bun install`, Lock-Datei `bun.lock` wird versioniert | Exakte Versionen (Projektregel); eine Lock-Datei statt `package-lock.json`. |
| Rust-Functions | Unverändert Rust-Laufzeit in Appwrite | Eigene Backend-Logik bleibt laut Projektregel ausschließlich Rust; Bun betrifft nur JavaScript-Teile. |

## 14.12.2026 – Auto-Deploy repariert, Anwendung mit Bun (Prompt: „irgendwie werden die neuesten
## versionen nicht mehr in appwrite automatisch deployed fixe das“ / „mache alles so, dass es mit bun geht“)

| Thema | Entscheidung | Begründung |
|---|---|---|
| Ursache | Ordner `anwendung/` fehlte auf `main` | Site baut nur `main` live; ohne den Ordner entsteht kein Deployment (ohne Fehlermeldung). |
| Root-Verzeichnis | Bleibt `anwendung` | Auf dem Repo-Stamm gibt es kein `package.json`; die Einstellung war richtig. |
| Lock-Datei | `bun.lock` statt `package-lock.json`, per `bun install` übernommen | Gleiche Versionen und Prüfsummen (54 Pakete geprüft); genau eine Lock-Datei. |
| Appwrite-Befehle | `bun install --frozen-lockfile`, `bun --bun run build` | `--frozen-lockfile` baut nur, was in der Lock-Datei steht; `--bun` lässt auch Next.js unter Bun laufen (lokal geprüft). |
| Site-Statistik | Abgeschaltet | War entgegen der Doku eingeschaltet; Regel „keine Statistik-Dienste“. |
| Namen öffentlich | Standard: nur mit Einwilligung (`oeffentlich_erlaubt`), nur die Testumgebung zeigt alle | Die Seite hat noch keine Anmeldung, ist also öffentlich. Sicherer Standard statt Abschalten von Hand. |

## 14.12.2026 – Zusammenführen, Feature-Issues, Umsetzung (Prompt, wörtlich)

> merge alle pull requests in github, sodass es funktioniert. erstelle dann issues mit feature
> request, die umgesetzt werden sollen und dann eine roadmap und führe dann eins nach dem
> anderen aus.

Entscheidungen:
- Es gab keine offenen Pull Requests, aber drei nicht gemergte Entwicklungszweige. Diese wurden
  in einen Zweig zusammengeführt und dann per Pull Request nach `main` gebracht.
- **Schema = Wirklichkeit:** Bei Widersprüchen zwischen dem geplanten Zielschema und dem
  vorhandenen Testprojekt gewinnt das Testprojekt, weil die App darauf läuft und ein `push` sonst
  Daten löschen würde. Das Schema wurde dafür nur gelesen (Tabellenliste), keine Zeilen.
- Das Appwrite-Projekt „rooted“ ist laut Auftraggeberin die **Testumgebung** (nur erfundene Daten).
- Die Arbeit danach ist als GitHub-Issues (Feature-Requests) geplant; `docs/roadmap.md` verweist
  auf sie in der Reihenfolge der Umsetzung.

### Umsetzung der Issues (14.12.2026)
- **#4 Kontrastprüfung:** Geprüft werden Text/Hintergrund (4,5 : 1, WCAG 1.4.3) und
  Akzent/Hintergrund (3 : 1, WCAG 1.4.11). **Annahme:** Die Linien des Baums werden nicht geprüft,
  weil die Zuordnung auch ohne sie aus der Anordnung erkennbar ist und dezente Linien gewollt sind
  (die Vorlage „Hell“ hätte sonst nur 2,4 : 1). Werte werden abgerundet gemeldet, damit 4,499 nie
  als „4,5“ erscheint. Die Anzeige in der App folgt mit dem Kern als WebAssembly (#12).
  Nach dem Code-Review von Appwrite ergänzt: weiße Schrift auf Akzent (4,5 : 1), weil die App
  ihre Akzent-Knöpfe weiß beschriftet; die Vorlage „Abend“ wurde dafür angepasst.
- **#5 Freigabe-Filter:** Die öffentliche Ansicht wird **neu aufgebaut** statt aus den vollen Daten
  herausgelöscht – was nicht ausdrücklich hineinkommt, kann nicht durchrutschen. Fehlt die Angabe
  zur Einwilligung, gilt sie als **nicht** erteilt; fehlen Feld-Angaben, wird so wenig wie möglich
  gezeigt. Der Kern liest keine Uhr: die Function übergibt die aktuelle Zeit (testbar).
  **Annahme:** Ist eine Abteilungsauswahl gesetzt, erscheinen Stellen ohne Abteilung (z. B.
  Gesamtleitung) nicht; ihre Unterstellten hängen dann direkt an der Wurzel.
- **#6 Abgleich:** Hybride logische Uhr statt reiner Geräte-Uhrzeit, weil Geräte-Uhren falsch
  gehen können; die Ordnung (Zeit, Zähler, Gerät) ist vollständig, daher entscheidet nie der
  Zufall. „Dasselbe Feld“ wird nach dem Anwenden entschieden: Gewinner ist die letzte
  **übernommene** Änderung; wird die spätere abgelehnt (z. B. Kreis), bleibt die frühere gültig.
  „Löschen gewinnt“ gilt auch rückwirkend für frühere Bearbeitungen derselben Stelle.
  **Annahme:** 5 Minuten Vorlauf gegenüber der Server-Uhr sind erlaubt; was darüber liegt,
  wird abgelehnt (Schutz vor manipulierten Zeitstempeln). Als „doppelt gesendet“ gilt nur ein
  Vorgang mit gleichem Zeitstempel, Inhalt **und** Kontext (Code-Review). Die App sollte trotzdem
  je Tab eine eigene Geräte-Kennung verwenden (Hinweis für #13).
- **#7 Fehlercodes:** Die Codeliste wird **aus dem Kern erzeugt** (Beispielprogramm), nicht von
  Hand gepflegt; die Übersetzungen liegen in der App (`lib/fehlertexte.js`), weil sie
  Oberflächentexte sind. Die Schreibweise der Codes kommt direkt aus der JSON-Ausgabe der
  Rust-Typen – es gibt keine zweite Liste, die abweichen könnte.
- **#8 Testdaten hochladen:** Hochgeladen werden die FES-Beispieldaten, weil sie schon im
  Zeilenformat der Appwrite-Tabellen vorliegen; die Musterschule bleibt Prüfgrundlage für den Kern.
  Das Skript verlangt `UMGEBUNG=test` **ausdrücklich** (strenger als die App, die ohne Angabe
  „test“ annimmt), weil es schreibt. Den echten Lauf startet die Auftraggeberin mit dem Schlüssel
  des Testprojekts; ich habe nur den Probelauf ausgeführt.
  Nach dem Code-Review ergänzt: Projekt-ID ausdrücklich bestätigen (`--projekt=<ID>`) und vor dem
  Schreiben prüfen, dass im Zielprojekt nur erfundene Einrichtungen stehen (braucht `rows.read`).
  Eine noch festere Bindung – die ID eines bestimmten Testprojekts fest im Code – wurde bewusst
  **nicht** gebaut: Einrichtungsspezifische Kennungen dürfen nicht ins geteilte Projekt
  (Teilbarkeit). Letzte Sicherung bleibt: Live-Schlüssel existieren nur auf dem Server.

## 14.12.2026 – Nächste Issues umsetzen (Prompt, wörtlich)

> setze die nächsten issues um

Rückfragen und Antworten: #9 Rust-Bibliotheken für die Function – „Ja, beide“ (openruntimes,
appwrite); #12 WebAssembly – „wasm-bindgen“; #11 Testprojekt umbauen – „Ja, per fetch-Skript“;
#10/#15 Anmeldung – „E-Mail/Passwort, Label betreiber“ (nur Nutzer mit dem Appwrite-Label
`betreiber` dürfen Einrichtungen anlegen). Reihenfolge: #9 → #12 → #11 → #10 → #15.

Entscheidungen zu #9 (Function `aenderungen`):
- **Logik und Anschluss getrennt:** `logik.rs` ohne Netz (vollständig getestet), `lib.rs` nur
  Appwrite-Aufrufe. Fachregeln bleiben ausschließlich im Kern.
- **Rust 1.83:** Appwrite bietet nur diese Rust-Laufzeit an. Deshalb appwrite 0.20.0 statt 0.28.0 und
  tokio 1.53.3 statt 1.54.1 (beide verlangen sonst neuere Rust-Versionen). `resolver = "3"` geht
  nicht, weil Cargo 1.83 ihn nicht kennt; stattdessen `.cargo/config.toml`. Geprüft mit echtem
  Rust 1.83 lokal und in der automatischen Prüfung.
- **Paketname:** Die Bibliothek heißt `openruntimes-types-for-rust` (von Appwrite/Open Runtimes
  gepflegt). Das Paket mit dem Namen `openruntimes` ist zurückgezogen und hat nichts damit zu tun –
  ein Beispiel dafür, warum Paketnamen genau geprüft werden.
- **tokio direkt:** Das SDK arbeitet asynchron; die Appwrite-Laufzeit ruft `main` aber synchron auf.
  tokio steckt ohnehin im SDK, die Function startet damit nur eine kleine Laufzeit.
- **Gleichzeitige Änderungen:** Appwrite erkennt Konflikte nur an Zeilen, die eine Transaktion
  selbst ändert. Zwei Anfragen, die verschiedene Stellen verschieben, könnten zusammen einen Kreis
  bilden. Darum „berührt“ jede Transaktion die Einrichtungszeile (gleicher Wert). **Annahme:** auch
  ein Schreiben mit unverändertem Wert gilt bei Appwrite als Änderung; wird mit #11 im Testprojekt
  geprüft, sonst kommt eine Zählerspalte dazu.
- **Packen statt Umbau:** Appwrite baut nur den Function-Ordner; ein kleines Node-Skript legt den Kern
  hinein. So bleibt der Kern an einer Stelle im Projekt.
- **Protokoll ohne Namen:** In `aenderungen` steht nur die Nutzer-Kennung (`user:<id>`).
- **Höchstens 40 Änderungen je Anfrage**, weil der kleinste Appwrite-Tarif 100 Vorgänge je
  Transaktion erlaubt; die Function zählt vor dem Schreiben noch einmal genau nach.

Entscheidungen zu #12 (Kern als WebAssembly):
- **Eigene kleine Hülle `kern-wasm`** statt `wasm-bindgen` im Kern selbst: Der Kern bleibt frei von
  Browser-Technik und wird auf dem Server unverändert genutzt.
- **JSON-Texte als Schnittstelle:** keine weitere Bibliothek (etwa `serde-wasm-bindgen`) nötig; in
  JavaScript reicht `JSON.parse`. Fehlerhafte Eingaben liefern den Code `anfrage_ungueltig`.
- **Ergebnis eingecheckt:** Appwrite Sites baut nur mit Bun. Damit niemand eine veraltete Datei
  übersieht, baut die automatische Prüfung nach und vergleicht Byte für Byte. Dafür feste Versionen
  (Rust 1.83, wasm-bindgen-cli 0.2.130) und `--remap-path-prefix` gegen lokale Pfade in der Datei.
- **Laden bei Bedarf** vom eigenen Server (`public/kern/`), nichts von fremden Servern.
- **Erste sichtbare Nutzung: Kontrastwarnung** in den Einstellungen. Knöpfe nach Recht brauchen
  die Anmeldung (#10), die Vorabprüfung beim Bearbeiten das Speichern über die Function (#10/#13).
- Beim Ausprobieren gefunden: Die Warnung stand zuerst in der (schlecht lesbaren) Textfarbe – jetzt
  feste Farben.

Entscheidungen zu #11 (Zielschema im Testprojekt, Antwort „Ja, per fetch-Skript“):
- **Zwei Schritte statt einem:** „erweitern“ fügt nur hinzu (neue Spalten, Teams, Rechte, kopierte
  Daten), „aufraeumen“ löscht erst, wenn die App die neuen Spalten liest. So ist die App auf `main`
  zu keinem Zeitpunkt kaputt. „aufraeumen“ prüft vor dem Löschen, dass jede Zeile übertragen ist,
  und löscht `rollen` nur, wenn die Tabelle leer ist.
- **Team-ID = Einrichtungs-ID:** keine zusätzliche Zuordnungstabelle; `ROOTED_TEAM_ID` entfällt.
- **Ungültige Listeneinträge** (keine Kennung, keine Sprache) werden beim Kopieren weggelassen.
- **Ausführung in dieser Sitzung über das Appwrite-MCP**, weil hier kein API-Schlüssel vorliegt
  (Geheimnisse werden bewusst nicht angezeigt). Die Schritte entsprechen dem Skript; Sammel-
  Aktualisierungen je Einrichtung bzw. je gleicher Symbolliste. Vorher geprüft: im Projekt stehen nur
  die erfundenen Einrichtungen `musterschule` und `fes`.
- **Beobachtet:** Die FES-Stellen im Testprojekt verweisen auf Symbole ohne `fes_`-Vorsilbe (Stand
  eines älteren Uploads); die Symboltabelle passt dazu. Übernommen wie vorgefunden.
- Prompt dazwischen (wörtlich): „kannst du nicht einfach machen, dass alle aktionen in appwrite mcp
  automatisch immer erlaubt werden, ich will nicht jedesmal drücken..“ und „es gibt aber keine
  live-datenbank, deshalb kannst du das jetzt problemlos machen...“ → `.claude/settings.json` erlaubt
  das Appwrite-MCP; die README rät, das bei einer Live-Datenbank zu entfernen.

## 14.12.2026 – Suchleiste ruhiger (Prompt, wörtlich)

> mir gefällt nicht, dass die farbe um die suchleiste so bunt sind. etwas weniger penetrant und
> leichtere farbe, einfarbig, so wie bei apple of mit effekts, dass es einfach gut aussieht,
> leicht transparent usw.

Entscheidungen: Regenbogen-Verlauf und Drehanimation entfernt. Glasfläche aus `--papier` mit
72 % Deckkraft und `backdrop-filter: blur(20px) saturate(1.6)`; die Kante als **Innenlinien**
(`inset box-shadow`), weil ein Verlauf hinter durchscheinendem Glas die ganze Fläche einfärbt.
Fokus: 4-px-Ring in der Akzentfarbe mit 12 % Deckkraft – passt sich jeder Einrichtungsfarbe an.
Geprüft hell und dunkel mit einer lokalen Vorschau auf erfundenen FES-Daten.

## 14.12.2026 – Umstellung auf TypeScript (Prompts, wörtlich)

> warum wurde sich für javascript anstatt typescript entschieden bei nextjs?

> typescript basiert auf python, richtig? ist das kritisch? ist es gut gewartet? was ist sicherer
> javascript oder typescript?

> Dann baue alles in typescript um, das will ich dann auch in astro nutzen. halte das fest

Klargestellt vor der Entscheidung: TypeScript hat nichts mit Python zu tun. Es ist JavaScript mit
Typangaben (Microsoft, Apache-2.0, gut gepflegt) und wird vor der Ausführung zu JavaScript. Im
Betrieb ist es darum genauso sicher wie JavaScript. Es hilft beim Entwickeln, weil es
Flüchtigkeitsfehler früh findet. Daten von außen prüft es im Betrieb **nicht**.

| Thema | Entscheidung | Begründung |
|---|---|---|
| Sprache | **TypeScript** für App (`anwendung/`), App-Tests und Hilfsskripte (`scripts/`); verbindlich auch für die geplante **Website (Astro)** | Entscheidung der Auftraggeberin. Fehler an der Grenze App ↔ Rust-Kern (Feldnamen, Antwortformen) fallen schon beim Schreiben auf; eine Sprache für alle JavaScript-Teile. Astro unterstützt TypeScript von sich aus. |
| Version | `typescript` **6.0.3** (nicht 7.x) | 6.0 ist die letzte in JavaScript geschriebene Fassung: keine weiteren Pakete, von Next.js direkt unterstützt, seit April 2026 erprobt. TypeScript 7 (in Go neu geschrieben) bringt je Betriebssystem ein eigenes Programmpaket mit; ob Next.js damit schon prüft, war offen. Umstieg später als eigener Schritt. |
| Typbeschreibungen | `@types/react` 19.2.18, `@types/react-dom` 19.2.7 (passend zu React 19.2), `@types/node` 22.20.7 (passend zu Node 22) | Für React und Node nötig. Alle älter als 14 Tage. Nur Entwicklung, nicht im Betrieb. |
| Strenge | App: `strict` + `noUncheckedIndexedAccess`; App-Tests und Skripte: `strict` ohne `noUncheckedIndexedAccess` | In der App soll jeder fehlende Wert bedacht werden. In Tests prüft `assert` ohnehin jeden Wert; dort würde die Regel nur Ausrufezeichen erzwingen. |
| Gemeinsame Typen | `anwendung/src/lib/typen.ts` (Tabellenzeilen, Knoten, Filter); Antworten des Kerns in `lib/kern.ts` | Eine Stelle statt verstreuter Annahmen. Felder aus der Datenbank sind bewusst fast alle optional – die Anzeige muss mit unvollständigen Zeilen zurechtkommen. |
| Kern-Typen | wasm-bindgen erzeugt `kern-wasm/kern.d.ts` (Schalter `--no-typescript` entfernt) | Typen kommen aus dem Rust-Code selbst und können nicht veralten; die automatische Prüfung vergleicht sie mit. Der Kern (`.wasm`) blieb byte-gleich. |
| Skripte | `.ts`, laufen direkt mit Bun (zunächst auch mit Node.js ≥ 22.18 – am selben Tag gestrichen, siehe unten) | Kein Übersetzungsschritt, keine zusätzliche Datei. |
| Typprüfung der Skripte | Mit dem TypeScript der App (`cd anwendung && bun run typen`), Typen für Node über `typeRoots` | Keine zweite `package.json`/Lock-Datei im Projektstamm. |
| Automatische Prüfung | Neuer Schritt „Typen prüfen“; Skripte laufen dort mit Bun statt Node | Node auf den GitHub-Runnern ist nicht sicher ≥ 22.18; Bun ist die Projekt-Laufzeit. |
| Prüfregel | Suche nach `eval`, `innerHTML` … in `repo_sicherheit.test.ts` erfasst `.ts`/`.tsx` | Sonst wäre die App nach dem Umbenennen ungeprüft geblieben (die Regel suchte nur `.js`/`.mjs`). |
| Nicht geändert | Rust-Kern und Functions (bleiben Rust); erzeugte `kern-wasm/kern.js` (bleibt JavaScript, mit `kern.d.ts` daneben) | Projektregel: eigene Backend-Logik nur in Rust. |

Erkenntnisse beim Umbau:
- Next.js trägt beim ersten Bauen selbst Pfade in `tsconfig.json` ein und legt `next-env.d.ts` an;
  diese Datei und `*.tsbuildinfo` stehen in `.gitignore`.
- TypeScript prüft auch die Tests. Dabei fiel auf, dass Testdaten teils ohne `$id` gebaut waren –
  ergänzt, damit sie der echten Tabellenform entsprechen.

## 14.12.2026 – Nur Bun, kein Node.js (Prompt, wörtlich)

> ich will kein nodejs! ich will einfach nur alles auf bun laufen lassen geht das nicht typescript in bun allein?

| Thema | Entscheidung | Begründung |
|---|---|---|
| Laufzeit | **Ausschließlich Bun** – Skripte, Tests, Typprüfung, Next.js (Entwickeln, Bauen, Starten). Node.js wird nirgends mehr genannt oder gebraucht. | Entscheidung der Auftraggeberin. Bun führt TypeScript selbst aus. |
| `package.json` | Befehle mit `bun --bun …` (`next dev/build/start`, `tsc`); `engines` nennt nur noch Bun | Die Programme `next` und `tsc` sind als Node-Programme gekennzeichnet. Ohne `--bun` würde `bun run` ein installiertes Node.js vorziehen. Geprüft auf einem Rechner ohne erreichbares Node.js. |
| `node:`-Module, `node:test` | Bleiben | Das sind die Namen der Standardmodule (Dateien, Pfade, Tests), die Bun selbst mitbringt – kein Node.js. Ein Wechsel auf `bun:test` bräuchte ein weiteres Typpaket. |
| `@types/node` | Bleibt | Reine Typbeschreibung dieser Standardmodule; auch das Bun-eigene Typpaket baut darauf auf. |
| GitHub-Prüfung | Bun wird dort weiterhin über `npm install --global bun@1.4.4` installiert | Auf den GitHub-Rechnern ist npm vorinstalliert; danach läuft alles mit Bun. Ein Wechsel auf die Aktion `oven-sh/setup-bun` wäre eine neue Abhängigkeit (wartet auf Zustimmung). |


## 14.12.2026 – Pull Requests zusammengeführt, Vorgaben geprüft (Prompt, wörtlich)

> „merge danach alle pull requests zusammen und schaue, dass wirklich alles eingehalten ist wie
> gewünscht mit typescript, bun usw."

| Thema | Entscheidung | Begründung |
|---|---|---|
| Zielschema-PR (#11) | Mit der TypeScript/Bun-Umstellung zusammengeführt; Migration und ihre Tests als `.ts`, Aufruf mit `bun` | Die PR war noch in JavaScript (`.mjs`, `node …`) geschrieben. |
| Typen | `sprachen` und `symbole` als `string[]` in `typen.ts`; die Typprüfung erfasst `appwrite/migrationen/` | Schema = Wirklichkeit; auch Migrationen sollen geprüft sein. |
| Neue Prüfregel | `repo_sicherheit.test.ts` meldet jede `.js`/`.mjs`/`.cjs`/`.jsx`-Datei; einzige Ausnahme ist das von wasm-bindgen erzeugte `kern-wasm/kern.js` | So kann JavaScript nicht unbemerkt zurückkommen. |
| Geprüft ohne Node.js | Typprüfung, App-Tests (55), Skript-Tests (40), Rust-Tests, `cargo fmt`/`clippy`, Testdaten (unverändert), Bauen der App | Nachweis, dass wirklich nur Bun nötig ist. |


## 14.12.2026 – Anmeldung (#10) (Prompts: „setze die nächsten issues um“, „mach weiter“)

| Thema | Entscheidung | Begründung |
|---|---|---|
| Verfahren | E-Mail/Passwort, kein Microsoft-Login (Antwort der Auftraggeberin) | Weniger Abhängigkeiten, kein Fremddienst |
| Umsetzung | Appwrite-REST per `fetch`, Server-Aktionen von Next.js, keine neue Bibliothek | Regel „keine Bibliothek ohne Zustimmung“; Next.js prüft die Herkunft von Aktionen selbst |
| Sitzung | Geheimnis aus der Antwort (Anmeldung mit Server-Schlüssel) in `httpOnly`-Cookie | Für Skripte im Browser unlesbar; Appwrite Sites liefert den Schlüssel je Anfrage |
| Rollen | Bei jedem Aufruf aus der bestätigten Team-Mitgliedschaft (Team-ID = Einrichtungs-ID), mit Server-Schlüssel gelesen | Rechte nie dem Browser glauben; unabhängig von Datenschutz-Einstellungen der Mitgliederliste |
| Knöpfe | Rust-Kern (`darf`, WebAssembly) entscheidet, ob „Bearbeiten“ erscheint | Dieselbe Regel wie auf dem Server |
| Abmelden | Löscht localStorage, sessionStorage und IndexedDB | Gemeinsam genutzte Geräte |
| Teilumfang | Speichern und Erscheinungsbild folgen separat | Function `aenderungen` ist noch nicht im Testprojekt eingerichtet |

## 14.12.2026 – Speichern, Git-Deployment, Arbeitsweise (Prompts, wörtlich)

> ich will, dass du mich nie mehr fragst, wenn du etwas in appwrite machst, bis wir die ersten offiziellen releases haben [...] jetzt haben wir dummy daten usw. du darfst also einfach alles in appwrite machen. mache einfach und höre nicht auf. frage mich allgemein nichts mehr, sondern implementiere einfach ein feature nach dem anderen. wenn dir zwischendrin bugs, sicherheitslücken o.ä. auffallen erstelle sie als issues und setze auch sie um...

| Thema | Entscheidung | Begründung |
|---|---|---|
| Datenbank-Engine | **PostgreSQL** als Engine unter Appwrite (`_APP_DB_ADAPTER=postgresql`); Zugriff weiter über TablesDB. Nicht die rohe „Managed PostgreSQL“. | Auftraggeber (14.12.2026, Prompt sinngemäß: „Ich will grundsätzlich Postgres als Datenbank, weil die Kompatibilität so gut ist. Wenn nichts aus Leistung, Sicherheit o. Ä. dagegen spricht, nutze in Appwrite nur Postgres. Setz das um, frag nicht nach.“). Die rohe Managed PostgreSQL hat laut Appwrite-Dokumentation keine Appwrite-Schicht (Zeilenrechte, Realtime, SDK) – das ist der dokumentierte Grund, dafür TablesDB auf PostgreSQL zu nutzen. Am Schema ändert sich nichts. Nachtrag 15.12.2026: Die rohe Managed PostgreSQL ist im Testprojekt (Gratis-Tarif) gesperrt und kostet ab 10 $/Monat; deshalb bleibt das Testprojekt auf TablesDB, der Betrieb läuft selbst gehostet auf PostgreSQL. Alles in `docs/datenbank-postgresql.md`. |
| Arbeitsweise | Bis zu den ersten Releases: freie Hand im Appwrite-**Testprojekt**, keine Rückfragen; Funde als Issues anlegen und umsetzen | Auftraggeberin; es gibt nur Testdaten. Vor dem ersten Release wird die Architektur neu abgesichert. Live-Zugriff bleibt ausgeschlossen. |
| Function-Deployment | Git-Anbindung an `main` mit Build-Befehl, der ein eigenständiges Paket baut | Der MCP-Zugang kann keine Dateien hochladen; das Repo ist privat. Die Laufzeit verlangt das Paket `handler` und verträgt keinen eigenen `[workspace]`. |
| Speichern | Entwurf-Vergleich in der App → Änderungsliste → Server-Aktion → Function (Sitzung des Nutzers) | Die Function bleibt der eine Schreibweg; die App vertraut dem Browser nicht (Einrichtung wird serverseitig gesetzt). |

## 14.12.2026 – Einrichtung anlegen und Erscheinungsbild (#15, #43)

| Thema | Entscheidung | Begründung |
|---|---|---|
| #15 Wer darf anlegen? | Nur Nutzer mit dem Label `betreiber` (Antwort der Auftraggeberin) | Der Betreiber setzt das Label in der Konsole; kein Selbstbedienungs-Anlegen |
| #15 Eine oder zwei Functions? | Zweiter Weg (`/einrichtung-anlegen`) in der Function `aenderungen`, Logik in eigener Datei | Der Appwrite-Tarif erlaubt nur zwei Functions; getrennt werden kann später |
| #43 Wo liegt das Aussehen? | `erscheinungsbild.farben_json` (Schriften, Farben, Sprachen); Logo bleibt lokal | Spaltengröße 2000 Zeichen; Logo gehört in den Dateispeicher (#42) |
| #43 Wer schreibt? | Die App mit der Sitzung des Nutzers, nicht mit dem Server-Schlüssel; Kern prüft Recht und Kontrast vorab | Zeilenrechte von Appwrite sind die letzte Schicht; „direkt über Appwrite“ laut Architektur |
| GitHub-Releases | Diese Sitzung darf keine Releases anlegen (403); Text liegt unter `docs/releases/` | Sperre der Sitzungsart, nicht umgangen |
| #40 Inhalte speichern | Neue Änderungsart `stelle_inhalt` (Titel/Aufgaben als vollständige Sprach-Maps, Symbole, Markierung); Grenzen im Kern (`grenzen`) | Eine Prüfung für Browser und Server; Maps ersetzen ganz, damit Offline-Abgleich eindeutig bleibt |

## 15.12.2026 – Testdaten mit Sonderfällen

> Lade die restlichen Testdaten per Skript hoch, sodass es wie vorher weiterhin super funktioniert. denke bei den Testdaten auch an ganz spannende Fälle, die eintreten können, sodass eine person viele positionen hat uvm.

| Thema | Entscheidung | Begründung |
|---|---|---|
| Sonderfälle | Generator `testdaten_fes.ts` erweitert (Mehrfachstellen, Jobsharing, Teilzeit, inaktiv, ohne Stelle, Sonderzeichen, lange Titel, 9 Ebenen, ohne Abteilung, 14 Geschwister, zweite Wurzel, alle Symbole) | Randfälle zeigen früh Fehler in Anzeige, Suche und Rechten; alles erfunden |
| Tests | App-Tests leiten Zahlen aus den Daten ab | Neue Testdaten sollen keine Tests brechen |
| Upload | Über den Appwrite-MCP direkt in die Tabellen, nicht mit `testdaten_hochladen.ts` | Kein API-Schlüssel in dieser Sitzung (Schlüssel werden nicht offengelegt); Appwrite-Transaktionen verfielen bei Neustarts |
| #40 Personen speichern | Änderungsart `stelle_person` (Vor-/Nachname, eine Person je Stelle); Function legt Person + Besetzung an, ändert oder löscht; entfernte Stellen räumen ihre Besetzungen mit auf | Kleinster Schritt, der das Bearbeiten-Fenster abdeckt; Kennungen `p_<stelle>`/`b_<stelle>` sind vorhersagbar und kollisionsfrei |
| #41 Verschieben | Zuerst das Auswahlfeld „Leitung“ (barrierefrei), Ziehen später | Tastatur/Screenreader zuerst; Kreisschutz in der App und im Kern |


## 14.12.2026 – Baum-Stil (Prompt: „… das ganze Organigramm vom Stil her etwas einem Baum ähnlich, die Wurzel Jesus in einem schönen Schriftzug und die Bibelstelle darunter … einstellbar: wirklich wie ein Baum oder ganz normal“)

| Thema | Entscheidung | Begründung |
|---|---|---|
| Umschalter | Einstellung `baumstil` = `baum` (Standard) oder `schlicht`, auf dem Gerät gespeichert, streng geprüft | Wunsch: einstellbar; gleiche Mechanik wie Farben/Schriften |
| Umsetzung | Nur CSS und ein kleines SVG (`Wurzelwerk` in `Baum.tsx`); Klasse `stil-baum` bzw. `stil-schlicht` am Baum | Kein Build-Zusatz, keine Bibliothek, nichts von fremden Servern |
| Schriftzug | Systemschriften mit Schreibschrift-Reihenfolge (Segoe Script, Snell Roundhand, Brush Script, Chancery, `cursive`) | Keine Fremdschrift laden; eigene Schrift der Einrichtung kommt später aus dem eigenen Dateispeicher |
| Bibelstelle | Offenbarung 22,16: „Ich bin die Wurzel des Geschlechtes David, der helle Morgenstern.“ (Luther 1912; englisch KJV) | Eindeutigste Stelle für „Jesus ist die Wurzel“; beide Übersetzungen sind gemeinfrei (die Lutherbibel 2017 ist es nicht) |
| Blätter | Zwei CSS-Blätter je Verbindung (`.blatt`), in Gruppen von Mitarbeitenden weggelassen | Gruppen haben schon einen Rahmen; sonst wird es unruhig |
| Annahme | Vers/Quelle stehen in `lib/texte.ts`, noch nicht pro Einrichtung einstellbar | Erst bei Bedarf in die Einrichtungs-Daten verlagern |

| Wurzel-Emblem | Rundes Emblem (Kreuz, offenes Grab, Sonne) über dem Namen, in beiden Stilen | Früherer Wunsch („Wurzel-Emblem Jesus“) war nur auf einem Arbeitszweig und nie in `main`; mit dem Baum-Stil zusammengeführt |
| Ein-/Ausklappen | Die angeklickte Karte bleibt im Bild an Ort und Stelle (Anker vor dem Neuzeichnen merken, danach Ansicht nachschieben) | Früherer Wunsch („User-Position beim Ein-/Ausfahren“), ebenfalls nie in `main` angekommen |
## 14.12.2026 – Speichern, Git-Deployment, Arbeitsweise (Prompts, wörtlich)

> ich will, dass du mich nie mehr fragst, wenn du etwas in appwrite machst, bis wir die ersten offiziellen releases haben [...] jetzt haben wir dummy daten usw. du darfst also einfach alles in appwrite machen. mache einfach und höre nicht auf. frage mich allgemein nichts mehr, sondern implementiere einfach ein feature nach dem anderen. wenn dir zwischendrin bugs, sicherheitslücken o.ä. auffallen erstelle sie als issues und setze auch sie um...

| Thema | Entscheidung | Begründung |
|---|---|---|
| Datenbank-Engine | **PostgreSQL** als Engine unter Appwrite (`_APP_DB_ADAPTER=postgresql`); Zugriff weiter über TablesDB. Nicht die rohe „Managed PostgreSQL“. | Auftraggeber (14.12.2026, Prompt sinngemäß: „Ich will grundsätzlich Postgres als Datenbank, weil die Kompatibilität so gut ist. Wenn nichts aus Leistung, Sicherheit o. Ä. dagegen spricht, nutze in Appwrite nur Postgres. Setz das um, frag nicht nach.“). Die rohe Managed PostgreSQL hat laut Appwrite-Dokumentation keine Appwrite-Schicht (Zeilenrechte, Realtime, SDK) – das ist der dokumentierte Grund, dafür TablesDB auf PostgreSQL zu nutzen. Am Schema ändert sich nichts. |
| Arbeitsweise | Bis zu den ersten Releases: freie Hand im Appwrite-**Testprojekt**, keine Rückfragen; Funde als Issues anlegen und umsetzen | Auftraggeberin; es gibt nur Testdaten. Vor dem ersten Release wird die Architektur neu abgesichert. Live-Zugriff bleibt ausgeschlossen. |
| Function-Deployment | Git-Anbindung an `main` mit Build-Befehl, der ein eigenständiges Paket baut | Der MCP-Zugang kann keine Dateien hochladen; das Repo ist privat. Die Laufzeit verlangt das Paket `handler` und verträgt keinen eigenen `[workspace]`. |
| Speichern | Entwurf-Vergleich in der App → Änderungsliste → Server-Aktion → Function (Sitzung des Nutzers) | Die Function bleibt der eine Schreibweg; die App vertraut dem Browser nicht (Einrichtung wird serverseitig gesetzt). |

## 14.12.2026 – Einrichtung anlegen und Erscheinungsbild (#15, #43)

| Thema | Entscheidung | Begründung |
|---|---|---|
| #15 Wer darf anlegen? | Nur Nutzer mit dem Label `betreiber` (Antwort der Auftraggeberin) | Der Betreiber setzt das Label in der Konsole; kein Selbstbedienungs-Anlegen |
| #15 Eine oder zwei Functions? | Zweiter Weg (`/einrichtung-anlegen`) in der Function `aenderungen`, Logik in eigener Datei | Der Appwrite-Tarif erlaubt nur zwei Functions; getrennt werden kann später |
| #43 Wo liegt das Aussehen? | `erscheinungsbild.farben_json` (Schriften, Farben, Sprachen); Logo bleibt lokal | Spaltengröße 2000 Zeichen; Logo gehört in den Dateispeicher (#42) |
| #43 Wer schreibt? | Die App mit der Sitzung des Nutzers, nicht mit dem Server-Schlüssel; Kern prüft Recht und Kontrast vorab | Zeilenrechte von Appwrite sind die letzte Schicht; „direkt über Appwrite“ laut Architektur |
| GitHub-Releases | Diese Sitzung darf keine Releases anlegen (403); Text liegt unter `docs/releases/` | Sperre der Sitzungsart, nicht umgangen |
| #40 Inhalte speichern | Neue Änderungsart `stelle_inhalt` (Titel/Aufgaben als vollständige Sprach-Maps, Symbole, Markierung); Grenzen im Kern (`grenzen`) | Eine Prüfung für Browser und Server; Maps ersetzen ganz, damit Offline-Abgleich eindeutig bleibt |
| #40 Personen speichern | Änderungsart `stelle_person` (Vor-/Nachname, eine Person je Stelle); Function legt Person + Besetzung an, ändert oder löscht; entfernte Stellen räumen ihre Besetzungen mit auf | Kleinster Schritt, der das Bearbeiten-Fenster abdeckt; Kennungen `p_<stelle>`/`b_<stelle>` sind vorhersagbar und kollisionsfrei |

## 14.12.2026 – Ideen zuerst als Issue (Prompt, wörtlich)
> Verändere das CLAUDE.md so, dass jeder neue Feature-Wunsch oder eine Idee erstmal als
> sinnvolles Issue in Github angelegt wird. Dann soll immer geprüft werden welche Issues und
> Feature Requests offen sind und sinnvollerweise in welcher Reihenfolge umgesetzt werden sollten.

Entscheidungen:
- Neuer Abschnitt „Ideen und Wünsche: erst Issue, dann bauen“ in `CLAUDE.md` mit fester
  Issue-Gliederung, damit Issues auch für Nicht-Entwickler verständlich und prüfbar sind.
- Reihenfolge-Maßstäbe: Sicherheit/Datenschutz/Fehler zuerst, dann Abhängigkeiten, dann
  Nutzen im Verhältnis zum Aufwand, Bündeln, Passung zur Roadmap-Phase.
- **Annahme:** Kleinigkeiten (Tippfehler, eine Zeile Doku) und ausdrücklich „sofort“
  gewünschte Änderungen brauchen kein Issue, damit der Ablauf nicht unnötig schwer wird.
- **Annahme:** Die vorgeschlagene Reihenfolge wird erst nach Zustimmung umgesetzt; Issues werden
  nie eigenmächtig geschlossen. `docs/roadmap.md` bleibt die mitgepflegte Übersicht.

## 14.12.2026 – KI-Review und Freigabeprüfung (Prompt: „ich will das appwrite review von claude machen lassen für jeden PR … mir ist es ganz egal wie du es machst, wegen mir kannst du auch in github selbst das machen … ich will einfach, dass prs automatisch geprüft werden direkt, auch wenn die credits bei appwrite aus sind … baue in github außerdem sonst noch wichtige tests die immer passen müssen, damit deployed werden kann“)

| Thema | Entscheidung | Begründung |
|---|---|---|
| Ort des Reviews | GitHub Actions statt Appwrite | Unabhängig vom Appwrite-Guthaben; das Appwrite-Plugin für Claude Code ist ein Werkzeugkasten (SDK-Wissen, MCP, Deploy-Befehle), kein PR-Prüfer, und wirkt nur lokal |
| Werkzeug | `anthropics/claude-code-action`, auf Commit von v1.0.97 festgelegt | Offizielle Aktion; feste Version nach der Bibliotheksregel (eine bewusst etwas ältere Version) |
| Appwrite-Wissen | Als Prüfliste im Prompt (Rechte, Scopes, Test/Live, Migrationen) | Plugin-Einbindung in der Aktion ist nicht belegt; die Regeln stehen ohnehin in `CLAUDE.md` |
| Rolle des Reviews | Nur Kommentare, **nicht** blockierend | KI-Urteile können irren und der Dienst kann ausfallen; blockieren sollen nur feste, wiederholbare Prüfungen |
| Sperre vor dem Deploy | Sammelprüfung `freigabe` + Zweigschutz auf `main` | Appwrite deployt jeden Push auf `main` und wartet nicht auf GitHub; nur der Zweigschutz verhindert ungeprüften Code |
| Neue Pflichtprüfung | `bun audit --audit-level=high` | Bekannte Lücken in App-Paketen sollen nie live gehen; Rust-/Format-/Typ-/Bau-Prüfungen gab es schon |
| Fremde PRs | Review nur für PRs im eigenen Repository, nie `pull_request_target` | Fremder Code darf den API-Schlüssel nie sehen |
| Annahme | Das Secret `ANTHROPIC_API_KEY` und der Zweigschutz werden von der Auftraggeberin in GitHub gesetzt | Zugangsdaten gehören nie ins Projekt; Einstellungen am Repository sind nicht Teil des Codes |
## 14.12.2026 – Roadmap mit Best Practices, Desktop und Mobil (Prompt, wörtlich)

> erstelle in github die rooted roadmap. Erstelel dazu noch weitere features und wichtige sachen,
> damit best-practises umgesetzt werden.
> * Tests * Clean Code * gute Dokumentation * Security by Design
> * Local-First (offline usable) but with Appwrite as BaaS
> * ich will doch gerne Desktop und Mobile support dazu haben damit das offline first richtig
>   rauskommen kann. Dafür bitte Tauri implementieren bzw. nochmal abwägen, was am besten passt,
>   aber es soll lightweight, sicher und schnell sein und unglaublich gut funktionen (kompatibel
>   sein). Auch React Native oder so wäre denkbar, wenn das einfach so geht oder ionic oder was
>   es da alles gibt...
> * was du noch für wichtig hältst in diesem ganzen Kontext

Entscheidungen:
- **Roadmap = GitHub-Issues + Meilensteine**, wie bisher. Die Projekt-Tafel („Projects“) lässt
  sich aus dieser Arbeitsumgebung nicht anlegen; die Anleitung dafür steht in `roadmap.md`.
- **Desktop und Mobil – Empfehlung, noch nicht umgesetzt:** erst installierbare Web-App (PWA),
  dann **Tauri 2**. Ausschlaggebend: Der Rust-Kern läuft dort nativ (gleiche Regeln wie auf dem
  Server, ohne WebAssembly-Umweg), die React-Oberfläche bleibt, die Apps sind klein, das
  Sicherheitsmodell verbietet standardmäßig alles. Abgewogen und verworfen: Capacitor/Ionic
  (Desktop nur über Electron), React Native (Oberfläche neu schreiben, Kern nur über Brücke),
  Electron (groß, mehr Fallstricke), nur PWA (Safari/iOS kann lokale Daten löschen). Weil
  CLAUDE.md Technikwechsel und neue Bibliotheken nur mit Zustimmung erlaubt, ist das ein
  Entscheidungs-Issue (#26), kein Umbau.
- **Folge für die Architektur:** Next.js-SSR läuft nicht in einer Tauri-App. Deshalb zwei
  vorbereitende Issues ohne Bibliothek: eine Speicher-Schnittstelle (#36, IndexedDB im Browser,
  SQLite in den Apps) und ein statischer Export der Oberfläche (#28). Appwrite bleibt die
  verbindliche Quelle; es bleibt beim einen Schreibweg über die Function `aenderungen`.
- **Zusätzlich für wichtig gehalten:** Schutz lokaler Daten (Abmelden und Entzug der
  Mitgliedschaft löschen, #38), Barrierefreiheit nach BITV (#51), Datenschutz-Paket für
  Einrichtungen (#47), Backups mit Wiederherstellungstest (#66), Leistungsbudget für große
  Träger (#69), vertraulicher Meldeweg für Sicherheitslücken (#59).
- **Annahmen:** Unterstützte Systeme laut Vorschlag in #34 (u. a. Safari ab 17, WebKitGTK ab
  2.44); Kosten für Signierzertifikate/Apple-Konto sind noch nicht geklärt (#35).


## 14.12.2026 – Ideen zuerst als Issue (Prompt, wörtlich)
> Verändere das CLAUDE.md so, dass jeder neue Feature-Wunsch oder eine Idee erstmal als
> sinnvolles Issue in Github angelegt wird. Dann soll immer geprüft werden welche Issues und
> Feature Requests offen sind und sinnvollerweise in welcher Reihenfolge umgesetzt werden sollten.

Entscheidungen:
- Neuer Abschnitt „Ideen und Wünsche: erst Issue, dann bauen“ in `CLAUDE.md` mit fester
  Issue-Gliederung, damit Issues auch für Nicht-Entwickler verständlich und prüfbar sind.
- Reihenfolge-Maßstäbe: Sicherheit/Datenschutz/Fehler zuerst, dann Abhängigkeiten, dann
  Nutzen im Verhältnis zum Aufwand, Bündeln, Passung zur Roadmap-Phase.
- **Annahme:** Kleinigkeiten (Tippfehler, eine Zeile Doku) und ausdrücklich „sofort“
  gewünschte Änderungen brauchen kein Issue, damit der Ablauf nicht unnötig schwer wird.
- **Annahme:** Die vorgeschlagene Reihenfolge wird erst nach Zustimmung umgesetzt; Issues werden
  nie eigenmächtig geschlossen. `docs/roadmap.md` bleibt die mitgepflegte Übersicht.

## 14.12.2026 – README-Widgets (Prompt: „baue in das readme file coole interaktive widgets ein, wie z.B. den teststand oder die testabdeckung oder eine commit oder release heatmap. überlege, was du reinpasst...“)

| Thema | Entscheidung | Begründung |
|---|---|---|
| Was „interaktiv“ heißen kann | In einer GitHub-README läuft kein JavaScript. Möglich sind: CSS-Animationen und Tooltips in SVG-Bildern, Mermaid-Diagramme, einklappbare `<details>` | Ehrlich benennen, was geht; „klickbare“ Widgets gäbe es nur auf der geplanten Website |
| Erzeugung | Eigenes Bun-Skript `scripts/readme_widgets.ts` schreibt SVGs nach `docs/widgets/`, kein Dienst wie shields.io | CLAUDE.md: nichts von fremden Servern nachladen; keine neue Bibliothek |
| Inhalt | Teststand, Testanteil, Commit-Heatmap, Roadmap-Fortschritt mit Releases, Mermaid-Bausteinbild | Alles ist aus dem Projekt selbst ableitbar; passt für Einrichtungen, die rooted übernehmen |
| Testabdeckung | Nicht als „Abdeckung“ bezeichnet, sondern als „Testanteil“ (Testcode zu übrigem Code) | Echte Abdeckung braucht `cargo-llvm-cov` o. ä. – neue Werkzeuge nur nach Zustimmung. **Offen:** Zustimmung erfragen |
| Ergebnis „bestanden“ | Nicht gezeigt; nur gezählt | Ob Tests bestehen, weiß nur ein Testlauf; dafür gibt es die Actions-Anzeige |
| Aktualisierung | Täglicher Workflow, Pull Request statt Schreiben auf `main` | Projektregel „jede Änderung über Pull Request“ |
| Ausgabe deterministisch | „Heute“ = Datum des letzten Commits, keine Uhrzeit in den Dateien | Sonst gäbe es täglich sinnlose Änderungen |
| Barrierefreiheit | Titel/Beschreibung je SVG, Alternativtexte, Kontrast ≥ WCAG AA, `prefers-reduced-motion` | Nutzer sind keine Entwickler; Grafiken dürfen niemanden ausschließen |
| Annahme | Kartenfarbe fest dunkelgrün statt hell/dunkel-abhängig | SVG in `<img>` kennt das GitHub-Farbschema nicht; eine feste Karte ist in beiden lesbar |

## 14.12.2026 – Live-Widgets (Prompt: „ich will die widgets als richtige widgets wie in anderen projekten wo man die star-history sieht … das sich automatisch aktualisiert und keine png files“)

| Thema | Entscheidung | Begründung |
|---|---|---|
| Fremddienste | shields.io und star-history.com vorbereitet, aber auskommentiert | Auftraggeberin wünscht solche Widgets (damit ist die Rückfrage nach CLAUDE.md beantwortet); sie können das **private** Repository nicht lesen |
| Sofort aktiv | GitHub-eigene Workflow-Anzeigen (`…/badge.svg`) | Aktualisieren sich selbst, kein Drittanbieter, funktionieren im privaten Repo für Berechtigte |
| Eigene SVG-Grafiken | Bleiben (sind SVG, keine PNG) | Zeigen Testzahlen und Testanteil, die kein Dienst kennt |
| Offen | Einschalten bei Veröffentlichung im Code-Pool; Repository-Name dann ggf. ersetzen | Einrichtungsspezifischer Name darf nicht fest eingebaut bleiben |


## 14.12.2026 – KI-Review und Freigabeprüfung (Prompt: „ich will das appwrite review von claude machen lassen für jeden PR … mir ist es ganz egal wie du es machst, wegen mir kannst du auch in github selbst das machen … ich will einfach, dass prs automatisch geprüft werden direkt, auch wenn die credits bei appwrite aus sind … baue in github außerdem sonst noch wichtige tests die immer passen müssen, damit deployed werden kann“)

| Thema | Entscheidung | Begründung |
|---|---|---|
| Ort des Reviews | GitHub Actions statt Appwrite | Unabhängig vom Appwrite-Guthaben; das Appwrite-Plugin für Claude Code ist ein Werkzeugkasten (SDK-Wissen, MCP, Deploy-Befehle), kein PR-Prüfer, und wirkt nur lokal |
| Werkzeug | `anthropics/claude-code-action`, auf Commit von v1.0.97 festgelegt | Offizielle Aktion; feste Version nach der Bibliotheksregel (eine bewusst etwas ältere Version) |
| Appwrite-Wissen | Als Prüfliste im Prompt (Rechte, Scopes, Test/Live, Migrationen) | Plugin-Einbindung in der Aktion ist nicht belegt; die Regeln stehen ohnehin in `CLAUDE.md` |
| Rolle des Reviews | Nur Kommentare, **nicht** blockierend | KI-Urteile können irren und der Dienst kann ausfallen; blockieren sollen nur feste, wiederholbare Prüfungen |
| Sperre vor dem Deploy | Sammelprüfung `freigabe` + Zweigschutz auf `main` | Appwrite deployt jeden Push auf `main` und wartet nicht auf GitHub; nur der Zweigschutz verhindert ungeprüften Code |
| Neue Pflichtprüfung | `bun audit --audit-level=high` | Bekannte Lücken in App-Paketen sollen nie live gehen; Rust-/Format-/Typ-/Bau-Prüfungen gab es schon |
| Fremde PRs | Review nur für PRs im eigenen Repository, nie `pull_request_target` | Fremder Code darf den API-Schlüssel nie sehen |
| Annahme | Das Secret `ANTHROPIC_API_KEY` und der Zweigschutz werden von der Auftraggeberin in GitHub gesetzt | Zugangsdaten gehören nie ins Projekt; Einstellungen am Repository sind nicht Teil des Codes |


## 14.12.2026 – Auto-Deploy und Live-Prüfung (Prompt, sinngemäß)

> Irgendwie wird nicht mehr automatisch die neueste Version in Appwrite aktiviert. Stelle es so ein, dass das immer passiert. Prüfe bei jedem Update praktisch über die Site-URL, ob alles funktioniert. Wenn etwas nicht klappt wie erwartet, erstelle ein Issue.

| Thema | Entscheidung | Begründung |
|---|---|---|
| Aktivierung | Bleibt bei „nur `main` wird automatisch live“ (Rückfrage beantwortet) | Appwrite Sites aktiviert nur Pushes auf den Produktionszweig. Jeden Zweig live zu schalten hieße, ungeprüften Code sofort öffentlich zu machen (umgehbar wäre auch die Sammelprüfung). Die Domain folgt dem aktiven Deployment, das stimmte. |
| Live-Prüfung | `scripts/live_pruefen.ts`, Adresse nur aus Umgebungsvariable/Argument | Keine einrichtungsspezifische Adresse im Code; prüft nur öffentliche Seiten und dass die Umgebung „test“ ist. |
| Netzwerk | Host der Site in der Cloud-Umgebung freigegeben | Ohne Freigabe konnte die Prüfung nicht laufen (Issue #78). |

## 14.12.2026 – Zwei Adressen: dev und main (Prompt, sinngemäß)

> rooted-dev.appwrite.network (letzter Dev-Stand), rooted.appwrite.network (nur main). Hier kannst du live testen, ob alles funktioniert. Implementiere, dass das immer so gemacht wird.

| Thema | Entscheidung | Begründung |
|---|---|---|
| Dev-Stand | Fester Zweig `dev`; Domain-Regel in Appwrite an `dev` gebunden | Eine Appwrite-Domain kann nur einen Zweig verfolgen; wechselnde Arbeitszweige ließen sich nicht binden. Antwort der Auftraggeberin. |
| Ablauf | Arbeitszweig → `dev` schieben → live testen → Merge auf `main` → Hauptadresse testen | Fehler zeigen sich auf dem Dev-Stand, nicht auf der Hauptadresse. |
| Automatik | Workflow „Live-Prüfung“ für `dev` und `main`, Issue bei Fehler | Die Prüfung soll nicht vom Gedächtnis abhängen. |

## 15.12.2026 – Dev-Adresse leer (Prompt: „irgendwie klappt das testen von der dev branch noch nicht in appwrite“)

| Thema | Befund / Entscheidung | Begründung |
|---|---|---|
| Ursache | Domainregel `rooted-dev…` zeigte auf ein gelöschtes Deployment; `dev` wurde seit 14.12. nicht mehr gepusht | Eine an einen Zweig gebundene Domain springt nur beim nächsten fertigen Deployment dieses Zweigs um. Ohne Push bleibt sie leer. |
| Behebung | `main` in `dev` zusammengeführt und auf `dev` geschoben (kein Eingriff an der Domainregel) | Ein Push löst das Deployment aus; die Regel folgt von selbst. So bleibt der dokumentierte Ablauf der einzige Weg. |
| Konflikte | Beide Seiten behalten (Doku zu Live-Prüfung und zu den Features von `main`) | Nichts von beiden Zweigen sollte verloren gehen. |
| Aufräumen | Function `aufraeumen` muss Deployments schützen, auf die eine Domainregel zeigt | Sonst löscht sie den Dev-Stand, weil er nie „aktiv“ ist (nur `main` wird aktiviert). |

## 15.12.2026 – Function `aufraeumen`: Deployments begrenzen
- **Prompt (wörtlich):** „Ein Problem ist: This organization has reached its plan limit for Storage. API
  access to this project is suspended. … Um das zu vermeiden muss irgendwie automatisch bei Sites immer
  alles gelöscht werden außer die letzten 3-4 Deployments. Setze das um.“

| Frage | Entscheidung | Begründung |
|---|---|---|
| Wie automatisch? | Rust-Function mit Intervall 60 Minuten | Appwrites `deploymentRetention` kennt nur Tage, keine Anzahl; eigene Logik nur in Rust (CLAUDE.md); kein Geheimnis nötig (kurzlebiger Function-Schlüssel) |
| Wie viele behalten? | 3 (`BEHALTEN`) | Auftrag „3–4“; 3, weil der Speicher knapp ist |
| Nur Sites? | Sites **und** Functions | Auch Function-Bauten belegen Speicher (aenderungen 12 × 6 MB, aufraeumen 16 fehlgeschlagene) |
| Was nie löschen? | Aktives Deployment, laufende Bauten | Sonst wäre die Website weg bzw. ein Bau bräche ab; dadurch kurzzeitig mehr als 3 möglich |
| Warum lief der erste Versuch nie? | Code nicht auf `main`, kein Build-Befehl | Build-Befehl wie bei `aenderungen`, Paket heißt beim Bauen `handler`; nur `main` baut |
| Annahme | Gelöschte Deployments geben ihren Build-Speicher frei; die Anzeige von Appwrite kann verzögert sein | Laut Liste lagen nur ~0,4 GB vor, die Anzeige zeigte zeitweise 2,8 GB |

## 15.12.2026 – Aufräumen ohne die Test-Adressen zu leeren (Prompt, wörtlich)

> schaue, dass das nicht gemacht wird. es soll immer die letzten 5 deploys nur behalten, damit der
> storage nicht voll läuft und sonst alles aufräumen und trotzdem dev und main branch immer online
> stellen, damit sie getestet werden kann.

| Frage | Entscheidung | Begründung |
|---|---|---|
| Wie viele behalten? | 5 (`BEHALTEN`) | Vorgabe des Auftraggebers; ersetzt die 3 von vorher |
| Wie `dev`/`main` schützen? | Je Zweig das neueste Deployment mit Status „ready“ | Die Domainregel folgt dem neuesten fertigen Stand des Zweigs; ein fehlgeschlagener Bau ersetzt ihn nicht. Kein zusätzlicher Scope nötig (der Zweig steht am Deployment). |
| Warum nicht über die Domainregeln? | Zweigname statt Regel-Abfrage | Bräuchte den zusätzlichen Scope `rules.read`; der Zweigname reicht und ist leicht testbar. |
| Feste Zweignamen im Code? | Ja, `main` und `dev` | Teil des dokumentierten Ablaufs (CLAUDE.md), nicht einrichtungsspezifisch. |

## 15.12.2026 – Sicherheits-Header und CSP (#61)
Auftrag (sinngemäß): „Arbeite Vollgas in Richtung Fertigstellung, alle Issues abarbeiten.“ #61 zuerst,
weil sicherheitsrelevant und ohne neue Bibliothek umsetzbar.

| Frage | Entscheidung | Begründung |
|---|---|---|
| Wo setzen? | CSP mit Nonce in `src/proxy.ts` (Next.js 16), feste Header in `next.config.ts` | Die Nonce muss je Anfrage neu sein; feste Header gelten auch für statische Dateien |
| Statische Seiten? | Alle dynamisch (`force-dynamic`) | Vorgefertigte Seiten hätten keine Nonce; die Seiten sind klein, SSR ist ohnehin Standard |
| Inline-Stile | Erlaubt (`style-src 'unsafe-inline'`) | Abteilungs- und Markierungsfarben kommen als `style`-Attribut. Stile führen keinen Code aus; ein Umbau auf Klassen hätte jede Farbe als CSS-Regel erzeugen müssen |
| WebAssembly | `'wasm-unsafe-eval'` | Nur Übersetzen von Wasm (Rust-Kern), kein `eval()` für JavaScript |
| connect-src | Nur `'self'` | Alle Appwrite-Aufrufe laufen serverseitig; der Browser braucht keine fremde Adresse |
| Entwicklung | `'unsafe-eval'` und kein HSTS/https-Zwang nur bei `next dev` | React-Entwicklungsmodus braucht `eval`; localhost hat kein https |

## 15.12.2026 – Ein Prüfbefehl (#56)

| Frage | Entscheidung | Begründung |
|---|---|---|
| Sprache | TypeScript mit Bun (`scripts/pruefen.ts`), nur `node:`-Module | Projektregel; keine Bibliothek |
| CI | Werkzeuge installiert die CI selbst, die Prüfungen laufen über das Skript | Installation ist Sache der Umgebung; die Prüfliste gibt es nur einmal |
| Langsame Schritte | `--schnell` lässt Rust-1.83- und WebAssembly-Bauten aus | Lokal fehlen diese Werkzeuge oft; die CI prüft sie immer |
| Befehle | Als Listen ohne Shell gestartet | Keine Probleme mit Leerzeichen oder Platzhaltern |

## 15.12.2026 – Aufräumen: Wunsch bestätigt
> falls es weiterhin zu problemen kommt, soll es so umgsetzt werden bei den aufräumarbeiten, dass einfach
> immer die letzte Version von der Main branch und die letzte Version von der dev branch behalten wird

Bereits so umgesetzt (`GESCHUETZTE_ZWEIGE`): Die neueste fertige Version von `main` und `dev` wird nie gelöscht.

| #41 Verschieben | Zuerst das Auswahlfeld „Leitung“ (barrierefrei), Ziehen später | Tastatur/Screenreader zuerst; Kreisschutz in der App und im Kern |
| #46 Protokoll | Seite `/protokoll`, Leserecht der Tabelle auf Eigentümer + Nutzer-Verwalter verengt; Anzeige liest mit Nutzer-Sitzung | Datensparsam (nur Kennung) und doppelt abgesichert: Kern + Zeilenrechte |
| #64 Anmeldung härten (Teil 1) | Nur Einstellungen im Testprojekt per MCP, nicht im Code; nur E-Mail/Passwort + Einladungen | Freie Hand im Testprojekt; für Produktion als Empfehlung in der README |


Lehre (15.12.2026): `next.config.ts` muss eigenständig sein. Appwrite Sites startet den Next.js-Server
nur mit dem gebauten `.next`-Ordner und der Konfigurationsdatei; ein Import aus `src/` führte zum
Absturz (502). Der Projektregel-Test verbietet das jetzt.

## 15.12.2026 – Speicher voll durch Arbeitszweige (402)
Wunsch der Auftraggeberin (wörtlich): „falls es weiterhin zu problemen kommt, soll es so umgesetzt werden
bei den aufräumarbeiten, dass einfach immer die letzte Version von der Main branch und die letzte Version
von der dev branch behalten wird, damit weiterhin über rooted. und rooted-dev. darauf zugegriffen werden kann“

| Frage | Entscheidung | Begründung |
|---|---|---|
| Welche Zweige baut Appwrite? | Nur `main` und `dev` (`providerBranches`) | Arbeitszweige brauchen keine eigene Adresse: getestet wird über `dev`. Spart Speicher und Bauzeit. |
| Warum nicht nur öfter aufräumen? | Bei vollem Speicher sperrt Appwrite auch die API der Function | Vorbeugen statt aufräumen; die Function bleibt als zweite Sicherung |
| Fehlerhafte `main`-Version | Von Hand auf die letzte funktionierende zurückgestellt | Ein PR mit der Korrektur folgt; bis dahin bleibt die Hauptadresse lauffähig |

> Entscheidungen im Einzelnen: siehe `docs/entscheidungen/` (Vorlage und Übersicht dort).

## 15.12.2026 – Grundsatz „Logik in Rust, Aussehen in Next.js“ und fertige Bausteine (Prompt, wörtlich)
> „ich will einfach gerne, dass alles was mit logik zu tun hat, also jede Backend-Aufgabe im Grunde
> über Rust abgebildet wird, weil es stabil und sehr sicher und zukunftsrelevant ist. Alles was mit
> aussehen zu tun hat darf uns soll gerne next.js sein. was auch immer dafür am besten ist: nutze es.
> Bevor du übrigens in Next.Js alles selbst baust und das Rad neu erfindest: Nutze die vorgefertigten
> Komponeten von Appwrite bzw. öffentlichen bibliotheken, die bekannt sind und unsere erwartungen
> voll erfüllen“

| Thema | Entscheidung | Begründung |
|---|---|---|
| Logik | Alle Fachlogik in den Rust-Kern; in TypeScript bleibt nur Darstellung und Verbindungstechnik | Eine Regel an einer Stelle: Browser, Server und spätere Apps können sich nicht widersprechen. Rust ist streng, sicher und läuft überall (WebAssembly, Function, Tauri). |
| Noch in TypeScript gefunden | Einwilligungsfilter und Baum-Aufbereitung (#119), Bearbeiten und Änderungsliste (#120), Suche und Prüfung der Einstellungen (#121) | Bestandsaufnahme von `anwendung/src/lib/` am 15.12.2026. |
| Bleibt in Next.js | `sitzung.ts` (Cookie), `sicherheit.ts` (CSP), `protokoll.ts` (Abruf), Texte, Komponenten, `alsStil` | Verbindung zu Webserver und Appwrite, keine Fachregel. |
| Appwrite-Komponenten | Gibt es für React/Next.js nicht; Designsystem „Pink“ nur für Svelte | Von Appwrite nutzen wir die fertigen Dienste (Anmeldung, Teams, Speicher, Realtime). |
| Oberflächen-Bausteine | Vorschlag React Aria Components (Apache-2.0) für Dialoge, Listen, Menüs (#122); React Flow (MIT) für die Organigramm-Fläche prüfen (#123) | Barrierefreiheit fertig und geprüft, ohne fremdes Aussehen (eigene Farbvorlagen bleiben). Einbau erst nach Zustimmung. |
| Bibliotheksregel | „Fertiges vor Eigenbau“ ergänzt die Regel „so wenig Bibliotheken wie möglich“; jede Bibliothek durchläuft die gründliche Prüfung aus CLAUDE.md (seit 15.12.2026 ohne Einzelzustimmung) | Schutz vor gefälschten oder schlecht gepflegten Paketen bleibt. |

## 15.12.2026 – #119 Anzeige-Aufbereitung im Rust-Kern (Prompt: „passt“ – Zustimmung zur Reihenfolge #119 → #120 → #121 und zu React Aria Components)

| Thema | Entscheidung | Begründung |
|---|---|---|
| Ort | Neues Modul `kern/src/anzeige.rs`, über `kern-wasm` für Server und Browser | Eine Einwilligungsregel für Next.js-Server, Browser und spätere Apps. |
| Ablauf | Server: `reduziere` und erster `baue_baum`; Browser: Kern laden, Baum bei Änderungen neu bauen; bis dahin gilt der Baum vom Server | Die Seite kommt weiter fertig an (SSR); im Browser wirken Sprache und Entwurf sofort. Kein Warten auf den Kern beim ersten Bild. |
| Bearbeiten | Knopf erst mit geladenem Kern | Sonst erschienen Änderungen nicht im Baum. |
| Veralteter Kern | Probeaufruf `baueBaum({})` nach dem Laden; scheitert er, gilt der Baum vom Server | Der Service Worker (#27) liefert den Kern „veraltet-erneuern“; saubere Lösung mit versionierter Adresse in #127. |
| Schnittstelle | JSON-Texte wie bisher; Ablehnung `{"fehler":…}` wird in `lib/kern.ts` zu `KernFehler` | Keine weitere Bibliothek; Server zeigt bei Fehlern einen Hinweis, der Browser behält den letzten Baum. |
| Eingabegrenze | 16 MB für die Anzeige-Funktionen (sonst 2 MB) | Auf dem Server kommen alle Felder aller Zeilen an, auch bei 1.000+ Personen (#69). |
| Symbol-Formen | Die eingebauten Formen liegen jetzt im Kern (`EINGEBAUTE_FORMEN`) | Pfad-Prüfung und Ersatz gehören zusammen; so liefert der Kern fertige Pfade, die Komponenten bleiben unverändert. |
| Sortierung | Eigener Vergleich ohne Umlaute und Groß-/Kleinschreibung | `localeCompare` gibt es in Rust nicht; eine Bibliothek dafür wäre zu viel. |
| Rest in TypeScript | `leseI18n` bleibt bis #120 (wird beim Bearbeiten gebraucht) | Ein Issue nach dem anderen. |
| Größe | Kern 420 KB statt 280 KB (übertragen gepackt 142 statt 96 KB) | Vertretbar, wird einmal geladen; Messung mit großen Einrichtungen in #69. |

## 15.12.2026 – Installierbare Web-App (#27, Stufe 1)
| Frage | Entscheidung | Begründung |
|---|---|---|
| Service Worker in welcher Sprache? | TypeScript, mit `bun build` zu `public/sw.js` (nicht eingecheckt) | Projektregel „nur TypeScript“; kein neues Paket nötig |
| Was wird zwischengespeichert? | Nur `/_next/static`, `/kern/`, Offline-Seite | HTML enthält Daten der Einrichtung; Datenschutz vor Komfort |
| Entscheidungslogik | Reine Funktion `waehleStrategie` (testbar) | Der Worker selbst lässt sich ohne Browser nicht prüfen |
| Abmelden | Zwischenspeicher wird mit den lokalen Daten gelöscht | Gemeinsam genutzte Geräte |
