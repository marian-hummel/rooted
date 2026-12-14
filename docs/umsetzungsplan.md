# Umsetzungsplan „Wurzelwerk“ (Arbeitstitel)

> Stand: 14.12.2026 · Status: **Entwurf, wartet auf Rückmeldung zu den offenen Fragen (Abschnitt 11)**
> Lizenz: EUPL 1.2

Dieses Dokument beschreibt, wie die Organigramm-Software gebaut werden soll. Es ist bewusst
so geschrieben, dass auch Nicht-Entwickler den Aufbau nachvollziehen können.

---

## 1. Idee in einem Satz

Ein Organigramm für christliche Einrichtungen, das **umgekehrt** aufgebaut ist: Die Wurzel
ist **Jesus**, darauf stehen die Mitarbeitenden, und Leitung steht **unter** den Menschen,
denen sie dient (dienende Leitung, Mk 10,43–45). Es funktioniert auch **ohne Internet**
und gleicht sich später ab.

```
        Mitarbeiterin   Mitarbeiter   Mitarbeiterin        ← Blätter (oben)
               \            |            /
                 Bereichsleitung Grundschule               ← dient den Mitarbeitenden
                            |
                      Schulleitung                         ← dient der Bereichsleitung
                            |
                   ════  Jesus  ════                       ← Wurzel (unten, fest)
```

## 2. Namensvorschläge

| Name | Bedeutung | Bewertung |
|---|---|---|
| **Wurzelwerk** (Empfehlung) | „In ihm verwurzelt und gegründet“ (Kol 2,7). Ein Baum mit Wurzel unten – genau das Bild der Anwendung. | Kurz, deutsch, sofort verständlich, kein Fachjargon. |
| Fundament | „Einen anderen Grund kann niemand legen als den, der gelegt ist: Jesus Christus“ (1 Kor 3,11). | Stark, aber eher Bau- als Baumbild. |
| Weinstock | „Ich bin der Weinstock, ihr seid die Reben“ (Joh 15,5). | Schönes Bild, aber als Produktname etwas sperrig. |
| Dienbaum | Verbindet Baum und dienende Leitung. | Eigenständig, aber erklärungsbedürftig. |

Vorschlag: **Wurzelwerk** für das Produkt, Adresse z. B. `wurzelwerk.<einrichtung>.de`.
Vor der Festlegung prüfen: Marken- und Domain-Konflikte (manuelle Recherche, nicht durch KI).

## 3. Funktionsumfang (Version 1)

1. **Umgekehrter Baum** mit fester Wurzel „Jesus“, darauf beliebig tiefe Ebenen.
2. **Personenkarte** nach Vorlage `docs/vorlagen/personenkarte.png`: rundes Bild
   (Platzhalter-Silhouette, wenn kein Foto), Vor- und Nachname fett, Position grau in Klammern.
3. **Mitarbeitende anlegen** mit wenigen Klicks: „+“ an einer Karte → Person darüber einfügen.
4. **Verschieben** per Ziehen oder über „Neue Leitung wählen“ (mit Schutz gegen Kreise).
5. **Rollen/Positionen** setzen (z. B. Schulleitung, Lehrkraft, Erzieherin, Hausmeister).
6. **Suche** nach Name, Position, Bereich – sofort, auch offline.
7. **Filter** nach Bereich, Position, Standort, „unbesetzte Stellen“.
8. **Offline-first**: Anlegen und Bearbeiten ohne Internet, späterer Abgleich.
9. **Datenquelle umschaltbar**: *Manuell* **oder** *HR-Synchronisation* – im HR-Modus ist die
   manuelle Bearbeitung von Personen und Struktur gesperrt.
10. **Website** (Astro) mit Vorstellung, Dokumentation und „Anmelden“-Knopf zur App.

Nicht in Version 1 (bewusst weggelassen): Druck/PDF-Export, Mehrsprachigkeit, Historie-Ansicht
(„Wie sah das Organigramm vor einem Jahr aus?“). Können später folgen.

## 4. Technik (vom Auftraggeber gewünscht)

