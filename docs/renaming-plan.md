# Plan: renaming rooted into English

Status: **done on 15 Dec 2026** (phases 1–5; see "Final mapping" at the end). In the test project the
`contract` step (old German tables, variables and Functions removed) was done on 16 Dec 2026.
Created: 15 Dec 2026. Rule behind it: `CLAUDE.md`, section "Language".

## Why this plan exists
Since 15 Dec 2026, everything in rooted is written in English. Most of the code is still German:
folder names, file names, names of functions and types, comments, error codes, and also names
inside Appwrite (tables, columns, storage, Functions).

Changing comments is harmless. Changing names is not always harmless: some names are a
**contract** between parts of the system (app ↔ Function ↔ database). If one side changes and the
other does not, things break. That is why we go in small steps, from "safe" to "needs care".

## Good news: now is the cheapest moment
- There is **only made-up test data**. No real organization uses rooted yet.
- There is only one Appwrite project (the test project).
- About 116 Rust tests, the app tests and the TypeScript type check catch most mistakes
  automatically.

Every month we wait, renaming Appwrite names gets more expensive (real data, other schools'
copies). **Recommendation: do all phases now, including the Appwrite names.**

## Rules for every step
1. **One step = one branch = one pull request** that you can try out.
2. All checks must pass: `cargo test`, `cargo clippy`, `bun test scripts/tests/`,
   `cd anwendung && bun test tests/`, `cd anwendung && bun run typen`, and the WebAssembly build.
3. **Names only, no new behavior.** Renaming and fixing are never mixed in one step.
4. Move files with `git mv` so the history of each file stays visible.
5. Anything in Appwrite changes only through a **migration script**, tried on the test database
   first (dry run → real run → check).
6. README, CHANGELOG and `docs/entstehung.md` are updated in the same step.
7. Use the glossary below. The same German word always becomes the same English word.
8. Texts that users see in the app stay multilingual. German stays. Only the *keys* of these texts
   become English.

## Glossary (German → English)
This list makes sure every part uses the same words. Words in *italics* are open decisions.

| German | English | Notes |
|---|---|---|
| Einrichtung | organization | school, kindergarten, organization |
| Stelle | position | a box in the org chart |
| Person | person | |
| Besetzung | assignment | person ↔ position |
| anteil_prozent | percentage | share of the job |
| Leitung / geleitet_von | leader / `led_by` | |
| Abteilung | department | |
| Wurzel | root | the fixed root "Jesus" |
| Baum | tree | |
| Kreis | cycle | loop in the tree |
| Recht / Rechte | permission / permissions | |
| Aktion | action | |
| Rolle | role | Appwrite team role |
| Änderung | change | |
| Änderungsprotokoll | change log | table `aenderungen` |
| Abgleich | sync | offline synchronization |
| Datenquelle (manuell / synchronisiert) | data source (`manual` / `synced`) | |
| Schnittstelle | interface (SCIM) | |
| Freigabe | share | public link |
| Erscheinungsbild | appearance | fonts, colors, logo |
| Markierung | marker | |
| Symbol | symbol | |
| Aufgaben | tasks | |
| Titel | title | |
| Bezeichnung | label | |
| Reihenfolge / Sortierung | order | |
| Standort | location | |
| Quelle | source | |
| externe_id | `external_id` | |
| Akteur | actor | |
| Gerät | device | |
| Ergebnis | result | |
| Einzelheiten | details | |
| Ablauf (Datum) | `expires_at` | |
| widerrufen | revoked | |
| Betreiber | operator | Appwrite label |
| Kern | core | Rust module |
| Anwendung | app | Next.js app |
| Funktionen | functions | Appwrite Functions |
| Komponenten | components | React components |
| Einstellungen | settings | |
| Sitzung | session | |
| Suche | search | |
| Fehler / Fehlercode | error / error code | |
| Umgebung | environment | |
| Testdaten | test data | |
| Musterschule | *sample school* | name of the made-up organization |
| Migration „erweitern“ / „aufraeumen“ | `expand` / `contract` | migration steps |

## The phases

### Phase 1 – Words only: comments, docs, test names, messages
*Risk: none. Nothing a program reads changes.*

- Code comments and doc comments (`//!`, `///`, `//`) in all files.
- License header: `SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)`.
  The check `scripts/tests/repo_sicherheit.test.ts` only looks for the SPDX text, so it keeps
  passing.
