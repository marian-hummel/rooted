# 0001 – Appwrite als Backend-as-a-Service

- **Status:** angenommen
- **Datum:** 14.12.2026

## Ausgangslage
Das Organigramm braucht Anmeldung, Rechte je Einrichtung, Datenbank, Dateispeicher, Live-Aktualisierung
und zeitgesteuerte Aufgaben. Das alles selbst zu bauen ist viel sicherheitskritischer Code. Die Daten
sollen bei der Einrichtung bleiben können.

## Optionen
1. Eigener Server (Flask + SQLite, der Standard in `CLAUDE.md`).
2. Appwrite (quelloffen, selbst hostbar oder Cloud Frankfurt).
3. Ein anderer Dienst (z. B. Firebase) – Daten bei einem US-Anbieter.

## Entscheidung
Appwrite. Anmeldung, Teams/Rollen, Datenbank (TablesDB), Dateispeicher, Realtime und Functions sind
fertig und geprüft. Eigene Logik nur dort, wo Appwrite sie nicht kennt (Baum-Regeln) – in Rust.

## Folgen
Weniger eigener Sicherheitscode; Tarifgrenzen des Cloud-Angebots (z. B. nur 2 Functions) prägen den
Aufbau. Selbst gehostet ist PostgreSQL die Datenbank-Engine. Siehe auch `0005`.
