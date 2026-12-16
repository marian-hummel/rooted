# Mitmachen bei rooted

Schön, dass du mithelfen möchtest! Du musst kein Entwickler sein: Auch Fehlermeldungen, Wünsche und
bessere Doku helfen. Wo welche Doku steht: README, Abschnitt „Wo steht was?“.

## Fehler melden oder etwas wünschen
Lege ein **Issue** an (Vorlagen sind vorbereitet). **Keine echten Personendaten, Passwörter oder
internen Adressen** – nimm erfundene Daten (`scripts/testdaten/`). **Sicherheitslücken** bitte
vertraulich melden (`SECURITY.md`).

## Regeln für Änderungen
1. Ein Issue, ein Pull Request, kleine ausprobierbare Schritte.
2. Nur die **Testdatenbank** (erfundene Daten); Konfiguration nur über Umgebungsvariablen.
3. Fachregeln (Rechte, Baum) stehen **nur im Rust-Kern** (`kern/`); Rechte werden auf dem Server bei
   jedem Aufruf geprüft, Eingaben begrenzt, Ausgaben maskiert.
4. Doku im selben Schritt: `CHANGELOG.md` (Datum, was, warum, Issue), README-Pflegestatus, bei einem
   neuen Auftrag `docs/entstehung.md`, bei einer grundsätzlichen Entscheidung `docs/entscheidungen/`.
5. Lizenzhinweis (`SPDX-License-Identifier: EUPL-1.2`) in jede neue Quelldatei.
6. Neue Bibliotheken nur nach Absprache: Name genau prüfen, Lizenz EUPL-kompatibel, Version exakt.
7. Temporäres (Notizen, Probeskripte, Berichte) gehört nicht ins Repository.

## Entwickeln und Testen
Ein Befehl prüft alles wie die CI auf GitHub (ist er grün, wird es die CI auch):
```bash
bun scripts/pruefen.ts
```
`--schnell` lässt die langsamen Bauten mit Rust 1.83/WebAssembly aus; `--teil=kern` oder
`--teil=anwendung` prüft nur einen Teil. Einzelbefehle:

| Befehl | Wofür |
|---|---|
| `cargo test` | Rust-Tests (Baum, Rechte, Sicherheit, Testdaten) |
| `cargo clippy --all-targets -- -D warnings` / `cargo fmt` | Rust prüfen / formatieren |
| `bun test scripts/tests/` | Schema, Testdaten, Projektregeln (keine Geheimnisse, nichts Fremdes nachladen, Lizenzhinweise) |
| `cd anwendung && bun test tests/` | App-Tests |
| `cd anwendung && bun run typen` | Typprüfung von App, Tests und Skripten |
| `bun scripts/testdaten_erzeugen.ts` / `bun scripts/testdaten_fes.ts` | erfundene Testdaten neu erzeugen |
| `bun scripts/kern_wasm_bauen.ts` | Kern als WebAssembly neu bauen – nach jeder Kern-Änderung nötig |
| `bun scripts/function_packen.ts aenderungen` | Function mit Kopie des Kerns nach `dist/` packen |
| `bun scripts/readme_widgets.ts` | README-Grafiken neu erzeugen (`--pruefen`: nur melden) |

Für WebAssembly und Functions einmalig:
```bash
rustup toolchain install 1.83 && rustup target add wasm32-unknown-unknown --toolchain 1.83
```
```bash
cargo install wasm-bindgen-cli --version =0.2.130 --locked
```

## Automatische Prüfung auf GitHub
- `pruefen.yml`: ruft `scripts/pruefen.ts` auf, dazu `bun audit`; der Job **Freigabe** ist nur grün,
  wenn alles grün ist.
- `review.yml`: KI-Review jedes Pull Requests (nur Kommentare, nicht blockierend).
- `live-pruefen.yml`: prüft nach jedem Push auf `dev`/`main` die veröffentlichte Seite.
- `widgets.yml`: hält die README-Grafiken aktuell (Pull Request statt direktem Schreiben).
- `auto-merge.yml`: führt Pull Requests aus `claude/*`-Zweigen zusammen, sobald alle Prüfungen grün sind.

Was die Sicherheitstests absichern, steht als Kommentar am Anfang von `kern/tests/sicherheit.rs`
und `scripts/tests/repo_sicherheit.test.ts`. Sie ersetzen nicht den Sicherheitsdurchgang vor
einer Veröffentlichung.

## Pull Request
Kurz beschreiben, was sich ändert und warum, Liste der Vorlage abhaken. Zusammengeführt wird erst,
wenn alle Prüfungen grün sind. Wir gehen respektvoll miteinander um.

## Lizenz
Mit deinem Beitrag stimmst du zu, dass er unter der **EUPL 1.2** (`LICENSE`) veröffentlicht wird.
