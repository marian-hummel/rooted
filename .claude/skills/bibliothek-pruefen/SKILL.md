---
name: bibliothek-pruefen
description: Eine neue Bibliothek (npm, crates.io) vor der Aufnahme gründlich prüfen und das Ergebnis festhalten. Verwenden, bevor eine Abhängigkeit hinzukommt oder eine Version wechselt.
---
<!-- rooted – Lizenz: EUPL-1.2. Ausgelagert aus CLAUDE.md, damit es nur bei Bedarf geladen wird (Entscheidung 0008). -->

# Bibliothek prüfen

Zuerst: Kann es die Sprache selbst, Appwrite oder ein paar eigene, verständliche Zeilen? Dann keine
Bibliothek. Ausnahme: Passwörter hashen, HTML säubern und Verschlüsselung nie selbst bauen.

Prüfen und knapp festhalten:
- **Herkunft:** nur aus dem offiziellen Verzeichnis (npmjs.com, crates.io), nie von einer Adresse.
  Namen buchstabengenau prüfen (Fälschungen, erfundene Namen).
- **Stabilität:** Reife, Versionsgeschichte, offene Fehler.
- **Sicherheit:** bekannte Lücken, `bun audit` bzw. `cargo audit`, Umgang mit Meldungen.
- **Zukunft:** aktive Pflege, mehrere Betreuer, Verbreitung.
- **Lizenz:** EUPL-1.2-verträglich.
- **Größe:** Umfang und Abhängigkeitsbaum; nichts lädt von fremden Servern nach.
- **Erwartungen:** Barrierefreiheit, Datenschutz, Offline.

Gibt es den Agenten bibliotheken-pruefer, lass ihn zusätzlich prüfen. Fällt die Prüfung durch, wird
die Bibliothek nicht aufgenommen. Besteht sie: Version exakt festlegen (Lock-Datei), Ergebnis mit
Begründung in docs/entstehung.md (bzw. docs/bibliotheken.md, falls vorhanden) und Eintrag in der
README-Bibliotheksliste. Neue Versionen erst nach etwa 14 Tagen, außer sie schließen eine Lücke.
