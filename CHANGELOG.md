# Änderungsprotokoll

## 14.12.2026 (5) – Auto-Deploy auf Appwrite repariert
- **Behoben: Neue Versionen wurden nicht mehr automatisch veröffentlicht.** Ursache: Die
  Appwrite-Site wurde (wie vorgesehen) auf den Produktionszweig `main` umgestellt, die Anwendung
  im Ordner `anwendung/` war aber nur auf dem Entwicklungszweig `claude/happy-mayer-cg95ei` und
  nie nach `main` zusammengeführt worden. Auf `main` fand Appwrite daher nichts zu bauen.
  Lösung: Die Anwendung wird mit diesem Stand nach `main` zusammengeführt; danach löst jeder Push
  auf `main` wieder ein Deployment aus.
- **Merksatz:** Pushes auf andere Zweige erzeugen in Appwrite nur Vorschau-Deployments, die nicht
  live geschaltet werden. Live geht nur, was auf `main` landet.

## 14.12.2026 (4) – Erste Anwendung (Next.js, nur lesen) und Auto-Deploy auf Appwrite
- **Neu: `anwendung/`** (Next.js 16, SSR). Zeigt das Organigramm als umgekehrten Baum mit
  Jesus als Wurzel, Abteilungsfarben, Gruppenrahmen bei vielen Mitarbeitenden, Sprachumschalter
  und Testhinweis. Daten kommen per REST aus Appwrite; ohne ausdrückliche Live-Bestätigung
  (`ROOTED_LIVE_BESTAETIGT=ja`) gilt immer die Testumgebung. Warum: schnelles Laden (SSR) und
  eine erste, sichtbare Version.
- **Neu: Bibliotheken** `next`, `react`, `react-dom` (exakte Versionen, Lock-Datei; transitive
  Pakete jünger als 14 Tage per `overrides` auf ältere Versionen festgelegt).
- **Neu: Tests** (24 in der Anwendung) und erweiterte Projektprüfung (21): npm-Bibliotheken nur
  freigegebene, exakte Versionen, Lock-Datei, keine gefährlichen Konstrukte, Sicherheitskopfzeilen.
- **Behoben: Deployment schlug fehl** („package.json nicht gefunden“). Ursache: Die Appwrite-Site
  war auf Framework „other“/statisch, Root-Verzeichnis `./` und Branch `main` eingestellt; die App
  liegt aber im Unterordner `anwendung/`. Jetzt: Framework Next.js, Adapter SSR, Root
  `anwendung`, Scopes nur lesend (`databases/tables/rows.read`), Analytik der Site abgeschaltet
  (keine Statistik-Dienste).
- **Auto-Deploy:** Jeder Push auf den Produktionszweig löst ein Deployment aus. Vorläufig ist das
  `claude/happy-mayer-cg95ei`; nach dem Zusammenführen nach `main` in der Site auf `main` umstellen.

## 14.12.2026 (3) – Bau beginnt: Rust-Kern, Schema, Testdaten, Tests
- **Neu: Rust-Kern** (`kern/`, Phase 1 des Plans). Enthält den umgekehrten Baum mit der festen
  Wurzel „Jesus“ (Einfügen, Verschieben, Entfernen mit Nachrücken, Kreisschutz) und die
  Rechteprüfung (Rollen, manueller/synchronisierter Modus, Abteilungsgrenzen, Schnittstelle).
  Warum: Diese Regeln müssen im Browser (offline) und auf dem Server identisch gelten.
- **Neu: Datenbankschema** `appwrite/migrationen/001_grundschema.json` (9 Tabellen). Nutzer haben
  keine Schreibrechte auf Tabellen; geschrieben wird nur von geprüften Rust-Functions.
- **Neu: Testdaten** `scripts/testdaten_erzeugen.mjs` → erfundene „Evangelische Musterschule
  Beispielstadt“ (4 Abteilungen, 45 Stellen, 44 Personen, 1 unbesetzte Stelle, Leitung über
  Abteilungsgrenzen).
- **Neu: Tests** (57 Rust-Tests, 17 Node-Tests): Rechte-Vollprüfung, feindliche Eingaben,
  Überlastung, Zufallsprüfung, Schema-, Testdaten- und Projektprüfung. Mit absichtlich eingebauten
  Fehlern gegengeprüft: 8 von 9 Fehlern ließen Tests fehlschlagen, der neunte (Kreisprüfung entfernt)
  erzeugte eine Endlosschleife, der Test hängt also – auch das fällt sofort auf.
- **Gehärtet:** Kennungen dürfen nur aus Buchstaben, Ziffern, `.`, `-`, `_` bestehen (max. 36
  Zeichen, wie bei Appwrite). „Jesus“ ist in jeder Schreibweise gesperrt. Die Kreisprüfung ist
  jetzt linear statt quadratisch (sonst wäre Überlastung mit riesigen Eingaben möglich).
- **Bibliotheken:** `serde` 1.0.228 und `serde_json` 1.0.154 (bewusst nicht die neuesten, die
  jünger als 14 Tage sind); `memchr` im Lock-File auf 2.8.3 festgelegt, aus demselben Grund.
- README um „Entwickeln und Testen“ und die Bibliotheksliste ergänzt.
- **Offen:** Das Appwrite-MCP kann keine Projekte anlegen. Das Testprojekt `rooted-test` muss
  einmal in der Appwrite-Konsole angelegt werden, danach wird das Schema angewendet.

## 14.12.2026 (2)
- **Name festgelegt:** Die Anwendung heißt **rooted** (Wunsch des Auftraggebers).
- **Technik freigegeben:** Astro, Next.js, Appwrite und Rust als projektspezifische Abweichung
  mit Begründung in `CLAUDE.md` eingetragen, damit spätere Arbeitsschritte sich daran halten.
- **Plan Version 2** (`docs/umsetzungsplan.md`), eingearbeitet nach den Antworten des Auftraggebers:
  - HR-Anbindung offen über den Standard **SCIM 2.0** plus CSV-Import und Umwandlungsskript,
    damit praktisch jede Software (z. B. Atlantis) angeschlossen werden kann.
  - **Abteilungen** als Gruppen im Baum; Jesus ist immer die Wurzel.
  - **Rechte** pro Rolle, neue Konten nur „Lesen“; Fotos auch im synchronisierten Modus per
    Recht bearbeitbar.
  - **Öffentliches Teilen** mit Auswahl der sichtbaren Inhalte.
  - **Erscheinungsbild (CI)**: Schriften, Farben, Logo pro Einrichtung.
  - **Mehrsprachigkeit** für Oberfläche und Inhalte nach Nutzersprache.
- `docs/entstehung.md`, README und `.env.example` entsprechend aktualisiert.

## 14.12.2026
- **Neu:** Umsetzungsplan (`docs/umsetzungsplan.md`) und Entstehungsdokument
  (`docs/entstehung.md`) angelegt – Grundlage für die Abstimmung, bevor Code entsteht.
- **Neu:** Gestaltungsvorlage der Personenkarte unter `docs/vorlagen/personenkarte.png`
  abgelegt, damit die Darstellung später danach umgesetzt werden kann.
- **Neu:** README-Gerüst, `.gitignore` und `.env.example`, weil die Projektregeln diese von
  Anfang an verlangen (Teilbarkeit, keine Zugangsdaten im Repository).