| Teil | Technik | Aufgabe |
|---|---|---|
| Website | **Astro** (statisch erzeugt) | Vorstellung, Dokumentation, Link „Anmelden“ |
| App | **Next.js** (App Router, SSR) + React | Organigramm bearbeiten, suchen, filtern |
| Backend-as-a-Service | **Appwrite** (selbst gehostet per Docker Compose) | Anmeldung, Datenbank, Dateien (Fotos), Rechte, Funktionen |
| Eigene Backend-Logik | **Rust** | Abgleich (Sync), Baum-Prüfungen, HR-Anbindung |
| Lokale Datenhaltung | Browser-Datenbank **IndexedDB** | Offline-Arbeiten |

### 4.1 Abweichung von den Projektregeln (CLAUDE.md) – bitte bewusst bestätigen

Die Projektregeln sehen als Standard *Python/Flask/SQLite*, *keinen Build-Schritt für den
Browser* und *so wenig bewegliche Teile wie möglich* vor. Der gewünschte Aufbau weicht davon ab:

- **Build-Schritte** für Astro, Next.js und Rust/WebAssembly (npm, cargo).
- **Mehr bewegliche Teile**: Website, App, Appwrite (bringt intern ca. 15–20 Container mit:
  MariaDB, Redis, Worker …) und Rust-Funktionen.
- **Für andere Schulen schwerer zu übernehmen**: Wer das Projekt anpassen will, braucht
  Kenntnisse in TypeScript, Rust und Appwrite.

Begründung, warum es trotzdem sinnvoll sein kann: Offline-first mit Abgleich, Anmeldung,
Rechteverwaltung und Foto-Speicher sind mit Appwrite fertig vorhanden und müssen nicht selbst
gebaut werden; Rust erlaubt, **dieselbe Prüflogik** im Browser (WebAssembly) und auf dem Server
zu verwenden. Diese Entscheidung wird in `docs/entstehung.md` festgehalten, sobald sie bestätigt ist.

### 4.2 Warum Rust zweimal läuft (Kern-Idee)

Ein gemeinsames Rust-Modul **`kern`** enthält die gesamte Fachlogik:

- Baum-Regeln (genau eine Wurzel „Jesus“, keine Kreise, keine verwaisten Knoten),
- Anwenden und Zusammenführen von Änderungen (Konfliktlösung),
- Such-Index und Filter,
- Berechnung der Baum-Anordnung (Layout).

Dieses Modul wird **zweimal übersetzt**:

1. als **WebAssembly** für den Browser → läuft lokal und offline,
2. als **Appwrite-Funktion** (Rust-Laufzeit) auf dem Server → prüft verbindlich.

So gilt „alles Backend ist Rust – auf Appwrite *und* lokal“, und Browser und Server können sich
nie widersprechen.

## 5. Architektur

```
  ┌───────────────────────┐        ┌───────────────────────────────────────────┐
  │ Website (Astro)        │  Link  │ App (Next.js, SSR)                         │
  │ www.<domain>           │ ─────► │ app.<domain>                               │
  │ Vorstellung, Doku      │        │  ├─ Server: erste Seite fertig gerendert   │
  └───────────────────────┘        │  ├─ Service Worker: App offline verfügbar   │
                                   │  ├─ IndexedDB: lokale Daten + Änderungsliste│
                                   │  └─ kern.wasm (Rust): Regeln, Suche, Layout │
                                   └──────────────┬──────────────────────────────┘
                                                  │ wenn online: Änderungen senden/holen
                                                  ▼
                                   ┌───────────────────────────────────────────┐
                                   │ Appwrite (selbst gehostet, Docker Compose) │
                                   │  ├─ Auth + Teams (Rollen)                  │
                                   │  ├─ TablesDB (Daten)                       │
                                   │  ├─ Storage (Fotos)                        │
                                   │  ├─ Realtime (Live-Aktualisierung)         │
                                   │  └─ Functions (Rust):                      │
                                   │       • sync      – Änderungen prüfen/übernehmen
                                   │       • hr-import – HR-Daten zeitgesteuert holen
                                   └──────────────┬─────────────────────────────┘
                                                  │ nur im HR-Modus
                                                  ▼
                                          HR-Software (Schnittstelle)
```

### 5.1 Schnell laden (SSR + lokal)

- **Erster Besuch**: Next.js rendert das Organigramm auf dem Server (Server Components,
  Anmeldung über Appwrite-Sitzungs-Cookie) → sofort sichtbar.
