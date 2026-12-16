# rooted – Organigramm für christliche Einrichtungen

[![Prüfen](https://github.com/marian-hummel/rooted/actions/workflows/pruefen.yml/badge.svg?branch=main)](https://github.com/marian-hummel/rooted/actions/workflows/pruefen.yml)
[![README-Grafiken](https://github.com/marian-hummel/rooted/actions/workflows/widgets.yml/badge.svg)](https://github.com/marian-hummel/rooted/actions/workflows/widgets.yml)

<!--
  LIVE-WIDGETS VON DRITTANBIETERN – erst einschalten, wenn das Repository ÖFFENTLICH ist.
  shields.io und star-history.com können private Repositories nicht lesen (zeigen dann Fehler).
  Zum Einschalten die Kommentarzeichen entfernen. Bei Übernahme durch eine andere Einrichtung
  „marian-hummel/rooted“ durch das eigene Repository ersetzen. Eintrag in „Datenschutzhinweis“ beachten.

[![Letzter Commit](https://img.shields.io/github/last-commit/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/commits/main)
[![Commits pro Monat](https://img.shields.io/github/commit-activity/m/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/graphs/commit-activity)
[![Release](https://img.shields.io/github/v/release/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/releases)
[![Offene Issues](https://img.shields.io/github/issues/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/issues)
[![Sterne](https://img.shields.io/github/stars/marian-hummel/rooted?style=social)](https://github.com/marian-hummel/rooted/stargazers)

<a href="https://star-history.com/#marian-hummel/rooted&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=marian-hummel/rooted&type=Date&theme=dark">
    <img alt="Verlauf der GitHub-Sterne" src="https://api.star-history.com/svg?repos=marian-hummel/rooted&type=Date" width="600">
  </picture>
</a>
-->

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

## Auf einen Blick
Diese Grafiken werden aus dem Projekt selbst erzeugt (`bun scripts/readme_widgets.ts`, Näheres im
Abschnitt „Entwickeln und Testen“) – nichts wird von fremden Diensten geladen. Die Balken
wachsen und die Heatmap blendet ein, sobald die Seite geladen ist.

<table>
  <tr>
    <td><img src="docs/widgets/teststand.svg" alt="Teststand: Zahl der Tests je Bereich" width="100%"></td>
    <td><img src="docs/widgets/testanteil.svg" alt="Anteil Testcode am Code je Bereich" width="100%"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/widgets/commits.svg" alt="Commit-Heatmap der letzten 53 Wochen" width="100%"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/widgets/fortschritt.svg" alt="Fortschritt der Roadmap und Versionen" width="100%"></td>
  </tr>
</table>

> **Zum Lesen der Zahlen:** „Teststand“ zählt die Testfunktionen im Quelltext; ob sie *bestehen*,
> zeigt die automatische Prüfung unter dem Reiter „Actions“ auf GitHub. Der „Testanteil“ ist
> **keine Testabdeckung**: Er sagt nur, wie viel Testcode neben dem übrigen Code steht, nicht
> welche Codezeilen ein Test wirklich durchläuft. Eine echte Zeilenabdeckung bräuchte ein
> zusätzliches Werkzeug (z. B. `cargo-llvm-cov`) und wartet auf Zustimmung. Die Heatmap ist
> noch fast leer, weil die Git-Geschichte des Projekts erst an einem Tag beginnt.

### So hängen die Teile zusammen
Das Diagramm zeichnet GitHub selbst (Mermaid) – Knoten lassen sich dort anklicken und zoomen.
Gestrichelt ist, was noch geplant ist.

```mermaid
flowchart LR
  subgraph Browser["Browser (Next.js-App)"]
    UI["Organigramm, Suche,<br/>Einstellungen"]
    WASM["Rust-Kern als<br/>WebAssembly"]
    IDB[("Offline-Speicher<br/>IndexedDB")]
  end
  subgraph Appwrite["Appwrite (Testprojekt, Frankfurt)"]
    AUTH["Anmeldung und<br/>Teams = Rechte"]
    DB[("Datenbank<br/>Tabellen")]
    FILES[("Dateispeicher")]
    FN["Function aenderungen<br/>(Rust + Kern)"]
  end
  UI --> WASM
  UI -- "lesen" --> DB
  UI -- "anmelden" --> AUTH
  UI -- "Speichern" --> FN
  FN -- "Rechte prüfen,<br/>eine Transaktion" --> DB
  FN -. "Mitgliedschaft" .-> AUTH
  UI -.-> IDB
  IDB -. "Abgleich (geplant)" .-> FN
  UI -.-> FILES
  WEB["Website (Astro)<br/>geplant"]:::geplant
  classDef geplant stroke-dasharray: 5 5;
```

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
| **Testdaten** (`scripts/testdaten_erzeugen.ts`, `scripts/testdaten_fes.ts`): erfundene Musterschule (45 Stellen) und erfundene Schule „FES“ mit 110 Stellen, 103 Personen und Sonderfällen (Person mit vielen Stellen, Jobsharing, 9 Ebenen tief, Sonderzeichen u. a.) | fertig |
| **Automatische Prüfung** (`.github/workflows/pruefen.yml`) bei jedem Push | fertig |
| **Anwendung** (`anwendung/`, Next.js mit TypeScript): Organigramm lesen, Suche, Einstellungen, Anmeldung (E-Mail/Passwort), Bearbeiten mit Speichern der Struktur | online (Testdaten) |
| **Function `aenderungen`** (`funktionen/aenderungen/`, Rust): der eine Schreibweg auf dem Server – prüft jede Strukturänderung mit dem Kern und speichert in einer Transaktion; legt außerdem Einrichtungen an (`/einrichtung-anlegen`, nur Label `betreiber`) | fertig, 8 Tests; im Appwrite-Testprojekt per Git eingerichtet und gestartet; die App ruft sie beim „Speichern“ auf |
| **Kern im Browser** (`kern-wasm/`, WebAssembly): dieselben Regeln in der App – Änderungen vorab prüfen, Rechte für Knöpfe, Kontrastwarnung in den Einstellungen | fertig (5 Rust- und 6 App-Tests); genutzt bisher für die Kontrastwarnung |
| Offline-Abgleich, öffentliche Links, Website (Astro) | geplant, siehe [Roadmap](docs/roadmap.md) |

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
  src/anzeige.rs         was die App anzeigt: Einwilligung, Baum, Sprache, Farben, Symbole
  src/abgleich.rs        Offline-Abgleich: hybride logische Uhr und Konfliktregeln
  src/codes.rs           Liste aller Codes, die die App übersetzen muss
  tests/                 Sicherheits-, Zufalls-, Testdaten- und Konfigurationstests
kern-wasm/             derselbe Kern als WebAssembly für den Browser (dünne Hülle)
funktionen/aenderungen/ Appwrite-Function (Rust): Strukturänderungen prüfen und speichern
  src/logik.rs           reine Logik ohne Netz (mit Tests)
  src/lib.rs             Anschluss an Appwrite (Mitgliedschaft, Zeilen, Transaktion)
anwendung/             Next.js-App in TypeScript (läuft mit Bun; wird von Appwrite Sites aus `main` gebaut)
  src/lib/typen.ts       gemeinsame Datentypen (Tabellenzeilen, Baumknoten, Filter)
appwrite.config.json   Tabellen und Speicher-Buckets für Appwrite
scripts/               Testdaten erzeugen und hochladen, Functions packen, Kern als WebAssembly bauen, README-Grafiken erzeugen; Prüfungen für Schema und Projektregeln (alles TypeScript)
docs/                  Plan, Architektur, Roadmap, Entstehung, Gestaltungsvorlage; widgets/ = Grafiken der README (erzeugt)
```

## Voraussetzungen
Zum Entwickeln und Testen:
- **Rust** (aktuelle stabile Version, https://rustup.rs). Die Functions müssen zusätzlich mit
  **Rust 1.83** bauen, denn nur diese Version bietet Appwrite an (`rustup toolchain install 1.83`).
- Nur wer den Kern für den Browser neu bauen will: das Ziel `wasm32-unknown-unknown` für Rust 1.83
  und das Werkzeug `wasm-bindgen-cli` in genau Version 0.2.130 (Befehle siehe unten). Das Ergebnis
  liegt fertig im Projekt; für die App allein ist das nicht nötig.
- **Bun** ab Version 1.4 (https://bun.sh) für Testdaten, Prüfskripte und die Anwendung. Bun ist dieselbe JavaScript-Laufzeit, die auch in Appwrite eingestellt ist.
  Bun führt TypeScript-Dateien direkt aus, ein Übersetzungsschritt ist nicht nötig.
  **Node.js wird nicht gebraucht** – alles läuft mit Bun (auch Next.js und die Typprüfung, jeweils
  mit `bun --bun`).

Für den späteren Betrieb: ein Appwrite-Projekt in aktueller Version (selbst gehostet oder
Appwrite Cloud, Region Frankfurt). Als Datenbank-Engine unter Appwrite ist **PostgreSQL** vorgesehen
(bei selbst gehostetem Appwrite: `_APP_DB_ADAPTER=postgresql`, der Standard; nicht MariaDB oder MongoDB).
Das Testprojekt in Appwrite Cloud nutzt noch TablesDB, weil die rohe Managed PostgreSQL dort einen
Bezahltarif braucht. Einzelheiten: [`docs/datenbank-postgresql.md`](docs/datenbank-postgresql.md). Zum Anlegen der Tabellen ist die Appwrite-CLI vorgesehen
(wartet noch auf Zustimmung, siehe Roadmap).

## Installation
Vorgesehener Ablauf (wird mit den nächsten Schritten der Roadmap vervollständigt):
1. Ein Appwrite-Projekt als **Testprojekt** anlegen (Region Frankfurt) – das Live-Projekt
   gibt es nur auf dem Server.
2. Tabellen und Speicher nach `appwrite.config.json` anlegen (Appwrite-CLI:
   `appwrite push tables` und `appwrite push buckets`; die CLI wartet noch auf Zustimmung).
3. Erfundene Beispieldaten hochladen – zuerst als Probelauf, der nur anzeigt, was geschrieben würde:
   ```bash
   UMGEBUNG=test bun scripts/testdaten_hochladen.ts
   ```
   Zum Schreiben zusätzlich `APPWRITE_ENDPOINT`, `APPWRITE_PROJEKT_ID` und
   `APPWRITE_API_SCHLUESSEL` (Schlüssel **des Testprojekts**, Rechte `rows.read` und `rows.write`) setzen und
   `--wirklich --projekt=<ID des Testprojekts>` anhängen. Das Skript bricht ab, wenn `UMGEBUNG`
   nicht ausdrücklich `test` ist, die bestätigte Projekt-ID nicht passt, die Adresse nicht https
   verwendet, die Daten E-Mail-Adressen enthalten oder im Zielprojekt schon andere als die
   erfundenen Einrichtungen stehen (dann ist es vermutlich kein Testprojekt). Die Zeilenrechte
   kommen aus dem Rust-Kern (`scripts/zeilenrechte.json`); das Team einer Einrichtung hat dieselbe
   Kennung wie die Einrichtung.
   Ein Testprojekt aus der Zeit vor dem 14.12.2026 bringt man mit der Migration 002 auf den neuen
   Stand (gleiche Sicherungen, ohne `--wirklich` nur Probelauf; der Schlüssel braucht zusätzlich
   `tables.*`, `columns.*` und `teams.*`):
   ```bash
   UMGEBUNG=test bun appwrite/migrationen/002_zielschema.ts --schritt=erweitern
   UMGEBUNG=test bun appwrite/migrationen/002_zielschema.ts --schritt=aufraeumen
   ```
   „erweitern“ legt neue Listenspalten und je Einrichtung ein Team an, kopiert die Daten und setzt
   die Zeilenrechte – gelöscht wird dabei nichts. „aufraeumen“ entfernt danach die alten
   JSON-Spalten und die leere Tabelle `rollen`, aber nur, wenn alle Daten schon übertragen sind.
   Beide Schritte lassen sich gefahrlos wiederholen.
4. Die App über Appwrite Sites aus dem Zweig `main` bereitstellen (Ordner `anwendung`).

## Entwickeln und Testen
Alle Befehle im Projektordner ausführen.

**Ein Befehl für alles (#56):** Dieselben Prüfungen wie die CI auf GitHub. Ist er grün, wird es
die CI auch.

```bash
bun scripts/pruefen.ts
```
Mit `--schnell` ohne die langsamen Bauten mit Rust 1.83 und WebAssembly; mit `--teil=kern` oder
`--teil=anwendung` nur ein Teil. Für den vollen Lauf braucht es Rust 1.83 mit dem Ziel
`wasm32-unknown-unknown` und `wasm-bindgen-cli` 0.2.130. Die einzelnen Schritte:

```bash
cargo test
```
Führt die Rust-Tests aus: Baum-Regeln, Rechte, Sicherheitstests (siehe unten) und die Prüfung
der Testdaten.

```bash
bun scripts/testdaten_erzeugen.ts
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
cd anwendung && bun run typen
```
Prüft mit TypeScript, ob die Datentypen in App, App-Tests und Hilfsskripten zusammenpassen
(z. B. Tippfehler in Feldnamen, vergessene leere Werte). Diese Prüfung läuft nur beim
Entwickeln; im Betrieb prüft TypeScript nichts. Daten von außen werden deshalb weiterhin im
Code und im Rust-Kern geprüft.

```bash
cd anwendung && bun --bun run dev
```
Startet die Anwendung lokal unter http://localhost:3000 (Zugangsdaten nur über `.env`, siehe
`.env.example`).

```bash
bun scripts/function_packen.ts aenderungen
```
Packt die Function `aenderungen` mit einer Kopie des Kerns nach `dist/funktionen/aenderungen/`
(Appwrite bekommt beim Bauen nur diesen einen Ordner). Probebau wie bei Appwrite:
`cd dist/funktionen/aenderungen && cargo +1.83 build --locked`.

```bash
bun scripts/kern_wasm_bauen.ts
```
Baut den Kern als WebAssembly neu (`anwendung/public/kern/kern_bg.wasm`,
`anwendung/src/lib/kern-wasm/kern.js` und die Typbeschreibung `kern.d.ts`). Nötig nach jeder Änderung am Kern; die automatische
Prüfung meldet es sonst. Einmalig vorher:
`rustup target add wasm32-unknown-unknown --toolchain 1.83` und
`cargo install wasm-bindgen-cli --version =0.2.130 --locked`.

```bash
cargo clippy --all-targets -- -D warnings
```
Statische Prüfung des Rust-Codes auf typische Fehler.

```bash
cargo fmt
```
Bringt den Rust-Code in die einheitliche Form.

```bash
bun scripts/readme_widgets.ts
```
Erzeugt die Grafiken oben in der README neu (`docs/widgets/*.svg`): zählt Tests und Codezeilen,
liest die Git-Geschichte und die Roadmap. Mit `--pruefen` wird nichts geschrieben, es wird nur
gemeldet, ob etwas veraltet ist. Die Datei `.github/workflows/widgets.yml` macht das täglich
und legt bei Änderungen einen Zweig `automatik/widgets` an (dann per Pull Request übernehmen).

Alle diese Prüfungen laufen auch automatisch bei jedem Push auf GitHub (Reiter „Actions“).

### Was die Sicherheitstests absichern
<details>
<summary>Liste aufklappen (Rechte, Baum, Überlastung, Zufallsprüfung …)</summary>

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
- **Sicherheits-Header (#61):** Jede Seite bekommt eine Content-Security-Policy mit Einmal-Nummer
  (`anwendung/src/proxy.ts`): Skripte nur vom eigenen Server mit dieser Nummer, kein `eval`,
  keine Einbettung in fremde Seiten, der Browser spricht nur mit dem eigenen Server. Dazu
  `nosniff`, `Referrer-Policy: no-referrer`, HSTS und eine strenge `Permissions-Policy`
  (`anwendung/src/lib/sicherheit.ts`, Test `anwendung/tests/sicherheit.test.ts`).
- **Projekt:** Keine `.env`/Schlüsseldateien, keine Geheimnisse im Quelltext, kein Nachladen
  von fremden Servern, `.env.example` nur mit Platzhaltern und Testumgebung als Standard.

</details>

Diese Tests ersetzen **nicht** den Sicherheitsdurchgang vor einer Veröffentlichung
(siehe CLAUDE.md), sie sichern nur die Grundregeln dauerhaft ab.

### Automatische Prüfung auf GitHub (Freigabe und KI-Review)
Bei jedem Push und Pull Request läuft `.github/workflows/pruefen.yml`: Rust-Tests, `clippy`,
Formatierung, aktuelle Testdaten/Fehlercodes/WebAssembly, Schema- und Projektregeln, Typprüfung,
App-Tests, Bauen der App und eine Suche nach bekannten Sicherheitslücken in den App-Paketen
(`bun audit`). Der letzte Job **„Freigabe“** besteht nur, wenn alle anderen bestanden haben.

Zusätzlich kommentiert `.github/workflows/review.yml` jeden Pull Request mit einem **KI-Review**
(Claude). Es prüft gegen die Regeln aus `CLAUDE.md` und gegen Appwrite-Besonderheiten (Rechte,
Scopes, Test/Live-Trennung) und ändert nichts am Code. Es läuft auf GitHub und braucht kein
Appwrite-Guthaben. Einmalige Einrichtung: in GitHub unter *Settings → Secrets and variables →
Actions* das Secret `ANTHROPIC_API_KEY` anlegen; ohne Secret wird das Review übersprungen. Es gilt
nicht für Entwürfe und nicht für Pull Requests aus Forks.

**Einmalig in GitHub einstellen (Zweigschutz):** *Settings → Branches → Branch protection rule* für
`main`: „Require a pull request before merging“ und „Require status checks to pass before merging“,
dort die Prüfung **Freigabe** auswählen. Erst damit gilt: Nur geprüfter Code erreicht `main` – und
nur `main` wird von Appwrite live geschaltet. (Appwrite wartet von sich aus nicht auf GitHub-Prüfungen;
der Zweigschutz ist deshalb die Sperre.)

## Veröffentlichung (Appwrite Sites, Auto-Deploy)
Die Anwendung läuft als Appwrite-Site (Next.js, SSR) und wird bei jedem Push auf den
Produktionszweig `main` automatisch aus GitHub gebaut und veröffentlicht. Einstellungen der Site:
Framework Next.js, Adapter SSR, Root-Verzeichnis `anwendung`, Laufzeit **Bun 1.4**,
Installationsbefehl `bun install --frozen-lockfile`, Build-Befehl `bun --bun run build`, Scopes `databases.read`,
`tables.read`, `rows.read`, Variablen `UMGEBUNG=test`, `ROOTED_EINRICHTUNG_ID`, `ROOTED_DATENBANK_ID`.
Die Site-Statistik von Appwrite ist ausgeschaltet. Aktuell zeigt die Seite nur erfundene Testdaten
(Hinweisband „Testumgebung“).

**Wichtig:** Live geschaltet wird nur, was auf `main` landet. Appwrite baut **nur die Zweige `main`
und `dev`** automatisch (Site-Einstellung „Branches“, seit 15.12.2026), und nur wenn sich etwas
unter `anwendung/` ändert. Arbeitszweige (`claude/*`) erzeugen keine Deployments mehr. Grund: Jede
Version belegt rund 160 MB, der Gratis-Tarif hat 2 GB, und viele parallele Arbeitszweige hatten
den Speicher gefüllt (Antwort 402 „resource limit“ auf beiden Adressen). Zum Testen eines
Arbeitszweigs schiebt man ihn auf `dev` (siehe CLAUDE.md, „Zwei Live-Adressen“).

### Prüfung nach jedem Update (Live-Check)
Nach jeder Veröffentlichung wird die Site über ihre öffentliche Adresse geprüft (Start, Anmeldung,
`/status`, Umgebung „test“):
```bash
ROOTED_SITE_URL=https://rooted-dev.appwrite.network bun scripts/live_pruefen.ts   # Dev-Stand
ROOTED_SITE_URL=https://rooted.appwrite.network bun scripts/live_pruefen.ts       # nur main
```
Das Skript wartet bis zu 4 Minuten auf das Deployment. **Automatisch:** Der GitHub-Workflow „Live-Prüfung“ (`.github/workflows/live-pruefen.yml`) macht das bei jedem Push auf `dev` (Dev-Adresse) und `main` (Hauptadresse) selbst: Er wartet, bis Appwrite den Stand gebaut hat, prüft die Site und legt bei einem Fehler ein Issue an. Die Adressen lassen sich mit den Repository-Variablen `ROOTED_SITE_URL` (main) und `ROOTED_DEV_URL` (dev) ändern; sonst gelten die Standardadressen im Workflow. In Appwrite hängt `rooted-dev.appwrite.network` am Zweig `dev`, `rooted.appwrite.network` am Zweig `main`. Es ruft nur öffentliche Seiten ab.
Zeigt die Dev-Adresse „This page is empty, activate a deployment“, gibt es für `dev` kein fertiges
Deployment mehr (z. B. gelöscht). Abhilfe: aktuellen Stand erneut auf `dev` schieben
(`git push origin HEAD:dev`) und den Bau in Appwrite abwarten.
Beim Betrieb der KI-Hilfe muss der Host der Site im Netzwerk der Umgebung freigegeben sein.

### Function `aenderungen` einrichten (Testprojekt)
Per Git-Anbindung (Appwrite baut bei jedem Push auf `main`):
1. In der Appwrite-Konsole die Function `aenderungen` anlegen (Laufzeit **Rust 1.83**, Einstiegspunkt
   `src/lib.rs`, Ausführen für **Users**, Scopes **`rows.read`, `rows.write`, `teams.read`, `teams.write`, `users.read`**,
   Variable `ROOTED_DATENBANK_ID`, Standard `rooted`) und mit dem Repository verbinden
   (Branch `main`, Root-Ordner leer lassen).
2. Als **Build-Befehl** eintragen (setzt aus dem Repo ein eigenständiges Paket zusammen: der Kern liegt
   im Repo-Stamm, die Laufzeit erwartet das Paket `handler`):
   `sed -e 's#\.\./\.\./kern#kern#' -e 's#^name = "rooted-aenderungen"#name = "handler"#' funktionen/aenderungen/Cargo.toml > Cargo.toml.neu && mv Cargo.toml.neu Cargo.toml && rm -rf src && cp -r funktionen/aenderungen/src src && rm -rf anwendung kern-wasm docs scripts dist target appwrite funktionen kern/tests Cargo.lock`
3. Alternativ von Hand: `bun scripts/function_packen.ts aenderungen` und den Ordner
   `dist/funktionen/aenderungen/` hochladen.
Hinweis: Ohne `Cargo.lock` löst der Bau die Unterabhängigkeiten frisch auf (die direkten sind exakt festgelegt).

### Function `aufraeumen` (Speicher frei halten)
Jeder Push erzeugt in Appwrite ein neues Deployment (eine Version der Site belegt rund 160 MB).
Ist der Speicher des Tarifs voll, sperrt Appwrite den API-Zugang des ganzen Projekts
(„plan limit for Storage … API access to this project is suspended“). Darum hält die Function
`aufraeumen` bei **jeder Site und jeder Function** des Projekts nur die **5 neuesten
Deployments** und löscht ältere automatisch. Immer erhalten bleiben: das **aktive** Deployment,
**laufende Bauten** und je Zweig **`main` und `dev` der neueste fertige Stand** – so zeigen
`rooted.appwrite.network` und `rooted-dev.appwrite.network` immer eine Version zum Testen. Sie läuft alle 60 Minuten (der kostenlose Tarif erlaubt nur Intervalle,
keine Cron-Ausdrücke), braucht nur die Rechte `sites.read`, `sites.write`, `functions.read`,
`functions.write` und sendet keine Daten an fremde Dienste. Die Zahl 5 steht als `BEHALTEN`, die geschützten Zweige als
`GESCHUETZTE_ZWEIGE` in `funktionen/aufraeumen/src/logik.rs`.

Einrichtung per Git-Anbindung (wie `aenderungen`): Laufzeit **Rust 1.83**, Einstiegspunkt
`src/lib.rs`, Ausführen: niemand, Zeitplan „Intervall 60 Minuten“, Branch `main`, nur aus `main`
bauen, Root-Ordner leer, Scopes wie oben. **Build-Befehl:**
`sed -e 's#^name = "rooted-aufraeumen"#name = "handler"#' funktionen/aufraeumen/Cargo.toml > Cargo.toml.neu && mv Cargo.toml.neu Cargo.toml && rm -rf src && cp -r funktionen/aufraeumen/src src && rm -rf anwendung kern-wasm kern docs scripts dist target appwrite funktionen Cargo.lock`
Alternativ von Hand: `bun scripts/function_packen.ts aufraeumen` und `dist/funktionen/aufraeumen/` hochladen.

### Einrichtung anlegen (`/einrichtung-anlegen`)
Läuft in derselben Function `aenderungen` (Appwrite-Tarife begrenzen die Zahl der Functions). Zusätzliche
Scopes: `users.read`, `teams.write`. Wer anlegen darf, bestimmt das Label `betreiber` am Nutzerkonto
(Konsole → Auth → Nutzer → Labels). Eine Oberfläche dafür gibt es noch nicht.

## Konfiguration
Ausschließlich über Umgebungsvariablen, siehe `.env.example`. Ohne ausdrückliche
Live-Einstellung wird immer die Testdatenbank verwendet. Zugangsdaten gehören nie ins Projekt.


### Anmeldung härten (Appwrite-Einstellungen)
Diese Einstellungen gelten im Testprojekt und werden für jede Einrichtung empfohlen
(Appwrite-Konsole → Auth → Sicherheit bzw. Einstellungen):
- Häufige Passwörter sperren (Wörterbuch), Passwörter ohne Namen/E-Mail/Kennung.
- Passwort-Verlauf: die letzten 5 Passwörter nicht wiederverwenden.
- Sitzungsdauer 7 Tage (wie das Cookie der App), höchstens 5 Sitzungen je Nutzer; ein
  Passwortwechsel beendet alle Sitzungen.
- Nur der Weg „E-Mail und Passwort“ (plus Einladungen) bleibt an; anonym, Telefon, Magic-URL
  und E-Mail-Code sind aus, weil die App sie nicht nutzt (weniger Angriffsfläche).
- Noch offen (Issue #64): Zwei-Faktor-Anmeldung für Verwalter in der App.

## Bedienung
**Als App installieren:** Im Browser (Chrome, Edge, Safari) „Zur Startseite hinzufügen“ bzw. „App installieren“
wählen. Auf dem iPhone: Teilen-Symbol → „Zum Home-Bildschirm“. Ohne Internet startet die App bisher nur bis zu
einer Hinweisseite; Daten der Einrichtung werden aus Datenschutzgründen nicht zwischengespeichert.
- **Verschieben/Zoomen:** Ziehen, Mausrad/Trackpad, Strg + Mausrad, Zwei-Finger-Pinch, Knöpfe unten Mitte.
- **Leitung antippen:** klappt alle ihr Unterstellten ein oder aus; das „i“ öffnet Aufgaben und Symbole.
- **Suche (oben Mitte):** tippen oder `/` bzw. Strg+K; Filter über das Symbol rechts; Enter springt zum Treffer.
- **Einstellungen (oben rechts):** Schriften, Farben, Logo, angebotene Sprachen. Mit dem Recht
  „Erscheinungsbild bearbeiten“ speichert „Für alle speichern“ Schriften, Farben und Sprachen für die
  ganze Einrichtung (das Logo bleibt auf dem Gerät). Sind Farben schlecht

- **Einstellungen (oben rechts):** Aussehen des Organigramms (*Wie ein Baum* mit Ästen, Blättern, Wurzelwerk und
  Bibelvers Offenbarung 22,16 – oder *Schlicht*), Schriften, Farben, Logo, angebotene Sprachen. Sind Farben schlecht

- **Einstellungen (oben rechts):** Aussehen des Organigramms (*Wie ein Baum* mit Ästen, Blättern, Wurzelwerk und
  Bibelvers Offenbarung 22,16 – oder *Schlicht*), Schriften, Farben, Logo, angebotene Sprachen. Sind Farben schlecht
- **Einstellungen (oben rechts):** Schriften, Farben, Logo, angebotene Sprachen. Mit dem Recht
  „Erscheinungsbild bearbeiten“ speichert „Für alle speichern“ Schriften, Farben und Sprachen für die
  ganze Einrichtung (das Logo bleibt auf dem Gerät). Sind Farben schlecht
  lesbar (zu wenig Kontrast nach WCAG AA), erscheint unter den Farben ein Hinweis. Die Anzeigesprache folgt
  automatisch dem Browser. Ohne eigenes Gerät-Setup gilt das Aussehen der Einrichtung.
- **Legende (unten rechts):** Abteilungsfarben, Markierungen, Symbole; ein-/ausblendbar.
- **Anmelden / Abmelden (oben rechts):** E-Mail und Passwort. Konten legt die Einrichtung in Appwrite
  an und macht sie zu Mitgliedern des Teams der Einrichtung. Beim Abmelden löscht die App die lokalen
  Daten dieses Geräts.
- **Protokoll (oben rechts, nur für Verwalter):** Liste der letzten Änderungen mit Nutzer-Kennung (kein Name).
- **Bearbeiten (unten links):** nur mit Recht sichtbar (angemeldet, mit passender Rolle). „Speichern“
  übernimmt Struktur-Änderungen (anlegen, verschieben, Abteilung, entfernen) sowie Titel, Aufgaben,
  Symbole, Markierungen, Leitung und die Person (Vor-/Nachname) auf dem Server. Die Leitung wählst du im Bearbeiten-Fenster im Feld „Leitung“ (Ziehen der Karte folgt).
- **Rechte:** werden über Appwrite-Teams vergeben – eine Einrichtung ist ein Team, jedes Recht
  eine Team-Rolle (siehe `docs/architektur.md`, Abschnitt 6).

## Datenschutzhinweis
Geplant: Alle Daten (Namen, Positionen, optional Fotos) liegen auf einem selbst betriebenen
Appwrite-Server der Einrichtung (oder Appwrite Cloud in Frankfurt mit
Auftragsverarbeitungsvertrag). Fotos und Dateien werden dort verschlüsselt gespeichert und auf
Viren geprüft. Mitglieder einer Einrichtung sehen die E-Mail-Adressen anderer Mitglieder nicht
(Appwrite-Einstellung „Mitgliedschafts-Datenschutz“). Für das Offline-Arbeiten werden sie zusätzlich im Browser des
Geräts gespeichert. Die **Anwendung** überträgt keine Daten an externe KI-Dienste oder Server in den USA.
Nur das **KI-Review auf GitHub** (siehe „Entwickeln und Testen“) schickt bei jedem Pull Request den
Code des PRs an die Anthropic-API (USA); im Projekt liegen dafür ausschließlich erfundene Testdaten.
Wer das nicht möchte, löscht `.github/workflows/review.yml` – die Freigabeprüfung läuft ohne KI. Im synchronisierten Modus liefert die HR-Software der Einrichtung die Daten über
die SCIM-Schnittstelle an rooted. Öffentliche Links zeigen nur die ausgewählten Felder und
Namen/Fotos nur von Personen, die der öffentlichen Anzeige zugestimmt haben. Schriften werden
vom eigenen Server geladen, nicht von externen Diensten. Der Rust-Kern läuft im Browser als
WebAssembly; die Datei kommt ebenfalls vom eigenen Server und rechnet nur auf dem Gerät.
Auch die Organigramm-Ansicht schickt nur die angezeigten Felder an den Browser (keine E-Mail-Adressen,
Zeitstempel oder Rechte) und Namen nur von Personen mit „Öffentliche Anzeige erlaubt“. Diese Regel
steht an einer einzigen Stelle im Rust-Kern (`kern/src/anzeige.rs`); nur die Testumgebung mit
erfundenen Daten zeigt alle Namen.

Jede gespeicherte Strukturänderung wird in der Tabelle `aenderungen` protokolliert (was, welche
Stelle, wann, durch welche Nutzer-Kennung). Name und E-Mail-Adresse werden dort **nicht**
gespeichert. Die Function `aenderungen` läuft auf demselben Appwrite-Server und schickt keine Daten
an Dritte.

**Externe Dienste in der README (nur Anzeige, keine Daten der Anwendung):** Die Statusanzeige
„Prüfen“ kommt von GitHub selbst. Die auskommentierten Live-Anzeigen (shields.io, star-history.com)
sind aus, solange das Repository privat ist; werden sie eingeschaltet, ruft GitHub die Bilder von
diesen Diensten ab und übermittelt dabei nur den öffentlichen Repository-Namen, keine Nutzerdaten
(GitHub leitet die Bilder über einen eigenen Proxy, die IP-Adresse der Leserinnen und Leser geht
nicht an die Dienste). Die Anwendung selbst lädt nichts von fremden Servern.

Aktuell (Entwicklungsstand) werden ausschließlich **erfundene Testdaten** verwendet.

## Bekannte Grenzen
- Die Anmeldung ist nur Voraussetzung für Rechte-Knöpfe: Das Organigramm selbst ist weiterhin ohne
  Anmeldung lesbar. Die Auth-Richtlinien (Passwortlänge, Sitzungsdauer) stellt man in der
  Appwrite-Konsole ein. Das Cookie zählt als technisch notwendig (keine Einwilligung nötig).
- Gespeichert werden bisher die **Struktur** (anlegen, verschieben, Abteilung, entfernen) und die
  **Inhalte** der Stellen (Titel, Aufgaben, Symbole, Markierung) sowie die **Person** je Stelle (eine Person je Stelle; Fotos, Einwilligung und weitere Besetzungen folgen).
- Die Function `aenderungen` läuft im Appwrite-Testprojekt (Git-Anbindung an `main`). Geprüft ist:
  Sie startet und weist Nicht-Mitglieder ab. Ein erfolgreicher Schreibvorgang mit echter
  Nutzersitzung ist noch nicht ausprobiert (die Entwicklungsumgebung erreicht Appwrite nicht direkt).
- Gleichzeitige Änderungen: Die Function verlässt sich darauf, dass Appwrite beim Abschluss einer
  Transaktion einen Konflikt meldet, wenn dieselbe Zeile (die Einrichtungszeile) inzwischen
  geändert wurde. Das ist noch nicht nachgeprüft.
- `.claude/settings.json` erlaubt Claude Code alle Aufrufe des Appwrite-MCP ohne Rückfrage
  (Wunsch des Auftraggebers; es gibt nur ein Testprojekt). **Wer rooted übernimmt und eine
  Live-Datenbank anbindet, sollte diese Freigabe entfernen.**
- Eine Anfrage darf höchstens 40 Änderungen enthalten (Grenze von Appwrite: 100 Vorgänge je
  Transaktion im kleinsten Tarif).
- Profilbilder sind erzeugte Platzhalter; echte Fotos kommen später über den Appwrite-Dateispeicher.
- Das Organigramm ist ohne Anmeldung lesbar (öffentlich). Außerhalb der Testumgebung erscheinen Namen
  deshalb nur bei Personen mit „Öffentliche Anzeige erlaubt“; die übrigen Karten zeigen nur die Position.
- Angemeldete Nutzer könnten Dateien in die Speicher-Buckets hochladen, auch ohne sie einer Person
  zuzuordnen. Das Aufräumen solcher Dateien kommt mit der Function `aufraeumen`.
- Farben der Einrichtung werden als `style`-Attribut gesetzt; die Content-Security-Policy erlaubt
  deshalb Inline-Stile (`style-src 'unsafe-inline'`). Skripte bleiben streng gesperrt.

## Verwendete Bibliotheken
<details>
<summary>Tabellen aufklappen (Rust-Kern und Function, App)</summary>

| Bibliothek | Version | Wofür | Lizenz |
|---|---|---|---|
| serde | 1.0.228 | Daten (JSON) lesen und schreiben | MIT oder Apache-2.0 |
| serde_json | 1.0.154 | JSON | MIT oder Apache-2.0 |
| (mittelbar) serde_core, serde_derive, itoa, memchr, zmij | siehe `Cargo.lock` | von serde_json benötigt | MIT / Apache-2.0 / Unlicense |
| openruntimes-types-for-rust (im Code `openruntimes`) | 1.0.3 | Anschluss der Function an die Appwrite-Laufzeit (nur Function) | MIT |
| appwrite (offizielles Rust-SDK) | 0.20.0 | Zugriff der Function auf Tabellen, Teams und Transaktionen | BSD-3-Clause |
| wasm-bindgen | 0.2.130 | Rust-Kern als WebAssembly mit JavaScript verbinden (nur `kern-wasm`) | MIT oder Apache-2.0 |
| tokio | 1.53.3 | führt das SDK aus (bringt das SDK ohnehin mit) | MIT |
| (mittelbar, nur Function) rund 150 Pakete, u. a. reqwest, hyper, rustls | siehe `Cargo.lock` | HTTP und TLS für das SDK | MIT / Apache-2.0 / BSD / ISC / Unicode-3.0 |

App (`anwendung/`, npm-Pakete, festgelegt in `anwendung/bun.lock`):

| Bibliothek | Version | Wofür | Lizenz |
|---|---|---|---|
| next | 16.4.6 | Rahmen der App (Seiten auf dem Server erzeugen) | MIT |
| react, react-dom | 19.2.9 | Oberfläche | MIT |
| typescript | 6.0.3 | Typprüfung beim Entwickeln (nur Entwicklung, nicht im Betrieb) | Apache-2.0 |
| @types/react, @types/react-dom | 19.2.18, 19.2.7 | Typbeschreibungen für React (nur Entwicklung) | MIT |
| @types/node | 22.20.7 | Typbeschreibung der Standardmodule (`node:fs` …), die Bun mitbringt (nur Entwicklung; kein Node.js) | MIT |
| (mittelbar) csstype, undici-types | 3.2.4, 6.21.0 | von den Typbeschreibungen benötigt (nur Entwicklung) | MIT |

TypeScript 6.0.3 ist bewusst gewählt statt der neueren 7.x: Version 6 ist die letzte in
JavaScript geschriebene Fassung, bringt keine weiteren Pakete mit und wird von Next.js direkt
unterstützt. TypeScript 7 (neu in Go geschrieben) lädt je Betriebssystem ein eigenes Programmpaket.

</details>

Alle Lizenzen sind mit der EUPL 1.2 vereinbar. Versionen sind exakt festgelegt und mindestens
14 Tage alt. Für die Function sind bewusst ältere Versionen gewählt, die noch mit Rust 1.83
bauen (neuere appwrite- und tokio-Versionen verlangen Rust 1.85 bzw. 1.88). Weitere (Appwrite-CLI, Appwrite-SDKs, Astro …) sind geplant und warten auf
Zustimmung, siehe Umsetzungsplan 12.1 und Roadmap.

Zum Bauen des WebAssembly-Kerns dient das Werkzeug `wasm-bindgen-cli` 0.2.130 (MIT oder
Apache-2.0, dasselbe Projekt wie `wasm-bindgen`); es läuft nur beim Bauen, nicht in der App.

Für die automatische Prüfung auf GitHub werden `actions/checkout` (MIT) und Bun 1.4.4 aus dem
offiziellen npm-Paket `bun` (MIT) verwendet; beides läuft nur auf GitHub, nicht in der Anwendung.
Das KI-Review nutzt die Aktion `anthropics/claude-code-action` (MIT, fest auf Commit von v1.0.97) und
die Anthropic-API (Dienst, kein Code im Projekt); auch sie läuft nur auf GitHub.

## Pflegestatus
Aktiv in Entwicklung. Zuletzt aktualisiert: 15.12.2026 (Anzeige-Aufbereitung und Einwilligung im Rust-Kern (#119); Grundsatz „Logik in Rust, Aussehen in Next.js“; Installierbare Web-App; Mitmach-Dateien, Entscheidungsnotizen; Anmeldung gehärtet; Änderungsprotokoll für Verwalter; Neue Leitung wählen; Personen und Inhalte von Stellen speichern; PostgreSQL als Datenbank-Engine festgelegt; Function einrichtung-anlegen; Anmeldung, Speichern der Struktur; Zielschema; alles in TypeScript, läuft nur mit Bun).

## Mitmachen
Siehe [CONTRIBUTING.md](CONTRIBUTING.md) (Fehler melden, Änderungen vorschlagen), [SECURITY.md](SECURITY.md)
(Sicherheitslücken vertraulich melden) und die Entscheidungsnotizen in [docs/entscheidungen/](docs/entscheidungen/).

## Lizenz
EUPL 1.2, siehe [LICENSE](LICENSE).

## Ansprechpartner
Wird von der einreichenden Einrichtung ergänzt.
