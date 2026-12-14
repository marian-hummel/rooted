# rooted – Organigramm für christliche Einrichtungen

> **Status: im Aufbau.** Der fachliche Kern (Baum, Rechte) ist fertig und getestet.
> Oberfläche, Datenbank-Anbindung und Website folgen. Den Gesamtplan finden Sie in
> [`docs/umsetzungsplan.md`](docs/umsetzungsplan.md).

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
| **Rust-Kern** (`kern/`): umgekehrter Baum mit fester Wurzel „Jesus“, Kreisschutz, Rechteprüfung | fertig, 57 automatische Tests |
| **Datenbankschema** (`appwrite/migrationen/`) | entworfen und geprüft, noch nicht in Appwrite angelegt |
| **Testdaten** (`scripts/testdaten_erzeugen.mjs`): erfundene Musterschule mit 45 Stellen | fertig |
| **Anwendung** (`anwendung/`, Next.js): Organigramm lesen, Suche, Einstellungen, Entwurf-Bearbeiten | als Vorschau online (Testdaten) |
| Offline-Abgleich, öffentliche Links, Website (Astro) | geplant |

## Voraussetzungen
Zum Entwickeln und Testen:
- **Rust** (aktuelle stabile Version, https://rustup.rs)
- **Bun** ab Version 1.4 (https://bun.sh) für Testdaten, Prüfskripte und die Anwendung. Bun ist dieselbe JavaScript-Laufzeit, die auch in Appwrite eingestellt ist.
  Alternativ funktionieren die Skripte unverändert mit **Node.js** ab Version 20
  (`node scripts/testdaten_erzeugen.mjs`, `node --test "scripts/tests/*.test.mjs"`).

Für den späteren Betrieb: ein Appwrite-Projekt (selbst gehostet oder Appwrite Cloud, Region
Frankfurt). Als JavaScript-Laufzeit ist dort **Bun** eingestellt (schneller als Node.js).
Details folgen mit der Installationsanleitung.

## Installation
Folgt, sobald die erste lauffähige Version existiert.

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
Prüft das Datenbankschema, die Testdaten und das Projekt selbst (keine Zugangsdaten im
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

## Datenschutzhinweis
Geplant: Alle Daten (Namen, Positionen, optional Fotos) liegen auf einem selbst betriebenen
Appwrite-Server der Einrichtung. Für das Offline-Arbeiten werden sie zusätzlich im Browser des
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
- Das Datenbankschema ist noch in keinem Appwrite-Projekt angelegt.

## Verwendete Bibliotheken
| Bibliothek | Version | Wofür | Lizenz |
|---|---|---|---|
| serde | 1.0.228 | Daten (JSON) lesen und schreiben | MIT oder Apache-2.0 |
| serde_json | 1.0.154 | JSON | MIT oder Apache-2.0 |
| (mittelbar) serde_core, serde_derive, itoa, memchr, zmij | siehe `Cargo.lock` | von serde_json benötigt | MIT / Apache-2.0 / Unlicense |

Alle Lizenzen sind mit der EUPL 1.2 vereinbar. Versionen sind exakt festgelegt und mindestens
14 Tage alt. Weitere (Next.js, Astro, Appwrite-SDK …) sind geplant, siehe Umsetzungsplan 12.1.

## Pflegestatus
Aktiv in Entwicklung. Zuletzt aktualisiert: 14.12.2026 (Auto-Deploy repariert, Anwendung auf Bun umgestellt).

## Lizenz
EUPL 1.2, siehe [LICENSE](LICENSE).

## Ansprechpartner
Wird von der einreichenden Einrichtung ergänzt.
