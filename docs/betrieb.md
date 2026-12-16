# Betrieb: rooted auf Appwrite einrichten

Lizenz: EUPL 1.2 · Für alle, die rooted für eine Einrichtung bereitstellen. Warum Appwrite und
PostgreSQL: [`entscheidungen/0001`](entscheidungen/0001-appwrite-als-backend.md),
[`entscheidungen/0007`](entscheidungen/0007-postgresql.md).

## 1. Appwrite und Datenbank
- **Selbst gehostet (empfohlen):** Appwrite nach https://appwrite.io/docs/advanced/self-hosting
  installieren. In der `.env` von Appwrite `_APP_DB_ADAPTER=postgresql` (Standard neuerer Versionen,
  **nicht** `mariadb`/`mongodb` – die Engine lässt sich später kaum wechseln). Datenbank-Zugangsdaten
  nur auf dem Server.
- **Appwrite Cloud (Frankfurt):** geht ohne Codeänderung; Appwrite wählt die Engine selbst. Die rohe
  „Managed PostgreSQL“ braucht dort einen Bezahltarif und wird nicht genutzt.
- Je Umgebung ein eigenes Projekt. Das Testprojekt enthält nur erfundene Daten.

## 2. Tabellen und Testdaten
1. Tabellen und Buckets nach `appwrite.config.json` anlegen (`appwrite push tables`,
   `appwrite push buckets`; die Appwrite-CLI wartet noch auf Zustimmung – bis dahin per Konsole/MCP).
   Der Gratis-Tarif erlaubt nur **eine** Datenbank je Projekt; Kennung `rooted`.
2. Erfundene Testdaten hochladen – ohne `--wirklich` nur Probelauf:
   ```bash
   UMGEBUNG=test bun scripts/testdaten_hochladen.ts
   ```
   Zum Schreiben `APPWRITE_ENDPOINT`, `APPWRITE_PROJEKT_ID`, `APPWRITE_API_SCHLUESSEL` (Schlüssel des
   **Testprojekts**, `rows.read` + `rows.write`) setzen und `--wirklich --projekt=<ID>` anhängen. Das
   Skript bricht ab, wenn `UMGEBUNG` nicht `test` ist, die Projekt-ID nicht passt, kein https
   verwendet wird, E-Mail-Adressen in den Daten stehen oder das Zielprojekt fremde Einrichtungen
   enthält. Das Team einer Einrichtung hat dieselbe Kennung wie die Einrichtung.

## 3. App als Appwrite-Site
Framework Next.js, Adapter SSR, Root-Verzeichnis `anwendung`, Laufzeit **Bun 1.4**, Installation
`bun install --frozen-lockfile`, Build `bun --bun run build`, Scopes `databases.read`, `tables.read`,
`rows.read`, Variablen siehe `.env.example`. Site-Statistik ausschalten.

- Appwrite baut nur die Zweige **`main`** (Hauptadresse) und **`dev`** (Testadresse), und nur bei
  Änderungen unter `anwendung/`. Jede Version belegt ~160 MB; Arbeitszweige werden über `dev` getestet.
- Appwrite wartet nicht auf GitHub-Prüfungen. Darum in GitHub einen **Zweigschutz** für `main`
  einrichten: Pull Request Pflicht, Statusprüfung **Freigabe** muss grün sein.
- Auto-Merge verlangt die Prüfung **freigabe** ausdrücklich und führt PRs, die `.github/`, `CLAUDE.md`,
  `scripts/pruefen.ts` oder `scripts/tests/` ändern, nie selbst zusammen – das entscheidet ein Mensch
  (sonst könnte ein PR seine eigene Prüfung abschwächen).
- `next.config.ts` darf nichts aus `src/` importieren (die Site startet nur mit `.next` und dieser
  Datei; sonst Fehler 502).

