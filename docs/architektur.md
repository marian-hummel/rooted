# Architektur von rooted

> Stand: 14.12.2026 · Lizenz: EUPL 1.2
> Für wen: alle, die rooted verstehen, anpassen oder weiterentwickeln wollen – auch mit KI.
> Das *Was* (Fachkonzept) steht in [`umsetzungsplan.md`](umsetzungsplan.md), das *Wie geht es
> weiter* in [`roadmap.md`](roadmap.md). Dieses Dokument erklärt das *Wie ist es gebaut*.

## 1. Leitgedanke: Appwrite macht alles, was es kann – Rust nur die Fachregeln

Früher war geplant, fast jeden Zugriff über eigene Rust-Functions laufen zu lassen. Nach einer
Prüfung aller Appwrite-Funktionen gilt jetzt:

> **Was Appwrite fertig und geprüft mitbringt, wird nicht selbst gebaut.**
> Eigener Code (Rust) gibt es nur für das, was Appwrite *nicht* kann: die Baum-Regeln
> (Wurzel Jesus, keine Kreise), die Sperre im synchronisierten Modus, den Offline-Abgleich,
> SCIM und gefilterte öffentliche Links.

Weniger eigener Code heißt: weniger Fehler, weniger Sicherheitslücken, leichter zu übernehmen.

## 2. Was wurde ersetzt? (Prüfung „eigener Code statt Appwrite“)

| Bisher (selbst gebaut oder geplant) | Jetzt (Appwrite) | Gewinn |
|---|---|---|
| Eigenes Schema-Format `appwrite/migrationen/001_grundschema.json`, ohne Werkzeug zum Anlegen | **`appwrite.config.json`** im offiziellen Format der Appwrite-CLI; `appwrite push tables buckets` legt alles an | Kein eigenes Migrationswerkzeug nötig; Schema mit einem Befehl in jedes Projekt übertragbar |
| Tabelle `rollen` mit `rechte_json`, eigene Rollenverwaltung | **Appwrite Teams**: eine Einrichtung = ein Team; Rechte = **Team-Rollen** (`fotos_bearbeiten`, `abt_kita` …); `owner` = Admin | Einladungen per E-Mail, Annahme, Entfernen, Rollen ändern – alles fertig. Eine Tabelle weniger. |
| Lesen nur über eigene Function | **Zeilenrechte** `read("team:<id>")` – die App liest direkt aus Appwrite | SSR, Suche und **Realtime** funktionieren ohne eigene Lese-Schnittstelle |
| Alles Schreiben nur über Functions | Struktur weiter über die Function (Baum-Regeln!), aber **Erscheinungsbild und Fotos direkt** mit Team-Rollen-Rechten | Weniger Function-Code; Appwrite prüft selbst |
| Bildgröße/Dateityp im eigenen Code prüfen | **Bucket-Einstellungen**: Höchstgröße, erlaubte Endungen, Virenscan, Verschlüsselung | Keine eigene Upload-Prüfung |
| Bilder verkleinern / umwandeln | **Storage-Vorschau** (`getFilePreview`: Größe, Zuschnitt, WebP) | Keine Bildverarbeitung im eigenen Code |
| Nutzersprache in eigenem Profil | **Account-Einstellungen** (`account.updatePrefs({ sprache })`) | Keine eigene Profiltabelle |
| Zwei Wege: „online bearbeiten“-API und Offline-Abgleich | **Ein Weg**: jede Änderung ist eine [`Aenderung`](../kern/src/aenderung.rs); online wird die Warteschlange nur sofort geleert | Halber Code, eine Prüfung |
| API-Schlüssel für Functions in Umgebungsvariablen | **Kurzlebige Function-Schlüssel** (`x-appwrite-key`), Aufrufer über `x-appwrite-user-id` | Kein dauerhafter Server-Schlüssel in Functions |
| Eigenes Rate-Limit für SCIM/Links | **Eingebaute Missbrauchsgrenzen** von Appwrite (Cloud zusätzlich Firewall-Regeln) | Kein eigener Zähler |
| Eigenes Hosting (Docker) für Website und App | **Appwrite Sites** für Astro (statisch) und Next.js (SSR) | Eine Plattform statt drei |

## 3. Alle Appwrite-Funktionen im Überblick

„Alles nutzen“ wäre selbst kein Ziel – jede genutzte Funktion ist ein beweglicher Teil mehr.
Deshalb hier für **jede** Funktion die Entscheidung:

