# rooted – Organigramm für christliche Einrichtungen

[![Prüfen](https://github.com/marian-hummel/rooted/actions/workflows/pruefen.yml/badge.svg?branch=main)](https://github.com/marian-hummel/rooted/actions/workflows/pruefen.yml)
[![README-Grafiken](https://github.com/marian-hummel/rooted/actions/workflows/widgets.yml/badge.svg)](https://github.com/marian-hummel/rooted/actions/workflows/widgets.yml)

<!--
  Anzeigen von shields.io/star-history.com: erst einschalten, wenn das Repository öffentlich ist
  (Kommentarzeichen entfernen, Repository-Namen ggf. ersetzen, siehe „Datenschutzhinweis“).
[![Letzter Commit](https://img.shields.io/github/last-commit/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/commits/main)
[![Offene Issues](https://img.shields.io/github/issues/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/issues)
[![Sterne](https://img.shields.io/github/stars/marian-hummel/rooted?style=social)](https://github.com/marian-hummel/rooted/stargazers)
-->

> **Status: im Aufbau, nur erfundene Testdaten.** Lesen, Suchen, Anmelden und Bearbeiten mit
> Speichern laufen; Offline-Arbeiten, öffentliche Links und Website folgen.

<table>
  <tr>
    <td><img src="docs/widgets/teststand.svg" alt="Teststand: Zahl der Tests je Bereich" width="100%"></td>
    <td><img src="docs/widgets/testanteil.svg" alt="Anteil Testcode am Code je Bereich" width="100%"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/widgets/commits.svg" alt="Commit-Heatmap der letzten 53 Wochen" width="100%"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/widgets/fortschritt.svg" alt="Fortschritt der Roadmap" width="100%"></td>
  </tr>
</table>

Die Grafiken erzeugt `bun scripts/readme_widgets.ts` aus dem Projekt selbst. „Testanteil“ ist
Testcode im Verhältnis zum übrigen Code, **keine** Testabdeckung.

## Wo steht was?
Jede Frage hat genau einen Ort:

| Frage | Ort |
|---|---|
| Was ist rooted, wie installiere und bediene ich es? | diese README |
| Was soll rooted fachlich können? | [`docs/umsetzungsplan.md`](docs/umsetzungsplan.md) |
| Wie ist es gebaut, wie erweitere ich es? | [`docs/architektur.md`](docs/architektur.md) |
| Wie richte ich Appwrite, Site und Functions ein? | [`docs/betrieb.md`](docs/betrieb.md) |
| Wie entwickle und teste ich, wie mache ich mit? | [`CONTRIBUTING.md`](CONTRIBUTING.md) |
| Warum wurde etwas grundsätzlich so entschieden? | [`docs/entscheidungen/`](docs/entscheidungen/) |
| Mit welchen Aufträgen (Prompts) ist es entstanden? | [`docs/entstehung.md`](docs/entstehung.md) |
| Was hat sich wann geändert? | [`CHANGELOG.md`](CHANGELOG.md) |
| Was kommt als Nächstes? | [GitHub-Issues](https://github.com/marian-hummel/rooted/issues), Reihenfolge und Stand in der [Roadmap auf GitHub](https://github.com/marian-hummel/rooted/milestones) (Tafel „Projects“) |
| Wie laufen Issues, Prüfung und Releases? | [`docs/workflow.md`](docs/workflow.md) |
| Wie soll ein neues Feature aussehen? | Entwurf in Penpot, Ablauf in [`docs/workflow.md`](docs/workflow.md) („Design first“) |
| Sicherheitslücke melden | [`SECURITY.md`](SECURITY.md) |
| Regeln für die KI-Mitarbeit | [`CLAUDE.md`](CLAUDE.md) |

## Was macht die Anwendung, für wen ist sie gedacht?
Ein Organigramm für christliche Schulen, Kitas und Organisationen, aufgebaut als umgekehrter
Baum: Die Wurzel ist Jesus, Leitung steht *unter* den Mitarbeitenden (dienende Leitung).
Mitarbeitende lassen sich anlegen, suchen und filtern. Abteilungen (z. B. Realschule, Kita,
Verwaltung) erscheinen als Gruppen. Schriften, Farben und Logo passen sich der eigenen CI an.
Geplant: Arbeiten ohne Internet, Übernahme aus einer HR-Software (SCIM) und öffentliches Teilen
mit frei wählbaren Inhalten.

## Aufbau des Projekts
```
kern/          Rust: alle Fachregeln (Baum, Rechte, Änderungen, Freigabe, Anzeige, Abgleich)
kern-wasm/     derselbe Kern als WebAssembly für den Browser
funktionen/    Appwrite-Functions in Rust: aenderungen (Schreibweg), aufraeumen (Speicher)
anwendung/     Next.js-App in TypeScript (läuft mit Bun)
appwrite.config.json  Tabellen und Speicher-Buckets für Appwrite
scripts/       Testdaten, Prüfbefehl, Bau- und Packhilfen, README-Grafiken (TypeScript)
docs/          Doku (siehe „Wo steht was?“); widgets/ = erzeugte Grafiken
```

## Voraussetzungen
- **Bun** ab 1.4 (https://bun.sh) – für App, Skripte und Tests. Node.js wird nicht gebraucht.
- **Rust** (stabil, https://rustup.rs); für Functions und WebAssembly zusätzlich Rust 1.83
  (Einzelheiten in [`CONTRIBUTING.md`](CONTRIBUTING.md)).
- Für den Betrieb: ein **Appwrite**-Projekt, selbst gehostet mit PostgreSQL oder Appwrite Cloud
  (Frankfurt).

## Installation
1. Appwrite-**Testprojekt** anlegen, Tabellen und Testdaten einspielen, App als Site und die
   Functions einrichten – Schritt für Schritt in [`docs/betrieb.md`](docs/betrieb.md).
2. Lokal ausprobieren:
   ```bash
   cd anwendung && bun install --frozen-lockfile
   ```
   ```bash
   cd anwendung && bun --bun run dev
   ```
   Die App läuft dann unter http://localhost:3000 (Zugangsdaten nur über `.env`).

## Konfiguration
Nur über Umgebungsvariablen, Vorlage: [`.env.example`](.env.example). Ohne ausdrückliche
Live-Einstellung (`UMGEBUNG=live` **und** `ROOTED_LIVE_BESTAETIGT=ja`) wird immer die
Testdatenbank verwendet. Zugangsdaten gehören nie ins Projekt.

## Bedienung
- **Installieren:** Im Browser „App installieren“ bzw. auf dem iPhone Teilen → „Zum Home-Bildschirm“.
  Ohne Internet erscheint bisher nur eine Hinweisseite.
- **Verschieben/Zoomen:** Ziehen, Mausrad/Trackpad, Strg + Mausrad, Zwei-Finger-Pinch, Knöpfe unten Mitte.
- **Leitung antippen:** klappt die Unterstellten ein oder aus; das „i“ zeigt Aufgaben und Symbole.
- **Suche (oben Mitte):** tippen oder `/` bzw. Strg+K; Filter über das Symbol rechts; Enter springt zum Treffer.
- **Einstellungen (oben rechts):** Stil (*Wie ein Baum* oder *Schlicht*), Schriften, Farben, Logo,
  Sprachen. Bei schlechtem Kontrast (WCAG AA) erscheint ein Hinweis. Mit dem Recht
  „Erscheinungsbild bearbeiten“ speichert „Für alle speichern“ das Aussehen für die ganze
  Einrichtung (das Logo bleibt auf dem Gerät). Die Anzeigesprache folgt dem Browser.
- **Legende (unten rechts):** Abteilungsfarben, Markierungen, Symbole.
- **Anmelden/Abmelden (oben rechts):** E-Mail und Passwort. Konten legt die Einrichtung in Appwrite an
  (Mitglied im Team der Einrichtung). Abmelden löscht die lokalen Daten des Geräts.
- **Bearbeiten (unten links, nur mit Recht):** Stellen anlegen, verschieben (Feld „Leitung“),
  Abteilung, Titel, Aufgaben, Symbole, Markierung, Person (Vor-/Nachname), entfernen; „Speichern“
  schreibt auf den Server.
- **Protokoll (oben rechts, nur Verwalter):** letzte Änderungen mit Nutzer-Kennung (ohne Namen).
- **Rechte:** Eine Einrichtung ist ein Appwrite-Team, jedes Recht eine Team-Rolle
  ([`docs/architektur.md`](docs/architektur.md), Abschnitt „Rechte“).

## Datenschutzhinweis
- Alle Daten (Namen, Positionen, später Fotos) liegen im Appwrite der Einrichtung – selbst
  gehostet oder Appwrite Cloud in Frankfurt mit Auftragsverarbeitungsvertrag. Dateien werden dort
  verschlüsselt und auf Viren geprüft.
- Die **Anwendung** schickt keine Daten an externe KI-Dienste oder Server in den USA und lädt nichts
  von fremden Servern (Schriften, Skripte und der Rust-Kern kommen vom eigenen Server).
- Das Protokoll speichert nur die Nutzer-Kennung, nicht Name oder E-Mail.
- Ohne Anmeldung zeigt das Organigramm außerhalb der Testumgebung Namen nur von Personen mit
  „Öffentliche Anzeige erlaubt“.
- Der Zwischenspeicher der installierten App enthält nur Programmdateien, keine Daten der Einrichtung.
- Nur das **KI-Review auf GitHub** schickt bei jedem Pull Request den Code an die Anthropic-API (USA);
  im Projekt liegen nur erfundene Testdaten. Abschalten: `.github/workflows/review.yml` löschen.
- Die auskommentierten Anzeigen (shields.io, star-history.com) übermitteln eingeschaltet nur den
  öffentlichen Repository-Namen; GitHub lädt sie über einen eigenen Proxy.
- **Entwürfe in Penpot** (Mockups vor dem Programmieren) enthalten nur erfundene Daten; sie liegen
  dort, wo die Einrichtung Penpot betreibt (selbst gehostet oder penpot.app).
- Aktuell werden ausschließlich **erfundene Testdaten** verwendet.

## Bekannte Grenzen
- Das Organigramm ist ohne Anmeldung lesbar; die Anmeldung schaltet nur das Bearbeiten frei.
- Gespeichert werden Struktur, Inhalte der Stellen und **eine** Person je Stelle; Fotos,
  Einwilligung und Mehrfachbesetzungen folgen.
- Ein erfolgreicher Schreibvorgang mit echter Nutzersitzung ist noch nicht ausprobiert; ebenso, ob
  Appwrite gleichzeitige Änderungen derselben Einrichtung zuverlässig als Konflikt meldet.
- Höchstens 40 Änderungen je Speichern (Appwrite: 100 Vorgänge je Transaktion im kleinsten Tarif).
- Profilbilder sind erzeugte Platzhalter.
- Angemeldete Nutzer könnten Dateien hochladen, ohne sie einer Person zuzuordnen (Aufräumen: #18).
- Die Content-Security-Policy erlaubt Inline-Stile (`style-src 'unsafe-inline'`) für die Farben der
  Einrichtung; Skripte bleiben streng gesperrt.
- `.claude/settings.json` erlaubt der KI alle Appwrite-Aufrufe ohne Rückfrage – bei einer
  Live-Datenbank entfernen.

## Verwendete Bibliotheken
<details>
<summary>Tabellen aufklappen</summary>

Rust (Kern, Functions), festgelegt in `Cargo.lock`:

| Bibliothek | Version | Wofür | Lizenz |
|---|---|---|---|
| serde, serde_json | 1.0.228, 1.0.154 | JSON lesen und schreiben | MIT oder Apache-2.0 |
| openruntimes-types-for-rust | 1.0.3 | Anschluss an die Appwrite-Laufzeit (nur Functions) | MIT |
| appwrite (Rust-SDK) | 0.20.0 | Tabellen, Teams, Transaktionen (nur Functions) | BSD-3-Clause |
| tokio | 1.53.3 | führt das SDK aus | MIT |
| wasm-bindgen | 0.2.130 | Kern als WebAssembly (nur `kern-wasm`) | MIT oder Apache-2.0 |
| (mittelbar) u. a. reqwest, hyper, rustls, itoa, memchr | siehe `Cargo.lock` | HTTP/TLS für das SDK, JSON | MIT / Apache-2.0 / BSD / ISC / Unicode-3.0 / Unlicense |

App (`anwendung/`), festgelegt in `anwendung/bun.lock`:

| Bibliothek | Version | Wofür | Lizenz |
|---|---|---|---|
| next | 16.4.6 | Rahmen der App (Server-Rendering) | MIT |
| react, react-dom | 19.2.9 | Oberfläche | MIT |
| typescript | 6.0.3 | Typprüfung (nur Entwicklung) | Apache-2.0 |
| @types/react, @types/react-dom, @types/node | 19.2.18, 19.2.7, 22.20.7 | Typbeschreibungen (nur Entwicklung) | MIT |

Werkzeuge, nicht in der App: `wasm-bindgen-cli` 0.2.130 (MIT/Apache-2.0) zum Bauen des
WebAssembly-Kerns; auf GitHub `actions/checkout` (MIT), Bun 1.4.4 (MIT) und für das KI-Review
`anthropics/claude-code-action` (MIT, fest auf v1.0.97).

Alle Lizenzen sind mit der EUPL 1.2 vereinbar; Versionen exakt festgelegt und mindestens 14 Tage
alt. Für die Functions sind ältere Versionen gewählt, die noch mit Rust 1.83 bauen.
</details>

## Pflegestatus
Aktiv in Entwicklung. Zuletzt aktualisiert: 16.12.2026 (Erst Entwurf in Penpot, dann bauen).

## Lizenz
EUPL 1.2, siehe [LICENSE](LICENSE).

## Ansprechpartner
Wird von der einreichenden Einrichtung ergänzt.
