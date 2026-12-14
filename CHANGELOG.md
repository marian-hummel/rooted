# Änderungsprotokoll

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