| Appwrite-Funktion | Entscheidung | Wofür in rooted |
|---|---|---|
| **Auth** E-Mail/Passwort, Magic-Link | ✅ nutzen | Anmeldung |
| **Auth** OAuth (z. B. Microsoft) | ✅ nutzen (optional je Einrichtung) | Viele Schulen haben Microsoft 365 – Anmeldung ohne neues Passwort |
| **Auth** MFA, Passkeys | ✅ empfehlen für Admins | Schutz der Personendaten |
| **Auth** Sitzungen + SSR (Cookie) | ✅ nutzen | Next.js rendert angemeldet auf dem Server |
| **Teams + Team-Rollen** | ✅ Kern des Rechtemodells | Einrichtung = Team, Rechte = Rollen, Einladungen |
| **Mitgliedschafts-Datenschutz** (Auth › Policies) | ✅ einschalten | Mitglieder sehen nicht gegenseitig ihre E-Mail-Adressen |
| **Account-Prefs** | ✅ nutzen | Sprache des Nutzers |
| **Team-Prefs** | ❌ bewusst nicht | Nur `owner` darf sie schreiben und sie sind nicht feiner einstellbar; Tabellen `einrichtungen`/`erscheinungsbild` erlauben getrennte Rechte |
| **Labels** (Nutzer) | ⏳ später | z. B. Kennzeichnung des Betreibers, falls Einrichtungsanlage beschränkt wird |
| **TablesDB** (Tabellen, Zeilenrechte, Indizes) | ✅ nutzen | Alle Daten |
| **TablesDB Transaktionen** | ✅ in der Function `aenderungen` | Mehrere Zeilen (z. B. Entfernen mit Nachrücken) ganz oder gar nicht |
| **TablesDB Massenoperationen / Upsert** | ✅ für Import, SCIM, Testdaten | Viele Zeilen in einem Aufruf |
| **TablesDB Relationships** | ❌ bewusst nicht | „Entfernen mit Nachrücken“ passt zu keiner Lösch-Regel; flache Zeilen sind für Offline einfacher |
| **TablesDB Volltext-Index** | ❌ vorerst nicht | Suche läuft offline im Browser über den Kern; Daten einer Einrichtung passen in den Speicher |
| **Datenbank-Engine unter Appwrite** | ✅ **PostgreSQL** (`_APP_DB_ADAPTER=postgresql`, bei selbst gehostetem Appwrite der Standard; MariaDB/MongoDB nicht verwenden) | Auftraggeber-Vorgabe: PostgreSQL wegen der breiten Kompatibilität. TablesDB läuft darauf unverändert, die App merkt keinen Unterschied. |
| **Managed PostgreSQL (rohe Engine, ohne Appwrite-Schicht)** | ❌ vorerst nicht (im Gratis-Tarif gesperrt; Umbau siehe `datenbank-postgresql.md`) | Dort fehlen Zeilenrechte je Team, Appwrite-SDK, Realtime und die Anbindung an Auth, also genau das, wofür wir Appwrite nehmen. Würde eigenen, sicherheitskritischen Rechte-Code erfordern. Nur nötig, falls später z. B. SQL-Auswertungen gewünscht sind. |
| **DocumentsDB, VectorsDB, MySQL** | ❌ nicht nötig | Eine Datenbank reicht (CLAUDE.md: so wenig bewegliche Teile wie möglich) |
| **Storage** Buckets mit Größe/Endungen/Virenscan/Verschlüsselung | ✅ nutzen | Fotos, Logo, Schriften |
| **Storage** Vorschau/Umwandlung | ✅ nutzen | Fotos in passender Größe als WebP |
| **Storage** Datei-Tokens | ⏳ später | Fotos in öffentlichen Links, ohne die Datei für alle freizugeben |
| **Functions** (Rust) | ✅ nutzen | `aenderungen`, `teilen`, `scim`, `einrichtung-anlegen`, `aufraeumen` |
| **Functions** Ereignis-Auslöser | ✅ nutzen | `teams.*.create` → Zeilen der neuen Einrichtung anlegen |
| **Functions** Zeitplan (Cron) | ✅ nutzen | `aufraeumen`: abgelaufene Links, alte Protokolle (Datenschutz-Löschfristen), verwaiste Uploads |
| **Realtime** | ✅ nutzen | Andere Geräte sehen Änderungen sofort |
| **Sites** | ✅ nutzen | Website (Astro) und App (Next.js SSR) |
| **Messaging** (E-Mail) | ⏳ später, optional | Hinweis an Admins, wenn ein SCIM-Abgleich scheitert |
| **Messaging** SMS/Push | ❌ nicht nötig | – |
| **Avatars** | ⏳ optional | Initialen statt Silhouette, falls gewünscht |
| **Locale** | ❌ nicht nötig | Sprache kommt aus dem Browser bzw. den Account-Prefs |
| **Webhooks** | ❌ nicht nötig | Functions-Ereignisse decken es ab |
| **GraphQL** | ❌ nicht nötig | SDKs reichen |
| **Backups** | ✅ einrichten | Cloud: Backup-Regeln; selbst gehostet: siehe Roadmap Phase 10 |
| **Migrations** (aus Firebase/CSV …) | ❌ nicht nötig | Eigener SCIM/CSV-Import, weil Baumstruktur geprüft werden muss |
| **Domains, Firewall** | ✅ beim Betrieb | Eigene Adresse, Rate-Limits (Cloud) |