- **Jeder weitere Besuch**: Die App kommt aus dem Service-Worker-Zwischenspeicher, die Daten aus
  IndexedDB → praktisch ohne Wartezeit, auch ohne Netz. Danach wird im Hintergrund abgeglichen.
- Ehrlicher Hinweis: Bei einer Anwendung hinter einer Anmeldung bringt der lokale Speicher mehr
  Geschwindigkeit als SSR. SSR hilft vor allem beim allerersten Aufruf.

### 5.2 Offline-first und Abgleich

Appwrite selbst bietet (Stand heute) **keinen fertigen Offline-Abgleich für Web-Apps**. Er wird
deshalb selbst gebaut – bewusst einfach:

1. Jede Bearbeitung wird **sofort lokal** gespeichert und zusätzlich als **Änderung** in eine
   Warteschlange („Ausgang“) geschrieben, z. B. `{ art: "verschieben", knoten: X, neue_leitung: Y }`.
2. Jede Änderung bekommt einen **Zeitstempel** (hybride logische Uhr) und die Geräte-ID.
3. Sobald Internet da ist, schickt die App den Ausgang an die Appwrite-Funktion **`sync`** (Rust).
4. `sync` prüft Rechte und Regeln, übernimmt gültige Änderungen in die Datenbank und
   antwortet mit allen Änderungen, die das Gerät noch nicht kennt.
5. Über **Appwrite Realtime** erfahren andere geöffnete Geräte sofort davon.

**Konfliktregeln** (verständlich und vorhersagbar):

| Fall | Regel |
|---|---|
| Zwei Personen ändern **verschiedene Felder** derselben Karte | Beide Änderungen bleiben. |
| Zwei Personen ändern **dasselbe Feld** | Die spätere Änderung gewinnt; die andere wird im Protokoll angezeigt. |
| Verschieben würde einen **Kreis** erzeugen | Die spätere Verschiebung wird abgelehnt, Nutzer bekommt einen Hinweis. |
| Karte wurde gelöscht, offline aber noch bearbeitet | Löschen gewinnt; Bearbeitung landet im Hinweis-Protokoll. |
| HR-Modus aktiv, offline wurde manuell geändert | Änderung wird abgelehnt (HR ist die einzige Quelle). |

Für Rückfragen bleibt jede abgelehnte Änderung in einer Liste „Nicht übernommen“ sichtbar.

### 5.3 Datenquelle: Manuell oder HR-Synchronisation

Pro Einrichtung gibt es eine Einstellung `datenquelle = manuell | hr`.

- **Manuell**: Bearbeiten in der App wie oben.
- **HR**: Die Funktion `hr-import` (Rust, zeitgesteuert z. B. stündlich, plus Knopf „Jetzt
  abgleichen“) holt Personen, Positionen und Vorgesetzten-Beziehungen aus der HR-Software.
  - Die App blendet alle Bearbeiten-Knöpfe für Struktur und Personen aus.
  - **Durchgesetzt wird die Sperre auf dem Server**: In Appwrite haben Nutzer dann nur
    Leserechte auf diese Tabellen; schreiben darf nur die Funktion. `sync` lehnt manuelle
    Änderungen ab.
  - Weiterhin erlaubt (Vorschlag): Fotos und rein darstellende Einstellungen (z. B. Farben).
- **Umschalten** nur durch Admins, mit Vorschau („Was würde sich ändern?“). Beim Wechsel
  *manuell → HR* werden Personen über eine externe Kennung (Personalnummer oder E-Mail)
  zugeordnet; nicht zuordenbare Karten werden aufgelistet, bevor etwas gelöscht wird.
- **Adapter-Prinzip**: In Rust gibt es eine Schnittstelle `HrQuelle`, für jede HR-Software einen
  Adapter. Als erster, immer verfügbarer Adapter: **CSV-/JSON-Import** (geht mit fast jeder
  Software per Export). Danach der Adapter für die gewünschte HR-Software (siehe offene Frage 1).

## 6. Datenmodell (Appwrite TablesDB)

Personen und Stellen sind getrennt – so sind **unbesetzte Stellen** und **Personen mit
mehreren Aufgaben** möglich.