**Live-Prüfung** nach jeder Veröffentlichung (der Workflow „Live-Prüfung“ macht das automatisch
für `dev` und `main` und legt bei Fehlern ein Issue an):
```bash
ROOTED_SITE_URL=https://rooted-dev.appwrite.network bun scripts/live_pruefen.ts
```
Zeigt die Testadresse „This page is empty“, fehlt ein fertiges Deployment für `dev`: Stand erneut
auf `dev` schieben (`git push origin HEAD:dev`).

## 4. Functions (Rust 1.83)
Appwrite bietet nur Rust 1.83 an und baut eine Function nur aus ihrem eigenen Ordner. Beide
Functions werden per Git-Anbindung an `main` gebaut (Root-Ordner leer, Einstiegspunkt `src/lib.rs`).
Von Hand geht es auch: `bun scripts/function_packen.ts <name>` und `dist/funktionen/<name>/` hochladen.

| Function | Ausführen | Scopes | Zeitplan |
|---|---|---|---|
| `aenderungen` – der eine Schreibweg; auch `/einrichtung-anlegen` (nur Label `betreiber`) | Users | `rows.read`, `rows.write`, `teams.read`, `teams.write`, `users.read` | – |
| `aufraeumen` – hält je Site/Function nur die 5 neuesten Deployments; aktive, laufende und die neuesten von `main`/`dev` bleiben | niemand | `sites.read`, `sites.write`, `functions.read`, `functions.write` | Intervall 60 min (Gratis-Tarif: kein Cron) |

Variable für `aenderungen`: `ROOTED_DATENBANK_ID` (Standard `rooted`). Zahlen/Zweige in
`funktionen/aufraeumen/src/logik.rs` (`BEHALTEN`, `GESCHUETZTE_ZWEIGE`). Hintergrund: Ist der
Speicher voll, sperrt Appwrite den API-Zugang des ganzen Projekts.

**Build-Befehl `aenderungen`:**
`sed -e 's#\.\./\.\./kern#kern#' -e 's#^name = "rooted-aenderungen"#name = "handler"#' funktionen/aenderungen/Cargo.toml > Cargo.toml.neu && mv Cargo.toml.neu Cargo.toml && rm -rf src && cp -r funktionen/aenderungen/src src && rm -rf anwendung kern-wasm docs scripts dist target appwrite funktionen kern/tests Cargo.lock`

**Build-Befehl `aufraeumen`:**
`sed -e 's#^name = "rooted-aufraeumen"#name = "handler"#' funktionen/aufraeumen/Cargo.toml > Cargo.toml.neu && mv Cargo.toml.neu Cargo.toml && rm -rf src && cp -r funktionen/aufraeumen/src src && rm -rf anwendung kern-wasm kern docs scripts dist target appwrite funktionen Cargo.lock`

Ohne `Cargo.lock` löst der Bau die Unterabhängigkeiten frisch auf (die direkten sind exakt festgelegt).

## 5. Anmeldung härten (Appwrite-Konsole → Auth)
- Häufige Passwörter sperren; Passwörter ohne Name/E-Mail; die letzten 5 nicht wiederverwenden.
- Sitzungsdauer 7 Tage, höchstens 5 Sitzungen je Nutzer; Passwortwechsel beendet alle Sitzungen.
- Nur „E-Mail und Passwort“ (plus Einladungen) an; anonym, Telefon, Magic-URL, E-Mail-Code aus.
- „Mitgliedschafts-Datenschutz“ an (Mitglieder sehen keine fremden E-Mail-Adressen).
- Wer Einrichtungen anlegen darf: Label `betreiber` am Nutzerkonto (Konsole → Auth → Nutzer).
- Offen: Zwei-Faktor für Verwalter (#64).

## 6. GitHub
- KI-Review (`.github/workflows/review.yml`): Secret `ANTHROPIC_API_KEY` anlegen; ohne Secret wird es
  übersprungen. Schickt den Code eines Pull Requests an die Anthropic-API (USA). Wer das nicht will,
  löscht die Datei.
- `.claude/settings.json` erlaubt Claude Code alle Appwrite-MCP-Aufrufe ohne Rückfrage (es gibt nur
  ein Testprojekt). **Wer eine Live-Datenbank anbindet, entfernt diese Freigabe.**
