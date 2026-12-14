# Änderungsprotokoll

## 14.12.2026 (4) – Umbau auf Appwrite-Funktionen, Grundgerüst zum Weiterentwickeln
Warum: Prüfung des gesamten Codes darauf, was selbst gebaut war, obwohl Appwrite es fertig
mitbringt. Ergebnis und Begründungen: `docs/architektur.md`.
- **Rechte = Appwrite-Team-Rollen** statt eigener Tabelle `rollen`. Einladen, Rollen vergeben,
  Entfernen übernimmt Appwrite. Neu im Kern: `Rolle::aus_team_rollen`, `Recht::team_rolle`,
  `owner` = alle Rechte, `abt_<id>` = Abteilungsbeschränkung.
- **Neu: `kern::aenderung`** – ein einziger Weg für alle Strukturänderungen (online und offline):
  erst Rechte, dann Baum-Regeln, dann ändern. Beim Zuordnen zu einer Abteilung wird das Recht für
  die alte *und* die neue Abteilung geprüft. Unbekannte Felder im JSON werden abgelehnt.
- **Neu: `kern::berechtigungen`** – legt an einer Stelle fest, welche Appwrite-Zeilen- und
  Dateirechte jede Zeile/Datei bekommt. Lesen direkt aus Appwrite (dadurch SSR und Realtime ohne
  eigene Schnittstelle); Erscheinungsbild und Fotos schreibt die App direkt, Appwrite prüft.
- **Fehler als Codes**: Ablehnungen kommen als JSON-Code (`{"code":"kreis","wert":"gf"}`),
  damit die Oberfläche sie in jede Sprache übersetzen kann. Deutsche Fehlertexte nennen Rechte
  jetzt verständlich („Fotos bearbeiten“ statt „FotosBearbeiten“).
- **Schema ersetzt:** `appwrite/migrationen/001_grundschema.json` (eigenes Format, ohne Werkzeug)
  → `appwrite.config.json` im offiziellen Format der Appwrite-CLI, inklusive Speicher-Buckets
  (Fotos; Logo/Schriften) mit Größengrenze, erlaubten Dateitypen, Virenscan, Verschlüsselung.
  Tabelle `rollen` entfällt; `einrichtungen`/`erscheinungsbild` haben die Team-ID als Zeilen-ID;
  Listen als echte Listenspalten statt JSON-Text; Farben als einzelne Spalten; Protokoll um
  Gerät und Ergebnis (übernommen/abgelehnt) erweitert.
- **Tests:** 87 Rust-Tests (vorher 57), u. a. Zufallsprüfung des Änderungswegs, feindliche
  Team-Rollen, feindliche Team-Kennungen in Berechtigungen, Abgleich Kern ↔ Appwrite-Konfiguration;
  Vollständigkeitsprüfung der Rechte-/Aktionslisten. Schema-Tests auf das neue Format umgestellt.
- **Neu: automatische Prüfung** bei jedem Push (`.github/workflows/pruefen.yml`): Tests, clippy,
  Formatierung, Testdaten aktuell, Projektregeln.
- **Dokumentation:** neu `docs/architektur.md` (Appwrite-Funktionsübersicht, Bausteine, Rezepte
  zum Erweitern) und `docs/roadmap.md`; Umsetzungsplan auf Version 3, README, `entstehung.md`.
- **Hinweis:** Im Appwrite-Konto gibt es inzwischen ein Projekt „rooted“. Es wurde nicht
  angefasst, weil seine ID nicht auf `-test` endet (Trennung Test/Live). Siehe Roadmap.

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
