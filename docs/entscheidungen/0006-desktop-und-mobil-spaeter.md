# 0006 – Desktop und Mobil später (Tauri 2 als Empfehlung)

- **Status:** vorgeschlagen
- **Datum:** 14.12.2026

## Ausgangslage
Einrichtungen möchten das Organigramm auch als Programm auf Rechnern und Telefonen nutzen. Wichtig
sind eine Code-Basis, sichere Updates und kein Nachladen von Fremdservern.

## Optionen
Tauri 2, Capacitor, React Native, Electron (Vergleich im Issue #26).

## Entscheidung (Empfehlung)
Tauri 2: Rust passt zum Kern, kleine Programme, strenge Rechte. Zuerst die installierbare Web-App (PWA).
Die Entscheidung wird erst mit Issue #26 endgültig.

## Folgen
Die Oberfläche muss statisch exportierbar bleiben (#28); Daten und Abgleich der Apps liegen in Rust (#30).
