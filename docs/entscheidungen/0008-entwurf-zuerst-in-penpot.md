# 0008 – Erst Entwurf in Penpot, dann bauen

- **Status:** angenommen
- **Datum:** 16.12.2026

## Ausgangslage
Features wurden direkt programmiert. Wie etwas aussehen und sich verhalten soll, zeigte sich erst
im fertigen Code; Änderungswünsche bedeuteten Umbauen – teuer an Zeit und KI-Tokens.

## Optionen
1. Weiter direkt bauen, Abstimmung am Ergebnis auf `dev`.
2. Skizzen als Text oder Bild im Issue.
3. Klickbare Entwürfe in **Penpot** (quelloffen, MPL-2.0, selbst hostbar), von der KI über das
   Penpot-MCP angelegt, von der Auftraggeberin freigegeben.

## Entscheidung
Option 3. Penpot ist die Entwurfs-Plattform: Jedes Feature mit Oberfläche oder neuem Verhalten
bekommt zuerst einen Entwurf, die Auftraggeberin gibt ihn frei (Mensch in der Schleife), erst dann
wird programmiert. Penpot passt zum Projekt: quelloffen, selbst hostbar, Design-Tokens für die CI.
Ablauf: [`../workflow.md`](../workflow.md) („Design first“).

## Folgen
- Einfacher: weniger Umbauten, klare Vorgabe für den Code, Entwürfe als Doku für andere Einrichtungen.
- Schwerer: Ein Feature wartet auf die Freigabe; ohne verbundenes Penpot-Plugin kein Entwurf.
- In Entwürfen stehen nur erfundene Daten. Liegt Penpot nicht bei der Einrichtung (z. B. penpot.app),
  liegen die Entwürfe bei diesem Anbieter.
- Neu entscheiden, wenn Freigaben zum Engpass werden oder Penpot nicht mehr gepflegt wird.
