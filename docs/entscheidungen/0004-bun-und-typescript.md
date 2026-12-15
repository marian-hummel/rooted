# 0004 – Bun und TypeScript statt Node.js und JavaScript

- **Status:** angenommen
- **Datum:** 14.12.2026

## Ausgangslage
App, Website und Hilfsskripte brauchen eine Laufzeit und eine Sprache, die auch Einsteiger mit KI-Hilfe
anpassen können.

## Optionen
JavaScript oder TypeScript; Node.js oder Bun.

## Entscheidung
TypeScript überall (Typen fangen Fehler früh ab, auch in Skripten); Bun als einzige Laufzeit und
Paketverwaltung (`bun.lock` mit exakten Versionen). Kein Node.js im Projekt.

## Folgen
Typprüfung mit `bun run typen`. Neue Bibliotheken nur nach Absprache. Die CI installiert Bun in
fester Version.
