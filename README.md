# rooted – Organigramm für christliche Einrichtungen

> **Status: im Aufbau.** Der fachliche Kern (Baum, Rechte, Änderungen) ist fertig und getestet,
> das Datenbankschema liegt im Format der Appwrite-CLI bereit. Oberfläche, Functions und Website
> folgen.
>
> | Dokument | Inhalt |
> |---|---|
> | [`docs/umsetzungsplan.md`](docs/umsetzungsplan.md) | Was rooted können soll (Fachkonzept) |
> | [`docs/architektur.md`](docs/architektur.md) | Wie es gebaut ist; welche Appwrite-Funktionen genutzt werden und warum; Rezepte zum Erweitern |
> | [`docs/roadmap.md`](docs/roadmap.md) | Wie es weitergeht, offene Entscheidungen |
> | [`docs/entstehung.md`](docs/entstehung.md) | Aufträge (Prompts) und Entscheidungen – zum Nachbauen mit KI |

## Was macht die Anwendung, für wen ist sie gedacht?
Ein Organigramm für christliche Schulen, Kitas und Organisationen, aufgebaut als umgekehrter
Baum: Die Wurzel ist Jesus, Leitung steht *unter* den Mitarbeitenden (dienende Leitung).
Mitarbeitende lassen sich einfach anlegen, suchen und filtern – auch ohne Internetverbindung.
Abteilungen (z. B. Realschule, Kita, Verwaltung) werden als Gruppen dargestellt. Alternativ
werden die Daten über die Standardschnittstelle SCIM aus einer HR-Software übernommen.
Schriften, Farben und Logo lassen sich an die eigene CI anpassen, Inhalte mehrsprachig pflegen.
Das Organigramm kann – mit frei wählbaren Inhalten – öffentlich geteilt werden.

## Was ist schon fertig?
| Baustein | Stand |
|---|---|
| **Rust-Kern** (`kern/`): umgekehrter Baum mit fester Wurzel „Jesus“, Kreisschutz, Rechteprüfung, Rechte aus Appwrite-Team-Rollen, ein gemeinsamer Weg für alle Änderungen, Zeilenrechte für Appwrite | fertig, 116 automatische Tests |
| **Datenbank und Speicher** (`appwrite.config.json`, Format der Appwrite-CLI) | fertig und geprüft; entspricht genau den Tabellen im Appwrite-Testprojekt „rooted“ |
| **Testdaten** (`scripts/testdaten_erzeugen.mjs`): erfundene Musterschule mit 45 Stellen | fertig |
| **Automatische Prüfung** (`.github/workflows/pruefen.yml`) bei jedem Push | fertig |
| **Anwendung** (`anwendung/`, Next.js): Organigramm lesen, Suche, Einstellungen, Entwurf-Bearbeiten | als Vorschau online (Testdaten) |
| Functions (Rust), Anmeldung, Offline-Abgleich, öffentliche Links, Website (Astro) | geplant, siehe [Roadmap](docs/roadmap.md) |
| Desktop- und Mobil-Apps (Vorschlag: installierbare Web-App, dann Tauri 2) | zur Entscheidung, siehe [Roadmap](docs/roadmap.md) Abschnitt E |

## Aufbau des Projekts
```
kern/                  Rust: alle Fachregeln (läuft später im Browser und in Appwrite-Functions)
  src/baum.rs            umgekehrter Baum, Wurzel „Jesus“, Kreisschutz
  src/rechte.rs          wer darf was; Übersetzung der Appwrite-Team-Rollen
  src/aenderung.rs       der eine Weg zum Schreiben: Rechte + Regeln prüfen, dann ändern
  src/berechtigungen.rs  welche Appwrite-Berechtigungen jede Zeile/Datei bekommt
  src/erscheinungsbild.rs Farben prüfen (Kontrast nach WCAG AA)
  src/freigabe.rs        was ein öffentlicher Link zeigen darf (Datenschutz)
  src/abgleich.rs        Offline-Abgleich: hybride logische Uhr und Konfliktregeln
  src/codes.rs           Liste aller Codes, die die App übersetzen muss
  tests/                 Sicherheits-, Zufalls-, Testdaten- und Konfigurationstests
anwendung/             Next.js-App (läuft mit Bun; wird von Appwrite Sites aus `main` gebaut)
appwrite.config.json   Tabellen und Speicher-Buckets für Appwrite
scripts/               Testdaten erzeugen und hochladen; Prüfungen für Schema und Projektregeln
docs/                  Plan, Architektur, Roadmap, Entstehung, Gestaltungsvorlage
```

