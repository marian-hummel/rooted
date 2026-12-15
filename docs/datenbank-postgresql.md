# Datenbank: PostgreSQL unter Appwrite

Lizenz: EUPL 1.2 · Stand: 15.12.2026

## Vorgabe

Der Auftraggeber will als Datenbank **PostgreSQL** (Kompatibilität). Dieses Dokument hält fest, was
das konkret heißt, was heute geht und was nicht.

## Zwei Dinge, die man auseinanderhalten muss

| Begriff | Was es ist | Läuft auf PostgreSQL? |
|---|---|---|
| **TablesDB** | Die Datenschicht von Appwrite (Tabellen, Zeilenrechte, Realtime, SDK). Darunter arbeitet eine Engine. | Bei **selbst gehostetem** Appwrite ja (`_APP_DB_ADAPTER=postgresql`, Standard); wählbar sind auch MariaDB und MongoDB – die nehmen wir **nicht**. In Appwrite Cloud wählt Appwrite die Engine selbst. |
| **Managed PostgreSQL** | Eine rohe PostgreSQL-Datenbank von Appwrite Cloud, direkt per SQL erreichbar, ohne Appwrite-Schicht (keine Zeilenrechte, kein Realtime). | Ja, ist PostgreSQL. **Nur in Bezahltarifen** (ab 10 $/Monat). |

## Stand im Testprojekt (geprüft am 15.12.2026)

- Das Appwrite-Testprojekt „rooted“ (Appwrite Cloud, Frankfurt) hängt an einer Organisation im
  Gratis-Tarif. Alle 12 Varianten der Managed PostgreSQL sind für diese Organisation **gesperrt**.
  Das Testprojekt nutzt deshalb weiter TablesDB mit den Tabellen aus `appwrite.config.json`.
- Die Daten dort sind ausschließlich erfundene Testdaten.
- Anlegen versucht am 15.12.2026: Appwrite lehnt ab mit `billing_plan_not_allowed` – „Dedicated
  databases require a Pro plan or higher“. Es liegt am **Tarif**, nicht an der Zahl der Datenbanken
  je Projekt: Die vorhandene TablesDB zu löschen hilft nicht und wird nicht empfohlen.

## TablesDB des Testprojekts gelöscht (15.12.2026, Auftrag des Auftraggebers)

Zum Ausprobieren einer PostgreSQL-Datenbank wurde die TablesDB `rooted` im **Testprojekt** gelöscht
(nur erfundene Daten). Das Projekt hat danach keine Datenbank; die App und die Function `aenderungen`
liefern bis zur Wiederherstellung Fehler (die Website selbst lädt weiter).

**Gesichert:** Das Schema steht vollständig in `appwrite.config.json` – am 15.12.2026 vor dem Löschen
Spalte für Spalte und Index für Index mit dem Live-Stand verglichen (10 Tabellen, keine Abweichung).
Die Testdaten erzeugen `scripts/testdaten_erzeugen.ts` und `scripts/testdaten_hochladen.ts` neu.
Nutzer und Teams (`musterschule`, `fes`) liegen nicht in der Datenbank und blieben erhalten.

**Wiederherstellen der TablesDB** (falls PostgreSQL doch nicht weiterverfolgt wird):
1. Datenbank mit der Kennung `rooted` vom Typ TablesDB anlegen.
2. Tabellen nach `appwrite.config.json` anlegen (`appwrite push tables`, oder über den Appwrite-MCP).
3. Zeilenrechte und Testdaten: `UMGEBUNG=test bun scripts/testdaten_hochladen.ts --wirklich --projekt=<ID>`
   (Ablauf wie in der README, Abschnitt „Installation“).

## Empfohlener Betrieb mit PostgreSQL (kostenlos, selbst gehostet)

Wer rooted für eine Einrichtung betreibt, hostet Appwrite selbst (Docker Compose). Die Datenbank
darunter ist dann **PostgreSQL**:

1. Appwrite nach der offiziellen Anleitung installieren (https://appwrite.io/docs/advanced/self-hosting).
2. In der `.env` von Appwrite sicherstellen:
   ```
   _APP_DB_ADAPTER=postgresql
   _APP_DB_HOST=postgresql
   _APP_DB_PORT=5432
   ```
   (Das ist der Standard neuerer Appwrite-Versionen. **Nicht** auf `mariadb` oder `mongodb` stellen.
   Die Engine lässt sich nach der Installation nicht mehr einfach wechseln – gleich richtig wählen.)
3. Tabellen anlegen wie in der README beschrieben (`appwrite.config.json`). Code und Schema bleiben
   gleich, da die TablesDB-Schnittstelle bei jeder Engine dieselbe ist.
4. Zugangsdaten der Datenbank (`_APP_DB_PASS` usw.) nur auf dem Server, nie im Projekt.

## Warum nicht direkt die rohe PostgreSQL?

Für rooted sind Zeilenrechte je Team, Anmeldung, Realtime und der Offline-Abgleich auf TablesDB
gebaut. Bei roher PostgreSQL müssten Rechte, Lesezugriff und Abgleich komplett selbst gebaut werden
(Rust-Function mit SQL-Treiber, Rechteprüfung im eigenen Code, kein Realtime) – deutlich mehr
sicherheitskritischer Eigenbau, und der Umstieg verlangt einen Bezahltarif bei Appwrite Cloud.

## Wenn doch die rohe PostgreSQL gewollt ist (Vorschlag für später)

Voraussetzung: Bezahltarif bei Appwrite Cloud **oder** selbst gehostete Appwrite-Instanz mit eigener
PostgreSQL. Aufwand: Zugriff nur noch serverseitig (Rust-Function mit SQL-Treiber, Next.js-Server),
Rechteprüfung aus dem Kern (`kern/`) in jeder Abfrage, Schema als Migrationsskripte in SQL
(`appwrite/migrationen/`), Wegfall von Realtime. Das wäre ein eigenes, größeres Vorhaben (neue
Bibliothek für den SQL-Zugriff nötig, siehe Bibliotheksregeln) und kommt erst auf ausdrücklichen Wunsch.
