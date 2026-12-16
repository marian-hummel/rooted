# Architecture of rooted

> Last updated: 14 Dec 2026 · License: EUPL 1.2
> For whom: everyone who wants to understand, adapt or develop rooted further – also with AI.
> The *what* (the functional concept) is in [`implementation-plan.md`](implementation-plan.md),
> the *what comes next* in [roadmap on GitHub](https://github.com/marian-hummel/rooted/milestones). This document explains *how it is built*.

## 1. Main idea: Appwrite does everything it can – Rust only does the business rules

At first the plan was to send almost every request through our own Rust Functions. After we
checked all Appwrite features, this rule applies now:

> **What Appwrite already offers, ready and tested, we do not build ourselves.**
> Our own code (Rust) exists only for what Appwrite *cannot* do: the tree rules
> (root Jesus, no cycles), the lock in synced mode, the offline sync,
> SCIM and filtered public links.

Less own code means: fewer bugs, fewer security holes, easier for others to take over.

## 2. What was replaced? (Check: "own code instead of Appwrite")

| Before (built by us or planned) | Now (Appwrite) | Benefit |
|---|---|---|
| Own schema format `appwrite/migrations/001_grundschema.json`, with no tool to create the tables | **`appwrite.config.json`** in the official format of the Appwrite CLI (command line tool); `appwrite push tables buckets` creates everything | No own migration tool needed; the schema can be copied into any project with one command |
| Table `rollen` (roles) with `rechte_json`, own role management | **Appwrite Teams**: one organization = one team; permissions = **team roles** (`edit_photos`, `dept_kita` …); `owner` = admin | Invitations by email, accepting, removing, changing roles – all ready. One table less. |
| Reading only through our own Function | **Row permissions** `read("team:<id>")` – the app reads directly from Appwrite | Server-side rendering (SSR), search and **Realtime** work without our own read interface |
| All writing only through Functions | Structure still goes through the Function (tree rules!), but **appearance and photos are written directly**, with team role permissions | Less Function code; Appwrite checks by itself |
| Checking image size and file type in our own code | **Bucket settings**: maximum size, allowed file endings, virus scan, encryption | No own upload check |
| Making images smaller / converting them | **Storage preview** (`getFilePreview`: size, crop, WebP) | No image processing in our own code |
| User language in our own profile | **Account preferences** (`account.updatePrefs({ language })`) | No own profile table |
| Two ways: an "edit online" API and the offline sync | **One way**: every change is a [`Change`](../core/src/change.rs); online, the queue is simply sent at once | Half the code, one check |
| API keys for Functions in environment variables | **Short-lived Function keys** (`x-appwrite-key`), caller from `x-appwrite-user-id` | No permanent server key in Functions |
| Own rate limit for SCIM and links | **Built-in abuse limits** of Appwrite (Appwrite Cloud also has firewall rules) | No own counter |
| Own hosting (Docker) for website and app | **Appwrite Sites** for Astro (static) and Next.js (SSR) | One platform instead of three |

## 3. All Appwrite features at a glance

"Use everything" is not a goal in itself – every feature we use is one more moving part.
So here is the decision for **every** feature:

| Appwrite feature | Decision | What rooted uses it for |
|---|---|---|
| **Auth** email/password, magic link | ✅ use | Sign-in |
| **Auth** OAuth (e.g. Microsoft) | ✅ use (optional for each organization) | Many schools have Microsoft 365 – sign in without a new password |
| **Auth** MFA (multi-factor authentication), passkeys | ✅ recommend for admins | Protects personal data |
| **Auth** sessions + SSR (cookie) | ✅ use | Next.js renders the signed-in page on the server |
| **Teams + team roles** | ✅ heart of the permission model | Organization = team, permissions = roles, invitations |
| **Membership privacy** (Auth › Policies) | ✅ turn on | Members cannot see each other's email addresses |
| **Account preferences** | ✅ use | The user's language |
| **Team preferences** | ❌ on purpose not | Only `owner` may write them, and they cannot be set more finely; the tables `organizations`/`appearance` allow separate permissions |
| **Labels** (users) | ⏳ later | e.g. to mark the operator, if creating organizations is limited |
| **TablesDB** (tables, row permissions, indexes) | ✅ use | All data |
| **TablesDB transactions** | ✅ in the Function `changes` | Several rows (e.g. removing a position and moving the ones below up) all or nothing |
| **TablesDB bulk operations / upsert** | ✅ for import, SCIM, test data | Many rows in one call |
| **TablesDB relationships** | ❌ on purpose not | "Remove and move the ones below up" fits none of the delete rules; flat rows are easier for offline work |
| **TablesDB full-text index** | ❌ not for now | Search runs offline in the browser through the core; the data of one organization fits in memory |
| **Database engine under Appwrite** | ✅ **PostgreSQL** (`_APP_DB_ADAPTER=postgresql`, the default for self-hosted Appwrite; do not use MariaDB/MongoDB) | Rule from the client: PostgreSQL, because it works well with many tools. TablesDB runs on it unchanged; the app notices no difference. |
| **Managed PostgreSQL (raw engine, without the Appwrite layer)** | ❌ not for now (locked in the free plan; how to switch: see [`postgresql-database.md`](postgresql-database.md)) | It has no row permissions per team, no Appwrite SDK, no Realtime and no link to Auth – exactly what we use Appwrite for. We would need our own security-critical permission code. Only needed if, for example, SQL reports are wanted later. |
| **DocumentsDB, VectorsDB, MySQL** | ❌ not needed | One database is enough (CLAUDE.md: as few moving parts as possible) |
| **Storage** buckets with size/file endings/virus scan/encryption | ✅ use | Photos, logo, fonts |
| **Storage** preview/conversion | ✅ use | Photos in the right size as WebP |
| **Storage** file tokens | ⏳ later | Photos in public links, without opening the file to everyone |
| **Functions** (Rust) | ✅ use | `changes`, `share`, `scim`, `create-organization`, `cleanup` |
| **Functions** event triggers | ✅ use | `teams.*.create` → create the rows of the new organization |
| **Functions** schedule (cron) | ✅ use | `cleanup`: expired links, old logs (data protection deletion periods), uploads that belong to nothing |
| **Realtime** | ✅ use | Other devices see changes at once |
| **Sites** | ✅ use | Website (Astro) and app (Next.js SSR) |
| **Messaging** (email) | ⏳ later, optional | Message to admins when a SCIM sync fails |
| **Messaging** SMS/push | ❌ not needed | – |
| **Avatars** | ⏳ optional | Initials instead of a silhouette, if wanted |
| **Locale** | ❌ not needed | The language comes from the browser or the account preferences |
| **Webhooks** | ❌ not needed | Function events cover this |
| **GraphQL** | ❌ not needed | The SDKs are enough |
| **Backups** | ✅ set up | Cloud: backup rules; self-hosted: see roadmap phase 10 |
| **Migrations** (from Firebase/CSV …) | ❌ not needed | Our own SCIM/CSV import, because the tree structure must be checked |
| **Domains, firewall** | ✅ when running it | Own address, rate limits (Cloud) |

## 4. Building blocks and who is responsible

```
 Browser                                   Appwrite
┌──────────────────────────────┐          ┌──────────────────────────────────────┐
│ App (Next.js, via Sites)      │  read    │ TablesDB  (row permissions per team) │
│  ├─ reads directly ─────────────────────►│ Storage   (photos, logo, fonts)      │
│  ├─ Realtime subscription ◄─────────────│ Realtime                              │
│  ├─ appearance/photos ──────────────────►│ Teams     (organization, roles)      │
│  │   directly (Appwrite checks role)    │                                       │
│  ├─ core.wasm: pre-check,     │ change   │ Function changes (Rust + core)        │
│  │   search, layout           ├─────────►│   checks permissions + tree, writes   │
│  └─ IndexedDB: data + outbox  │          │   in one transaction, logs            │
└──────────────────────────────┘          │ Functions share, scim, cleanup …      │
                                           └──────────────────────────────────────┘
```

Rule: **The core (`core/`) never talks to the network or the database.** It gets data and
returns a decision. The connecting code (Function, browser) is thin and holds no business
rules. This way the core can be fully tested without Appwrite.

### The core in the browser (`core-wasm/`)

- A thin wrapper around the core, made with `wasm-bindgen`. Three functions, input and output as
  JSON text: `apply` (check changes in advance), `can` (show buttons by permission),
  `check_colors` (contrast).
- `scripts/build-core-wasm.ts` builds it with Rust 1.83 and `wasm-bindgen-cli` 0.2.130. The result
  is **checked in** (`app/public/core/core_bg.wasm`, `app/src/lib/core-wasm/core.js` with the type
  description `core.d.ts`), because Appwrite Sites builds the app only with Bun. Local paths are
  replaced by fixed names while building; so the file is the same byte for byte everywhere, and
  the automatic check builds it again and compares.
- `app/src/lib/core.ts` loads the core only when it is needed (`loadCore()`); tests load it without
  the network (`loadCoreFromBytes`).

### The Function `changes` (`functions/changes/`)

- `src/logic.rs`: pure logic without network – checks the request (size, form, IDs), turns rows
  into a `Position` and back, makes the write plan (only changed columns), the log row and the
  answer. With unit tests.
- `src/lib.rs`: thin connection to Appwrite – caller from `x-appwrite-user-id`, confirmed
  membership in the organization's team → `Role::from_team_roles`, loads the organization and the
  positions, `core::change::apply_all`, then **one** transaction: positions, log entry in
  `change_log`, and the organization row (it is "touched" without changes, so that changes to the
  same organization at the same time are detected as a conflict; then it reloads and checks
  again, up to three times).
- Request: `{"organization_id":"…","changes":[…],"title":{"new1":{"de":"…"}}}`; answer:
  `{"results":[{"ok":true},{"ok":false,"reason":{"code":"cycle",…}}]}`, or, if the whole request
  fails, `{"error":{"code":"not_a_member"}}` (codes in `core::change::RequestError`).
- Appwrite builds Functions only from their own folder. So `scripts/package-function.ts` puts a
  copy of the core into it (`dist/functions/changes/`). Runtime: **rust-1.83** (the only Rust
  version Appwrite offers); the automatic check builds the packaged folder with Rust 1.83.

## 5. The core (`core/`)

| Module | Job | Most important parts |
|---|---|---|
| `tree` | Upside-down tree, root "Jesus", IDs, protection against cycles | `check_tree`, `move_position`, `insert`, `remove_position` |
| `permissions` | Who may do what; translation of the Appwrite team roles | `check`, `Role::from_team_roles`, `Permission::team_role` |
| `change` | **The one way to write**: check permissions, then tree rules, then change | `Change`, `apply`, `apply_all` |
| `access` | Which Appwrite permissions each new row or file gets | `row_permissions`, `file_permissions`, `Table`, `Bucket` |
| `appearance` | Checks colors: contrast after WCAG AA (text 4.5 : 1, accent 3 : 1, white button text 4.5 : 1) | `check_colors`, `contrast`, `Color::from_hex` |
| `share` | What a public link may show: only the shared fields, names and photos only with consent | `public_view`, `Share`, `Fields` |
| `display` | What the app shows: only displayed fields, names only with consent, tree in the chosen language, checked colors and symbol paths, protection against cycles and too deep trees (#119) | `reduce_for_browser`, `build_tree`, `active_languages`, `choose_language`, `BUILT_IN_SHAPES` |
| `sync` | Offline sync: hybrid logical clock, conflict rules, the result does not depend on the order | `Clock`, `Timestamp`, `merge`, `Conflict` |
| `codes` | List of all codes, so the app can translate them (`cargo run -p rooted-core --example error_codes`) | `all` |

Errors and rejections come back as **codes** (`{"code":"cycle","value":"gf"}`); the user
interface translates them into the user's language. Texts in the core are meant only for logs.

## 6. Permissions = Appwrite team roles

| Team role | Meaning |
|---|---|
| *(none)* | Member: may read (the default for every invited account) |
| `owner` | Admin: all permissions; in Appwrite only `owner` may invite people and change roles |
| `edit_structure`, `manage_departments`, `edit_photos`, `manage_links`, `switch_data_source`, `edit_appearance`, `edit_translations` | one permission each (names = `Permission` in the core) |
| `dept_<department>` | Limits the permissions to this department (or these departments), e.g. `dept_kita` |

"Roles" such as *Editing* or *Kindergarten lead* are only **templates** in the user interface.
They set several team roles at once. `Role::team_roles()` returns the matching list.

## 7. Database (`appwrite.config.json`)

- Format of the official **Appwrite CLI**. To create or change the tables in the test project:
  `appwrite push tables` and `appwrite push buckets` (using the CLI still waits for approval,
  see roadmap).
- `projectId` is always `rooted-test`. A test makes sure of this. Live projects are only updated on
  the server, with the project named explicitly.
- All tables: `rowSecurity: true`, **no** table permissions. Access only through row permissions
  from `core::access`.
- `organizations` and `appearance` have exactly one row per organization; the row ID is the
  **team ID**. All other tables have `organization_id` (required + index).
- Texts in several languages are stored as JSON text in columns that end with `_i18n`
  (e.g. `{"de":"Lehrkraft","en":"Teacher"}`), lists as Appwrite list columns (`array`).
- **Current state (14 Dec 2026, issue #11):** `appwrite.config.json` describes the target schema:
  no table for roles (permissions only through teams), list columns `languages` and `symbols`,
  log with `device` and `result`. For each organization there is an Appwrite team with the same
  ID; every row has the permissions from `core::access`. Older test projects are brought to this
  state by `appwrite/migrations/002-target-schema.ts` (first "expand", then, after the app is
  rolled out, "contract").
  `projectId` stays `rooted-test`: so an accidental `push` never hits a real project; whoever
  pushes to the test project names its ID explicitly.
- **Migrations:** The schema is *declarative* – a change is a change of this file (easy to follow
  in Git) and is first pushed to the test project. If existing data must be rebuilt for it, a
  numbered script goes into `appwrite/migrations/`.

## 8. How to extend rooted (recipes)

**New kind of change** (e.g. "assign a person to a position"):
1. Add a variant to `enum Change` in `core/src/change.rs`.
2. The compiler shows every place that must handle it (`action`, `affected_departments`,
   `apply`). Write a test next to it.
3. The Function `changes` then only needs to save the affected rows.

**New permission:**
1. Add a variant to `Permission`, to `Permission::ALL`, to `team_role()`, and add a display name.
2. Map it in `Action::required_permission`. The completeness and security tests then check all
   combinations automatically.

**New table:**
1. Add it to `appwrite.config.json` (with `organization_id`, `rowSecurity: true`).
2. Add it to `core::access::Table` and decide its row permissions.
3. `cargo test` checks that both lists match.

## 9. What we did not rebuild on purpose

- **Tree functions** (`tree.rs`) stay free functions on a list. An own data type "Tree" would be
  a bit more elegant, but it would have thrown over 500 lines of proven tests without being able
  to do anything new.
- **Offline sync** stays our own code: Appwrite has (as of today) no offline sync for web apps.
- **SCIM and public links** stay our own Functions: Appwrite has nothing ready for them, and
  hidden data must never leave the server.
- **File uploads**: Signed-in users may upload into the buckets; a file is linked to a person
  only after the permissions are checked. Files that are not linked will be removed by the
  planned Function `cleanup` (see roadmap). Until then this is a known limit.
