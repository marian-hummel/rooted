# Contract mapping: old German names → new English names

This page lists **every text that leaves the Rust core** (JSON, Appwrite names, generated
files) with its old and new spelling. The Appwrite Function (`functions/changes`), the
TypeScript app (`app/`) and the scripts (`scripts/`) must use exactly the new names.
The words follow the [glossary](conventions.md#7-glossary-domain-words).

"Contract" means: a name that two parts of rooted share. If one side changes it, the other
side must change it in the same step.

## 1. Generated files

| Old | New | Made by |
|---|---|---|
| `scripts/zeilenrechte.json` | `scripts/row-permissions.json` | `cargo run -q --locked -p rooted-core --example row_permissions > scripts/row-permissions.json` |
| `app/src/lib/fehlercodes.json` | `app/src/lib/error-codes.json` | `cargo run -q --locked -p rooted-core --example error_codes > app/src/lib/error-codes.json` |
| example `zeilenrechte` | example `row_permissions` | `core/examples/row_permissions.rs` |
| example `fehlercodes` | example `error_codes` | `core/examples/error_codes.rs` |
| placeholder `TEAM__PLATZHALTER` | placeholder `TEAM__PLACEHOLDER` | inside `row-permissions.json`; the upload script replaces it with the team ID |

Keys inside `error-codes.json`:

| Old | New |
|---|---|
| `codes` | `codes` |
| `rechte` | `permissions` |
| `farbrollen` | `color_roles` |

Keys inside `row-permissions.json` are the new table IDs (see section 7).

## 2. Permissions (= Appwrite team roles)

| Old | New |
|---|---|
| `lesen` | `read` |
| `struktur_bearbeiten` | `edit_structure` |
| `abteilungen_verwalten` | `manage_departments` |
| `fotos_bearbeiten` | `edit_photos` |
| `links_verwalten` | `manage_links` |
| `nutzer_verwalten` | `manage_users` |
| `datenquelle_umschalten` | `switch_data_source` |
| `erscheinungsbild_bearbeiten` | `edit_appearance` |
| `uebersetzungen_bearbeiten` | `edit_translations` |
| `owner` | `owner` (Appwrite's own role, unchanged) |
| prefix `abt_<department-id>` | prefix `dept_<department-id>` |

Role JSON (`Role`): `{"name","rechte","abteilungen"}` → `{"name","permissions","departments"}`.
Built-in role names (only in logs/tests): `Lesen` → `Read`, `Bearbeitung` → `Editor`,
`Admin` → `Admin`, `Mitglied` → `Member`.

## 3. Actions

| Old | New |
|---|---|
| `ansehen` | `view` |
| `stelle_anlegen` | `create_position` |
| `stelle_aendern` | `edit_position` |
| `stelle_verschieben` | `move_position` |
| `stelle_loeschen` | `delete_position` |
| `person_anlegen` | `create_person` |
| `person_aendern` | `edit_person` |
| `person_loeschen` | `delete_person` |
| `abteilung_verwalten` | `manage_department` |
| `foto_aendern` | `edit_photo` |
| `link_verwalten` | `manage_link` |
| `nutzer_verwalten` | `manage_users` |
| `datenquelle_umschalten` | `switch_data_source` |
| `erscheinungsbild_aendern` | `edit_appearance` |
| `uebersetzung_aendern` | `edit_translation` |

## 4. Data source (mode)

| Old | New |
|---|---|
| `manuell` | `manual` |
| `synchronisiert` | `synced` |

## 5. Changes (`Change`, the one write path)

The tag field `art` is now `type`. Unknown fields are still rejected.

| Old `art` | New `type` | Old fields | New fields |
|---|---|---|---|
| `stelle_anlegen` | `create_position` | `stelle` | `position` |
| `stelle_verschieben` | `move_position` | `id`, `neue_leitung` | `id`, `new_leader` |
| `stelle_zuordnen` | `assign_department` | `id`, `abteilung` | `id`, `department` |
| `stelle_entfernen` | `remove_position` | `id` | `id` |
| `stelle_inhalt` | `position_content` | `id`, `titel`, `aufgaben`, `symbole`, `markierung` | `id`, `title`, `tasks`, `symbols`, `marker` |
| `stelle_person` | `position_person` | `id`, `vorname`, `nachname` | `id`, `first_name`, `last_name` |

Example: `{"type":"move_position","id":"rs_stv","new_leader":"gf"}`.

### Position (`Position`, one card in the tree)

| Old | New |
|---|---|
| `id` | `id` |
| `geleitet_von` | `led_by` |
| `abteilung` | `department` |
| `sortierung` | `sort_order` |

The root ID stays `jesus`.

### Sync entry (`Entry`, offline queue)

| Old | New |
|---|---|
| `zeit` | `time` |
| `aenderung` | `change` |
| `zeit.millis` | `time.millis` |
| `zeit.zaehler` | `time.counter` |
| `zeit.geraet` | `time.device` |

Example: `{"time":{"millis":1,"counter":0,"device":"tablet"},"change":{"type":"remove_position","id":"er"}}`.

## 6. Error codes

All errors are JSON objects `{"code": "...", "value": ...}`. The field **`wert` is now `value`**.
Errors without extra data have only `code`.

| Old code | New code | `value` (if any) |
|---|---|---|
| `leere_id` | `empty_id` | – |
| `reservierte_id` | `reserved_id` | – |
| `ungueltige_id` | `invalid_id` | the ID |
| `doppelte_id` | `duplicate_id` | the ID |
| `unbekannte_stelle` | `unknown_position` | the ID |
| `unbekannte_leitung` | `unknown_leader` | `{"stelle","leitung"}` → `{"position","leader"}` |
| `selbst_leitung` | `self_leader` | the ID |
| `kreis` | `cycle` | the ID |
| `wurzel_unveraenderlich` | `root_immutable` | – |
| `ungueltiger_inhalt` | `invalid_content` | field name: `titel` → `title`, `aufgaben` → `tasks`, `symbole` → `symbols`, `vorname` → `first_name`, `nachname` → `last_name` |
| `recht_fehlt` | `permission_missing` | the permission (section 2) |
| `gesperrt_durch_synchronisation` | `locked_by_sync` | – |
| `abteilung_nicht_erlaubt` | `department_not_allowed` | – |
| `schnittstelle_nur_im_synchronisierten_modus` | `interface_only_in_synced_mode` | – |
| `schnittstelle_darf_das_nicht` | `interface_not_allowed` | – |
| `ueberholt` | `outdated` | the winning timestamp `{"millis","counter","device"}` |
| `geloescht` | `deleted` | – |
| `zeit_in_der_zukunft` | `time_in_future` | – |
| `abgelehnt` | `rejected` | the inner error, e.g. `{"code":"cycle","value":"gf"}` |
| `ungueltige_farbe` | `invalid_color` | the color role |
| `kontrast_zu_gering` | `contrast_too_low` | `{"vordergrund","hintergrund","verhaeltnis","mindestens"}` → `{"foreground","background","ratio","minimum"}` |
| `widerrufen` | `revoked` | – |
| `abgelaufen` | `expired` | – |
| `nicht_angemeldet` | `not_signed_in` | – |
| `kein_mitglied` | `not_a_member` | – |
| `anfrage_ungueltig` | `invalid_request` | – |
| `anfrage_zu_gross` | `request_too_large` | – |
| `einrichtung_unbekannt` | `unknown_organization` | – |
| `serverfehler` | `server_error` | – |

Codes that only the Function adds (`id_taken`, `not_an_operator`) are not made by the core.

### Color roles

| Old | New |
|---|---|
| `text` | `text` |
| `hintergrund` | `background` |
| `akzent` | `accent` |
| `knopf_schrift` | `button_text` |

## 7. Public share links (`share` module)

### Share settings (`Share`, from the table `shares`)

| Old | New |
|---|---|
| `abteilungen` | `departments` |
| `felder` | `fields` |
| `sprachen` | `languages` |
| `ablauf_unix` | `expires_at_unix` |
| `widerrufen` | `revoked` |

### Fields (`Fields`, stored as `fields_json`)

| Old | New |
|---|---|
| `namen` | `names` |
| `positionen` | `position_titles` |
| `bilder` | `photos` |
| `abteilungsnamen` | `department_names` |
| `unbesetzte_stellen` | `empty_positions` |

Name display (`names`): `voll` → `full`, `nur_vorname` → `first_name_only`, `aus` → `hidden`.

### Input data (`Data`)

| Old | New |
|---|---|
| `stellen` | `positions` |
| `personen` | `people` |
| `besetzungen` | `assignments` |
| `abteilungen` | `departments` |
| position: `id`, `geleitet_von`, `abteilung_id`, `titel_i18n`, `sortierung` | `id`, `led_by`, `department_id`, `title_i18n`, `sort_order` |
| person: `id`, `vorname`, `nachname`, `foto_datei`, `aktiv`, `oeffentlich_erlaubt` | `id`, `first_name`, `last_name`, `photo_file`, `active`, `public_allowed` |
| assignment: `stelle_id`, `person_id` | `position_id`, `person_id` |
| department: `id`, `name_i18n`, `farbe` | `id`, `name_i18n`, `color` |

### Output (`View`)

| Old | New |
|---|---|
| `abteilungen` | `departments` |
| `stellen` | `positions` |
| department: `id`, `name`, `farbe` | `id`, `name`, `color` |
| position: `id`, `geleitet_von`, `abteilung_id`, `titel`, `personen` | `id`, `led_by`, `department_id`, `title`, `people` |
| person: `name`, `foto_datei` | `name`, `photo_file` |

## 8. Appwrite names (`appwrite.config.json`)

Tables and columns:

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

Buckets: `fotos` → `photos`, `erscheinungsbild` → `appearance`. Stored values `data_source`
`manuell`/`synchronisiert` → `manual`/`synced`. Keys inside `theme_json` follow the color roles
(`text`, `background`, `accent`, `button_text`).

In addition:

| What | Old | New |
|---|---|---|
| Function ID and name | `aenderungen` | `changes` |
| Index | `u_einrichtung` / `i_einrichtung` | `u_organization` / `i_organization` |
| Index | `u_externe_id` | `u_external_id` |
| Index | `i_geleitet_von` | `i_led_by` |
| Index | `i_abteilung` | `i_department` |
| Index | `i_stelle` | `i_position` |
| Index (unchanged) | `i_person`, `u_code_hash` | `i_person`, `u_code_hash` |
| Enum `source` / `data_source` | `manuell`, `synchronisiert` | `manual`, `synced` |
| Enum `change_log.source` | `offline_abgleich` | `offline_sync` |
| Enum `change_log.result` | `uebernommen`, `abgelehnt` | `applied`, `rejected` |
| Bucket names | `Fotos`, `Erscheinungsbild (Logo, Schriften)` | `Photos`, `Appearance (logo, fonts)` |

Function `path` in `appwrite.config.json`: `dist/funktionen/aenderungen` → `dist/functions/changes`.

Icon names stored in `symbols.shape` (keys of the icon list `BUILT_IN_SHAPES` in `core/src/display.rs`; until 16 Dec 2026 `app/src/lib/symbols.ts`):

| Old | New |
|---|---|
| `cloud`, `mail`, `person`, `laptop` | unchanged |
| `schild` | `shield` |
| `schluessel` | `key` |
| `telefon` | `phone` |
| `gruppe` | `group` |
| `erste_hilfe` | `first_aid` |
| `auge` | `eye` |
| `geld` | `money` |
| `herz` | `heart` |
| `buch` | `book` |

## 9. Test data files (`scripts/test-data/`)

`fes.json` (rows in Appwrite format, one key per table):

| Old key | New key | Table |
|---|---|---|
| `einrichtung` | `organization` | `organizations` |
| `abteilungen` | `departments` | `departments` |
| `symbole` | `symbols` | `symbols` |
| `markierungen` | `markers` | `markers` |
| `stellen` | `positions` | `positions` |
| `personen` | `people` | `people` |
| `besetzungen` | `assignments` | `assignments` |

Column keys inside the rows follow section 8. Values: `data_source` and `source` `manuell` → `manual`.

`musterschule.json` (simple format, read by `core/tests/test_data.rs`):

| Old | New |
|---|---|
| `hinweis` | `note` (text now in English) |
| `einrichtung` | `organization` |
| `einrichtung.datenquelle` / `sprachen` / `standardsprache` / `wurzel_beschriftung` | `data_source` / `languages` / `default_language` / `root_label` |
| `abteilungen[]`: `id`, `name`, `farbe`, `reihenfolge` | `departments[]`: `id`, `name`, `color`, `sort_order` |
| `stellen[]`: `id`, `titel`, `geleitet_von`, `abteilung`, `sortierung` | `positions[]`: `id`, `title`, `led_by`, `department`, `sort_order` |
| `personen[]`: `id`, `vorname`, `nachname`, `oeffentlich_erlaubt` | `people[]`: `id`, `first_name`, `last_name`, `public_allowed` |
| `besetzungen[]`: `stelle`, `person` | `assignments[]`: `position`, `person` |

Data content (names, titles, IDs such as `musterschule`, `fes`, `fes_traeger`) is unchanged.

## 10. WebAssembly exports (`core-wasm`)

All inputs and outputs are JSON texts. Broken input gives `{"error":{"code":"invalid_request"}}`
(old: `{"fehler":{"code":"anfrage_ungueltig"}}`).

| Old | New | Parameters (in order) | Answer |
|---|---|---|---|
| `wende_an(stellen_json, aenderungen_json, team_rollen_json, datenquelle)` | `apply(positions_json, changes_json, team_roles_json, data_source)` | list of `Position`, list of `Change`, list of team role names, `"manual"`/`"synced"` | `{"positions":[…],"results":[{"ok":true},{"ok":false,"reason":{"code":…}}]}` (old: `stellen`, `ergebnisse`, `grund`) |
| `darf(team_rollen_json, aktion, datenquelle, abteilung)` | `can(team_roles_json, action, data_source, department)` | team role names, action (section 3), data source, department ID (`""` = none) | `{"allowed":true}` or `{"allowed":false,"reason":{…}}` (old: `erlaubt`, `grund`) |
| `pruefe_farben(text, hintergrund, akzent)` | `check_colors(text, background, accent)` | three hex colors | list of findings, `[]` = all fine |
| `version()` | `version()` | – | version text |
| `reduziere(daten_json, nur_mit_einwilligung)` (only in PR #124) | `reduce_for_browser(data_json, only_with_consent)` | all rows of an organization (keys as in section 9: `organization`, `departments`, …), consent on/off | the same keys, only displayed fields; names empty without `public_allowed: true` |
| `baue_baum(daten_json, sprache, standard)` (only in PR #124) | `build_tree(data_json, language, default_language)` | reduced rows, language code, default language | `TreeResult` (see below) |
| `aktive_sprachen(einrichtung_json)` (only in PR #124) | `active_languages(organization_json)` | organization row or `null` | `{"languages":["de","en"],"default_language":"de"}` |
| `bestimme_sprache(wunsch, accept_language, aktive_json, standard, gemerkt)` (only in PR #124) | `choose_language(requested, accept_language, active_json, default_language, remembered)` | texts (`""` = not given), list of active languages | language code (plain text, not JSON) |

`build_tree` and `reduce_for_browser` accept up to 16 MB, the others 2 MB.

### Display JSON (`core/src/display.rs`, Issue #119)

The German PR #124 used camelCase field names here; the English core uses `snake_case` like
every other JSON field.

| What | Fields |
|---|---|
| `TreeResult` | `roots`, `root_label`, `departments`, `markers`, `symbols`, `position_count`, `people_count`, `vacant_count`, `unreachable` |
| `TreeNode` (in `roots` and `children`) | `id`, `title`, `department_id`, `department_name`, `color`, `sort_order`, `tasks`, `symbols`, `marker`, `people`, `children`, `count_below` |
| `DepartmentView` | `id`, `name`, `color`, `sort_order` |
| `SymbolView` | `id`, `text`, `path`, `color`, `sort_order` |
| `MarkerView` | `id`, `text`, `color` |
| `PersonView` | `id`, `first_name`, `last_name` |

## 11. Public Rust API (`rooted_core`)

| Old path | New path |
|---|---|
| `baum` | `tree` |
| `baum::Stelle` (`neu`, fields `geleitet_von`, `abteilung`, `sortierung`) | `tree::Position` (`new`, fields `led_by`, `department`, `sort_order`) |
| `baum::Fehler` | `tree::TreeError` |
| `baum::WURZEL_ID`, `MAX_ID_LAENGE` | `tree::ROOT_ID`, `MAX_ID_LENGTH` |
| `baum::ist_gueltige_id` | `tree::is_valid_id` |
| `baum::pruefe_baum` | `tree::validate_tree` |
| `baum::wuerde_kreis_erzeugen` | `tree::would_create_cycle` |
| `baum::verschiebe` | `tree::move_position` |
| `baum::fuege_ein` | `tree::insert` |
| `baum::entferne_stelle` | `tree::remove_position` |
| `baum::kinder` | `tree::children` |
| `baum::tiefe` | `tree::depth` |
| `baum::anzahl_unterstellte` | `tree::count_below` |
| `rechte` | `permissions` |
| `rechte::Recht` (`ALLE`, `team_rolle`, `aus_team_rolle`) | `permissions::Permission` (`ALL`, `team_role`, `from_team_role`) |
| `rechte::OWNER_ROLLE`, `ABTEILUNGS_VORSILBE` | `permissions::OWNER_ROLE`, `DEPARTMENT_PREFIX` |
| `rechte::Datenquelle` (`Manuell`, `Synchronisiert`) | `permissions::DataSource` (`Manual`, `Synced`) |
| `rechte::Aktion` (`ALLE`, `ist_struktur`, `benoetigtes_recht`) | `permissions::Action` (`ALL`, `is_structure`, `required_permission`) |
| `rechte::Rolle` (`lesen`, `bearbeitung`, `admin`, `hat`, `aus_team_rollen`, `team_rollen`; fields `rechte`, `abteilungen`) | `permissions::Role` (`read`, `editor`, `admin`, `has`, `from_team_roles`, `team_roles`; fields `permissions`, `departments`) |
| `rechte::Akteur` (`Nutzer`, `Schnittstelle`) | `permissions::Actor` (`User`, `Interface`) |
| `rechte::Grund` | `permissions::Reason` |
| `rechte::Entscheidung` (`Erlaubt`, `Verweigert`, `ist_erlaubt`) | `permissions::Decision` (`Allowed`, `Denied`, `is_allowed`) |
| `rechte::pruefe` | `permissions::check` |
| `aenderung` | `change` |
| `aenderung::Aenderung` (`aktion`) | `change::Change` (`action`) |
| `aenderung::Kontext` (`akteur`, `modus`) | `change::Context` (`actor`, `mode`) |
| `aenderung::Ablehnung` (`Verweigert`, `Ungueltig`) | `change::Rejection` (`Denied`, `Invalid`) |
| `aenderung::Anfragefehler` | `change::RequestError` |
| `aenderung::grenzen` (`TITEL_ZEICHEN`, `AUFGABEN_ZEICHEN`, `AUFGABEN_ZEILEN`, `SYMBOLE`, `SPRACHEN`, `NAME_ZEICHEN`) | `change::limits` (`TITLE_CHARS`, `TASKS_CHARS`, `TASKS_LINES`, `SYMBOLS`, `LANGUAGES`, `NAME_CHARS`) |
| `aenderung::wende_an` | `change::apply` |
| `aenderung::wende_alle_an` | `change::apply_all` |
| `abgleich` | `sync` |
| `abgleich::MAX_VORLAUF_MS` | `sync::MAX_AHEAD_MS` |
| `abgleich::Zeitstempel` (`millis`, `zaehler`, `geraet`) | `sync::Timestamp` (`millis`, `counter`, `device`) |
| `abgleich::Uhr` (`neu`, `jetzt`, `empfange`) | `sync::Clock` (`new`, `now`, `receive`) |
| `abgleich::Eintrag` (`zeit`, `aenderung`) | `sync::Entry` (`time`, `change`) |
| `abgleich::Vorgang` (`eintrag`, `kontext`) | `sync::Operation` (`entry`, `context`) |
| `abgleich::Konflikt` | `sync::Conflict` |
| `abgleich::Abgleich` (`stellen`, `ergebnisse`) | `sync::Sync` (`positions`, `results`) |
| `abgleich::fuehre_zusammen` | `sync::merge` |
| `berechtigungen` | `access` |
| `berechtigungen::Tabelle` (`ALLE`) | `access::Table` (`ALL`) |
| `berechtigungen::Bucket` (`Fotos`, `Erscheinungsbild`, `ALLE`) | `access::Bucket` (`Photos`, `Appearance`, `ALL`) |
| `berechtigungen::UngueltigesTeam` | `access::InvalidTeam` |
| `berechtigungen::zeilenrechte` | `access::row_permissions` |
| `berechtigungen::dateirechte` | `access::file_permissions` |
| `erscheinungsbild` | `appearance` |
| `erscheinungsbild::Farbe` (`aus_hex`, `leuchtdichte`) | `appearance::Color` (`from_hex`, `luminance`) |
| `erscheinungsbild::kontrast` | `appearance::contrast` |
| `erscheinungsbild::Farben` (`text`, `hintergrund`, `akzent`) | `appearance::Colors` (`text`, `background`, `accent`) |
| `erscheinungsbild::Rolle` | `appearance::ColorRole` |
| `erscheinungsbild::Befund` | `appearance::Finding` |
| `erscheinungsbild::MIN_TEXT`, `MIN_AKZENT` | `appearance::MIN_TEXT`, `MIN_ACCENT` |
| `erscheinungsbild::pruefe_farben` | `appearance::check_colors` |
| `freigabe` | `share` |
| `freigabe::Namen` (`Voll`, `NurVorname`, `Aus`) | `share::NameDisplay` (`Full`, `FirstNameOnly`, `Hidden`) |
| `freigabe::Felder` | `share::Fields` |
| `freigabe::Freigabe` | `share::Share` |
| `freigabe::Daten`, `StelleDaten`, `PersonDaten`, `BesetzungDaten`, `AbteilungDaten` | `share::Data`, `PositionData`, `PersonData`, `AssignmentData`, `DepartmentData` |
| `freigabe::Ansicht`, `OeffentlicheAbteilung`, `OeffentlicheStelle`, `OeffentlichePerson` | `share::View`, `PublicDepartment`, `PublicPosition`, `PublicPerson` |
| `freigabe::Gesperrt` (`Widerrufen`, `Abgelaufen`) | `share::Blocked` (`Revoked`, `Expired`) |
| `freigabe::oeffentliche_ansicht` | `share::public_view` |
| `codes::Codes` (`codes`, `rechte`, `farbrollen`) | `codes::Codes` (`codes`, `permissions`, `color_roles`) |
| `codes::alle` | `codes::all` |
| `anzeige` (only in PR #124) | `display` |
| `anzeige::reduziere`, `baue_baum`, `aktive_sprachen`, `bestimme_sprache` | `display::reduce_for_browser`, `build_tree`, `active_languages`, `choose_language` |
| `anzeige::lese_i18n`, `waehle_text`, `sichere_farbe`, `symbol_pfad`, `lese_schluessel`, `vergleiche_text`, `leere_daten` | `display::read_i18n`, `pick_text`, `safe_color`, `symbol_path`, `read_symbol_keys`, `compare_text`, `empty_data` |
| `anzeige::Knoten`, `Baumergebnis`, `Sprachen`, `AbteilungAnzeige`, `SymbolAnzeige`, `MarkierungAnzeige`, `PersonAnzeige` | `display::TreeNode`, `TreeResult`, `ActiveLanguages`, `DepartmentView`, `SymbolView`, `MarkerView`, `PersonView` |
| `anzeige::EINGEBAUTE_FORMEN`, `WURZEL_TEXT`, `MAX_TIEFE`, `MAX_AUFGABEN`, `MAX_SYMBOLE_JE_STELLE`, `MAX_PFAD`, `ERSATZ_FARBE`, `ERSATZ_FARBE_ZEICHEN` | `display::BUILT_IN_SHAPES`, `ROOT_LABEL`, `MAX_DEPTH`, `MAX_TASKS`, `MAX_SYMBOLS_PER_POSITION`, `MAX_PATH_CHARS`, `FALLBACK_COLOR`, `FALLBACK_ICON_COLOR` (`WURZEL_ID` is `tree::ROOT_ID`) |

Human-readable messages (`Display`) are now in plain English. The app does not show them; it
translates the codes.

## Function `changes` request/response

The Appwrite Function `changes` (`functions/changes/`) has two paths. Both take `POST` with a
JSON body. Unknown fields in the request are rejected.

### Default path: save changes

| What | Old | New |
|---|---|---|
| Request | `{"einrichtung_id","aenderungen","titel"}` | `{"organization_id","changes","titles"}` |
| `titles` (titles of positions created in this request, per language) | `{"neu1":{"de":"Hausmeister"}}` | same shape: `{"new1":{"de":"Hausmeister"}}` |
| Answer | `{"ergebnisse":[{"ok":true},{"ok":false,"grund":{…}}]}` | `{"results":[{"ok":true},{"ok":false,"reason":{…}}]}` |
| Whole request fails | `{"fehler":{"code":…}}` | `{"error":{"code":…}}` (codes from section 6) |

Rows the Function writes to `change_log` (one per applied change): `organization_id`, `type`
(the change type, `unknown` if it cannot be read; old: `unbekannt`), `object_id`, `actor`
(`user:<user-id>`), `source` = `manual`, `result` = `applied`, `details` (the change as JSON
text; if it is too long: `{"truncated":true}`, old: `{"gekuerzt":true}`).

New people and assignments get IDs `p_<position-id>` and `b_<position-id>` (unchanged, so that
IDs stay stable).

### Path `/create-organization` (old: `/einrichtung-anlegen`)

Only for users with the label `operator` (old: `betreiber`).

| What | Old | New |
|---|---|---|
| Request | `{"einrichtung_id","name"}` | `{"organization_id","name"}` |
| Answer | `{"einrichtung_id","name"}` | `{"organization_id","name"}` |
| Error | `{"fehler":{"code":…}}` | `{"error":{"code":…}}` |
| Error codes | `nicht_angemeldet`, `kein_betreiber`, `anfrage_ungueltig`, `id_vergeben`, `serverfehler` | `not_signed_in`, `not_an_operator`, `invalid_request`, `id_taken`, `server_error` |

Environment variable: `ROOTED_DATENBANK_ID` → `ROOTED_DATABASE_ID` (default `rooted`).

## Stored JSON inside columns, and the `/status` page

Used by migration 003 (`appwrite/migrations/003-english-names.ts`, constant `MAPPING`), which
translates the stored data; the app and scripts must use the new names.

| What | Old | New |
|---|---|---|
| `appearance.theme_json` keys | `schriftTitel`, `schriftNamen`, `farben`, `sprachen` | `title_font`, `name_font`, `colors`, `languages` |
| `theme_json.colors` keys | `akzent`, `hintergrund`, `linien`, `text`, `knopf_schrift` | `accent`, `background`, `lines`, `text`, `button_text` |
| Font IDs in `theme_json` | `rund`, `schmal`, `hand` (others unchanged) | `rounded`, `narrow`, `handwriting` |
| `change_log.details` (the change as JSON) | keys and `art` values as in section 5; `{"gekuerzt":true}` | English keys and `type` values; `{"truncated":true}` |
| `change_log.type` for an unreadable change | `unbekannt` | `unknown` |
| User label of operators | `betreiber` | `operator` (expand adds it, contract removes `betreiber`) |
| Answer of `GET /status` (read by `scripts/check-live.ts`) | `{"ok","anwendung","umgebung"}` | `{"ok","app","environment"}` |
| Sign-in page (checked by `scripts/check-live.ts`) | `/anmelden` | `/sign-in` |
| Change log page | `/protokoll` | `/change-log` |
| Device settings in browser storage | key `rooted:einstellungen`; field `baumstil` with `baum` / `schlicht` | key `rooted:settings`; field `tree_style` with `tree` / `plain` (the app translates an old entry once) |
| Session cookie | `rooted_sitzung` | `rooted_session` (sign-out also deletes the old cookie) |

## Environment variables and script options

Renamed on 15 Dec 2026. The app refuses to start if only an old name is set: a forgotten variable
must show up at once. Without the new variable, the code still uses the **test** database.

| Old | New |
|---|---|
| `UMGEBUNG=test` | `ROOTED_ENVIRONMENT=test` |
| `APPWRITE_PROJEKT_ID` | `APPWRITE_PROJECT_ID` |
| `APPWRITE_API_SCHLUESSEL` | `APPWRITE_API_KEY` |
| `ROOTED_EINRICHTUNG_ID` | `ROOTED_ORGANIZATION_ID` |
| `ROOTED_DATENBANK_ID` | `ROOTED_DATABASE_ID` |
| `ROOTED_LIVE_BESTAETIGT=ja` | `ROOTED_LIVE_CONFIRMED=yes` |
| `ROOTED_CACHE_SEKUNDEN` | `ROOTED_CACHE_SECONDS` |
| `ROOTED_BEARBEITEN_VORSCHAU=ja` | `ROOTED_EDIT_PREVIEW=yes` |
| `APPWRITE_ENDPOINT` | unchanged |

**Switching an older installation** (Site or Function in the Appwrite console):
1. Add the new variables **next to** the old ones (same values; `ja` becomes `yes`).
2. Deploy the new version and run the live check.
3. Only then remove the old variables.

Script options: `--wirklich` → `--write`, `--projekt=` → `--project=`, `--schritt=` → `--step=`.
