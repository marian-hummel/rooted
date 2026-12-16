# 0008 – Sparsamer KI-Verbrauch (Tokens)

- **Status:** angenommen
- **Datum:** 16.12.2026
- **Issues:** #147, #148, #149, #150, #151, #152

## Ausgangslage
Die KI-Mitarbeit (Claude Code und das KI-Review auf GitHub) hat sehr viele Tokens verbraucht. Die
Gründe waren: CLAUDE.md (~17 KB) geht bei jeder Nachricht mit. Das Review prüfte bei jedem Push den
ganzen Pull Request neu. Der Ablauf jeder Änderung brauchte viele Schritte, und die Sitzungen liefen
lange. Das Aussehen wurde in Schleifen direkt im Code abgestimmt. Große Dateien wie CHANGELOG.md
(~70 KB) wurden ganz gelesen.

## Entscheidung
Alle sechs Maßnahmen umsetzen. Jede mögliche Schwäche wird durch eine Gegenmaßnahme abgefangen.

| Maßnahme | Möglicher Nachteil | Gegenmaßnahme |
|---|---|---|
| **1. Erst Penpot, dann Code** (#147): neue Oberflächen werden in Penpot entworfen und freigegeben und dann in einem Durchgang gebaut (Skill `design-umsetzen`) | Mehraufwand bei Kleinigkeiten; Entwurf und Code laufen auseinander; echte Daten im Entwurf | Pflicht nur für neue Bildschirme und größere Umbauten. Farben, Abstände und Schriften kommen nur aus den CSS-Variablen in `globals.css`; Penpot übernimmt dieselben Namen. Nach dem Bau Abgleich per Screenshot. In Entwürfen nur erfundene Namen |
| **2. CLAUDE.md kürzen** (#148): Kurzfassung aller Regeln, Abläufe als Skills in `.claude/skills/`, die nur bei Bedarf geladen werden | Eine Regel geht verloren; ein Skill wird nicht geladen | Jede Regel ist als Kurzzeile erhalten; die alte Fassung liegt in Git. Die Skills sind in CLAUDE.md an der passenden Stelle namentlich genannt. Das Review prüft weiter gegen CLAUDE.md |
| **3. Review nur über das Neue** (#149): bei weiteren Pushes wird nur der neue Unterschied geprüft, mit höchstens 30 Arbeitsschritten | Ein Fehler entsteht erst im Zusammenspiel mit älteren Änderungen; das Review bricht an der Obergrenze ab | Der erste Push und „ready for review“ prüfen weiter den ganzen Pull Request. Das Review darf angrenzende Dateien lesen. Lässt sich der Unterschied nicht bilden (Force-Push), wird alles geprüft. Ein Abbruch macht die Prüfung rot, Auto-Merge führt dann nicht zusammen (sicherer Zustand). Das Review bleibt bei jedem Stand Pflicht für Auto-Merge |
| **4. Ablauf bündeln** (#150): Issue-Reihenfolge nur zu Beginn eines Arbeitsblocks, Issues als Kurzliste, Live-Prüfung über den Workflow, kleine zusammengehörige Issues in einem PR | Ein Fehler auf `dev` fällt später auf; ein PR wird unübersichtlich | Der Workflow „Live-Prüfung“ legt bei Fehlern selbst ein Issue an, und jede Sitzung sichtet zu Beginn offene Fehler-Issues. Höchstens etwa 3 eng verwandte Issues je PR, jedes mit `Closes #…` |
| **5. Eine Sitzung je Aufgabe, passendes Modell** (#151) | Wissen aus der Sitzung geht verloren; ein günstiges Modell macht Fehler | Das Wissen steckt im PR-Text, im CHANGELOG und in den Issues; eine neue Sitzung liest von dort. Modellwahl siehe unten; Sicherheit und Architektur immer mit dem stärksten Modell. Das KI-Review prüft jeden PR unabhängig davon |
| **6. Gezielt lesen** (#152): große Doku nur abschnittsweise lesen, Lesesperre für Build-Ordner, CHANGELOG eine Zeile je Änderung | Die KI übersieht etwas in einer großen Datei; Quelltext einer Bibliothek wird zur Fehlersuche gebraucht | Gezielt mit Suche nach Stichwort lesen statt raten. Die Sperre gilt nur fürs Lesewerkzeug; im Ausnahmefall bleibt die Kommandozeile. Lock-Dateien sind nicht gesperrt (Bibliotheksprüfung) |

### Modellwahl (die Person, die die Sitzung startet, wählt sie)
- **Günstig (Sonnet; Haiku für sehr kleine Aufgaben):** Doku, CHANGELOG, Issue-Texte, kleine
  Änderungen nach klarer Vorgabe, Umsetzung nach freigegebenem Penpot-Entwurf.
- **Stark (Opus):** Architektur, Sicherheit, Rechte, Offline-Abgleich, schwer zu findende Fehler.

## Folgen
- Weniger Verbrauch bei jeder Nachricht, bei jedem Push und bei jeder Oberfläche.
- Abläufe stehen jetzt in `.claude/skills/` (README, „Wo steht was?“).
- Annahme: Der Penpot-Ablauf folgt dem getrennten Penpot-Gespräch des Auftraggebers. Dessen
  Inhalt lag bei der Umsetzung nicht vor und wird bei Bedarf im Skill ergänzt.
