# 0003 – Ein einziger Schreibweg: die Änderungsliste

- **Status:** angenommen
- **Datum:** 14.12.2026

## Ausgangslage
Bearbeiten soll online und offline funktionieren, mit späterem Abgleich und ohne verlorene Arbeit.

## Optionen
1. Je Bildschirm eigene Schreibaufrufe, Offline-Abgleich als Sonderfall.
2. Jede Bearbeitung ist ein Eintrag `Aenderung`; online ist das eine Warteschlange, die sofort geleert wird.

## Entscheidung
Option 2. Der Kern prüft jede Änderung (Rechte, dann Baum-Regeln) und wendet sie an oder lehnt sie mit
einem Code ab. Die Function schreibt angenommene Änderungen in **einer Transaktion** zusammen mit einem
Protokolleintrag.

## Folgen
Neue Funktion = neue Variante in `Aenderung` (der Compiler zeigt alle Stellen). Der Abgleich nach
Offline-Arbeit nutzt dieselbe Prüfung. Das Änderungsprotokoll fällt als Nebenprodukt ab.