## 4. Bausteine und Verantwortung

```
 Browser                                   Appwrite
┌──────────────────────────────┐          ┌──────────────────────────────────────┐
│ App (Next.js, über Sites)     │  lesen   │ TablesDB  (Zeilenrechte je Team)     │
│  ├─ liest direkt ───────────────────────►│ Storage   (Fotos, Logo, Schriften)   │
│  ├─ Realtime-Abo ◄──────────────────────│ Realtime                              │
│  ├─ Erscheinungsbild/Fotos ─────────────►│ Teams     (Einrichtung, Rollen)      │
│  │   direkt (Appwrite prüft Rolle)      │                                       │
│  ├─ kern.wasm: Vorabprüfung,  │ Änderung │ Function aenderungen (Rust + kern)    │
│  │   Suche, Layout            ├─────────►│   prüft Rechte + Baum, schreibt in    │
│  └─ IndexedDB: Daten+Ausgang  │          │   einer Transaktion, protokolliert    │
└──────────────────────────────┘          │ Functions teilen, scim, aufraeumen …  │
                                           └──────────────────────────────────────┘
```

Regel: **Der Kern (`kern/`) spricht nie mit Netz oder Datenbank.** Er bekommt Daten und gibt
eine Entscheidung zurück. Anschluss-Code (Function, Browser) ist dünn und enthält keine
Fachregeln. So lässt sich der Kern vollständig ohne Appwrite testen.

### Der Kern im Browser (`kern-wasm/`)

- Dünne Hülle um den Kern mit `wasm-bindgen`. Drei Funktionen, Ein- und Ausgabe als JSON-Text:
  `wende_an` (Änderungen vorab prüfen), `darf` (Knöpfe nach Recht), `pruefe_farben` (Kontrast).
- `scripts/kern_wasm_bauen.ts` baut mit Rust 1.83 und `wasm-bindgen-cli` 0.2.130. Das Ergebnis ist
  **eingecheckt** (`anwendung/public/kern/kern_bg.wasm`, `anwendung/src/lib/kern-wasm/kern.js` mit Typbeschreibung `kern.d.ts`),
  weil Appwrite Sites die App nur mit Bun baut. Lokale Pfade werden beim Bauen durch feste Namen
  ersetzt; so ist die Datei überall Byte für Byte gleich, und die automatische Prüfung baut sie nach
  und vergleicht.
- `anwendung/src/lib/kern.ts` lädt den Kern erst bei Bedarf (`ladeKern()`), Tests laden ihn ohne Netz
  (`ladeKernAusBytes`).

### Die Function `aenderungen` (`funktionen/aenderungen/`)

- `src/logik.rs`: reine Logik ohne Netz – Anfrage prüfen (Größe, Form, Kennungen), Zeilen ↔
  `Stelle`, Schreibplan (nur geänderte Spalten), Protokollzeile, Antwort. Mit Unit-Tests.
- `src/lib.rs`: dünner Anschluss an Appwrite – Aufrufer aus `x-appwrite-user-id`, bestätigte
  Mitgliedschaft im Team der Einrichtung → `Rolle::aus_team_rollen`, Einrichtung und Stellen laden,
  `kern::aenderung::wende_alle_an`, dann **eine** Transaktion: Stellen, Protokoll in `aenderungen`
  und die Einrichtungszeile (unverändert „berührt“, damit gleichzeitige Änderungen derselben
  Einrichtung als Konflikt erkannt werden; dann wird bis zu dreimal neu geladen und geprüft).
