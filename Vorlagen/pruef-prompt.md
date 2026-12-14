# Prüf-Prompt für bestehende Projekte

Für Projekte, die schon existieren: zuerst die CLAUDE.md-Vorlage ins Projekt legen, dann diesen Prompt in Claude Code einfügen.

Ergänzt nach dem ersten Durchlauf mit einem echten Projekt (November 2026): Die mit „neu“ markierten Punkte haben sich dabei als wichtig erwiesen.

## Schritt 1 – Bestandsaufnahme (keine Änderungen)

```
Prüfe dieses bestehende Projekt anhand der Vorgaben in der CLAUDE.md
(Bereitstellung im VEBS-Code-Pool unter EUPL 1.2).

Ändere zunächst NICHTS. Erstelle einen Prüfbericht in docs/pruefbericht.md:

1. Sicherheit und Datenschutz:
   - Zugangsdaten, Passwörter, API-Schlüssel oder echte personenbezogene
     Daten im aktuellen Code UND in der gesamten Git-Historie
   - Fest eingebaute einrichtungsspezifische Namen, Adressen, Pfade
   - Externe KI-Dienste: wohin fließen Daten?
   - (neu) Logos, Marken, Bilder und Schriften, an denen wir nicht alle
     Rechte haben – sie gehören nicht ins Repository
   - (neu) Docker: Schließt die .dockerignore die .env und andere
     Geheimnisse aus, damit sie beim Bauen nicht ins Image gelangen?
2. Dokumentation: Was fehlt in README, CHANGELOG, docs/entstehung.md?
   - (neu) Steht in der README, wo man Name, Logo, Impressum, Datenschutz
     und den Mailversand einstellt und wann Änderungen wirken?
   - (neu) Gibt es die ursprünglichen Prompts nicht mehr, schlage einen
     beschreibenden Prompt vor, als nachträglich formuliert gekennzeichnet.
3. Lizenz: Fehlende EUPL-Hinweise, Bibliotheken mit unvereinbarer Lizenz
   - (neu) Lizenzangaben in Paketdateien (z. B. composer.json, package.json)
4. Verständlichkeit: Stellen, die für Nicht-Entwickler schwer nachvollziehbar sind
5. Pflegestatus: Ist er eingetragen und aktuell?

Ordne jeden Punkt nach Dringlichkeit (kritisch, wichtig, später).
Empfiehl ausdrücklich, ob das Projekt mit frischer Git-Historie neu
angelegt werden sollte und welche Zugangsdaten geändert werden müssen.
(neu) Der Prüfbericht ist intern und wird nicht veröffentlicht.
Warte dann auf meine Freigabe.
```

## Schritt 2 – Umsetzung (nach Freigabe)

```
Arbeite die Punkte aus dem Prüfbericht ab, kritische zuerst.
Dokumentiere jede Änderung im CHANGELOG.
(neu) Lege das Projekt für die Veröffentlichung in einem neuen Ordner mit
frischer Git-Historie an (ein Commit, ohne docs/pruefbericht.md).
Der bisherige Ordner bleibt unverändert und privat.
```
