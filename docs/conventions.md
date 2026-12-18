# Code conventions and clean code in rooted

This page says **how we write code in rooted**. It applies to people and to AI assistants.
The goal: code that is easy to read, easy to change and safe – so that rooted can grow
(more features, more organizations, more apps) without becoming fragile.

Rule of thumb: **clean code is a means, not a goal.** We want code that the next person
understands quickly. We do *not* want layers, patterns or abstractions "just in case".

## 1. Language
- Everything is in **English**: names, comments, docs, commit messages, test names, log messages.
- Use **plain English**: short sentences, common words. Explain a technical term the first time.
- Texts that users see in the app are not code. They live in `app/messages/<locale>.json`
  (inlang project `project.inlang/`, keys in `snake_case`, German is the source) and are offered in
  several languages (German and English so far). The app calls them through Paraglide JS:
  `m.key({ placeholder }, { locale })` from `app/src/lib/i18n.ts`
  ([0011](decisions/0011-localization-with-inlang.md)).
  Exception: `app/public/offline.html`, the static page the service worker shows without
  network; it cannot load the app, so it holds its few texts in German and English itself.
- Use the words from the [glossary](#7-glossary-domain-words). The same thing always has the same
  name – in Rust, TypeScript, JSON, Appwrite and docs.

## 2. Naming

| What | Style | Example |
|---|---|---|
| Rust functions, variables, modules, files | `snake_case` | `apply_change`, `tree.rs` |
| Rust types, traits, enum variants | `UpperCamelCase` | `Position`, `Permission::EditStructure` |
| Rust constants | `SCREAMING_SNAKE_CASE` | `MAX_ID_LENGTH` |
| TypeScript variables and functions | `camelCase` | `loadTree`, `isSignedIn` |
| TypeScript types and React components | `PascalCase` | `TreeNode`, `OrgChart` |
| React component files | `PascalCase.tsx` | `OrgChart.tsx` |
| Other TypeScript files, scripts, folders | `kebab-case` | `error-messages.ts`, `create-test-data.ts` |
| Next.js route folders (= part of the URL) | `kebab-case` | `app/src/app/sign-in/` |
| JSON fields, Appwrite tables, columns, error codes, permissions | `snake_case` | `organization_id`, `permission_missing` |
| Environment variables | `SCREAMING_SNAKE_CASE`, prefix `ROOTED_` (except `APPWRITE_*`) | `ROOTED_ENVIRONMENT` |
| CSS classes and custom properties | `kebab-case` | `--color-accent` |

Good names:
- say **what** something is or does: `positions_below(leader)` instead of `get(x)`;
- functions are verbs (`move_position`), values are nouns (`position`), yes/no values start with
  `is_`, `has_`, `can_` (`is_valid_id`);
- no abbreviations except well-known ones (`id`, `url`, `json`, `html`);
- the length fits the scope: `i` in a 3-line loop is fine; a module-wide value needs a real name.

## 3. Structure
rooted follows one simple idea: **pure rules in the middle, input/output at the edges.**

```
          browser app (TypeScript)           Appwrite Function (Rust)
                    │                                   │
            core-wasm (thin wrapper)            functions/changes (I/O)
                    └───────────────┬───────────────────┘
                                 core/ (Rust)
             all business rules – no network, no database, no clock
```

- **`core/`** holds every business rule (tree, permissions, changes, sharing, sync).
  It is pure: same input, same output. That makes it easy to test and lets the browser and the
  server use the *same* rules.
- **Edges** (Function, app, scripts) read input, call the core, and write the result.
  They contain as little logic as possible.
- **Check data at the border.** Everything that comes from outside (requests, database rows,
  local storage, environment variables) is checked once where it enters, then trusted inside.
- **One way to write.** All structure changes go through `core::change::apply` – in the browser
  for a quick preview, on the server for real.
- **Dependencies point inward.** `core` knows nothing about Appwrite, React or the network.

## 4. Functions, types and errors
- **One job per function.** If you need "and" to describe it, consider splitting it.
  Long is fine when it reads top to bottom; split when parts have their own meaning or tests.
- **Make wrong states impossible** with types: an `enum` instead of a string, a `Result` instead
  of `-1`, `Option` instead of `""`.
- **Named constants** instead of magic numbers (`MAX_CHANGES_PER_REQUEST = 40`).
- **Errors are values with a code** (`permission_missing`, `cycle`). The code is stable and
  machine-readable; the app translates it into a text for people. Never show raw technical errors
  to users, and never leak secrets or other people's data in error messages.
- **No `unwrap()`/`expect()` on outside data** in Rust; in TypeScript no `any` and no `!` to
  silence the type check.
- **Immutable by default:** `const` in TypeScript, no `mut` unless needed in Rust.

## 5. Comments and docs
- Comment **why**, not what. The code already says what it does.
- Every public item in `core/` has a short doc comment (`///`).
- Every source file starts with the license header:
  ```
  // rooted – org chart for Christian organizations
  // SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
  ```
- Update README, CHANGELOG and docs in the **same** change as the code.

## 6. Tests and checks
- Every rule in `core/` has a test. Security rules get extra tests (see `core/tests/`).
- A bug fix comes with a test that fails without the fix.
- Before every push, all of these must pass (CI runs them too):
  `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`,
  `bun test scripts/tests/`, `cd app && bun test tests/`, `cd app && bun run typecheck`.
- TypeScript runs in `strict` mode with `noUncheckedIndexedAccess`.

## When is it "too much"?
Clean code should make the next change easier. Stop when it does not:
- **Rule of three:** write it twice, abstract the third time – not before.
- No interface/trait with only one implementation, unless a test needs a fake.
- No "manager", "helper" or "utils" files that collect unrelated things.
- No new library for something that takes a few clear lines (see `CLAUDE.md`, "Libraries").
- A small duplication is cheaper than the wrong abstraction.
- Do not split a 40-line function into eight 5-line functions just to make it short.

## 7. Glossary (domain words)
The same German word always becomes the same English word.

| German | English | In code |
|---|---|---|
| Einrichtung | organization | `organization`, `organization_id` |
| Stelle | position | `position`, `position_id` |
| Person | person (plural: people) | `person`, `people` |
| Besetzung | assignment (person ↔ position) | `assignment` |
| Anteil in Prozent | percentage | `percentage` |
| Leitung / geleitet von | leader / led by | `leader`, `led_by` |
| Abteilung | department | `department`, `department_id` |
| Wurzel | root | `root`, `ROOT_ID` |
| Baum | tree | `tree` |
| Kreis | cycle | `cycle` |
| Recht | permission | `Permission` |
| Aktion | action | `Action` |
| Rolle (Team) | role | `role` |
| Akteur | actor | `actor` |
| Nutzer | user | `user` |
| Schnittstelle (SCIM) | interface | `interface` |
| Änderung | change | `change` |
| Änderungsprotokoll | change log | table `change_log` |
| Abgleich | sync | `sync` |
| Uhr / Zeitstempel | clock / timestamp | `Clock`, `Timestamp` |
| Datenquelle (manuell / synchronisiert) | data source (manual / synced) | `data_source`: `manual`, `synced` |
| Freigabe | share (public link) | `share` |
| Erscheinungsbild | appearance | `appearance` |
| Farbe, Schrift | color, font | `color`, `font` |
| Text / Hintergrund / Akzent / Knopfschrift | text / background / accent / button text | `text`, `background`, `accent`, `button_text` |
| Markierung | marker | `marker` |
| Symbol | symbol | `symbol` |
| Titel | title | `title` |
| Aufgaben | tasks | `tasks` |
| Bezeichnung | label | `label` |
| Reihenfolge / Sortierung | sort order | `sort_order` |
| Standort | location | `location` |
| Quelle | source | `source` |
| Gerät | device | `device` |
| Ergebnis | result | `result` |
| Einzelheiten | details | `details` |
| Ablauf | expiry | `expires_at` |
| widerrufen | revoked | `revoked` |
| Vorname / Nachname | first name / last name | `first_name`, `last_name` |
| öffentlich erlaubt | public allowed | `public_allowed` |
| aktiv | active | `active` |
| Betreiber | operator | label `operator` |
| Kern | core | `core/`, crate `rooted-core` |
| Anwendung | app | `app/` |
| Funktionen | functions | `functions/` |
| Testdaten | test data | `test-data` |
| Umgebung | environment | `ROOTED_ENVIRONMENT` |
| Sitzung | session | `session` |
| Einstellungen | settings | `settings` |
| Suche | search | `search` |
| Organigramm | org chart | `OrgChart` |
| Legende | legend | `Legend` |
| Personenkarte | person card | `PersonCard` |
| Zeichen (Icons) | icons | `Icons` |

### Fixed names that cross borders (contracts)
These strings are shared by core, Function, app and database. Change them only together.

**Permissions (= Appwrite team roles):** `read`, `edit_structure`, `manage_departments`,
`edit_photos`, `manage_links`, `manage_users`, `switch_data_source`, `edit_appearance`,
`edit_translations`; Appwrite's `owner` stays. Department roles use the prefix `dept_`.

**Actions:** `view`, `create_position`, `edit_position`, `move_position`, `delete_position`,
`create_person`, `edit_person`, `delete_person`, `manage_department`, `edit_photo`, `manage_link`,
`manage_users`, `switch_data_source`, `edit_appearance`, `edit_translation`.

**Change types (`type`):** `create_position`, `move_position`, `assign_department`,
`remove_position`, `position_content`, `position_person`.

**Error codes:** `cycle`, `contrast_too_low`, `deleted`, `department_not_allowed`, `duplicate_id`,
`empty_id`, `expired`, `id_taken`, `interface_not_allowed`, `interface_only_in_synced_mode`,
`invalid_color`, `invalid_content`, `invalid_id`, `invalid_request`, `locked_by_sync`,
`not_a_member`, `not_an_operator`, `not_signed_in`, `outdated`, `permission_missing`,
`rejected`, `request_too_large`, `reserved_id`, `revoked`, `root_immutable`, `self_leader`,
`server_error`, `time_in_future`, `unknown_leader`, `unknown_organization`, `unknown_position`.

**Name display in shares:** `full`, `first_name_only`, `hidden`.

**Function:** ID `changes`, extra path `/create-organization`.

**Environment variables:** `ROOTED_ENVIRONMENT` (`test` or `live`), `ROOTED_LIVE_CONFIRMED`
(`yes`), `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY`,
`ROOTED_ORGANIZATION_ID`, `ROOTED_DATABASE_ID`, `ROOTED_CACHE_SECONDS`, `ROOTED_EDIT_PREVIEW`
(`yes`). Yes/no values are written `yes`/`no`. Without `ROOTED_ENVIRONMENT=live`, everything uses
the test database. (`APPWRITE_SITE_*` and `APPWRITE_FUNCTION_*` are set by Appwrite itself.)

**Cookies and browser storage:** cookie `rooted_session`, local storage key `rooted:settings`.

**Appwrite tables and buckets:** see `appwrite.config.json` (all names follow the glossary:
`organizations`, `appearance`, `departments`, `positions`, `people`, `assignments`, `shares`,
`change_log`, `symbols`, `markers`; buckets `photos`, `appearance`).

**Sample data:** the made-up test organizations are `sample_school` and `sample_org` (never the
name of a real organization, issue #143). Their IDs are English; their German display texts stay,
because German is a supported UI language.
