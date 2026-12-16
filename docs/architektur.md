# Architektur von rooted

Lizenz: EUPL 1.2 · Wie rooted gebaut ist und wie man es erweitert. Was es fachlich können soll:
[`umsetzungsplan.md`](umsetzungsplan.md); grundsätzliche Entscheidungen: [`entscheidungen/`](entscheidungen/).

## 1. Leitgedanke
**Was Appwrite fertig und geprüft mitbringt, wird nicht selbst gebaut.** Eigener Code (Rust) gibt es
nur für das, was Appwrite nicht kann: Baum-Regeln (Wurzel Jesus, keine Kreise), Sperre im
synchronisierten Modus, Offline-Abgleich, SCIM und gefilterte öffentliche Links.

## 2. Bausteine
Gestrichelt ist, was noch geplant ist.

```mermaid
flowchart LR
  subgraph Browser["Browser (Next.js-App)"]
    UI["Organigramm, Suche,<br/>Einstellungen"]
    WASM["Rust-Kern als<br/>WebAssembly"]
    IDB[("Offline-Speicher<br/>IndexedDB")]
  end
  subgraph Appwrite["Appwrite"]
    AUTH["Anmeldung und<br/>Teams = Rechte"]
    DB[("TablesDB<br/>Zeilenrechte je Team")]
    FILES[("Dateispeicher")]
    FN["Function aenderungen<br/>(Rust + Kern)"]
  end
  UI --> WASM
  UI -- "lesen" --> DB
  UI -- "anmelden" --> AUTH
  UI -- "Speichern" --> FN
  FN -- "Rechte prüfen,<br/>eine Transaktion" --> DB
  FN -. "Mitgliedschaft" .-> AUTH
  UI -.-> IDB
  IDB -. "Abgleich (geplant)" .-> FN
  UI -.-> FILES
  WEB["Website (Astro)<br/>geplant"]:::geplant
  classDef geplant stroke-dasharray: 5 5;
```

- **Der Kern (`kern/`) spricht nie mit Netz oder Datenbank.** Er bekommt Daten und gibt eine
  Entscheidung zurück; Anschluss-Code (Function, Browser) ist dünn und ohne Fachregeln.
- **Lesen** direkt aus Appwrite (Zeilenrechte `read("team:<id>")`), serverseitig in Next.js.
- **Schreiben der Struktur** nur über die Function `aenderungen` (ein Schreibweg, online wie offline,
  [0003](entscheidungen/0003-ein-schreibweg-aenderung.md)). Erscheinungsbild und Fotos schreibt die
  App mit der Sitzung des Nutzers; Appwrite prüft die Team-Rolle über Zeilen-/Dateirechte.
- Fehler und Ablehnungen sind **Codes** (`{"code":"kreis","wert":"gf"}`); die App übersetzt sie
  (`anwendung/src/lib/fehlertexte.ts`, Liste aus `cargo run -p rooted-kern --example fehlercodes`).

## 3. Der Kern (`kern/`)
| Modul | Aufgabe |
|---|---|
| `baum` | umgekehrter Baum, Wurzel „Jesus“ (fest, in jeder Schreibweise reserviert), Kennungen, Kreisschutz; Entfernen lässt Unterstellte aufrücken |
| `rechte` | wer darf was; Übersetzung der Appwrite-Team-Rollen (`Rolle::aus_team_rollen`) |
| `aenderung` | **der eine Schreibweg**: Rechte prüfen, Baum-Regeln, ändern (`Aenderung`, `wende_alle_an`) |
| `berechtigungen` | Appwrite-Rechte jeder neuen Zeile/Datei (Test gleicht mit `appwrite.config.json` ab) |
| `erscheinungsbild` | Kontrast nach WCAG AA (Text 4,5 : 1, Akzent 3 : 1, weiße Knopfschrift 4,5 : 1) |
| `freigabe` | öffentliche Ansicht wird neu aufgebaut: nur freigegebene Felder, Namen/Fotos nur mit Einwilligung |
| `abgleich` | Offline-Abgleich: hybride logische Uhr, Konfliktregeln, Ergebnis unabhängig von der Reihenfolge |
| `codes` | Liste aller Codes für die Übersetzung |

**Im Browser (`kern-wasm/`):** dünne `wasm-bindgen`-Hülle, JSON-Text rein und raus (`wende_an`,
`darf`, `pruefe_farben`). `scripts/kern_wasm_bauen.ts` baut mit Rust 1.83 und `wasm-bindgen-cli`
0.2.130; das Ergebnis ist eingecheckt (`anwendung/public/kern/`, `anwendung/src/lib/kern-wasm/`),
weil Appwrite Sites nur mit Bun baut. Die CI baut nach und vergleicht Byte für Byte.