- Test names (`test("…")`, Rust test function names), log messages, messages of helper scripts.
- Documents in `docs/` (`umsetzungsplan.md`, `architektur.md`, `roadmap.md`,
  `entstehung.md`, `releases/`) and the old CHANGELOG entries. The client's original prompts stay
  in German and get an English translation.
- `.github/workflows/pruefen.yml`: comments and step names.

Order (one pull request each, so they stay easy to review):
1a core (`kern/`, `kern-wasm/`) · 1b Function (`funktionen/`) · 1c app (`anwendung/`) ·
1d scripts and migrations · 1e documents.

### Phase 2 – Names inside one part (internal identifiers)
*Risk: low. The compiler and the type check find every missed spot.*

Rename names that are only used **inside** one part and never leave it:
- Rust: private functions, variables, types and modules in `kern/` and the Function
  (e.g. `Baum` → `Tree`, `Recht` → `Permission`, `wende_an` → `apply`).
  Important: Rust types with `serde` must keep the **text they write to JSON** for now
  (use `#[serde(rename = "…")]` where needed). The JSON text changes in phase 4.
- TypeScript: functions, variables, types, React components, keys in `texte.ts`
  (the German texts themselves stay).
- File names inside a folder, e.g. `baum.rs` → `tree.rs`, `Organigramm.tsx` → `OrgChart.tsx`,
  `lib/sitzung.ts` → `lib/session.ts`, `scripts/testdaten_erzeugen.ts` →
  `scripts/create_test_data.ts`. Note: `CLAUDE.md` names `scripts/testdaten_erzeugen`; that line is
  updated in the same step.

Order: 2a core · 2b Function · 2c app · 2d scripts.

### Phase 3 – Folders and package names
*Risk: medium. Appwrite builds from these folders, so the console settings must change at the
same moment.*

| Now | New |
|---|---|
| `kern/` (package `rooted-kern`) | `core/` (package `rooted-core`) |
| `kern-wasm/` | `core-wasm/` |
| `funktionen/aenderungen/` | `functions/changes/` |
| `anwendung/` | `app/` |
| `anwendung/src/komponenten/` | `app/src/components/` |
| `anwendung/public/kern/` | `app/public/core/` |
| `appwrite/migrationen/` | `appwrite/migrations/` |
| `scripts/testdaten/` | `scripts/test_data/` |

What else must change in the same step:
- `Cargo.toml` (workspace), CI workflow, `scripts/function_packen.ts`,
  `scripts/kern_wasm_bauen.ts`, README, `docs/architektur.md`.
- **By hand in the Appwrite console, at the moment of merging to `main`:**
  - Site: root directory `anwendung` → `app`.
  - Function: the build command (it contains the folder names).
  Until both are changed, the automatic deploy fails. The live test site keeps the last working
  version, so nothing goes offline – but plan the merge for a moment when someone can open the
  console.
- Ask everyone to merge or close open branches first, because moving folders causes conflicts.

### Phase 4 – Contracts between parts
*Risk: medium. App, Function and WebAssembly must change together. One pull request; deploy
Function and app at the same time.*

- **Error codes** (`fehlercodes.json`, e.g. `kreis` → `cycle`, `recht_fehlt` →
  `permission_missing`). They come from `kern/src/codes.rs`; the file is generated, and the app
  translates each code into a text for users.
- **Change types and request/response fields** of the Function (`stelle_verschieben` →
  `move_position`, `stelle_inhalt` → `position_content`, `ergebnisse` → `results`, `fehler` →
  `error`, `grund` → `reason`).
- **Functions exported to the browser** (WebAssembly): `wende_an` → `apply`, `darf` → `can`,
  `pruefe_farben` → `check_colors`.
- **Function path** `/einrichtung-anlegen` → `/create-organization`.
- **Data saved in the browser:** `localStorage` key `rooted_sitzung` → `rooted_session` and the
  offline storage. On the first start, the app reads the old key once and moves the data over, so
  no draft is lost. (Signing out already deletes all local data.)
