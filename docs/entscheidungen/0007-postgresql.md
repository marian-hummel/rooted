# 0007 – PostgreSQL als Datenbank-Engine unter Appwrite

- **Status:** angenommen
- **Datum:** 14.12.2026 (ergänzt 15.12.2026)

## Ausgangslage
Der Auftraggeber will PostgreSQL wegen der breiten Kompatibilität – „wenn nichts aus Leistung,
Sicherheit o. Ä. dagegen spricht“. Appwrite bietet zwei Wege: TablesDB (Appwrite-Schicht mit
Zeilenrechten, Realtime, SDK) auf einer wählbaren Engine, oder eine rohe „Managed PostgreSQL“ ohne
diese Schicht.

## Optionen
1. TablesDB auf PostgreSQL (`_APP_DB_ADAPTER=postgresql`).
2. Rohe Managed PostgreSQL mit eigenem SQL-Zugriff.
3. TablesDB auf MariaDB oder MongoDB.

## Entscheidung
Option 1. Die rohe PostgreSQL hätte keine Zeilenrechte je Team, kein Realtime und keine Anbindung an
die Anmeldung – das müsste selbst gebaut werden (viel sicherheitskritischer Code, neue SQL-Bibliothek).
Im Gratis-Tarif von Appwrite Cloud ist sie außerdem gesperrt (`billing_plan_not_allowed`).

## Folgen
Schema und Code bleiben gleich, egal auf welcher Engine TablesDB läuft. Das Testprojekt (Appwrite Cloud,
Gratis-Tarif) nutzt TablesDB; der Betrieb läuft selbst gehostet auf PostgreSQL (#92). Neu entscheiden,
falls SQL-Auswertungen direkt auf der Datenbank nötig werden.
