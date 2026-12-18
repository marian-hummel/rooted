# Architecture of rooted

License: EUPL 1.2 · How rooted is built and how to extend it. What it should be able to do:
[`implementation-plan.md`](implementation-plan.md); big decisions: [`decisions/`](decisions/);
setting it up: [`operations.md`](operations.md).

## 1. Main idea
**What Appwrite already offers, ready and tested, we do not build ourselves.** Our own code (Rust)
exists only for what Appwrite cannot do: the tree rules (root Jesus, no cycles), the lock in synced
mode, the offline sync, SCIM and filtered public links. Less own code means fewer bugs, fewer
security holes and an easier start for others.

## 2. Building blocks
Dashed lines show what is still planned.

```mermaid
flowchart LR
  subgraph Browser["Browser (Next.js app)"]
    UI["Org chart, search,<br/>settings"]
    WASM["Rust core as<br/>WebAssembly"]
    IDB[("Offline storage<br/>IndexedDB")]
  end
  subgraph Appwrite["Appwrite"]
    AUTH["Sign-in and<br/>teams = permissions"]
    DB[("TablesDB<br/>row permissions per team")]
    FILES[("File storage")]
    FN["Function changes<br/>(Rust + core)"]
  end
  UI --> WASM
  UI -- "read" --> DB
  UI -- "sign in" --> AUTH
  UI -- "save" --> FN
  FN -- "check permissions,<br/>one transaction" --> DB
  FN -. "membership" .-> AUTH
  UI -.-> IDB
  IDB -. "sync (planned)" .-> FN
  UI -.-> FILES
  WEB["Website (Astro)<br/>planned"]:::planned
  classDef planned stroke-dasharray: 5 5;
```

- **The core (`core/`) never talks to the network, the database or the clock.** It gets data and
  returns a decision. The connecting code (Function, browser, Next.js server) is thin and holds no
  business rules – so the core can be fully tested without Appwrite.
- **Reading** directly from Appwrite (row permissions `read("team:<id>")`), on the server in Next.js.
  What the browser gets is reduced by the core first (`core::display`: only displayed fields, names
  only with consent).
- **Writing the structure** only through the Function `changes` (one way to write, online and
  offline, [0003](decisions/0003-one-write-path-change.md)). Appearance and photos are written by the
  app with the user's session; Appwrite checks the team role through row and file permissions.
- Errors and rejections are **codes** (`{"code":"cycle","value":"gf"}`); the app translates them
  (`app/src/lib/error-messages.ts` with the messages `error_<code>` in `app/messages/`, list from `cargo run -p rooted-core --example error_codes`). Texts in
  the core are only meant for logs.