- **Environment variables:**

  | Now | New |
  |---|---|
  | `UMGEBUNG=test` | `ROOTED_ENVIRONMENT=test` |
  | `APPWRITE_PROJEKT_ID` | `APPWRITE_PROJECT_ID` |
  | `APPWRITE_API_SCHLUESSEL` | `APPWRITE_API_KEY` |
  | `ROOTED_EINRICHTUNG_ID` | `ROOTED_ORGANIZATION_ID` |
  | `ROOTED_DATENBANK_ID` | `ROOTED_DATABASE_ID` |
  | `ROOTED_LIVE_BESTAETIGT=ja` | `ROOTED_LIVE_CONFIRMED=yes` |
  | `ROOTED_CACHE_SEKUNDEN` | `ROOTED_CACHE_SECONDS` |
  | `ROOTED_BEARBEITEN_VORSCHAU=ja` | `ROOTED_EDIT_PREVIEW=yes` |
  | `APPWRITE_ENDPOINT` | stays |

  Note the values too: `ja` (German for "yes") becomes `yes`.

  Safety rule: if the new variable is missing, the code still falls back to the **test**
  database – never to live. Change the variables in the Appwrite console (Site and Function)
  when merging.

  **Switching a hosted Site (or Function) to the new names:**
  1. In the Appwrite console, add the new variables **next to** the old ones (same values; `ja`
     becomes `yes`).
  2. Deploy the new version and check it (live check).
  3. Only then remove the old variables.

  The app refuses to start if only an old name is set and the new one is missing. This is on
  purpose: a forgotten variable must show up at once, and must never switch the app silently to
  other settings.
- **Command line options of the scripts:** `--wirklich` → `--write`, `--projekt=` →
  `--project=`, `--schritt=` → `--step=`.

### Phase 5 – Names in Appwrite (database, storage, Functions, roles)
*Risk: highest, because stored data changes. Only with a migration script, test database first.*

What changes:
- **Table IDs:** `einrichtungen` → `organizations`, `erscheinungsbild` → `appearance`,
  `abteilungen` → `departments`, `stellen` → `positions`, `personen` → `people`,
  `besetzungen` → `assignments`, `freigaben` → `shares`, `aenderungen` → `change_log`,
  `symbole` → `symbols`, `markierungen` → `markers`.
- **Columns** following the glossary (e.g. `einrichtung_id` → `organization_id`,
  `titel_i18n` → `title_i18n`, `geleitet_von` → `led_by`, `oeffentlich_erlaubt` →
  `public_allowed`, `vorname`/`nachname` → `first_name`/`last_name`).
- **Stored values:** data source `manuell`/`synchronisiert` → `manual`/`synced`,
  values in `quelle`, `art`, `ergebnis`, and the keys inside `farben_json`.
- **Storage buckets:** `fotos` → `photos`, `erscheinungsbild` → `appearance`.
  (Files cannot be renamed between buckets; they are copied. Right now there are no real files.)
- **Function ID:** `aenderungen` → `changes`, `aufraeumen` → `cleanup` (new Function in the
  console, then delete the old one). **Note:** the free Appwrite Cloud plan allows only two
  Functions. There is no room for the new ones next to the old ones, so in the test project the
  old Functions are deleted and the new ones created in the `contract` step, right after the
  merge into `main`. This is safe today because the app does not call the Function yet; the old
  Functions keep their last working build until then.
- **Team roles = permissions** (`struktur_bearbeiten` → `edit_structure`, `lesen` → `read`,
  `abteilungen_verwalten` → `manage_departments`, …) – these are stored on every team membership
  in Appwrite. `owner` stays.
- **User label** `betreiber` → `operator`.

How (same proven pattern as migration 002, "expand – switch – contract"):
1. **Migration 003, step `expand`:** create the new tables, columns and buckets next to the old
   ones, copy all rows, translate the stored values, add the new team roles and label to existing
   memberships. Nothing is deleted. Dry run first.
2. **Switch:** merge the code that uses only the new names (core, Function, app, test data,
   `appwrite.config.json`) and deploy.
3. Check in the test project: read the chart, sign in, save a change.
4. **Migration 003, step `contract`:** delete the old tables, columns, buckets, roles and labels –
   but only if everything has been copied.

Both steps can be repeated safely and stop when `ROOTED_ENVIRONMENT` is not `test`, exactly like
migration 002. A school that copied rooted earlier can use the same script.

## Rough size
| Phase | Pull requests | Effort | Can break production? |
|---|---|---|---|
| 1 Words | 5 | medium (much text) | no |
| 2 Internal names | 4 | medium | no |
| 3 Folders | 1 | small | deploy pauses until the console is updated |
| 4 Contracts | 1 | medium | yes, if app and Function are deployed apart |
| 5 Appwrite | 2 (expand, then switch + contract) | large | only test data affected |