| Tabelle | Wichtige Felder |
|---|---|
| `einrichtungen` | name, wurzel_bezeichnung (Standard „Jesus“), datenquelle (manuell/hr), hr_einstellungen (ohne Geheimnisse) |
| `stellen` (Knoten im Baum) | einrichtung, titel (z. B. „Schulleitung“), **leitung_von_unten** (Verweis auf die darunterliegende Stelle bzw. Wurzel), bereich, standort, sortierung, quelle, externe_id |
| `personen` | vorname, nachname, foto (Datei-ID), e-mail (optional), externe_id, aktiv |
| `besetzungen` | stelle, person, anteil (optional), von/bis |
| `bereiche` | name, farbe (für Filter und Darstellung) |
| `aenderungen` | Protokoll aller übernommenen Änderungen (wer, wann, was) |

**Rechte** über Appwrite Teams (eine Einrichtung = ein Team):

| Rolle | Darf |
|---|---|
| Admin | alles, inkl. Datenquelle umschalten, Nutzer einladen |
| Bearbeitung | Stellen/Personen anlegen, ändern, verschieben (nur im manuellen Modus) |
| Lesen | ansehen, suchen, filtern |

Datenbank-Änderungen nur über **Migrationsskripte** (`appwrite/migrationen/`), zuerst gegen das
Test-Projekt ausgeführt.

## 7. Projektaufbau (ein Repository)

```
organigrammer/
├─ website/                 Astro: Vorstellung + Dokumentation
├─ app/                     Next.js: die eigentliche Anwendung
├─ kern/                    Rust: Fachlogik (→ WebAssembly + Server)
├─ funktionen/
│  ├─ sync/                 Rust-Appwrite-Funktion: Abgleich
│  └─ hr-import/            Rust-Appwrite-Funktion: HR-Anbindung
├─ appwrite/                Appwrite-Konfiguration, Migrationen
├─ scripts/
│  └─ testdaten_erzeugen    legt erfundene Testdaten im TEST-Projekt an
├─ docs/                    entstehung.md, umsetzungsplan.md, vorlagen/ …
├─ docker-compose.yml       Website + App (Appwrite läuft als eigener Stack)
├─ .env.example             nur Platzhalter
├─ README.md, CHANGELOG.md, LICENSE
```

## 8. Test- und Live-Daten

- Zwei getrennte **Appwrite-Projekte**: `organigrammer-test` und `organigrammer-live`
  (Live nur auf dem Server, Zugangsdaten nie im Repository).
- Gesteuert ausschließlich über Umgebungsvariablen (`APPWRITE_ENDPOINT`, `APPWRITE_PROJEKT_ID`,
  `UMGEBUNG`). **Ohne `UMGEBUNG=live` verweigert die App die Verbindung zu einem Projekt, dessen
  ID nicht auf `-test` endet** → Standard ist immer Test.
- `scripts/testdaten_erzeugen` legt eine erfundene Einrichtung an (z. B. „Evangelische
  Musterschule Beispielstadt“, ca. 60 erfundene Personen, Platzhalter-Bilder, eine unbesetzte
  Stelle, tiefe und flache Zweige).
- Ein erfundener HR-Export (`scripts/testdaten/hr_beispiel.csv`) zum Testen des HR-Modus.

## 9. Datenschutz und Sicherheit (Kurzfassung, Details in der README)

- **Selbst gehostet** auf einem Server der Einrichtung (bzw. Hoster in der EU) → keine Daten in
  die USA. Alternative Appwrite Cloud (Region Frankfurt) nur nach Rückfrage und mit
  Auftragsverarbeitungsvertrag.
- **Keine externen Nachladungen**: Schriften (z. B. Roboto, Apache-2.0) und Symbole liegen im Projekt.
- **Offline-Daten** liegen im Browser des Geräts → Hinweis: nur auf dienstlichen Geräten nutzen;
  beim Abmelden werden lokale Daten gelöscht.
- **Fotos** nur mit Einwilligung; ohne Foto erscheint die Silhouette.
- Rechte werden **bei jedem Aufruf auf dem Server** geprüft (Appwrite-Rechte + Prüfung in `sync`).
- Eingaben werden begrenzt (Längen, Bildgröße, Dateityp), Ausgaben maskiert (React tut das
  standardmäßig; kein `dangerouslySetInnerHTML`).
- Sicherheitsdurchgang (Agent *sicherheits-pruefer* bzw. Auftrag C) nach jeder Phase.