- Anfrage: `{"einrichtung_id":"…","aenderungen":[…],"titel":{"neu1":{"de":"…"}}}`; Antwort:
  `{"ergebnisse":[{"ok":true},{"ok":false,"grund":{"code":"kreis",…}}]}` oder bei einem Fehler der
  ganzen Anfrage `{"fehler":{"code":"kein_mitglied"}}` (Codes in `kern::aenderung::Anfragefehler`).
- Appwrite baut Functions nur aus ihrem eigenen Ordner. `scripts/function_packen.ts` legt deshalb
  eine Kopie des Kerns hinein (`dist/funktionen/aenderungen/`). Laufzeit: **rust-1.83** (die einzige
  Rust-Version bei Appwrite); die automatische Prüfung baut den gepackten Ordner mit Rust 1.83.

## 5. Der Kern (`kern/`)

| Modul | Aufgabe | Wichtigste Teile |
|---|---|---|
| `baum` | Umgekehrter Baum, Wurzel „Jesus“, Kennungen, Kreisschutz | `pruefe_baum`, `verschiebe`, `fuege_ein`, `entferne_stelle` |
| `rechte` | Wer darf was; Übersetzung der Appwrite-Team-Rollen | `pruefe`, `Rolle::aus_team_rollen`, `Recht::team_rolle` |
| `aenderung` | **Der eine Schreibweg**: Rechte prüfen, dann Baum-Regeln, dann ändern | `Aenderung`, `wende_an`, `wende_alle_an` |
| `berechtigungen` | Welche Appwrite-Berechtigungen jede neue Zeile/Datei bekommt | `zeilenrechte`, `dateirechte`, `Tabelle`, `Bucket` |
| `erscheinungsbild` | Farben prüfen: Kontrast nach WCAG AA (Text 4,5 : 1, Akzent 3 : 1, weiße Knopfschrift 4,5 : 1) | `pruefe_farben`, `kontrast`, `Farbe::aus_hex` |
| `freigabe` | Was ein öffentlicher Link zeigen darf: nur freigegebene Felder, Namen/Fotos nur mit Einwilligung | `oeffentliche_ansicht`, `Freigabe`, `Felder` |
| `anzeige` | Was die App anzeigt: nur angezeigte Felder, Namen nur mit Einwilligung, Baum in der gewählten Sprache, geprüfte Farben und Symbolpfade, Schutz vor Kreisen und zu tiefen Bäumen (#119) | `reduziere`, `baue_baum`, `aktive_sprachen`, `bestimme_sprache`, `EINGEBAUTE_FORMEN` |
| `abgleich` | Offline-Abgleich: hybride logische Uhr, Konfliktregeln, Ergebnis unabhängig von der Reihenfolge | `Uhr`, `Zeitstempel`, `fuehre_zusammen`, `Konflikt` |
| `codes` | Liste aller Codes für die Übersetzung in der App (`cargo run -p rooted-kern --example fehlercodes`) | `alle` |

Fehler und Ablehnungen kommen als **Codes** zurück (`{"code":"kreis","wert":"gf"}`); die
Oberfläche übersetzt sie in die Sprache des Nutzers. Deutsche Texte im Kern sind nur für
Protokolle gedacht.

## 6. Rechte = Appwrite-Team-Rollen

| Team-Rolle | Bedeutung |
|---|---|
| *(keine)* | Mitglied: darf lesen (Standard für jedes eingeladene Konto) |
| `owner` | Admin: alle Rechte; nur `owner` darf in Appwrite einladen und Rollen ändern |
| `struktur_bearbeiten`, `abteilungen_verwalten`, `fotos_bearbeiten`, `links_verwalten`, `datenquelle_umschalten`, `erscheinungsbild_bearbeiten`, `uebersetzungen_bearbeiten` | je ein Recht (Namen = `Recht` im Kern) |
| `abt_<abteilung>` | Beschränkung auf diese Abteilung(en), z. B. `abt_kita` |

„Rollen“ wie *Bearbeitung* oder *Kitaleitung* sind in der Oberfläche nur **Vorlagen**, die
mehrere Team-Rollen auf einmal setzen. `Rolle::team_rollen()` liefert die passende Liste.

## 7. Datenbank (`appwrite.config.json`)

- Format der offiziellen **Appwrite-CLI**. Anlegen/Ändern im Testprojekt:
  `appwrite push tables` und `appwrite push buckets` (CLI-Nutzung wartet noch auf Zustimmung,
  siehe Roadmap).
- `projectId` ist immer `rooted-test`. Ein Test erzwingt das. Live-Projekte werden nur auf dem
  Server mit ausdrücklicher Angabe des Projekts beschickt.
- Alle Tabellen: `rowSecurity: true`, **keine** Tabellenrechte. Zugriff nur über Zeilenrechte aus
  `kern::berechtigungen`.
- `einrichtungen` und `erscheinungsbild` haben genau eine Zeile je Einrichtung; deren Zeilen-ID
  ist die **Team-ID**. Alle anderen Tabellen tragen `einrichtung_id` (Pflicht + Index).
- Mehrsprachige Texte stehen als JSON-Text in Spalten mit der Endung `_i18n`
  (z. B. `{"de":"Lehrkraft","en":"Teacher"}`), Listen als Appwrite-Listenspalten (`array`).
- **Ist-Stand (14.12.2026, Issue #11):** `appwrite.config.json` beschreibt das Zielschema: keine
  Tabelle `rollen` (Rechte nur über Teams), Listenspalten `sprachen` und `symbole`, Protokoll mit
  `geraet` und `ergebnis`. Je Einrichtung gibt es ein Appwrite-Team mit derselben Kennung; jede
  Zeile trägt die Rechte aus `kern::berechtigungen`. Ältere Testprojekte bringt
  `appwrite/migrationen/002_zielschema.ts` auf diesen Stand (erst „erweitern“, nach dem
  Ausrollen der App „aufraeumen“).
  `projectId` bleibt `rooted-test`: ein versehentlicher `push` trifft damit kein echtes Projekt;
  wer ins Testprojekt überträgt, gibt dessen ID ausdrücklich an.
- **Migrationen:** Das Schema ist *deklarativ* – eine Änderung ist eine Änderung dieser Datei
  (nachvollziehbar in Git) und wird zuerst ins Testprojekt übertragen. Müssen dabei vorhandene
  Daten umgebaut werden, kommt dafür ein nummeriertes Skript nach `appwrite/migrationen/`.

## 8. So erweitert man rooted (Rezepte)

**Neue Art von Änderung** (z. B. „Person einer Stelle zuordnen“):
1. Variante in `kern/src/aenderung.rs` → `enum Aenderung` ergänzen.
2. Der Compiler zeigt alle Stellen, die sie behandeln müssen (`aktion`, `betroffene_abteilungen`,
   `wende_an`). Test daneben schreiben.
3. Die Function `aenderungen` braucht nur noch das Speichern der betroffenen Zeilen.

**Neues Recht:**
1. Variante in `Recht` + `Recht::ALLE` + `team_rolle()` + deutscher Name ergänzen.
2. Zuordnung in `Aktion::benoetigtes_recht`. Die Vollständigkeits- und Sicherheitstests prüfen
   automatisch alle Kombinationen mit.

**Neue Tabelle:**
1. In `appwrite.config.json` eintragen (mit `einrichtung_id`, `rowSecurity: true`).
2. In `kern::berechtigungen::Tabelle` ergänzen und Zeilenrechte festlegen.
3. `cargo test` prüft, dass beide Listen übereinstimmen.

## 9. Was bewusst nicht umgebaut wurde

- **Baum-Funktionen** (`baum.rs`) bleiben freie Funktionen auf einer Liste. Ein eigener
  Datentyp „Baum“ wäre etwas eleganter, hätte aber 500 Zeilen erprobter Tests umgeworfen,
  ohne etwas Neues zu können.
- **Offline-Abgleich** bleibt eigener Code: Appwrite hat (Stand heute) keinen Offline-Abgleich
  für Web-Apps.
- **SCIM und öffentliche Links** bleiben eigene Functions: Dafür gibt es in Appwrite nichts
  Fertiges, und ausgeblendete Daten dürfen den Server nie verlassen.
- **Datei-Uploads**: Angemeldete Nutzer dürfen in die Buckets hochladen; mit einer Person
  verknüpft wird die Datei erst nach Rechteprüfung. Nicht verknüpfte Dateien räumt die
  geplante Function `aufraeumen` weg (siehe Roadmap). Bis dahin ist das eine bekannte Grenze.
