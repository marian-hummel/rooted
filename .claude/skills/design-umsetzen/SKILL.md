---
name: design-umsetzen
description: Eine neue Oberfläche oder einen größeren Umbau nach einem freigegebenen Penpot-Entwurf in einem Durchgang bauen. Verwenden, sobald ein Issue einen Bildschirm, Baustein oder ein Layout betrifft.
---
<!-- rooted – Lizenz: EUPL-1.2. Ablauf „erst gestalten, dann programmieren“ (Entscheidung 0008, Issue #147). -->

# Design umsetzen (erst Penpot, dann Code)

**Wann:** neue Bildschirme, neue Bausteine, größere Umbauten des Aussehens. Bei Kleinigkeiten
(Text, ein Abstand, ein Fehler) ohne Entwurf direkt ändern.

1. **Entwurf vorhanden?** Das Issue muss einen Link auf ein freigegebenes Penpot-Board haben. Fehlt
   er, nicht raten, sondern Bescheid geben: „Bitte erst in Penpot entwerfen und freigeben.“
   Der Entwurf zeigt alle nötigen Zustände: leer, mit Daten, Fehler, offline, schmal (Handy) und
   breit (Desktop).
2. **Einmal lesen:** das Board über die Penpot-Anbindung (`mcp__Penpot_MCP__*`) genau einmal
   auswerten: Aufbau, Texte, verwendete Farben und Abstände. Nur das betroffene Board, nicht die
   ganze Datei.
3. **Design-Tokens:** Farben, Schriften und Abstände nur über die CSS-Variablen in
   `anwendung/src/app/globals.css` (z. B. `--akzent`, `--text`, `--abstand`). Penpot verwendet
   dieselben Namen. Ein neuer Wert kommt zuerst als Variable dazu, nie als fester Wert im Baustein.
4. **In einem Durchgang bauen:** Aussehen in Next.js, Logik weiter nur im Rust-Kern. Barrierefrei
   (Kontrast, Tastatur, Beschriftungen), Texte über die Übersetzungen.
5. **Abgleich:** einen Screenshot der Seite (Playwright) mit dem Penpot-Export vergleichen und nur
   die Abweichungen nachbessern. Höchstens eine Nachbesserungsrunde; größere Wünsche gehen zurück
   in den Entwurf.

Datenschutz: In Entwürfen nur erfundene Namen und Fotos, nie echte Personendaten.