## What stays German on purpose
- The German texts in the app (German stays one of the app's languages).
- The client's original prompts in `docs/entstehung.md` (with English translation).
- `LICENSE` – the German official version of the EUPL. *Open decision:* add the English official
  version (also legally valid) or replace the German one.
- Old Git commit messages (history is not rewritten).

## Open decisions (client)
1. **Phase 5 now or never?** Recommendation: now, while only test data exists. Alternative: keep
   German names in Appwrite forever and only translate the code (then the code uses
   `#[serde(rename)]` and a mapping layer – more confusing in the long run).
2. **Folder names:** `app/`, `core/`, `functions/` as above? (`core` is a common word in Rust; it
   is not a conflict because the package is called `rooted-core`.)
3. **Names of the made-up sample organizations:** `musterschule` → e.g. `sample-school`;
   `fes` ("FES Beispielstadt") keep or rename?
4. **LICENSE:** keep German, switch to English, or both?
5. **`CLAUDE.md`** stays German (your working agreement) – confirmed?

## Final mapping (decided 15 Dec 2026)
The client said "do everything" ("setze alles um"). The recommendations above were taken:
all five phases now, folders `app/`, `core/`, `core-wasm/`, `functions/changes/`; data IDs of
the made-up organizations (`musterschule`, `fes`) stay; `LICENSE` stays German (official, legally
equal version) for now; `CLAUDE.md` stays German. Word list: [conventions.md](conventions.md#7-glossary-domain-words).

### Appwrite data model
| Old table | New table | Columns (old → new) |
|---|---|---|
| `einrichtungen` | `organizations` | `name`; `datenquelle` → `data_source`; `fotos_manuell_ueberschreibbar` → `photos_manual_override`; `sprachen` → `languages`; `standardsprache` → `default_language`; `wurzel_beschriftung_i18n` → `root_label_i18n` |
| `erscheinungsbild` | `appearance` | `einrichtung_id` → `organization_id`; `schrift_ueberschrift_datei` → `heading_font_file`; `schrift_text_datei` → `body_font_file`; `farben_json` → `theme_json`; `logo_datei` → `logo_file` |
| `abteilungen` | `departments` | `einrichtung_id` → `organization_id`; `name_i18n`; `farbe` → `color`; `reihenfolge` → `sort_order`; `externe_id` → `external_id` |
| `stellen` | `positions` | `einrichtung_id` → `organization_id`; `titel_i18n` → `title_i18n`; `geleitet_von` → `led_by`; `abteilung_id` → `department_id`; `standort` → `location`; `sortierung` → `sort_order`; `quelle` → `source`; `externe_id` → `external_id`; `aufgaben_i18n` → `tasks_i18n`; `symbole` → `symbols`; `markierung_id` → `marker_id` |
| `personen` | `people` | `einrichtung_id` → `organization_id`; `vorname` → `first_name`; `nachname` → `last_name`; `foto_datei` → `photo_file`; `foto_manuell` → `photo_manual`; `email`; `externe_id` → `external_id`; `aktiv` → `active`; `oeffentlich_erlaubt` → `public_allowed` |
| `besetzungen` | `assignments` | `einrichtung_id` → `organization_id`; `stelle_id` → `position_id`; `person_id`; `anteil_prozent` → `percentage` |
| `freigaben` | `shares` | `einrichtung_id` → `organization_id`; `bezeichnung` → `label`; `code_hash`; `abteilungen` → `departments`; `felder_json` → `fields_json`; `sprachen` → `languages`; `ablauf` → `expires_at`; `widerrufen` → `revoked` |
| `aenderungen` | `change_log` | `einrichtung_id` → `organization_id`; `art` → `type`; `objekt_id` → `object_id`; `akteur` → `actor`; `quelle` → `source`; `einzelheiten` → `details`; `geraet` → `device`; `ergebnis` → `result` |
| `symbole` | `symbols` | `einrichtung_id` → `organization_id`; `bezeichnung_i18n` → `label_i18n`; `form` → `shape`; `pfad` → `path`; `farbe` → `color`; `reihenfolge` → `sort_order` |
| `markierungen` | `markers` | `einrichtung_id` → `organization_id`; `bezeichnung_i18n` → `label_i18n`; `farbe` → `color`; `reihenfolge` → `sort_order` |

Buckets: `fotos` → `photos`, `erscheinungsbild` → `appearance`. Function: `aenderungen` → `changes`.
Stored values: `data_source` `manuell`/`synchronisiert` → `manual`/`synced`; change types, error
codes, permissions and color roles as listed in [conventions.md](conventions.md#fixed-names-that-cross-borders-contracts).
Keys inside `theme_json` follow the color roles (`text`, `background`, `accent`, `button_text`).
