---
name: aenderung-abschliessen
description: Eine fertige Änderung abschließen – Prüfungen, CHANGELOG, Roadmap, README-Pflegestatus, Commit, Push auf dev und Pull Request nach main. Am Ende jeder Arbeit verwenden.
---
<!-- rooted – Lizenz: EUPL-1.2. Ausgelagert aus CLAUDE.md, damit es nur bei Bedarf geladen wird (Entscheidung 0008). -->

# Änderung abschließen

1. **Prüfen:** passende Tests und `cd anwendung && bun run typen`. Nach größeren Änderungen an den
   Sicherheitsdurchgang erinnern (Agent sicherheits-pruefer, sonst Auftrag C der Sicherheitsempfehlung).
2. **Doku im selben Commit** (nur die betroffenen Stellen lesen, nie ganze große Dateien):
   - `CHANGELOG.md`: **eine** Zeile oben einfügen: `- TT.MM.JJJJ – Was – Warum (Issue #Nr)`.
     Vorher nur die ersten ~10 Zeilen ansehen (`sed -n 1,10p CHANGELOG.md`).
   - `docs/roadmap.md`: Issue als ✅ markieren bzw. die Reihenfolge anpassen.
   - `README.md`: „Pflegestatus“ (Datum und Stichwort); falls betroffen weitere Abschnitte und die
     Bibliotheksliste.
   - `docs/entstehung.md`: neuer Auftrag → Prompt und Entscheidungen in Stichpunkten.
     Grundsätzliches nur in `docs/entscheidungen/`.
   - Keine temporären Dateien zurücklassen.
3. **Commit:** Nachricht nennt `Issue #Nr`.
4. **Push:** auf den Arbeitszweig und denselben Stand auf `dev` (`git push origin HEAD:dev`).
   Nicht auf das Deployment warten: Der Workflow „Live-Prüfung“ testet `dev` und `main` und legt
   bei Fehlern selbst ein Issue an.
5. **Pull Request nach `main`** ohne Rückfrage, nach `.github/pull_request_template.md`, mit
   `Closes #Nr` für jedes Issue (höchstens ~3 eng verwandte Issues je PR). Vorher prüfen, dass der
   Zweig auf dem aktuellen `main` aufbaut (`git fetch origin main && git merge origin/main`).
   `auto-merge.yml` führt zusammen, sobald alle Prüfungen grün sind; rote Prüfungen selbst beheben.
6. **Link nennen** und in einfachen Worten erklären, was sich geändert hat. Danach am besten eine
   neue Sitzung für die nächste Aufgabe beginnen.