## 3. The core (`core/`)
| Module | Job |
|---|---|
| `tree` | upside-down tree, root "Jesus" (fixed, reserved in any spelling), IDs, protection against cycles; removing a position moves the people below up |
| `permissions` | who may do what; translation of the Appwrite team roles (`Role::from_team_roles`) |
| `change` | **the one way to write**: check permissions, then tree rules, then change (`Change`, `apply_all`) |
| `access` | Appwrite permissions of every new row and file (a test compares them with `appwrite.config.json`) |
| `appearance` | contrast after WCAG AA (text 4.5 : 1, accent 3 : 1, white button text 4.5 : 1) |
| `share` | a public view is built up fresh: only shared fields, names and photos only with consent |
| `display` | what the app shows: only displayed fields, names only with consent, tree in the chosen language, checked colors and symbol paths (#119) |
| `sync` | offline sync: hybrid logical clock, conflict rules, the result does not depend on the order |
| `codes` | list of all codes for the translation |

**In the browser (`core-wasm/`):** a thin `wasm-bindgen` wrapper, JSON text in and out (`apply`,
`can`, `check_colors`, `reduce_for_browser`, `build_tree`, `active_languages`, `choose_language`,
`loaded_columns`).
`scripts/build-core-wasm.ts` builds it with Rust 1.83 and `wasm-bindgen-cli` 0.2.130; the result is
checked in (`app/public/core/`, `app/src/lib/core-wasm/`), because Appwrite Sites builds only with
Bun. The CI builds it again and compares byte for byte. `app/src/lib/core.ts` loads it only when
needed; on the server `app/src/lib/server-core.ts` uses the same core. It asks Appwrite only for
the columns in `loaded_columns` and loads a new core instance after an unexpected error (#146).

**Function `changes` (`functions/changes/`):** `logic.rs` = pure, tested logic without network;
`lib.rs` = connection: caller from `x-appwrite-user-id` → confirmed team membership → role → core →
**one** transaction (positions, log entry in `change_log`, and the organization row "touched" so that
changes at the same time are detected as a conflict; up to three tries). At most 40 changes per
request. A second path `/create-organization` (label `operator`), because the plan allows only two
Functions. `scripts/package-function.ts` puts a copy of the core into the Function folder.

## 4. Permissions = Appwrite team roles
| Team role | Meaning |
|---|---|
| *(none)* | member: may read (the default for every account) |
| `owner` | admin: all permissions; only `owner` may invite people and change roles |
| `edit_structure`, `manage_departments`, `edit_photos`, `manage_links`, `switch_data_source`, `edit_appearance`, `edit_translations` | one permission each (names = `Permission` in the core) |
| `dept_<department>` | limits the permissions to this department (or these departments), e.g. `dept_kita` |

"Roles" such as *Editing* are only templates in the user interface that set several team roles.

## 5. Database (`appwrite.config.json`)
- Format of the Appwrite CLI; `projectId` is always `rooted-test` (a test makes sure of this), so an
  accidental `push` never hits a real project.
- All tables `rowSecurity: true`, no table permissions; row permissions from `core::access`.
- `organizations` and `appearance`: one row per organization, row ID = team ID. All other tables have
  `organization_id` (required + index).
- Texts in several languages as JSON in columns ending with `_i18n` (`{"de":"Lehrkraft","en":"Teacher"}`),
  lists as list columns. The log `change_log` only holds the user ID.
- A schema change = a change of this file, first pushed to the test project. If existing data must
  be rebuilt, a numbered script goes into `appwrite/migrations/` (today: 004, bucket permissions). A
  migration is removed once every project has been moved; it stays in the Git history.

## 6. Appwrite features: what is used
| Used | What for |
|---|---|
| Auth email/password, SSR session (cookie), labels | sign-in; the label `operator` may create organizations |
| Teams + team roles, membership privacy | organization = team, permissions = roles, invitations |
| TablesDB with row permissions, transactions | all data; structure changes all or nothing |
| Storage (size, file endings, virus scan, encryption, preview) | photos, logo, fonts – no upload check of our own |
| Functions (Rust, short-lived keys, events, interval) | `changes`, `cleanup` |
| Sites | the app (Next.js SSR), later the website (Astro) |
| Planned: Realtime, account preferences, file tokens, MFA | live updates, user language, photos in links, two-factor sign-in |

**On purpose not:** relationships ("remove and move the ones below up" fits none of the delete
rules; flat rows are easier offline), team preferences (only `owner` may write them), full-text
index (search runs in the browser), raw Managed PostgreSQL ([0007](decisions/0007-postgresql.md)),
other database types, SMS/push, GraphQL, webhooks, the migrations service (the tree must be checked
when importing).

## 7. How to extend rooted
**New kind of change:** add a variant to `enum Change` in `core/src/change.rs` – the compiler shows
every place that must handle it (`action`, `affected_departments`, `apply`); write a test next to
it. The Function then only needs to save the affected rows.

**New permission:** add a variant to `Permission`, `Permission::ALL`, `team_role()` and a display
name; map it in `Action::required_permission`. The security tests check all combinations
automatically.

**New table:** add it to `appwrite.config.json` (with `organization_id`, `rowSecurity: true`) and to
`core::access::Table`; `cargo test` checks that both lists match.