**Function `aenderungen` (`funktionen/aenderungen/`):** `logik.rs` = reine, getestete Logik ohne Netz;
`lib.rs` = Anschluss: Aufrufer aus `x-appwrite-user-id` → bestätigte Team-Mitgliedschaft → Rolle →
Kern → **eine** Transaktion (Stellen, Protokoll, Einrichtungszeile „berührt“ gegen gleichzeitige
Änderungen; bis zu drei Versuche). Höchstens 40 Änderungen je Anfrage. Zweiter Weg
`/einrichtung-anlegen` (Label `betreiber`), weil der Tarif nur zwei Functions erlaubt.
`scripts/function_packen.ts` legt eine Kopie des Kerns in den Function-Ordner.

## 4. Rechte = Appwrite-Team-Rollen
| Team-Rolle | Bedeutung |
|---|---|
| *(keine)* | Mitglied: darf lesen (Standard für jedes Konto) |
| `owner` | Verwalter: alle Rechte; nur `owner` darf einladen und Rollen ändern |
| `struktur_bearbeiten`, `abteilungen_verwalten`, `fotos_bearbeiten`, `links_verwalten`, `datenquelle_umschalten`, `erscheinungsbild_bearbeiten`, `uebersetzungen_bearbeiten` | je ein Recht (Namen = `Recht` im Kern) |
| `abt_<abteilung>` | Beschränkung auf diese Abteilung(en), z. B. `abt_kita` |

„Rollen“ wie *Bearbeitung* sind in der Oberfläche nur Vorlagen für mehrere Team-Rollen.

## 5. Datenbank (`appwrite.config.json`)
- Format der Appwrite-CLI; `projectId` ist immer `rooted-test` (ein Test erzwingt das).
- Alle Tabellen `rowSecurity: true`, keine Tabellenrechte; Zeilenrechte aus `kern::berechtigungen`.
- `einrichtungen` und `erscheinungsbild`: eine Zeile je Einrichtung, Zeilen-ID = Team-ID. Alle anderen
  Tabellen tragen `einrichtung_id` (Pflicht + Index).
- Mehrsprachige Texte als JSON in Spalten `…_i18n` (`{"de":"Lehrkraft","en":"Teacher"}`), Listen als
  Listenspalten. Protokoll `aenderungen` nur mit Nutzer-Kennung.
- Schemaänderung = Änderung dieser Datei, zuerst im Testprojekt. Müssen vorhandene Daten umgebaut
  werden, kommt ein nummeriertes Skript nach `appwrite/migrationen/`.

## 6. Appwrite-Funktionen: was genutzt wird
| Genutzt | Wofür |
|---|---|
| Auth E-Mail/Passwort, SSR-Sitzung (Cookie), Labels | Anmeldung; Label `betreiber` darf Einrichtungen anlegen |
| Teams + Team-Rollen, Mitgliedschafts-Datenschutz | Einrichtung = Team, Rechte = Rollen, Einladungen |
| TablesDB mit Zeilenrechten, Transaktionen | alle Daten; Strukturänderungen ganz oder gar nicht |
| Storage (Größe, Endungen, Virenscan, Verschlüsselung, Vorschau) | Fotos, Logo, Schriften – keine eigene Upload-Prüfung |
| Functions (Rust, kurzlebige Schlüssel, Intervall) | `aenderungen`, `aufraeumen` |
| Sites | App (Next.js SSR), später Website (Astro) |
| Geplant: Realtime, Account-Prefs, Datei-Tokens, MFA | Live-Aktualisierung, Nutzersprache, Fotos in Links, Zwei-Faktor |

**Bewusst nicht:** Relationships („Entfernen mit Nachrücken“ passt zu keiner Lösch-Regel, flache
Zeilen sind offline einfacher), Team-Prefs (nur `owner` darf schreiben), Volltext-Index (Suche läuft
im Browser), rohe Managed PostgreSQL ([0007](entscheidungen/0007-postgresql.md)), weitere
Datenbank-Arten, SMS/Push, GraphQL, Webhooks, Migrations-Dienst (Baum muss geprüft importiert werden).

## 7. So erweitert man rooted
**Neue Art von Änderung:** Variante in `kern/src/aenderung.rs` (`enum Aenderung`) ergänzen – der
Compiler zeigt alle Stellen (`aktion`, `betroffene_abteilungen`, `wende_an`); Test daneben. Die
Function braucht dann nur noch das Speichern der betroffenen Zeilen.

**Neues Recht:** Variante in `Recht`, `Recht::ALLE`, `team_rolle()` und Namen ergänzen, Zuordnung in
`Aktion::benoetigtes_recht`. Die Sicherheitstests prüfen alle Kombinationen automatisch mit.

**Neue Tabelle:** in `appwrite.config.json` (mit `einrichtung_id`, `rowSecurity: true`) und in
`kern::berechtigungen::Tabelle` eintragen; `cargo test` prüft, dass beide übereinstimmen.
