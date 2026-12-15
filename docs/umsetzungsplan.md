# Umsetzungsplan „rooted“

> Stand: 14.12.2026 · Status: **Version 3** – Fachkonzept abgestimmt; technische Umsetzung
> auf Appwrite-Funktionen umgestellt (siehe [`architektur.md`](architektur.md)), nächste
> Schritte in der [Roadmap auf GitHub](https://github.com/marian-hummel/rooted/milestones). Offene Fragen in Abschnitt 13 · Lizenz: EUPL 1.2

Dieses Dokument beschreibt, wie die Organigramm-Software gebaut wird. Es ist bewusst so
geschrieben, dass auch Nicht-Entwickler den Aufbau nachvollziehen können.

---

## 1. Idee in einem Satz

Ein Organigramm für christliche Einrichtungen, das **umgekehrt** aufgebaut ist: Die Wurzel
ist **immer Jesus**, darauf stehen die Abteilungen und Mitarbeitenden, und Leitung steht
**unter** den Menschen, denen sie dient (dienende Leitung, Mk 10,43–45). Es funktioniert auch
**ohne Internet** und gleicht sich später ab.

**Name: rooted** – „in ihm verwurzelt und gegründet“ (Kol 2,7, engl. *rooted and built up in him*).

```
   ┌─ Realschule ──────────────┐ ┌─ Kita ───────────────┐ ┌─ Verwaltung ─────────┐
   │ Lehrkraft Lehrkraft  …    │ │ Erzieherin Erzieher  │ │ Sekretariat  Technik │
   │        \     |    /       │ │       \     /        │ │        \     /       │
   │     Realschulleitung      │ │     Kitaleitung      │ │  Verwaltungsleitung  │
   └────────────┬──────────────┘ └─────────┬────────────┘ └──────────┬───────────┘
                 \__________________________|_________________________/
                                    Geschäftsführung
                                            |
                                  ══════  Jesus  ══════        ← Wurzel, immer da
```

## 2. Funktionsumfang (Version 1)

1. **Umgekehrter Baum** mit fester, nicht löschbarer Wurzel „Jesus“.
2. **Abteilungen** (z. B. Realschule, Kita, Verwaltung) als farbig umrahmte Gruppen im Baum –
   auf einen Blick sichtbar, wer wem zugehört und wer wen leitet. Ein- und ausklappbar.
3. **Personenkarte** nach Vorlage `docs/vorlagen/personenkarte.png`: rundes Bild
   (Silhouette, wenn kein Foto), Vor- und Nachname fett, Position grau in Klammern.
4. **Mitarbeitende anlegen** mit wenigen Klicks: „+“ an einer Karte → Person darüber einfügen.
5. **Verschieben** per Ziehen oder „Neue Leitung wählen“ (mit Schutz gegen Kreise).
6. **Rollen/Positionen** setzen (Schulleitung, Lehrkraft, Erzieherin, Hausmeister …).
7. **Suche** nach Name, Position, Abteilung – sofort, auch offline.
8. **Filter** nach Abteilung, Position, Standort, „unbesetzte Stellen“.
9. **Offline-first**: Anlegen und Bearbeiten ohne Internet, späterer Abgleich.
10. **Datenquelle umschaltbar**: *Manuell* **oder** *Synchronisiert* (SCIM-Schnittstelle,
    siehe Abschnitt 6). Im synchronisierten Modus ist die Struktur nicht manuell änderbar.
11. **Fein einstellbare Rechte**: Neue Konten dürfen standardmäßig **nur lesen**.
12. **Öffentliches Teilen** per Link, mit Auswahl, was sichtbar ist (Abteilungen, Namen,
    Rollen, Bilder …).
13. **Website** (Astro) mit Vorstellung, Dokumentation und „Anmelden“-Knopf zur App.
14. **Eigenes Erscheinungsbild (CI)** pro Einrichtung: Schriftarten für Überschriften
    (Abteilungen) und für Namen/Texte, Farben, Logo – ohne Programmierkenntnisse einstellbar.
15. **Mehrsprachigkeit**: Oberfläche und Inhalte (Positionen, Abteilungsnamen …) in mehreren
    Sprachen; angezeigt wird die Standardsprache des jeweiligen Nutzers.

Nicht in Version 1: Druck/PDF-Export, Historie („Wie sah es vor einem Jahr aus?“).

## 3. Technik

| Teil | Technik | Aufgabe |
|---|---|---|
| Website | **Astro** (statisch erzeugt) | Vorstellung, Dokumentation, Anmelden |
| App | **Next.js** (App Router, SSR) + React | Organigramm ansehen, bearbeiten, teilen |
| Backend | **Appwrite** | Anmeldung, Teams/Rechte, Datenbank, Fotos, Realtime, Functions |
| Eigene Logik | **Rust** (Appwrite-Functions + WebAssembly im Browser) | Regeln, Abgleich, SCIM, Freigaben |
| Lokale Daten | **IndexedDB** im Browser | Offline-Arbeiten |
| JavaScript-Laufzeit | **Bun** (lokal und in Appwrite) | Skripte, Tests, Bauen von App und Website (`bun install`, `bun.lock`) |
| Sprache (außer Rust) | **TypeScript** (seit 14.12.2026) | App, Website (Astro), Tests und Hilfsskripte; Typprüfung beim Entwickeln |

Der Auftraggeber hat diese Abweichung vom Standard der Projektregeln ausdrücklich freigegeben.
Begründung und Vorteile stehen in `CLAUDE.md` (Abschnitt „Projektspezifische Abweichung“) und
in `docs/entstehung.md`.

### 3.1 Warum Rust zweimal läuft

Ein gemeinsames Rust-Modul **`kern`** enthält die gesamte Fachlogik:

- Baum-Regeln (genau eine Wurzel „Jesus“, keine Kreise, keine verwaisten Karten),
- Anwenden und Zusammenführen von Änderungen (Konfliktlösung),
- Rechteprüfung (wer darf was in welchem Modus),
- Such-Index und Filter,
- Berechnung der Baum-Anordnung inkl. Abteilungsrahmen (Layout),
- Freigabe-Filter für öffentliche Links.

Es wird **zweimal übersetzt**: als **WebAssembly** für den Browser (läuft offline) und als Teil
der **Appwrite-Functions** (prüft verbindlich auf dem Server). Browser und Server können sich so
nie widersprechen.

## 4. Architektur

```
  ┌──────────────────────┐        ┌───────────────────────────────────────────┐
  │ Website (Astro)       │  Link  │ App (Next.js, SSR)                         │
  │ www.<domain>          │ ─────► │ app.<domain>                               │
  │ Vorstellung, Doku     │        │  ├─ Server: erste Seite fertig gerendert   │
  └──────────────────────┘        │  ├─ Service Worker: App offline verfügbar   │
                                  │  ├─ IndexedDB: lokale Daten + Ausgang       │
  Öffentlicher Link  ───────────► │  ├─ /teilen/<code>: öffentliche Ansicht     │
  (ohne Anmeldung)                │  └─ kern.wasm (Rust)                        │
                                  └──────────────┬──────────────────────────────┘
                                                 ▼
                                  ┌───────────────────────────────────────────┐
                                  │ Appwrite                                   │
                                  │  ├─ Auth + Teams (Rollen)                  │
                                  │  ├─ TablesDB (Daten)                       │
                                  │  ├─ Storage (Fotos, Logo, Schriften)       │
                                  │  ├─ Sites (hostet Website und App)         │
                                  │  ├─ Realtime (Live-Aktualisierung)         │
                                  │  └─ Functions (Rust):                      │
                                  │       • aenderungen – jede Strukturänderung (online + offline)
                                  │       • scim     – SCIM-2.0-Schnittstelle   │
                                  │       • import   – Dateien/Abruf (CSV, JSON)│
                                  │       • teilen   – öffentliche Ansicht filtern
                                  └──────────────▲─────────────────────────────┘
                                                 │ SCIM 2.0 (Standard)
                        ┌────────────────────────┴───────────────────────┐
                        │ HR-/Verwaltungssoftware, z. B. Atlantis,        │
                        │ Identitätsdienste, oder ein Umwandlungsskript   │
                        └────────────────────────────────────────────────┘
```

### 4.1 Schnell laden (SSR + lokal)

- **Erster Besuch**: Next.js rendert das Organigramm auf dem Server (Anmeldung über
  Appwrite-Sitzungs-Cookie) → sofort sichtbar. Öffentliche Links werden ebenfalls per SSR
  ausgeliefert und sind damit auch ohne JavaScript lesbar.
- **Jeder weitere Besuch**: App aus dem Service-Worker-Zwischenspeicher, Daten aus IndexedDB →
  praktisch ohne Wartezeit, auch ohne Netz. Abgleich im Hintergrund.

### 4.2 Offline-first und Abgleich

Appwrite bietet (Stand heute) **keinen fertigen Offline-Abgleich für Web-Apps**. Er wird deshalb
einfach und nachvollziehbar selbst gebaut – auf Basis von Appwrite-Functions und Realtime:

1. Jede Bearbeitung wird **sofort lokal** gespeichert und zusätzlich als **Änderung** in eine
   Warteschlange („Ausgang“) geschrieben, z. B. `{ "art": "stelle_verschieben", "id": "X", "neue_leitung": "Y" }` (Typ `Aenderung` im Kern).
2. Jede Änderung bekommt einen **Zeitstempel** (hybride logische Uhr) und die Geräte-ID.
3. Sobald Internet da ist, schickt die App den Ausgang an die Function **`aenderungen`** (Rust).
   Online passiert genau dasselbe, nur sofort – es gibt keinen zweiten Schreibweg.
4. `aenderungen` prüft Rechte und Regeln (mit `kern`), übernimmt gültige Änderungen und antwortet mit
   allen Änderungen, die das Gerät noch nicht kennt.
5. Über **Appwrite Realtime** erfahren andere geöffnete Geräte sofort davon.

**Konfliktregeln:**

| Fall | Regel |
|---|---|
| Zwei Personen ändern **verschiedene Felder** derselben Karte | Beide Änderungen bleiben. |
| Zwei Personen ändern **dasselbe Feld** | Die spätere Änderung gewinnt; die andere erscheint unter „Nicht übernommen“. |
| Verschieben würde einen **Kreis** erzeugen | Spätere Verschiebung wird abgelehnt, mit Hinweis. |
| Karte gelöscht, offline aber noch bearbeitet | Löschen gewinnt; Bearbeitung erscheint unter „Nicht übernommen“. |
| Synchronisierter Modus aktiv, offline wurde Struktur geändert | Änderung wird abgelehnt. |

## 5. Abteilungen und Darstellung

- Eine **Abteilung** (Realschule, Kita, Verwaltung …) hat Name, Farbe, Reihenfolge und
  optional eine Leitungsstelle.
- Jede Stelle gehört zu genau einer Abteilung (oder zu keiner, z. B. die Geschäftsführung).
- Darstellung: Jede Abteilung erscheint als **farbiger Rahmen** um ihren Zweig, mit
  Überschrift. Abteilungen lassen sich einklappen (zeigt dann nur Leitung + Anzahl Personen).
- Die Leitungsbeziehung (wer leitet wen) ist unabhängig von der Abteilung gespeichert. So sind
  auch abteilungsübergreifende Leitungen möglich (z. B. die Verwaltungsleitung leitet die
  Hausmeister beider Standorte); sie werden als Linie über den Rahmen hinweg gezeichnet.
- Das Layout (umgekehrter Baum, Abstände, Rahmen) berechnet `kern` – ohne Zusatzbibliothek.

## 6. Datenquelle: Manuell oder Synchronisiert (SCIM)

Pro Einrichtung gibt es eine Einstellung `datenquelle = manuell | synchronisiert`.
Umschalten dürfen nur Admins, mit Vorschau („Was würde sich ändern?“).

### 6.1 Offener Standard statt Einzelanbindung

Statt für jede Software eine eigene Anbindung zu bauen, bietet rooted eine
**SCIM-2.0-Schnittstelle** an (RFC 7643/7644, offener Standard für den Austausch von
Personen- und Gruppendaten). Damit lässt sich praktisch alles anschließen:

| Weg | Für wen |
|---|---|
| **Direkt per SCIM** | Systeme, die SCIM bereits sprechen (z. B. viele Identitätsdienste und HR-Systeme). |
| **Umwandlungsskript** | Systeme ohne SCIM (z. B. Atlantis vom Softwarehaus Heiner – Exportmöglichkeiten noch zu prüfen): Export → kleines Skript wandelt in SCIM um → sendet an rooted. Wir liefern ein Beispielskript mit. |
| **Datei-Import** (CSV/JSON) | Einmalige Übernahme oder Systeme, die nur Dateien exportieren. Nutzt intern dieselbe Logik. |

So bleibt rooted offen, und Anpassungen an eine bestimmte Software passieren **außerhalb** der
Anwendung – jede Einrichtung kann ihr eigenes Umwandlungsskript (auch mit KI) schreiben.

### 6.2 Was über SCIM übertragen wird

| SCIM-Feld | Bedeutung in rooted |
|---|---|
| `User` (`name.givenName`, `name.familyName`, `title`) | Person mit Vor-/Nachname und Position |
| `externalId` | Eindeutige Kennung aus dem Quellsystem (Zuordnung beim Abgleich) |
| `enterprise:manager` | **Wer leitet diese Person** → Baumstruktur |
| `enterprise:department` bzw. `Group` | **Abteilung** (Realschule, Kita …) |
| `photos` | **Foto** – wird abgerufen und in Appwrite Storage gespeichert |
| `active` | Ausgeschiedene Personen werden ausgeblendet statt hart gelöscht |

- Die Function **`scim`** (Rust) stellt die Endpunkte `/Users` und `/Groups` bereit, geschützt
  durch einen geheimen Schlüssel pro Einrichtung (wird nur einmal angezeigt, jederzeit erneuerbar).
- Personen ohne Leitung im Quellsystem werden an die oberste Stelle (z. B. Geschäftsführung)
  bzw. direkt auf die Wurzel „Jesus“ gesetzt.
- Ein **Abgleich-Protokoll** zeigt Admins, was wann übernommen oder abgelehnt wurde.

### 6.3 Was im synchronisierten Modus noch bearbeitet werden darf

- **Struktur, Personen, Positionen, Abteilungen**: nur über die Schnittstelle. Die Sperre gilt
  **auf dem Server** (Appwrite-Zeilenrechte + Prüfung in der Function `aenderungen`), nicht nur in der Oberfläche.
- **Fotos**: kommen über die Schnittstelle, können aber **zusätzlich** in rooted geändert werden –
  sofern die Rolle das Recht „Fotos bearbeiten“ hat. Eine manuelle Foto-Änderung wird markiert und
  vom nächsten Abgleich nicht überschrieben (einstellbar).
- **Darstellung** (Erscheinungsbild, Reihenfolge der Abteilungen) und **Übersetzungen**:
  bleiben bearbeitbar.

## 7. Rechte

Rechte werden pro **Rolle** vergeben; Admins können eigene Rollen anlegen und Häkchen setzen.
**Jedes neue Konto bekommt automatisch die Rolle „Lesen“** – sonst nichts.

| Recht | Lesen (Standard) | Bearbeitung | Admin |
|---|:-:|:-:|:-:|
| Organigramm ansehen, suchen, filtern | ✔ | ✔ | ✔ |
| Personen/Stellen anlegen, ändern, verschieben (nur manueller Modus) | | ✔ | ✔ |
| Abteilungen verwalten (nur manueller Modus) | | ✔ | ✔ |
| Fotos bearbeiten (in beiden Modi) | | einstellbar | ✔ |
| Öffentliche Links erstellen/widerrufen | | einstellbar | ✔ |
| Nutzer einladen, Rollen vergeben | | | ✔ |
| Datenquelle umschalten, SCIM-Schlüssel verwalten | | | ✔ |
| Erscheinungsbild (Schriften, Farben, Logo) bearbeiten | | einstellbar | ✔ |
| Übersetzungen bearbeiten | | einstellbar | ✔ |
| Eigene Sprache wählen | ✔ | ✔ | ✔ |

Technisch: **Appwrite Teams** – eine Einrichtung = ein Team, jedes Recht = eine **Team-Rolle**
(z. B. `fotos_bearbeiten`), `owner` = Admin. Einladen und Rollen vergeben übernimmt Appwrite.
„Rollen“ wie *Bearbeitung* sind in der Oberfläche Vorlagen, die mehrere Team-Rollen setzen.
Die Struktur wird nur über die Function `aenderungen` geschrieben, die **bei jedem Aufruf** mit
dem Kern prüft. Erscheinungsbild und Fotos schreibt die App direkt; Appwrite prüft dabei die
Team-Rolle über Zeilen- bzw. Dateirechte. Rechte können auf einzelne Abteilungen beschränkt
werden (Team-Rolle `abt_<abteilung>`, z. B. Kitaleitung darf nur die Kita bearbeiten).
Einzelheiten: [`architektur.md`](architektur.md), Abschnitt 6.

## 8. Öffentliches Teilen

- Berechtigte erstellen einen **Freigabe-Link** (`app.<domain>/teilen/<zufälliger Code>`).
- Pro Link wird ausgewählt:
  - **welche Abteilungen** sichtbar sind (alle oder Auswahl),
  - **welche Felder**: Namen (voll / nur Vorname / ausblenden), Positionen/Rollen, Bilder,
    Abteilungsnamen, unbesetzte Stellen,
  - optional ein **Ablaufdatum**.
- Links sind jederzeit **widerrufbar**; mehrere Links mit unterschiedlicher Auswahl sind möglich
  (z. B. einer für die Website mit Abteilungen und Rollen, einer für Eltern mit Namen und Bildern).
- **Datenschutz-Grundsatz**: Der Server (Function `teilen`) schickt **nur** die freigegebenen
  Felder – ausgeblendete Daten verlassen den Server nie, auch nicht versteckt im Quelltext.
- **Einwilligung pro Person**: Name und Bild einer Person erscheinen öffentlich nur, wenn bei ihr
  „Öffentliche Anzeige erlaubt“ gesetzt ist (Standard: aus). Sonst erscheint die Karte nur mit
  Position und Silhouette.
- Optional: Einbetten auf der eigenen Website per `<iframe>`.

## 8a. Erscheinungsbild (CI) pro Einrichtung

Admins (bzw. Rollen mit dem Recht „Erscheinungsbild bearbeiten“) passen unter
**Einstellungen → Erscheinungsbild** alles an die CI ihrer Organisation an, mit Live-Vorschau:

| Einstellung | Beispiel |
|---|---|
| **Schrift für Überschriften** (Abteilungen, Wurzel, große Namen) | eigene Schrift der Organisation |
| **Schrift für Namen und Texte** (Personenkarten, Positionen) | z. B. Roboto (Standard) |
| **Farben**: Hauptfarbe, Akzentfarbe, Hintergrund, Text, Linien, Karten-Hintergrund | Hex-Werte oder Farbwähler |
| **Abteilungsfarben** | je Abteilung eine Farbe für Rahmen und Überschrift |
| **Logo** | erscheint in der Kopfzeile und in öffentlichen Ansichten |

Umsetzung:
- Schriften werden als Datei (**WOFF2**, alternativ TTF/OTF) hochgeladen und in **Appwrite
  Storage** abgelegt – geladen vom eigenen Server, **nie von Google Fonts o. Ä.** (Datenschutz).
  Mitgeliefert werden einige freie Schriften (z. B. Roboto, Source Sans 3, Merriweather), damit es
  ohne Upload gleich funktioniert.
- Hinweis beim Upload: Die Einrichtung muss die **Lizenz für die Webnutzung** der Schrift besitzen.
- Technisch werden die Einstellungen als **CSS-Variablen** gesetzt (z. B. `--farbe-haupt`,
  `--schrift-ueberschrift`) – schon beim Server-Rendering, damit nichts „aufblitzt“.
- `kern` prüft den **Kontrast** zwischen Text- und Hintergrundfarbe (Barrierefreiheit, WCAG AA)
  und warnt, wenn Texte schlecht lesbar wären.
- Öffentliche Links verwenden dasselbe Erscheinungsbild – passend zur Website der Einrichtung.
- Das Erscheinungsbild bleibt auch im synchronisierten Modus frei einstellbar und funktioniert
  offline (Schriften werden vom Service Worker zwischengespeichert).

## 8b. Mehrsprachigkeit

Zwei Ebenen:

1. **Oberfläche** (Knöpfe, Menüs, Hinweise): Übersetzungsdateien je Sprache
   (`app/sprachen/de.json`, `en.json` …). Start mit **Deutsch und Englisch**; weitere Sprachen
   kann jede Einrichtung durch eine neue Datei ergänzen (gut mit KI übersetzbar). Ohne
   Zusatzbibliothek, in wenigen Zeilen selbst gebaut.
2. **Inhalte** (Positionen wie „Schulleitung“, Abteilungsnamen, Beschriftung der Wurzel):
   Jedes dieser Felder kann pro Sprache einen eigenen Text haben, z. B.
   `{ "de": "Schulleitung", "en": "Head of School", "uk": "Директор школи" }`.

Regeln:
- Die Einrichtung legt fest, **welche Sprachen** aktiv sind und welche die **Standardsprache** ist.
- Angezeigt wird die **Sprache des Nutzers** (in seinem Profil gespeichert, beim ersten Mal aus
  dem Browser übernommen). Fehlt eine Übersetzung, erscheint die Standardsprache der Einrichtung.
- Personennamen werden nie übersetzt.
- Die Suche findet Begriffe in allen aktiven Sprachen.
- Öffentliche Links zeigen die Sprache des Betrachters (Browser) mit Umschalter; die verfügbaren
  Sprachen lassen sich pro Link einschränken.
- Im synchronisierten Modus kommt der Text der Standardsprache aus der Schnittstelle;
  **Übersetzungen dürfen zusätzlich in rooted gepflegt werden** (Recht „Übersetzungen bearbeiten“),
  denn HR-Systeme liefern meist nur eine Sprache. *(Annahme – bitte bestätigen)*
- Ein Übersichtsbildschirm „Fehlende Übersetzungen“ hilft beim Nachpflegen.

## 9. Datenmodell (Appwrite TablesDB)

| Tabelle | Wichtige Felder |
|---|---|
| `einrichtungen` (Zeilen-ID = Team-ID) | name, datenquelle (manuell/synchronisiert), fotos_manuell_ueberschreibbar, sprachen, standardsprache, wurzel_beschriftung (je Sprache, Standard „Jesus“) |
| `erscheinungsbild` (Zeilen-ID = Team-ID) | schrift_ueberschrift (Datei-ID), schrift_text (Datei-ID), logo (Datei-ID), farbe_haupt, _akzent, _hintergrund, _text, _linien, _karte |
| `abteilungen` | einrichtung, name (je Sprache), farbe, reihenfolge, externe_id |
| `stellen` (Karten im Baum) | einrichtung, titel (je Sprache), **geleitet_von** (Stelle darunter oder Wurzel), abteilung, standort, sortierung, quelle, externe_id |
| `personen` | vorname, nachname, foto (Datei-ID), foto_manuell, e-mail (optional), externe_id, aktiv, oeffentlich_erlaubt |
| `besetzungen` | stelle, person, anteil (optional) |
| `freigaben` | einrichtung, code (nur als Hash gespeichert), abteilungen, felder, ablauf, widerrufen |
| `aenderungen` | Protokoll aller Änderungen (wer, wann, was, Quelle, Gerät, übernommen/abgelehnt mit Grund) |

Rollen und Rechte stehen **nicht** in einer Tabelle, sondern sind Team-Rollen in Appwrite.
Die vollständige Definition steht in `appwrite.config.json`.

Die Wurzel „Jesus“ ist **kein** Datensatz, der gelöscht werden könnte, sondern fest im `kern`
verankert. Mehrere Einrichtungen (z. B. Träger mit Schule und Kita an verschiedenen Orten) sind
über Appwrite Teams möglich; der Normalfall ist **eine Einrichtung mit mehreren Abteilungen**.

Datenbank-Änderungen nur über `appwrite.config.json` (Format der Appwrite-CLI), zuerst im
Test-Projekt übertragen; Datenumbauten zusätzlich als nummeriertes Skript in `appwrite/migrationen/`.

## 10. Projektaufbau (ein Repository)

```
rooted/
├─ kern/                    Rust: Fachregeln (→ WebAssembly + Functions)   [vorhanden]
├─ appwrite.config.json     Datenbank und Speicher (Appwrite-CLI)          [vorhanden]
├─ scripts/                 Testdaten und Prüfungen                       [vorhanden]
├─ docs/                    Plan, Architektur, Roadmap, Entstehung         [vorhanden]
├─ .github/workflows/       automatische Prüfung bei jedem Push           [vorhanden]
├─ funktionen/              Rust-Functions: aenderungen, teilen, scim …   [Roadmap Phase 3+]
├─ app/                     Next.js: die eigentliche Anwendung            [Roadmap Phase 4]
├─ website/                 Astro: Vorstellung + Dokumentation            [Roadmap Phase 10]
└─ beispiele/umwandlung/    Beispielskript: Export → SCIM                 [Roadmap Phase 9]
```

Ordner entstehen erst, wenn es Inhalt für sie gibt – keine leeren Platzhalter.

## 11. Test- und Live-Daten, Datenschutz, Sicherheit

**Test/Live**
- Zwei getrennte **Appwrite-Projekte**: `rooted-test` und `rooted-live`. Live-Zugangsdaten
  existieren nur auf dem Server.
- Steuerung nur über Umgebungsvariablen. **Ohne `UMGEBUNG=live` verweigert die App jede
  Projekt-ID, die nicht auf `-test` endet** → Standard ist immer Test.
- `scripts/testdaten_erzeugen`: erfundene „Evangelische Musterschule Beispielstadt“ mit
  Abteilungen Grundschule, Realschule, Kita, Verwaltung, ca. 60 erfundenen Personen,
  Platzhalter-Bildern und unbesetzten Stellen; dazu ein erfundener SCIM-Datensatz und eine
  erfundene CSV zum Testen des synchronisierten Modus.

**Datenschutz**
- Appwrite **selbst gehostet** (empfohlen) oder Appwrite Cloud mit Region **Frankfurt** und
  Auftragsverarbeitungsvertrag – keine Daten in die USA. Wird in der README erklärt.
- Keine externen Nachladungen: Schriften (z. B. Roboto, Apache-2.0) und Symbole liegen im Projekt.
- Offline-Daten liegen im Browser → nur dienstliche Geräte; beim Abmelden werden lokale Daten
  gelöscht.
- Fotos nur mit Einwilligung; öffentliche Anzeige nur mit gesonderter Einwilligung (Abschnitt 8).

**Sicherheit**
- Rechte bei **jedem** Aufruf auf dem Server prüfen: Struktur nur über die Function (Kern prüft),
  alles andere über Appwrite-Zeilen- und Dateirechte. Keine Tabellenrechte für Nutzer.
- SCIM-Schlüssel und Freigabe-Codes nur als Hash speichern, lange Zufallswerte.
- Eingaben begrenzen (Längen, Bildgröße 5 MB, nur JPEG/PNG/WebP), Ausgaben maskieren (React
  standardmäßig, kein `dangerouslySetInnerHTML`), Schutz gegen fremde Formulare (CSRF).
- Begrenzung der Aufrufe (Rate-Limit) für SCIM und öffentliche Links: eingebaute
  Missbrauchsgrenzen von Appwrite (Cloud zusätzlich Firewall-Regeln), kein eigener Zähler.
- Sicherheitsdurchgang (Agent *sicherheits-pruefer* bzw. Auftrag C) nach jeder Phase.

## 12. Umsetzung in kleinen, ausprobierbaren Schritten

Die Phasen mit Stand und nächsten Schritten stehen in der [Roadmap auf GitHub](https://github.com/marian-hummel/rooted/milestones).

### 12.1 Voraussichtlich nötige Bibliotheken (zur Zustimmung, noch nicht eingebaut)

| Bibliothek | Wofür | Lizenz |
|---|---|---|
| astro | Website | MIT |
| next, react, react-dom | App | MIT |
| appwrite (Web-SDK), node-appwrite (Server-SDK für SSR, läuft auch unter Bun) | Verbindung zu Appwrite | BSD-3-Clause |
| appwrite-cli (Werkzeug, nicht in der App) | `appwrite.config.json` ins Projekt übertragen | BSD-3-Clause |
| openruntimes, appwrite (Rust) | Rust-Functions: Laufzeit und offizielles SDK | BSD-3-Clause |
| serde, serde_json (Rust) | Daten lesen/schreiben | MIT/Apache-2.0 |
| wasm-bindgen (Rust) | Rust im Browser | MIT/Apache-2.0 |
| reqwest (Rust) | Fotos aus SCIM abrufen (nur falls das Appwrite-SDK nicht reicht) | MIT/Apache-2.0 |
| csv (Rust) | CSV-Import | MIT/Unlicense |
| sha2, rand (Rust) | Schlüssel/Codes erzeugen und hashen (Krypto nie selbst bauen) | MIT/Apache-2.0 |
| tauri, tauri-build, @tauri-apps/cli, @tauri-apps/api | Desktop- und Mobil-Apps (Vorschlag, #26) | MIT/Apache-2.0 |
| tauri-plugin-deep-link, tauri-plugin-updater, keyring | Anmeldung in Apps, signierte Updates, Schlüsselbund (#31, #35) | MIT/Apache-2.0 |
| rusqlite (mit `bundled`) | Lokale Daten in den Apps (#30) | MIT |
| @playwright/test, @axe-core/playwright (nur Entwicklung) | End-to-End- und Barrierefreiheitstests (#49, #51) | Apache-2.0 / MPL-2.0 |
| @biomejs/biome, typescript (nur Entwicklung) | Formatierung, Linting, Typprüfung (#53, #54) | MIT/Apache-2.0 / Apache-2.0 |
| cargo-deny, cargo-llvm-cov (nur CI) | Lizenzen und Sicherheitsmeldungen, Testabdeckung (#57, #50) | MIT/Apache-2.0 |

Bewusst **ohne** Zusatzbibliothek: IndexedDB-Zugriff, Service Worker, Baum-Layout, Suche und
SCIM-Verarbeitung (das Format ist einfaches JSON). Alle Lizenzen sind mit der EUPL 1.2 vereinbar.
Jede Bibliothek wird vor dem Einbau einzeln vorgeschlagen.

## 13. Verbleibende Fragen

1. **Appwrite selbst hosten oder Appwrite Cloud (Frankfurt)?** Beides funktioniert mit demselben
   Code (nur andere Adresse in der `.env`). Empfehlung: selbst hosten.
2. **Atlantis**: Welche Exportmöglichkeiten (Datei, Schnittstelle) habt ihr dort? Danach richtet
   sich das Beispiel-Umwandlungsskript. Ein erfundener Beispiel-Export genügt (keine echten Daten!).
3. **Übersetzungen im synchronisierten Modus** zusätzlich in rooted pflegbar (Abschnitt 8b)?
4. **Startsprachen**: Deutsch und Englisch – weitere von Anfang an (z. B. Ukrainisch, Arabisch)?
   Arabisch würde zusätzlich Schreibrichtung rechts-nach-links erfordern.
