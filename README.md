# Wurzelwerk (Arbeitstitel) – Organigramm für christliche Einrichtungen

> **Status: in Planung.** Es gibt noch keine lauffähige Anwendung. Den Plan finden Sie in
> [`docs/umsetzungsplan.md`](docs/umsetzungsplan.md).

## Was macht die Anwendung, für wen ist sie gedacht?
Ein Organigramm für christliche Schulen, Kitas und Organisationen, aufgebaut als umgekehrter
Baum: Die Wurzel ist Jesus, Leitung steht *unter* den Mitarbeitenden (dienende Leitung).
Mitarbeitende lassen sich einfach anlegen, suchen und filtern – auch ohne Internetverbindung.
Alternativ werden die Daten aus einer HR-Software übernommen.

## Voraussetzungen
Noch festzulegen (voraussichtlich ein Server mit Docker Compose und ca. 4 GB RAM).

## Installation
Folgt, sobald die erste Version lauffähig ist.

## Konfiguration
Ausschließlich über Umgebungsvariablen, siehe `.env.example`. Ohne ausdrückliche
Live-Einstellung wird immer die Testdatenbank verwendet.

## Bedienung
Folgt.

## Datenschutzhinweis
Geplant: Alle Daten (Namen, Positionen, optional Fotos) liegen auf einem selbst betriebenen
Appwrite-Server der Einrichtung. Für das Offline-Arbeiten werden sie zusätzlich im Browser des
Geräts gespeichert. Es werden keine Daten an externe KI-Dienste oder Server in den USA
übertragen. Im HR-Modus werden Daten von der HR-Software der Einrichtung abgerufen.

## Bekannte Grenzen
Noch keine lauffähige Version.

## Verwendete Bibliotheken
Noch keine eingebaut. Geplante Bibliotheken samt Lizenzen: siehe Umsetzungsplan, Abschnitt 10.1.

## Pflegestatus
Aktiv in Entwicklung. Zuletzt aktualisiert: 14.12.2026.

## Lizenz
EUPL 1.2, siehe [LICENSE](LICENSE).

## Ansprechpartner
Wird von der einreichenden Einrichtung ergänzt.
