# rooted – an org chart for Christian organizations

[![Check](https://github.com/marian-hummel/rooted/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/marian-hummel/rooted/actions/workflows/check.yml)
[![README pictures](https://github.com/marian-hummel/rooted/actions/workflows/widgets.yml/badge.svg)](https://github.com/marian-hummel/rooted/actions/workflows/widgets.yml)

<!--
  LIVE WIDGETS FROM THIRD PARTIES – only turn them on when the repository is PUBLIC.
  shields.io and star-history.com cannot read private repositories (they would show errors).
  To turn them on, remove the comment marks. If another organization takes over rooted, replace
  "marian-hummel/rooted" with your own repository. See the note in the section "Privacy".

[![Last commit](https://img.shields.io/github/last-commit/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/commits/main)
[![Commits per month](https://img.shields.io/github/commit-activity/m/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/graphs/commit-activity)
[![Release](https://img.shields.io/github/v/release/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/releases)
[![Open issues](https://img.shields.io/github/issues/marian-hummel/rooted)](https://github.com/marian-hummel/rooted/issues)
[![Stars](https://img.shields.io/github/stars/marian-hummel/rooted?style=social)](https://github.com/marian-hummel/rooted/stargazers)

<a href="https://star-history.com/#marian-hummel/rooted&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=marian-hummel/rooted&type=Date&theme=dark">
    <img alt="History of GitHub stars" src="https://api.star-history.com/svg?repos=marian-hummel/rooted&type=Date" width="600">
  </picture>
</a>
-->

> **Status: in development.** The core rules (tree, permissions, changes) are finished and tested.
> The database layout is ready in the format of the Appwrite command line tool. The user interface,
> server functions and website are still being built.
>
> | Document | What it covers |
> |---|---|
> | [`docs/implementation-plan.md`](docs/implementation-plan.md) | What rooted should be able to do (concept) |
> | [`docs/architecture.md`](docs/architecture.md) | How it is built; which Appwrite features are used and why; recipes for extending it |
> | [Roadmap on GitHub](https://github.com/marian-hummel/rooted/milestones) | What comes next, open decisions (issues, milestones, project board) |
> | [`docs/entstehung.md`](docs/entstehung.md) | Instructions (prompts) and decisions – so you can rebuild or adapt it with AI |
> | [`docs/renaming-plan.md`](docs/renaming-plan.md) | Plan for renaming code, folders and Appwrite names into English |
>
> Since 15 Dec 2026, all code, comments and documents are in English (see the
> [renaming plan](docs/renaming-plan.md)). How we write code: [docs/conventions.md](docs/conventions.md)
> (naming, structure, clean code without overdoing it, glossary). Texts in the app stay available
> in German and English.

## At a glance
These pictures are created from the project itself (`bun scripts/readme-widgets.ts`, more in the
section "Development and testing") – nothing is loaded from outside services. The bars grow and
the heatmap fades in once the page has loaded.

<table>
  <tr>
    <td><img src="docs/widgets/test-status.svg" alt="Test status: number of tests per part" width="100%"></td>
    <td><img src="docs/widgets/test-share.svg" alt="Share of test code in the code, per part" width="100%"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/widgets/commits.svg" alt="Commit heatmap of the last 53 weeks" width="100%"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/widgets/progress.svg" alt="Progress of the roadmap and versions" width="100%"></td>
  </tr>
</table>

> **How to read the numbers:** "Test status" counts the test functions in the source code; whether
> they *pass* is shown by the automatic checks in the tab "Actions" on GitHub. The "test share" is
> **not test coverage**: it only says how much test code there is next to the other code, not
> which lines of code a test really runs. Real line coverage would need an extra tool (for example
> `cargo-llvm-cov`) and is waiting for approval. The heatmap is still almost empty, because the Git
> history of the project starts on a single day.

### How the parts fit together
GitHub draws this diagram itself (Mermaid) – you can click and zoom the boxes there. Dashed lines
show what is still planned.

```mermaid
flowchart LR
  subgraph Browser["Browser (Next.js app)"]
    UI["Org chart, search,<br/>settings"]
    WASM["Rust core as<br/>WebAssembly"]
    IDB[("Offline storage<br/>IndexedDB")]
  end
  subgraph Appwrite["Appwrite (test project, Frankfurt)"]
    AUTH["Sign-in and<br/>teams = permissions"]
    DB[("Database<br/>tables")]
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

## What does the app do, and who is it for?
An org chart for Christian schools, kindergartens and organizations, built as an upside-down tree:
the root is Jesus, and leaders sit *below* the people they serve (servant leadership).
You can add, search and filter staff easily – even without an internet connection.
Departments (for example secondary school, kindergarten, administration) are shown as groups.
As an alternative, the data can come from HR software through the standard interface SCIM.
Fonts, colors and logo can be matched to your own design, and content can be kept in several
languages. The org chart can be shared publicly, and you choose what is shown.

## What is already finished?
| Part | State |
|---|---|
| **Rust core** (`core/`): upside-down tree with the fixed root "Jesus", protection against loops, permission checks, permissions from Appwrite team roles, one shared path for all changes, row permissions for Appwrite, preparing the org chart for display (consent, tree, language) | finished, 132 automatic tests |
| **Database and storage** (`appwrite.config.json`, Appwrite CLI format) | finished and checked; matches the tables in the Appwrite test project "rooted" exactly |
| **Test data** (`scripts/create-test-data.ts`, `scripts/create-test-data-fes.ts`): a made-up sample school (45 positions) and the made-up school "FES" with 110 positions, 103 people and special cases (person with many positions, job sharing, 9 levels deep, special characters and more) | finished |
| **Automatic checks** (`.github/workflows/check.yml`) on every push | finished |
| **App** (`app/`, Next.js with TypeScript): read the org chart, search, settings, sign-in (email/password), editing with saving of the structure, choosing a new lead, change log for admins | online (test data) |
| **Function `changes`** (`functions/changes/`, Rust): the one way to write data on the server – checks every structure change with the core and saves it in one transaction; also creates organizations (`/create-organization`, only for the label `operator`) | finished, 13 tests; set up and running in the Appwrite test project via Git; the app calls it when you press "Save" |
| **Core in the browser** (`core-wasm/`, WebAssembly): the same rules inside the app – check changes in advance, permissions for buttons, contrast warning in the settings, building the org chart tree (also on the server) | finished (6 Rust tests; the app tests use it too) |
| Offline sync, public links, website (Astro) | planned, see [roadmap](https://github.com/marian-hummel/rooted/milestones) |
| Desktop and mobile apps (proposal: installable web app, then Tauri 2) | waiting for a decision, see [roadmap](https://github.com/marian-hummel/rooted/milestones) (milestone 6) |

## How the project is organized
```
core/                  Rust: all business rules (runs in the browser and in Appwrite Functions)
  src/tree.rs            upside-down tree, root "Jesus", loop protection
  src/permissions.rs     who may do what; translation of Appwrite team roles
  src/change.rs          the one way to write: check permissions and rules, then change
  src/access.rs          which Appwrite permissions each row and file gets
  src/appearance.rs      check colors (contrast according to WCAG AA)
  src/share.rs           what a public link may show (privacy)
  src/display.rs         what the app shows: consent, tree, language, colors, symbols
  src/sync.rs            offline sync: hybrid logical clock and conflict rules
  src/codes.rs           list of all codes the app has to translate
  tests/                 security, random, test data and configuration tests
core-wasm/             the same core as WebAssembly for the browser (thin wrapper)
functions/changes/     Appwrite Function (Rust): check and save structure changes
  src/logic.rs           pure logic without network access (with tests)
  src/lib.rs             connection to Appwrite (membership, rows, transaction)
functions/cleanup/     Appwrite Function (Rust): deletes old deployments (per new deployment and hourly)
app/                   Next.js app in TypeScript (runs with Bun; built by Appwrite Sites)
  src/lib/types.ts       shared data types (table rows, tree nodes, filters)
appwrite.config.json   tables and storage buckets for Appwrite
appwrite/migrations/   scripts that change the database step by step (tested on the test project first)
scripts/               create and upload test data, package Functions, build the core as WebAssembly, create the README pictures; checks for schema and project rules (all TypeScript)
docs/                  plan, architecture, history, conventions (clean code), design template; decisions/ = decision notes; widgets/ = pictures of the README (generated)
```

## Requirements
For development and testing:
- **Rust** (current stable version, https://rustup.rs). The Functions must also build with
  **Rust 1.83**, because that is the only version Appwrite offers (`rustup toolchain install 1.83`).
- Only if you want to rebuild the core for the browser: the target `wasm32-unknown-unknown` for
  Rust 1.83 and the tool `wasm-bindgen-cli` in exactly version 0.2.130 (commands below). The result
  is already in the project; you do not need this just to run the app.
- **Bun** version 1.4 or newer (https://bun.sh) for test data, check scripts and the app. Bun is a
  JavaScript runtime – the same one that is set in Appwrite. Bun runs TypeScript files directly,
  so there is no separate compile step.
  **Node.js is not needed** – everything runs with Bun (including Next.js and the type check, each
  with `bun --bun`).

For running it later: an Appwrite project in a current version (self-hosted, or Appwrite Cloud in
the Frankfurt region). The database engine under Appwrite is **PostgreSQL** (for self-hosted
Appwrite: `_APP_DB_ADAPTER=postgresql`, the default; not MariaDB or MongoDB). The test project in
Appwrite Cloud still uses TablesDB, because the raw Managed PostgreSQL needs a paid plan there.
Details: [`docs/postgresql-database.md`](docs/postgresql-database.md). The tables are meant to be
created with the Appwrite CLI (still waiting for approval, see roadmap).

## Installation
Planned steps (will be completed with the next steps of the roadmap):
1. Create an Appwrite project as a **test project** (Frankfurt region). The live project exists
   only on the server.
2. Create tables and storage as described in `appwrite.config.json` (Appwrite CLI:
   `appwrite push tables` and `appwrite push buckets`; the CLI is still waiting for approval).
3. Upload made-up sample data – first as a dry run that only shows what would be written:
   ```bash
   ROOTED_ENVIRONMENT=test bun scripts/upload-test-data.ts
   ```
   To really write, also set `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID` and
   `APPWRITE_API_KEY` (the key **of the test project**, with the permissions `rows.read` and
   `rows.write`) and add `--write --project=<ID of the test project>`. The script stops if
   `ROOTED_ENVIRONMENT` is not explicitly `test`, if the confirmed project ID does not match, if the address
   does not use https, if the data contains email addresses, or if the target project already
   contains organizations other than the made-up ones (then it is probably not a test project).
   The row permissions come from the Rust core (`scripts/row-permissions.json`); the team of an
   organization has the same ID as the organization.
   A test project from before 14 Dec 2026 is brought up to date with migration 002 (same
   safeguards; without `--write` it is only a dry run; the key also needs `tables.*`,
   `columns.*` and `teams.*`):
   ```bash
   ROOTED_ENVIRONMENT=test bun appwrite/migrations/002-target-schema.ts --step=expand
   ```
   ```bash
   ROOTED_ENVIRONMENT=test bun appwrite/migrations/002-target-schema.ts --step=contract
   ```
   "expand" adds new list columns and one team per organization, copies the data and
   sets the row permissions – nothing is deleted. "contract" (clean up) then removes the old JSON
   columns and the empty table `rollen`, but only when all data has been moved. Both steps can be
   repeated safely.
   A test project from before 15 Dec 2026 still has German table names. Migration 003 copies
   everything into the English tables (same safeguards; the key also needs `buckets.*`, `files.*`,
   `indexes.*` and `users.*`). Run "expand", deploy the new app and Function, check them, then run
   "contract", which deletes the old tables only after checking that every row was copied:
   ```bash
   ROOTED_ENVIRONMENT=test bun appwrite/migrations/003-english-names.ts --step=expand
   ```
   ```bash
   ROOTED_ENVIRONMENT=test bun appwrite/migrations/003-english-names.ts --step=contract
   ```
4. Deploy the app with Appwrite Sites from the branch `main` (folder `app`).

## Development and testing
Run all commands in the project folder.

**One command for everything (#56):** it runs the same checks as the CI (the automatic checks on
GitHub). If it passes, the CI will pass too.

```bash
bun scripts/check.ts
```
With `--fast` it skips the slow builds with Rust 1.83 and WebAssembly; with `--part=core` or
`--part=app` it checks only one part. The full run needs Rust 1.83 with the target
`wasm32-unknown-unknown` and `wasm-bindgen-cli` 0.2.130. The single steps:

```bash
cargo test
```
Runs the Rust tests: tree rules, permissions, security tests (see below) and the check of the
test data.

```bash
bun scripts/create-test-data.ts
```
Creates the made-up test data again (`scripts/test-data/musterschule.json`).

```bash
bun test scripts/tests/
```
Checks the database layout (`appwrite.config.json`), the test data and the project itself (no
secrets in the project, nothing loaded from other servers, license notice in every source file).

The app (folder `app/`) with Bun:

```bash
cd app && bun install --frozen-lockfile
```
Installs exactly the versions from `app/bun.lock` (nothing is updated silently).

```bash
cd app && bun test tests/
```
Runs the app tests.

```bash
cd app && bun run typecheck
```
Uses TypeScript to check that the data types in the app, the app tests and the helper scripts fit
together (for example typos in field names or forgotten empty values). This check only runs during
development; TypeScript checks nothing while the app is running. That is why data from outside is
still checked in the code and in the Rust core.

```bash
cd app && bun --bun run dev
```
Starts the app locally at http://localhost:3000 (credentials only through `.env`, see
`.env.example`).

```bash
bun scripts/package-function.ts changes
```
Packages the Function `changes` together with a copy of the core into
`dist/functions/changes/` (Appwrite only gets this one folder when building). Test build like
Appwrite does it: `cd dist/functions/changes && cargo +1.83 build --locked`.

```bash
bun scripts/build-core-wasm.ts
```
Rebuilds the core as WebAssembly (`app/public/core/core_bg.wasm`,
`app/src/lib/core-wasm/core.js` and the type description `core.d.ts`). Needed after every
change to the core; otherwise the automatic check reports it. Once beforehand:
`rustup target add wasm32-unknown-unknown --toolchain 1.83` and
`cargo install wasm-bindgen-cli --version =0.2.130 --locked`.

```bash
cargo clippy --all-targets -- -D warnings
```
Checks the Rust code for typical mistakes.

```bash
cargo fmt
```
Formats the Rust code in one consistent style.

```bash
bun scripts/readme-widgets.ts
```
Creates the pictures at the top of the README again (`docs/widgets/*.svg`): it counts tests and
lines of code and reads the Git history and the GitHub milestones (roadmap; needs `gh`). With
`--check` it writes nothing and only reports whether something is out of date (the roadmap picture
is not compared, because it changes with every closed issue). The file `.github/workflows/widgets.yml` does this every
day; if something changed, it creates a branch `automation/widgets` (then take it over with a pull
request).

All these checks also run automatically on every push to GitHub (tab "Actions").

### What the security tests protect
<details>
<summary>Open the list (permissions, tree, overload, random testing …)</summary>

- **Permissions:** For *all* 512 permission combinations × all actions × both data source modes ×
  departments, the tests check: whoever may not read may not change anything; in synced mode no
  user (not even an admin) may change the structure by hand; department borders are never
  bypassed; the interface may only write in synced mode; extra permissions never take anything
  away; a new account really only has read permission.
- **Tree:** The root "Jesus" cannot be changed or imitated ("Jesus", "JESUS" …); hostile IDs
  (spaces, control characters, quotes, invisible and right-to-left characters, paths, scripts)
  are rejected; loops are impossible.
- **Overload:** 50,000 positions as a chain or as a wide tree are checked within seconds; deeply
  nested JSON causes an error instead of a crash.
- **Random testing:** Tens of thousands of random (also nonsensical) changes can never make the
  tree invalid; if a change fails, the tree stays unchanged.
- **Changes:** Random changes by random roles in both modes are only applied if the permission
  check allows them; afterwards the tree is always valid. Misspelled team roles ("Owner",
  "admin", "*") give no permissions.
- **Appwrite configuration:** The core and `appwrite.config.json` know the same tables and buckets;
  all tables only use row permissions; no dangerous file types (SVG, HTML); virus scan and
  encryption are on; the project ID always ends with `-test`.
- **Security headers (#61):** every page gets a Content Security Policy (rules for what the browser
  may load) with a one-time number, a "nonce" (`app/src/proxy.ts`): scripts only from our own
  server with this number, no `eval`, no embedding in other sites, the browser only talks to our
  own server. Plus `nosniff`, `Referrer-Policy: no-referrer`, HSTS and a strict
  `Permissions-Policy` (`app/next.config.ts` and `app/src/lib/security.ts`, test
  `app/tests/security.test.ts`). `next.config.ts` must not import anything from `src/`, because
  Appwrite Sites starts the server without that folder (a project rule test checks this).
- **Project:** No `.env` or key files, no secrets in the source code, nothing loaded from other
  servers, `.env.example` only with placeholders and the test environment as the default.

</details>

These tests do **not** replace the security review before a release (see CLAUDE.md). They only
make sure the basic rules keep holding.

### Automatic checks on GitHub (approval and AI review)
On every push and pull request, `.github/workflows/check.yml` runs: Rust tests, `clippy`,
formatting, up-to-date test data/error codes/WebAssembly, schema and project rules, type check, app
tests, building the app, and a search for known security holes in the app packages (`bun audit`).
The last job, **"Approval"**, only passes if all other jobs passed.

In addition, `.github/workflows/review.yml` comments on every pull request with an **AI review**
(Claude). It checks the pull request against the rules in `CLAUDE.md` and against Appwrite details
(permissions, scopes, keeping test and live apart). It does not change any code. It runs on GitHub
and needs no Appwrite credit. Set up once: in GitHub under *Settings → Secrets and variables →
Actions*, create the secret `ANTHROPIC_API_KEY`; without the secret, the review is skipped. It does
not run for drafts or for pull requests from forks (copies of the repository by other people).

**Set up once in GitHub (branch protection):** *Settings → Branches → Branch protection rule* for
`main`: turn on "Require a pull request before merging" and "Require status checks to pass before
merging", and choose the check **Approval** there. Only then is it true that only checked code
reaches `main` – and only `main` is put live by Appwrite. (Appwrite does not wait for GitHub checks
by itself; so branch protection is the lock.)

## Publishing (Appwrite Sites, auto deploy)
The app runs as an Appwrite Site (Next.js, server-side rendering) and is built from GitHub and
published automatically on every push to the production branch `main`. Site settings: framework
Next.js, adapter SSR, root directory `app`, runtime **Bun 1.4**, install command
`bun install --frozen-lockfile`, build command `bun --bun run build`, scopes `databases.read`,
`tables.read`, `rows.read`, variables `ROOTED_ENVIRONMENT=test`, `ROOTED_ORGANIZATION_ID`,
`ROOTED_DATABASE_ID`. Appwrite's site statistics are turned off. Right now the page only shows
made-up test data (banner "Testumgebung" = test environment).

**Important:** Only what lands on `main` goes live. Appwrite builds **only the branches `main` and
`dev`** automatically (Site setting "Branches", since 15 Dec 2026), and only when something changes
in `app/`. Work branches (`claude/*`) no longer create deployments. Why: every version takes about
160 MB, the free plan has 2 GB, and many work branches at the same time had filled the storage
(answer 402 "resource limit" on both addresses). To test a work branch, push it to `dev` (see
CLAUDE.md, "Zwei Live-Adressen" = two live addresses).

### Check after every update (live check)
After every publication, the Site is checked through its public address (start page, sign-in,
`/status`, environment "test"):
```bash
ROOTED_SITE_URL=https://rooted-dev.appwrite.network bun scripts/check-live.ts   # dev state
ROOTED_SITE_URL=https://rooted.appwrite.network bun scripts/check-live.ts       # main only
```
The script waits up to 4 minutes for the deployment. **Automatically:** the GitHub workflow
"Live check" (`.github/workflows/check-live.yml`) does this by itself on every push to `dev` (dev
address) and `main` (main address): it waits until Appwrite has built the new state, checks the
Site and creates an issue if something fails. The addresses can be changed with the repository
variables `ROOTED_SITE_URL` (main) and `ROOTED_DEV_URL` (dev); otherwise the default addresses in
the workflow apply. In Appwrite, `rooted-dev.appwrite.network` is bound to the branch `dev` and
`rooted.appwrite.network` to the branch `main`. The check only fetches public pages.
If the dev address shows "This page is empty, activate a deployment", there is no finished
deployment for `dev` any more (e.g. it was deleted). Fix: push the current state to `dev` again
(`git push origin HEAD:dev`) and wait for the build in Appwrite.
When the AI assistant runs the check, the Site's host must be allowed in the network settings of
its environment.

### Setting up the Function `changes` (test project)
With the Git connection (Appwrite builds on every push to `main`):
1. In the Appwrite console, create the Function `changes` (runtime **Rust 1.83**, entry point
   `src/lib.rs`, execute access for **Users**, scopes **`rows.read`, `rows.write`, `teams.read`,
   `teams.write`, `users.read`**, variable `ROOTED_DATABASE_ID`, default `rooted`) and connect it
   to the repository (branch `main`, leave the root folder empty).
2. Enter this as the **build command** (it builds a standalone package from the repo: the core is
   in the repo root, and the runtime expects the package `handler`):
   `sed -e 's#\.\./\.\./core#core#' -e 's#^name = "rooted-changes"#name = "handler"#' functions/changes/Cargo.toml > Cargo.toml.new && mv Cargo.toml.new Cargo.toml && rm -rf src && cp -r functions/changes/src src && rm -rf app core-wasm docs scripts dist target appwrite functions core/tests Cargo.lock`
3. Or by hand: `bun scripts/package-function.ts changes` and upload the folder
   `dist/functions/changes/`.
Note: Without `Cargo.lock`, the build picks fresh versions of the indirect dependencies (the direct
ones are pinned exactly).

### Creating an organization (`/create-organization`)
Runs in the same Function `changes` (Appwrite plans limit the number of Functions). Extra
scopes: `users.read`, `teams.write`. Who may create organizations is decided by the label
`operator` on the user account (console → Auth → Users → Labels). There is no user
interface for this yet.

### Function `cleanup` (keep storage free)
Every push creates a new deployment in Appwrite (one version of the Site takes about 160 MB).
When the storage of the plan is full, Appwrite blocks API access for the whole project
("plan limit for Storage … API access to this project is suspended"). So the Function `cleanup`
keeps only the **5 newest deployments** of **every Site and every Function** in the project and
deletes older ones automatically. These always stay: the **active** deployment, **running builds**
and, for each of the branches **`main` and `dev`, the newest finished state** – so
`rooted.appwrite.network` and `rooted-dev.appwrite.network` always show a version to test. It
starts **at once for every new Site deployment** (event `sites.*.deployments.*.create`) and also
every 60 minutes as a fallback for Function deployments (Appwrite does not allow Function events as
a trigger; the free plan only allows intervals, no cron expressions). It needs only the
permissions `sites.read`, `sites.write`, `functions.read`, `functions.write` and sends no data to
outside services. The number 5 is the constant `KEEP`, the protected branches are
`PROTECTED_BRANCHES`, both in `functions/cleanup/src/logic.rs`.

Setup with the Git connection (like the Function `changes`): runtime **Rust 1.83**, entry point
`src/lib.rs`, execute access: nobody, schedule "interval 60 minutes", branch `main`, build only
from `main`, leave the root folder empty, scopes as above, event `sites.*.deployments.*.create`,
path filter `functions/cleanup/**`. **Build command:**
`sed -e 's#^name = "rooted-cleanup"#name = "handler"#' functions/cleanup/Cargo.toml > Cargo.toml.new && mv Cargo.toml.new Cargo.toml && rm -rf src && cp -r functions/cleanup/src src && rm -rf app core-wasm core docs scripts dist target appwrite functions Cargo.lock`
Or by hand: `bun scripts/package-function.ts cleanup` and upload `dist/functions/cleanup/`.

**Fewer deployments with path filters** (Appwrite → Settings → Git → Build triggers): a build only
starts when the matching part changes – Site `app/**`, Function `changes` `functions/changes/**`
and `core/**`, Function `cleanup` `functions/cleanup/**`. Changes to the docs alone then create no
deployment. Single pushes can skip Appwrite completely with `[skip appwrite]` in the commit message.

## Configuration
Only through environment variables, see `.env.example`. Without an explicit live setting, the test
database is always used. Credentials never belong in the project.
Since 15 Dec 2026 the variables have English names (for example `ROOTED_ENVIRONMENT` instead of
`UMGEBUNG`). If you run an older installation, switch it as described in
[`docs/renaming-plan.md`](docs/renaming-plan.md) (section "Environment variables").

### Harden sign-in (Appwrite settings)
These settings are used in the test project and are recommended for every organization
(Appwrite console → Auth → Security or Settings):
- Block common passwords (dictionary check); passwords must not contain the name, email or user ID.
- Password history: the last 5 passwords cannot be used again.
- Session length 7 days (like the app's cookie), at most 5 sessions per user; changing the password
  ends all sessions.
- Only "email and password" (plus invitations) stays on; anonymous, phone, magic URL and email code
  are off, because the app does not use them (fewer ways to attack).
- Still open (issue #64): two-factor sign-in for admins in the app.

## How to use it
- **Install as an app:** in the browser (Chrome, Edge, Safari) choose "Add to home screen" or
  "Install app". On the iPhone: share icon → "Add to Home Screen". Without internet the app so far
  only starts up to a notice page; for privacy, data of the organization is not cached.
- **Move/zoom:** drag, mouse wheel/trackpad, Ctrl + mouse wheel, two-finger pinch, buttons at the
  bottom center.
- **Tap a leader:** folds all people below them in or out; the "i" opens tasks and symbols.
- **Search (top center):** type, or press `/` or Ctrl+K; filters through the icon on the right;
  Enter jumps to the result.
- **Settings (top right):** look of the org chart (*like a tree* with branches, leaves, roots and
  the Bible verse Revelation 22:16 – or *plain*), fonts, colors, logo, offered languages. With the permission
  "edit appearance", "Save for everyone" stores fonts, colors and languages for the whole
  organization (the logo stays on the device). If colors are hard to read (too little contrast
  according to WCAG AA), a note appears below the colors. The display language follows the
  browser automatically. Without settings of its own, a device uses the organization's look.
- **Legend (bottom right):** department colors, markers, symbols; can be shown or hidden.
- **Sign in / sign out (top right):** email and password. The organization creates accounts in
  Appwrite and adds them to its team. When you sign out, the app deletes the local data on this
  device.
- **Change log (top right, admins only):** a list of the latest changes with the user ID (no name).
- **Edit (bottom left):** only visible with permission (signed in, with a fitting role). "Save"
  stores structure changes (add, move, department, remove) as well as titles, tasks, symbols,
  markers, the lead and the person (first and last name) on the server. You choose the lead in the
  edit window in the field "Lead" (dragging the card will follow).
- **Permissions:** are given through Appwrite teams – one organization is one team, each
  permission is a team role (see `docs/architecture.md`, section 6).

## Privacy
Planned: All data (names, positions, optional photos) is stored on an Appwrite server run by the
organization itself (or Appwrite Cloud in Frankfurt with a data processing agreement). Photos and
files are stored encrypted there and checked for viruses. Members of an organization do not see
the email addresses of other members (Appwrite setting "membership privacy"). For offline work,
the data is also stored in the browser of the device. The **app** sends no data to external AI
services or to servers in the USA. Only the **AI review on GitHub** (see "Development and testing")
sends the code of each pull request to the Anthropic API (USA); the project only contains made-up
test data. If you do not want this, delete `.github/workflows/review.yml` – the approval check
works without AI. In synced mode, the organization's HR software sends the data to rooted
through the SCIM interface. Public links only show the chosen fields, and names/photos only of
people who agreed to be shown publicly. Fonts are loaded from your own server, not from external
services. The Rust core runs in the browser as WebAssembly; that file also comes from your own
server and only calculates on the device.
The org chart view also sends only the displayed fields to the browser (no email addresses,
timestamps or permissions), and names only of people with "public display allowed". This rule
lives in one single place in the Rust core (`core/src/display.rs`); only the test environment
with made-up data shows all names.

Every saved structure change is logged in the table `change_log` (what, which position, when, by
which user ID). Name and email address are **not** stored there. The Function `changes` runs on
the same Appwrite server and sends no data to third parties. Only admins (owners or the
permission "manage users") can read this table and the page "Change log" (`/change-log`).

**Outside services in the README (display only, no data of the app):** the status badge "Check"
comes from GitHub itself. The live badges that are commented out (shields.io, star-history.com) stay
off while the repository is private. If they are turned on, GitHub fetches the pictures from these
services and only passes on the public repository name, no user data (GitHub loads the pictures
through its own proxy, so the IP address of readers does not reach the services). The app itself
loads nothing from other servers.

At the moment (development stage) only **made-up test data** is used.

## Known limits
- Signing in is only needed for the permission buttons: the org chart itself can still be read
  without signing in. The auth rules (password length, session length) are set in the Appwrite
  console. The cookie counts as technically necessary (no consent needed).
- So far, the **structure** (add, move, department, remove) and the **content** of positions
  (title, tasks, symbols, marker) are saved, plus the **person** of each position (one person per
  position; photos, consent and more assignments will follow).
- The Function `changes` runs in the Appwrite test project (Git connection to `main`). What has
  been checked: it starts and turns away non-members. A successful write with a real user session
  has not been tried yet (the development environment cannot reach Appwrite directly).
- Changes at the same time: the Function relies on Appwrite reporting a conflict when a
  transaction is completed and the same row (the organization row) has been changed in the
  meantime. This has not been checked yet.
- `.claude/settings.json` allows Claude Code to use all Appwrite MCP calls without asking
  (requested by the client; there is only a test project). **If you take over rooted and connect a
  live database, remove this permission.**
- One request may contain at most 40 changes (Appwrite limit: 100 operations per transaction in
  the smallest plan).
- Profile pictures are generated placeholders; real photos will come later through Appwrite
  storage.
- The org chart can be read without signing in (public). Outside the test environment, names are
  therefore only shown for people with "public display allowed"; all other cards only show the
  position.
- Signed-in users could upload files to the storage buckets, even without linking them to a
  person. Cleaning up such files will come with the Function `cleanup` (today it only removes
  old deployments).
- The organization's colors are set as a `style` attribute; so the Content Security Policy allows
  inline styles (`style-src 'unsafe-inline'`). Scripts stay strictly blocked.

## Libraries used
<details>
<summary>Open the tables (Rust core and Function, app)</summary>

| Library | Version | Used for | License |
|---|---|---|---|
| serde | 1.0.228 | reading and writing data (JSON) | MIT or Apache-2.0 |
| serde_json | 1.0.154 | JSON | MIT or Apache-2.0 |
| (indirect) serde_core, serde_derive, itoa, memchr, zmij | see `Cargo.lock` | needed by serde_json | MIT / Apache-2.0 / Unlicense |
| openruntimes-types-for-rust (in code: `openruntimes`) | 1.0.3 | connects the Function to the Appwrite runtime (Function only) | MIT |
| appwrite (official Rust SDK) | 0.20.0 | lets the Function access tables, teams and transactions | BSD-3-Clause |
| wasm-bindgen | 0.2.130 | connects the Rust core as WebAssembly with JavaScript (only `core-wasm`) | MIT or Apache-2.0 |
| tokio | 1.53.3 | runs the SDK (the SDK brings it anyway) | MIT |
| (indirect, Function only) about 150 packages, e.g. reqwest, hyper, rustls | see `Cargo.lock` | HTTP and TLS for the SDK | MIT / Apache-2.0 / BSD / ISC / Unicode-3.0 |

App (`app/`, npm packages, pinned in `app/bun.lock`):

| Library | Version | Used for | License |
|---|---|---|---|
| next | 16.4.6 | app framework (creates pages on the server) | MIT |
| react, react-dom | 19.2.9 | user interface | MIT |
| typescript | 6.0.3 | type check during development (development only, not while running) | Apache-2.0 |
| @types/react, @types/react-dom | 19.2.18, 19.2.7 | type descriptions for React (development only) | MIT |
| @types/node | 22.20.7 | type description of the standard modules (`node:fs` …) that Bun provides (development only; no Node.js) | MIT |
| (indirect) csstype, undici-types | 3.2.4, 6.21.0 | needed by the type descriptions (development only) | MIT |

TypeScript 6.0.3 was chosen on purpose instead of the newer 7.x: version 6 is the last version
written in JavaScript, brings no further packages and is supported by Next.js directly.
TypeScript 7 (rewritten in Go) downloads a separate program package for each operating system.

</details>

All licenses are compatible with the EUPL 1.2. Versions are pinned exactly and are at least 14 days
old. For the Function, older versions were chosen on purpose that still build with Rust 1.83
(newer appwrite and tokio versions need Rust 1.85 or 1.88). More libraries (Appwrite CLI, Appwrite
SDKs, Astro …) are planned and waiting for approval, see the implementation plan, section 12.1, and
the roadmap.

The WebAssembly core is built with the tool `wasm-bindgen-cli` 0.2.130 (MIT or Apache-2.0, the same
project as `wasm-bindgen`); it only runs while building, not in the app.

The automatic checks on GitHub use `actions/checkout` (MIT) and Bun 1.4.4 from the official npm
package `bun` (MIT); both only run on GitHub, not in the app.
The AI review uses the action `anthropics/claude-code-action` (MIT, pinned to the commit of
v1.0.97) and the Anthropic API (a service, no code in the project); it also only runs on GitHub.

## Maintenance status
Actively developed. Last updated: 16 Dec 2026 (preparing the org chart and consent in the Rust core (#119); principle "logic in Rust, look in Next.js"; roadmap only on GitHub; cleanup starts with every new Site deployment, path filters; test data with special cases; installable web app; contributing files, decision notes; whole project
renamed into English – code, folders, Appwrite tables, Functions `changes` and `cleanup`, environment variables, migration 003;
clean code conventions; merged from `main` and `dev`: sign-in hardened; Appwrite builds only `main`
and `dev`; security headers and CSP with nonce; one check command for local work and CI; AI review
and approval check on GitHub; README widgets and GitHub status badges; Function `cleanup` keeps
5 deployments, `main`/`dev` always stay online; change log for admins; choose a new lead; tree
style with the root "Jesus" and a Bible verse; saving people and position content; PostgreSQL as
the database engine, state checked in `docs/postgresql-database.md`; Function path
`/create-organization`; sign-in, saving the structure; target schema; everything in TypeScript,
runs only with Bun; live check after every update, two live addresses for `dev` and `main`;
license section with disclaimer and invitation to contribute).

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md) (report bugs, suggest changes), [SECURITY.md](SECURITY.md)
(report security holes privately) and the decision notes in [docs/decisions/](docs/decisions/).

## License
rooted is published under the **European Union Public Licence (EUPL) 1.2**, see [LICENSE](LICENSE).

### No warranty, no liability – on purpose
The EUPL says that rooted is provided **"as is"**, without any warranty (Article 7), and that the
developers are **not liable** for damage caused by using it (Article 8). The only exceptions are
the ones the law does not allow to exclude: damage caused on purpose (wilful misconduct) and
damage caused directly to people. This is a deliberate choice, not small print:

- **We cannot afford full security testing.** Professional security audits and penetration tests
  cost far more than a small project like this can pay for – and far more than it would earn if
  we sold it. Instead of selling software with a promise we cannot keep, we give it away openly.
- **We love open source.** The developer of rooted loves open source and wants to give something
  back to the community. Schools, kindergartens and organizations
  should be able to use it, learn from it and change it – for free.

**What this means for you:** You use rooted at your own risk. Before you store real personal data,
check it yourself (or have it checked), especially security and data protection. The test data in
this project is made up.

### Please help make rooted better
Because no company stands behind rooted, it grows up through the people who use it. You and your
organization are warmly invited to:

- **contribute code** – fixes, improvements, translations (pull requests are welcome);
- **run tests and security checks** – and tell us what you found (please report security problems
  privately first, not in a public issue);
- **confirm that it works** – "we use version X with Y people, and it runs stably" helps others
  decide;
- **report problems and ideas** as issues;
- **share your setup** – documentation, experience reports, adaptations for your organization.

Every contribution, big or small, helps make rooted more mature and more trustworthy for everyone.
By contributing, you agree that your contribution is published under the EUPL 1.2 as well.

## Contact
To be added by the organization that submits the project.
