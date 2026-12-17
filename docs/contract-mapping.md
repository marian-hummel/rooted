# Contract: names that several parts of rooted share

A "contract" name is a text that two parts of rooted share: the Rust core (`core/`), the Appwrite
Function (`functions/changes`), the app (`app/`) and the scripts (`scripts/`). If one side changes
it, the others must change in the same step (Appwrite names only through a migration script).
The words follow the [glossary](conventions.md#7-glossary-domain-words).

The old German names were moved to English on 15 and 16 Dec 2026; the old-to-new table is in the
Git history of this file.

## 1. Generated files

| File | Made by |
|---|---|
| `scripts/row-permissions.json` (keys = table IDs; placeholder `TEAM__PLACEHOLDER` = team ID) | `cargo run -q --locked -p rooted-core --example row_permissions > scripts/row-permissions.json` |
| `app/src/lib/error-codes.json` (keys `codes`, `permissions`, `color_roles`) | `cargo run -q --locked -p rooted-core --example error_codes > app/src/lib/error-codes.json` |

## 2. Permissions (= Appwrite team roles)

`read`, `edit_structure`, `manage_departments`, `edit_photos`, `manage_links`, `manage_users`,
`switch_data_source`, `edit_appearance`, `edit_translations`; `owner` (Appwrite's own role);
prefix `dept_<department-id>` for a department.
Role JSON (`Role`): `{"name","permissions","departments"}`.

## 3. Actions

`view`, `create_position`, `edit_position`, `move_position`, `delete_position`, `create_person`,
`edit_person`, `delete_person`, `manage_department`, `edit_photo`, `manage_link`, `manage_users`,
`switch_data_source`, `edit_appearance`, `edit_translation`.

## 4. Data source (mode)

`manual` or `synced`.

## 5. Changes (`Change`, the one write path)

Tag field `type`; unknown fields are rejected.

| `type` | Fields |
|---|---|
| `create_position` | `position` |
| `move_position` | `id`, `new_leader` |
| `assign_department` | `id`, `department` |
| `remove_position` | `id` |
| `position_content` | `id`, `title`, `tasks`, `symbols`, `marker` |
| `position_person` | `id`, `first_name`, `last_name` |

Example: `{"type":"move_position","id":"rs_stv","new_leader":"gf"}`.

- **Position** (`Position`, one card in the tree): `id`, `led_by`, `department`, `sort_order`.
  The root ID is `jesus`.
- **Sync entry** (`Entry`, offline queue): `time` (`millis`, `counter`, `device`), `change`.
  Example: `{"time":{"millis":1,"counter":0,"device":"tablet"},"change":{"type":"remove_position","id":"er"}}`.

## 6. Error codes

Errors are JSON objects `{"code": "...", "value": ...}`; errors without extra data have only `code`.

| Code | `value` (if any) |
|---|---|
| `empty_id`, `reserved_id`, `root_immutable`, `locked_by_sync`, `department_not_allowed`, `interface_only_in_synced_mode`, `interface_not_allowed`, `deleted`, `time_in_future`, `revoked`, `expired`, `not_signed_in`, `not_a_member`, `invalid_request`, `request_too_large`, `unknown_organization`, `server_error` | – |
| `invalid_id`, `duplicate_id`, `unknown_position`, `self_leader`, `cycle` | the ID |
| `unknown_leader` | `{"position","leader"}` |
| `invalid_content` | the field name (`title`, `tasks`, `symbols`, `first_name`, `last_name`) |
| `permission_missing` | the permission (section 2) |
| `outdated` | the winning timestamp `{"millis","counter","device"}` |
| `rejected` | the inner error, e.g. `{"code":"cycle","value":"gf"}` |
| `invalid_color` | the color role |
| `contrast_too_low` | `{"foreground","background","ratio","minimum"}` |

Only the Function adds `id_taken` and `not_an_operator`. Color roles: `text`, `background`,
`accent`, `button_text`. Human-readable messages of the core are in English; the app does not
show them, it translates the codes.

## 7. Public share links (`share` module)

- **Share settings** (`Share`, table `shares`): `departments`, `fields`, `languages`,
  `expires_at_unix`, `revoked`.
- **Fields** (`Fields`, stored as `fields_json`): `names` (`full`, `first_name_only`, `hidden`),
  `position_titles`, `photos`, `department_names`, `empty_positions`.
- **Input data** (`Data`): `positions` (`id`, `led_by`, `department_id`, `title_i18n`,
  `sort_order`), `people` (`id`, `first_name`, `last_name`, `photo_file`, `active`,
  `public_allowed`), `assignments` (`position_id`, `person_id`), `departments` (`id`,
  `name_i18n`, `color`).
- **Output** (`View`): `departments` (`id`, `name`, `color`), `positions` (`id`, `led_by`,
  `department_id`, `title`, `people`), person (`name`, `photo_file`).

## 8. Appwrite names (`appwrite.config.json`)

| Table | Columns |
|---|---|
| `organizations` | `name`, `data_source`, `photos_manual_override`, `languages`, `default_language`, `root_label_i18n` |
| `appearance` | `organization_id`, `heading_font_file`, `body_font_file`, `theme_json`, `logo_file` |
| `departments` | `organization_id`, `name_i18n`, `color`, `sort_order`, `external_id` |
| `positions` | `organization_id`, `title_i18n`, `led_by`, `department_id`, `location`, `sort_order`, `source`, `external_id`, `tasks_i18n`, `symbols`, `marker_id` |
| `people` | `organization_id`, `first_name`, `last_name`, `photo_file`, `photo_manual`, `email`, `external_id`, `active`, `public_allowed` |
| `assignments` | `organization_id`, `position_id`, `person_id`, `percentage` |
| `shares` | `organization_id`, `label`, `code_hash`, `departments`, `fields_json`, `languages`, `expires_at`, `revoked` |
| `change_log` | `organization_id`, `type`, `object_id`, `actor`, `source`, `details`, `device`, `result` |
| `symbols` | `organization_id`, `label_i18n`, `shape`, `path`, `color`, `sort_order` |
| `markers` | `organization_id`, `label_i18n`, `color`, `sort_order` |

- **Buckets:** `photos` ("Photos"), `appearance` ("Appearance (logo, fonts)").
- **Function:** ID and name `changes`, path `dist/functions/changes`.
- **Indexes:** `u_organization` / `i_organization`, `u_external_id`, `i_led_by`, `i_department`,
  `i_position`, `i_person`, `u_code_hash`.
- **Enums:** `source` / `data_source`: `manual`, `synced`; `change_log.source`: also
  `offline_sync`; `change_log.result`: `applied`, `rejected`.
- **Icon names** in `symbols.shape` (keys of `BUILT_IN_SHAPES` in `core/src/display.rs`): `cloud`,
  `mail`, `person`, `laptop`, `shield`, `key`, `phone`, `group`, `first_aid`, `eye`, `money`,
  `heart`, `book`.
- **Stored JSON:** `appearance.theme_json` keys `title_font`, `name_font`, `colors`, `languages`;
  `colors` keys `accent`, `background`, `lines`, `text`, `button_text`; font IDs include
  `rounded`, `narrow`, `handwriting`. `change_log.details` is the change as JSON (section 5), or
  `{"truncated":true}` if too long.
- **User label** of operators: `operator`.

## 9. Test data files (`scripts/test-data/`)

- `sample-org.json` (made by `scripts/create-test-data-large.ts`): rows in Appwrite format, one key per table: `organization`, `departments`,
  `symbols`, `markers`, `positions`, `people`, `assignments`. Column keys as in section 8.
- `sample-school.json` (simple format, read by `core/tests/test_data.rs`): `note`,
  `organization` (`data_source`, `languages`, `default_language`, `root_label`), `departments[]`
  (`id`, `name`, `color`, `sort_order`), `positions[]` (`id`, `title`, `led_by`, `department`,
  `sort_order`), `people[]` (`id`, `first_name`, `last_name`, `public_allowed`), `assignments[]`
  (`position`, `person`).

## 10. WebAssembly exports (`core-wasm`)

All inputs and outputs are JSON texts. Broken input gives `{"error":{"code":"invalid_request"}}`.

| Export | Parameters (in order) | Answer |
|---|---|---|
| `apply(positions_json, changes_json, team_roles_json, data_source)` | list of `Position`, list of `Change`, team role names, `"manual"`/`"synced"` | `{"positions":[…],"results":[{"ok":true},{"ok":false,"reason":{"code":…}}]}` |
| `can(team_roles_json, action, data_source, department)` | team role names, action (section 3), data source, department ID (`""` = none) | `{"allowed":true}` or `{"allowed":false,"reason":{…}}` |
| `check_colors(text, background, accent)` | three hex colors | list of findings, `[]` = all fine |
| `version()` | – | version text |
| `reduce_for_browser(data_json, only_with_consent)` | all rows of an organization (keys as in `sample-org.json`), consent on/off | same keys, only displayed fields; names empty without `public_allowed: true` |
| `build_tree(data_json, language, default_language)` | reduced rows, language code, default language | `TreeResult` |
| `active_languages(organization_json)` | organization row or `null` | `{"languages":["de","en"],"default_language":"de"}` |
| `choose_language(requested, accept_language, active_json, default_language, remembered)` | texts (`""` = not given), list of active languages | language code (plain text) |

`build_tree` and `reduce_for_browser` accept up to 16 MB, the others 2 MB.

Display JSON (`core/src/display.rs`, `snake_case` like every JSON field):

| What | Fields |
|---|---|
| `TreeResult` | `roots`, `root_label`, `departments`, `markers`, `symbols`, `position_count`, `people_count`, `vacant_count`, `unreachable` |
| `TreeNode` | `id`, `title`, `department_id`, `department_name`, `color`, `sort_order`, `tasks`, `symbols`, `marker`, `people`, `children`, `count_below` |
| `DepartmentView` | `id`, `name`, `color`, `sort_order` |
| `SymbolView` | `id`, `text`, `path`, `color`, `sort_order` |
| `MarkerView` | `id`, `text`, `color` |
| `PersonView` | `id`, `first_name`, `last_name` |

The public Rust API (`rooted_core`: modules `tree`, `permissions`, `change`, `sync`, `access`,
`appearance`, `share`, `codes`, `display`) is documented in the code (`cargo doc`).

## 11. Function `changes`

Two paths, both `POST` with a JSON body; unknown fields are rejected.

**Default path: save changes**

- Request: `{"organization_id","changes","titles"}`; `titles` = titles of positions created in
  this request, per language, e.g. `{"new1":{"de":"Hausmeister"}}`.
- Answer: `{"results":[{"ok":true},{"ok":false,"reason":{…}}]}`; whole request fails:
  `{"error":{"code":…}}` (codes from section 6).
- One `change_log` row per applied change: `organization_id`, `type` (`unknown` if unreadable),
  `object_id`, `actor` (`user:<user-id>`), `source` = `manual`, `result` = `applied`, `details`.
- New people and assignments get the IDs `p_<position-id>` and `b_<position-id>` (stable IDs).

**Path `/create-organization`** (only for users with the label `operator`)

- Request and answer: `{"organization_id","name"}`; error: `{"error":{"code":…}}` with
  `not_signed_in`, `not_an_operator`, `invalid_request`, `id_taken`, `server_error`.

## 12. App and live check

- `GET /status` answers `{"ok","app","environment"}` (read by `scripts/check-live.ts`).
- Pages: sign-in `/sign-in`, change log `/change-log`.
- Browser storage: key `rooted:settings`, field `tree_style` (`tree` / `plain`).
- Session cookie: `rooted_session`.

## Environment variables and script options

Without an explicit live configuration the code uses the **test** database. The app refuses to
start if only an old (German) variable name is set, so a forgotten variable shows up at once.

| Variable | Meaning |
|---|---|
| `ROOTED_ENVIRONMENT=test` | use the test project |
| `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY` | Appwrite connection |
| `ROOTED_ORGANIZATION_ID` | organization shown by the app |
| `ROOTED_DATABASE_ID` | database ID (default `rooted`) |
| `ROOTED_LIVE_CONFIRMED=yes` | explicit live configuration |
| `ROOTED_CACHE_SECONDS` | cache time |
| `ROOTED_EDIT_PREVIEW=yes` | edit preview |

Script options: `--write` (otherwise only a dry run), `--project=<ID>`, `--step=`.