## Voraussetzungen
Zum Entwickeln und Testen:
- **Rust** (aktuelle stabile Version, https://rustup.rs)
- **Bun** ab Version 1.4 (https://bun.sh) für Testdaten, Prüfskripte und die Anwendung. Bun ist dieselbe JavaScript-Laufzeit, die auch in Appwrite eingestellt ist.
  Alternativ funktionieren die Skripte unverändert mit **Node.js** ab Version 20
  (`node scripts/testdaten_erzeugen.mjs`, `node --test "scripts/tests/*.test.mjs"`).

Für den späteren Betrieb: ein Appwrite-Projekt in aktueller Version (selbst gehostet oder
Appwrite Cloud, Region Frankfurt). Zum Anlegen der Tabellen ist die Appwrite-CLI vorgesehen
(wartet noch auf Zustimmung, siehe Roadmap).

## Installation
Vorgesehener Ablauf (wird mit den nächsten Schritten der Roadmap vervollständigt):
1. Ein Appwrite-Projekt als **Testprojekt** anlegen (Region Frankfurt) – das Live-Projekt
   gibt es nur auf dem Server.
2. Tabellen und Speicher nach `appwrite.config.json` anlegen (Appwrite-CLI:
   `appwrite push tables` und `appwrite push buckets`; die CLI wartet noch auf Zustimmung).
3. Erfundene Beispieldaten hochladen – zuerst als Probelauf, der nur anzeigt, was geschrieben würde:
   ```bash
   UMGEBUNG=test ROOTED_TEAM_ID=<team-kennung> node scripts/testdaten_hochladen.mjs
   ```
   Zum Schreiben zusätzlich `APPWRITE_ENDPOINT`, `APPWRITE_PROJEKT_ID` und
   `APPWRITE_API_SCHLUESSEL` (Schlüssel **des Testprojekts**, Rechte `rows.read` und `rows.write`) setzen und
   `--wirklich --projekt=<ID des Testprojekts>` anhängen. Das Skript bricht ab, wenn `UMGEBUNG`
   nicht ausdrücklich `test` ist, die bestätigte Projekt-ID nicht passt, die Adresse nicht https
   verwendet, die Daten E-Mail-Adressen enthalten oder im Zielprojekt schon andere als die
   erfundenen Einrichtungen stehen (dann ist es vermutlich kein Testprojekt). Die Zeilenrechte
   kommen aus dem Rust-Kern (`scripts/zeilenrechte.json`).
4. Die App über Appwrite Sites aus dem Zweig `main` bereitstellen (Ordner `anwendung`).

## Entwickeln und Testen
Alle Befehle im Projektordner ausführen:

```bash
cargo test
```
Führt die Rust-Tests aus: Baum-Regeln, Rechte, Sicherheitstests (siehe unten) und die Prüfung
der Testdaten.

```bash
bun scripts/testdaten_erzeugen.mjs
```
Erzeugt die erfundenen Testdaten neu (`scripts/testdaten/musterschule.json`).

```bash
bun test scripts/tests/
```
Prüft das Datenbankschema (`appwrite.config.json`), die Testdaten und das Projekt selbst (keine Zugangsdaten im
Projekt, nichts von fremden Servern nachladen, Lizenzhinweis in jeder Quelldatei).

Die Anwendung (Ordner `anwendung/`) mit Bun:

```bash
cd anwendung && bun install --frozen-lockfile
```
Installiert genau die Versionen aus `anwendung/bun.lock` (nichts wird stillschweigend erneuert).

```bash
cd anwendung && bun test tests/
```
Führt die Tests der Anwendung aus.

```bash
cd anwendung && bun --bun run dev
```
Startet die Anwendung lokal unter http://localhost:3000 (Zugangsdaten nur über `.env`, siehe
`.env.example`).

```bash
cargo clippy --all-targets -- -D warnings
```
Statische Prüfung des Rust-Codes auf typische Fehler.

```bash
cargo fmt
```
Bringt den Rust-Code in die einheitliche Form.

Alle diese Prüfungen laufen auch automatisch bei jedem Push auf GitHub (Reiter „Actions“).

### Was die Sicherheitstests absichern
- **Rechte:** Für *alle* 512 Rechte-Kombinationen × alle Aktionen × beide Datenquellen-Modi ×
  Abteilungen wird geprüft: Wer nicht lesen darf, darf nichts ändern; im synchronisierten Modus
  darf kein Nutzer (auch kein Admin) die Struktur von Hand ändern; Abteilungsgrenzen werden nie
  umgangen; die Schnittstelle darf nur im synchronisierten Modus schreiben; zusätzliche Rechte
  nehmen nie etwas weg; ein neues Konto hat wirklich nur Leserechte.
- **Baum:** Die Wurzel „Jesus“ lässt sich nicht verändern oder nachahmen („Jesus“, „JESUS“ …);
  feindliche Kennungen (Leerzeichen, Steuerzeichen, Anführungszeichen, unsichtbare und
  umgekehrte Schreibrichtung-Zeichen, Pfade, Skripte) werden abgelehnt; Kreise sind unmöglich.
- **Überlastung:** 50 000 Stellen als Kette oder als breiter Baum werden in Sekunden geprüft;
  tief verschachteltes JSON führt zu einem Fehler statt zu einem Absturz.
- **Zufallsprüfung:** Zehntausende zufällige (auch unsinnige) Änderungen können den Baum nie
  ungültig machen; schlägt eine Änderung fehl, bleibt der Baum unverändert.
- **Änderungen:** Zufällige Änderungen von zufälligen Rollen in beiden Modi werden nur übernommen,
  wenn die Rechteprüfung sie erlaubt; danach ist der Baum immer gültig. Falsch geschriebene
  Team-Rollen („Owner“, „admin“, „*“) geben keine Rechte.
- **Appwrite-Konfiguration:** Kern und `appwrite.config.json` kennen dieselben Tabellen und
  Buckets; alle Tabellen nutzen nur Zeilenrechte; keine gefährlichen Dateitypen (SVG, HTML);
  Virenscan und Verschlüsselung an; Projekt-ID endet immer auf `-test`.
- **Projekt:** Keine `.env`/Schlüsseldateien, keine Geheimnisse im Quelltext, kein Nachladen
  von fremden Servern, `.env.example` nur mit Platzhaltern und Testumgebung als Standard.

Diese Tests ersetzen **nicht** den Sicherheitsdurchgang vor einer Veröffentlichung
(siehe CLAUDE.md), sie sichern nur die Grundregeln dauerhaft ab.

## Veröffentlichung (Appwrite Sites, Auto-Deploy)
Die Anwendung läuft als Appwrite-Site (Next.js, SSR) und wird bei jedem Push auf den
Produktionszweig `main` automatisch aus GitHub gebaut und veröffentlicht. Einstellungen der Site:
Framework Next.js, Adapter SSR, Root-Verzeichnis `anwendung`, Laufzeit **Bun 1.4**,
Installationsbefehl `bun install --frozen-lockfile`, Build-Befehl `bun --bun run build`, Scopes `databases.read`,
`tables.read`, `rows.read`, Variablen `UMGEBUNG=test`, `ROOTED_EINRICHTUNG_ID`, `ROOTED_DATENBANK_ID`.
Die Site-Statistik von Appwrite ist ausgeschaltet. Aktuell zeigt die Seite nur erfundene Testdaten
(Hinweisband „Testumgebung“).

**Wichtig:** Live geschaltet wird nur, was auf `main` landet. Pushes auf andere Zweige erzeugen
in Appwrite nur Vorschau-Deployments. Zweige, die den Ordner `anwendung/` nicht enthalten,
schlagen dort mit „No files found … at the configured root directory“ fehl – dann zuerst den
aktuellen Stand von `main` in den Zweig übernehmen.

## Konfiguration
Ausschließlich über Umgebungsvariablen, siehe `.env.example`. Ohne ausdrückliche
Live-Einstellung wird immer die Testdatenbank verwendet. Zugangsdaten gehören nie ins Projekt.

## Bedienung
- **Verschieben/Zoomen:** Ziehen, Mausrad/Trackpad, Strg + Mausrad, Zwei-Finger-Pinch, Knöpfe unten Mitte.
- **Leitung antippen:** klappt alle ihr Unterstellten ein oder aus; das „i“ öffnet Aufgaben und Symbole.
- **Suche (oben Mitte):** tippen oder `/` bzw. Strg+K; Filter über das Symbol rechts; Enter springt zum Treffer.
- **Einstellungen (oben rechts):** Schriften, Farben, Logo, angebotene Sprachen. Die Anzeigesprache folgt
  automatisch dem Browser. Gilt vorerst nur auf dem eigenen Gerät.
- **Legende (unten rechts):** Abteilungsfarben, Markierungen, Symbole; ein-/ausblendbar.
- **Bearbeiten (unten links):** nur mit Recht sichtbar. Vorerst ein **Entwurf im Browser**, der nicht
  gespeichert wird (Speichern folgt mit Anmeldung und Serverprüfung).
- **Rechte:** werden über Appwrite-Teams vergeben – eine Einrichtung ist ein Team, jedes Recht
  eine Team-Rolle (siehe `docs/architektur.md`, Abschnitt 6).

## Datenschutzhinweis
Geplant: Alle Daten (Namen, Positionen, optional Fotos) liegen auf einem selbst betriebenen
Appwrite-Server der Einrichtung (oder Appwrite Cloud in Frankfurt mit
Auftragsverarbeitungsvertrag). Fotos und Dateien werden dort verschlüsselt gespeichert und auf
Viren geprüft. Mitglieder einer Einrichtung sehen die E-Mail-Adressen anderer Mitglieder nicht
(Appwrite-Einstellung „Mitgliedschafts-Datenschutz“). Für das Offline-Arbeiten werden sie zusätzlich im Browser des
Geräts gespeichert. Es werden keine Daten an externe KI-Dienste oder Server in den USA
übertragen. Im synchronisierten Modus liefert die HR-Software der Einrichtung die Daten über
die SCIM-Schnittstelle an rooted. Öffentliche Links zeigen nur die ausgewählten Felder und
Namen/Fotos nur von Personen, die der öffentlichen Anzeige zugestimmt haben. Schriften werden
vom eigenen Server geladen, nicht von externen Diensten.

Aktuell (Entwicklungsstand) werden ausschließlich **erfundene Testdaten** verwendet.

## Bekannte Grenzen
- Bearbeiten und Einstellungen werden noch nicht auf dem Server gespeichert (Entwurf/Gerät).
- Profilbilder sind erzeugte Platzhalter; echte Fotos kommen später über den Appwrite-Dateispeicher.
- Noch keine Anmeldung: Die Seite ist öffentlich. Außerhalb der Testumgebung erscheinen Namen
  deshalb nur bei Personen mit „Öffentliche Anzeige erlaubt“; die übrigen Karten zeigen nur die Position.
- Angemeldete Nutzer könnten Dateien in die Speicher-Buckets hochladen, auch ohne sie einer Person
  zuzuordnen. Das Aufräumen solcher Dateien kommt mit der Function `aufraeumen`.

## Verwendete Bibliotheken
| Bibliothek | Version | Wofür | Lizenz |
|---|---|---|---|
| serde | 1.0.228 | Daten (JSON) lesen und schreiben | MIT oder Apache-2.0 |
| serde_json | 1.0.154 | JSON | MIT oder Apache-2.0 |
| (mittelbar) serde_core, serde_derive, itoa, memchr, zmij | siehe `Cargo.lock` | von serde_json benötigt | MIT / Apache-2.0 / Unlicense |

Alle Lizenzen sind mit der EUPL 1.2 vereinbar. Versionen sind exakt festgelegt und mindestens
14 Tage alt. Weitere (Appwrite-CLI, Appwrite-SDKs, Next.js, Astro …) sind geplant und warten auf
Zustimmung, siehe Umsetzungsplan 12.1 und Roadmap.

Für die automatische Prüfung auf GitHub werden `actions/checkout` (MIT) und Bun 1.4.4 aus dem
offiziellen npm-Paket `bun` (MIT) verwendet; beides läuft nur auf GitHub, nicht in der Anwendung.

## Pflegestatus
Aktiv in Entwicklung. Zuletzt aktualisiert: 14.12.2026 (Roadmap erweitert: Qualität, Sicherheit, Local-First, Desktop und Mobil).

## Lizenz
EUPL 1.2, siehe [LICENSE](LICENSE).

## Ansprechpartner
Wird von der einreichenden Einrichtung ergänzt.