## 10. Umsetzung in kleinen, ausprobierbaren Schritten

| Phase | Ergebnis zum Ausprobieren |
|---|---|
| **0 Grundlagen** | Repository-Gerüst, README, CHANGELOG, `.env.example`, `.gitignore`, Technikentscheidung dokumentiert. *(teilweise erledigt)* |
| **1 Kern** | Rust-Modul `kern` mit Baum-Regeln und Tests: „Kreis wird verhindert“, „Wurzel bleibt Jesus“. |
| **2 Appwrite-Test-Projekt** | Appwrite lokal per Docker Compose, Tabellen per Migration, `testdaten_erzeugen` füllt erfundene Daten. |
| **3 Anzeige** | Next.js zeigt den umgekehrten Baum mit Personenkarten (SSR), nur lesend. |
| **4 Bearbeiten (online)** | Anlegen, Bearbeiten, Verschieben, Löschen; Rollen und Rechte. |
| **5 Suche & Filter** | Sofortsuche und Filter über `kern.wasm`. |
| **6 Offline** | Service Worker, IndexedDB, Ausgang, Funktion `sync`, Konfliktliste. Test: WLAN aus, bearbeiten, WLAN an. |
| **7 HR-Modus** | Umschalter, Sperre, CSV-Adapter, danach Adapter für die gewünschte HR-Software. |
| **8 Website** | Astro-Seite mit Vorstellung, Dokumentation (aus `docs/`), Anmelden-Knopf. |
| **9 Betrieb** | Docker-Compose für den Server, Backup-Anleitung, Sicherheitsdurchgang, Veröffentlichung im Code-Pool. |

Jede neue Bibliothek wird vorher mit Begründung vorgeschlagen und erst nach Zustimmung eingebaut.

### 10.1 Voraussichtlich nötige Bibliotheken (zur Zustimmung, noch nicht eingebaut)

| Bibliothek | Wofür | Lizenz |
|---|---|---|
| astro | Website | MIT |
| next, react, react-dom | App | MIT |
| appwrite (Web-SDK), node-appwrite (Server-SDK für SSR) | Verbindung zu Appwrite | BSD-3-Clause |
| serde, serde_json (Rust) | Daten lesen/schreiben | MIT/Apache-2.0 |
| wasm-bindgen (Rust) | Rust im Browser | MIT/Apache-2.0 |
| reqwest (Rust) | Abruf der HR-Schnittstelle | MIT/Apache-2.0 |
| csv (Rust) | CSV-Import | MIT/Unlicense |

Bewusst **ohne** Zusatzbibliothek: IndexedDB-Zugriff, Service Worker, Baum-Layout und Suche
(jeweils in wenigen, verständlichen Zeilen selbst geschrieben). Alle genannten Lizenzen sind mit
der EUPL 1.2 vereinbar.

## 11. Offene Fragen (bitte beantworten)

1. **Welche HR-Software?** Im Auftrag steht „wie z. B. …“ – der Name fehlt. (Personio, Lexware,
   DATEV, Loga, eine Schulverwaltung wie ASV …?) Bietet sie eine API oder nur Exporte?
2. **Hosting**: Appwrite selbst auf eigenem Server (empfohlen, Datenschutz) oder Appwrite Cloud
   Frankfurt? Welcher Server steht zur Verfügung (RAM/CPU – Appwrite braucht ca. 4 GB RAM)?
   Es gibt noch keinen `docs/steckbrief.md`.
3. **Abweichung von CLAUDE.md** (Abschnitt 4.1) bewusst bestätigen?
4. **Wurzel-Bezeichnung**: fest „Jesus“ oder pro Einrichtung anpassbar (z. B. „Jesus Christus“)?
5. **Eine oder mehrere Einrichtungen pro Installation?** (z. B. Träger mit Schule + Kita)
6. **Name**: „Wurzelwerk“ oder ein anderer Vorschlag?
7. **Was bleibt im HR-Modus bearbeitbar?** Vorschlag: nur Fotos und Darstellung.
8. **Wer meldet sich an?** Nur Mitarbeitende mit eigenem Konto, oder soll es auch eine
   öffentliche, schreibgeschützte Ansicht geben (z. B. für die Website der Einrichtung)?
