# 0005 – Team-Rollen in Appwrite statt eigener Rollentabelle

- **Status:** angenommen
- **Datum:** 14.12.2026

## Ausgangslage
Wer darf was – je Einrichtung, teilweise nur für eine Abteilung.

## Optionen
1. Eigene Tabelle mit Nutzern, Rollen und Rechten.
2. Appwrite-Teams: eine Einrichtung ist ein Team, jedes Recht eine Team-Rolle.

## Entscheidung
Option 2. Rollennamen (`struktur_bearbeiten`, `abt_<abteilung>` …) sind genau die, die der Kern kennt;
Appwrite nutzt dieselben Rollen direkt in den Zeilenrechten. `owner` hat alle Rechte.

## Folgen
Keine zweite Quelle der Wahrheit; Rechte sind in Appwrite sichtbar. Falsch geschriebene Rollen geben
keine Rechte (Test). Tarif- und Mitgliedschaftsgrenzen von Appwrite gelten.
