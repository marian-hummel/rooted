# Changelog

## 16 Dec 2026 (main, 41) – Preparing the org chart and consent in the Rust core (Issue #119, from PR #124)
- **What:** new core module `core/src/display.rs`. It holds the consent filter and data
  minimization (`reduce_for_browser`), building the tree for the display (`build_tree`), the
  language choice (`active_languages`, `choose_language`) and the check of colors and own symbol
  paths with the built-in symbol shapes (`BUILT_IN_SHAPES`). Until now this was TypeScript
  (`app/src/lib/tree-data.ts`, `app/src/lib/symbols.ts`; the latter is removed). `core-wasm` exports
  the four functions as `reduce_for_browser`, `build_tree`, `active_languages`, `choose_language`.
- **How the app works now:** the server filters with the core (`lib/server-core.ts`) and sends the
  first finished tree along, so the page still arrives ready (SSR). In the browser the app loads the
  core (WebAssembly) and builds the tree again with it when the language or the draft changes. The
  edit button only appears once the core is loaded.
- **Why:** principle "logic in Rust" (main, 40); the consent rule now lives in one single place.
- **Small differences:** departments and positions are sorted without regard to umlauts ("Ärzte"
  under "A"). If a text is missing in the wanted and the default language, the alphabetically first
  language code applies. Duplicate position rows count once.
- **JSON names:** the tree from the core uses `snake_case` fields (`count_below`, `first_name`,
  `root_label` …) like all JSON in rooted; the app types in `app/src/lib/types.ts` follow
  (`docs/contract-mapping.md`, section 10). The German PR used camelCase here.
- **Size:** the core in the browser grows from about 280 to 420 KB (packed for the transfer from
  about 96 to 141 KB). It is loaded only once.
- **Tests:** 13 new Rust tests, one new WebAssembly test; the app tests now check the core.
- **Together with the installable web app (#27):** after a new version the service worker can
  deliver the old core for a short time. So the app tests the core with a test call. If it is out of
  date, the app shows the tree from the server until the next page load and hides editing. The clean
  solution is Issue #127.
- **Brought over:** PR #124 (branch `claude/youthful-wright-ijq8m7`) was written with the old German
  names; it is re-done here with the English names.

## 16 Dec 2026 (main, 40) – Principle "logic in Rust, look in Next.js" and "ready-made before self-made" (from PR #124)
- **What:** new principle in `CLAUDE.md`: all business logic belongs in the Rust core, Next.js only
  does the look. Before building anything ourselves we check whether Appwrite or a well-known
  library can already do it.
- **Why:** wish of the client (Rust is stable, safe and future-proof; do not reinvent the wheel).
- **Result:** list of the logic that is still in TypeScript as issues #119, #120, #121; proposals for
  ready-made interface building blocks as #122 (React Aria Components) and #123 (React Flow).
  `docs/entstehung.md` updated. The rule for new libraries is the current one in `CLAUDE.md`
  (careful check, see "Bibliotheken"), not the older "only after approval" from the PR.

## 16 Dec 2026 (main, 39) – Auto-merge starts the live check
- **Fixed:** when `auto-merge.yml` merges, it then starts the live check for `main`
  (`check-live.yml`). Why: a merge done with the workflow token does not start push workflows, so
  the main address would otherwise stay unchecked. (Brought over from `main` to the English names.)

## 16 Dec 2026 (main, 38) – Appwrite actions in the test project without asking; auto-merge (#115)
- **What:** `.claude/settings.json` allows all Appwrite MCP tools (`mcp__Appwrite_MCP__*`) for good;
  a note about it in `CLAUDE.md`.
- **Why:** decision of the client – it is a test environment, questions only slow things down. The
  live database stays off limits.
- **Fewer questions:** commit, push and pull request without asking; new libraries after a careful
  check (stability, security, future, license) without approval.
- **Merge automatically:** new workflow `auto-merge.yml` merges `claude/*` pull requests with squash
  as soon as all GitHub checks are green (GitHub's own auto-merge setting is off and cannot be
  changed through the API). (Brought over to the English names: it now waits for the workflows
  "Check" and "AI review", which were called "Prüfen" and "KI-Review" before.)

## 16 Dec 2026 (32) – Roadmap only on GitHub (from an old branch)
- **Changed:** `docs/roadmap.md` is removed. The roadmap is made of GitHub issues, milestones and a
  project board; links in the README and the docs point to the GitHub milestones.
- **Changed:** `CLAUDE.md` has the rule (security gaps as an issue at the very top, fixed at once).
- **Changed:** `scripts/readme-widgets.ts` counts the progress from the GitHub milestones; the workflow
  "README pictures" gets `GH_TOKEN` and `issues: read` for it. Without GitHub access this picture
  stays as it is; `--check` does not compare it (it changes with every closed issue).
- **Why:** the order can change there at any time, and the roadmap does not belong in the shared project.
- **Open:** the board ("Projects") has to be created by the client in the browser (not possible through the API).
- **Why now:** this was the client's wish on 15 Dec 2026, but the branch
  `claude/epic-galileo-625lzg` never got a pull request; it is now brought over with the English names.

## 16 Dec 2026 (31) – Storage: cleanup at once instead of hourly, fewer builds (from an old branch)
- **Problem:** every change creates a deployment (Site about 160 MB). On 15 Dec, 12 Site deployments
  appeared in about 15 minutes, about 2 GB. Cleaning up once an hour was too late; once the project is
  blocked, the Function cannot call the API either.
- **New:** `cleanup` also starts on every new Site deployment (event `sites.*.deployments.*.create`,
  in `appwrite.config.json`). The interval (60 minutes) stays for Function deployments, because
  Appwrite does not allow Function events as a trigger.
- **New (set in Appwrite):** path filters – the Site builds only for changes under `app/`, `changes`
  only for `functions/changes/` or `core/`, `cleanup` only for `functions/cleanup/`.
- **Changed:** if deleting a deployment fails (for example because a parallel run already deleted
  it), the Function goes on with the others.
- **Why now:** this work was on the branch `claude/quirky-heisenberg-bh9xjq` without a pull request
  and never reached `main`; it is now brought over with the English names.

## 15 Dec 2026 (30) – Changes from `main` and `dev` brought over to the English names
- **What:** While the renaming (29) was in progress, other work landed on `main` and `dev` with the
  old German names (entries "main, 28" to "main, 37" below, and the older entries 9a, 15a, 22a, 22b,
  24a, 25a). All of it is now applied to the English files: change log page `/change-log`,
  choosing a new lead, tree style with root emblem, fixed headers back in `next.config.ts`, README
  widgets (`scripts/readme-widgets.ts`, `docs/widgets/test-status.svg`, `test-share.svg`,
  `progress.svg`, `commits.svg`), the jobs `dependencies` and `approval` in `check.yml`, and the
  AI review.
- **Docs:** `docs/datenbank-postgresql.md` is now `docs/postgresql-database.md` (in English). The
  roadmap has the sections C–F, Q and "Later". `docs/renaming-plan.md` lists all renamed environment
  variables and explains how to switch a hosted Site to the new names.
- **Why:** nothing from the parallel work should get lost, and no new German names should come back.

## 15 Dec 2026 (29) – Everything renamed into English; clean code conventions
- **Decision (client):** "setze alles um" – carry out all five phases of the renaming plan now, land
  it on `main` once checked, and write everything cleanly in English with accepted conventions from
  now on. Also: clean code, so rooted is easy to extend and scale and stays safe – without overdoing it.
- **New:** `docs/conventions.md` – naming rules (Rust, TypeScript, files, JSON, env vars), structure
  ("pure rules in the core, input/output at the edges"), rules for functions, types and errors,
  tests, and a section "When is it too much?". Includes the German → English glossary.
  `CLAUDE.md` has a new section "Clean Code" that points to it.
- **New:** `docs/contract-mapping.md` – every name shared by core, Function, app and database
  (old → new), so all parts stay in sync.
- **Renamed:** folders `kern/` → `core/`, `kern-wasm/` → `core-wasm/`, `funktionen/` → `functions/`
  (`aenderungen` → `changes`, `aufraeumen` → `cleanup`), `anwendung/` → `app/`; all files,
  identifiers, comments, test names and messages in English. The app route `/anmelden` is now
  `/sign-in`; the Function path `/einrichtung-anlegen` is now `/create-organization`; the label
  `betreiber` is now `operator`. Permissions, error codes and change types are English.
- **Environment variables:** `ROOTED_ENVIRONMENT`, `APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY`,
  `ROOTED_ORGANIZATION_ID`, `ROOTED_DATABASE_ID`, `ROOTED_LIVE_CONFIRMED=yes`,
  `ROOTED_CACHE_SECONDS`, `ROOTED_EDIT_PREVIEW=yes`. Without `ROOTED_ENVIRONMENT=live`, the test
  database is still always used.
- **Appwrite:** English table, column and bucket names in `appwrite.config.json`. New migration
  `appwrite/migrations/003-english-names.ts` ("expand" copies into the new tables and adds the new
  role names; "contract" deletes the old ones only after checking every row) with 20 tests.
- **Browser:** device settings move once from `rooted:einstellungen` to `rooted:settings`, so no one
  loses their settings. The sign-in cookie is now `rooted_session` (users sign in once again).
- **Kept on purpose:** German texts in the app (German stays an app language), the data of the
  made-up sample organizations (`musterschule`, `fes`), the German official `LICENSE` text, and
  `CLAUDE.md` (the client's working agreement, in German).
- **Checks:** all 17 steps of `bun scripts/check.ts` pass (123 core tests, 22 Function tests,
  69 script tests, 77 app tests, type check, app build, Rust 1.83 builds of both Functions).

## 15 Dec 2026 (28) – Plan for renaming into English
- **New:** `docs/renaming-plan.md` – how code, folders, contracts between app and Function, and
  Appwrite names (tables, columns, buckets, roles) are renamed into English, in five phases from
  "safe" to "needs a migration". Includes a German → English glossary so every part uses the same
  words, and a list of open decisions for the client.
- **Why:** Some names are shared between app, Function and database; renaming them carelessly
  would break the app. Doing it now is cheapest, because only made-up test data exists.
- No code changed yet. README links the plan.

## 15 Dec 2026 (main, 37) – Test data with special cases, complete in the test project
- **New in the FES test data** (`scripts/create-test-data-fes.ts`, now 110 positions, 103 people,
  107 assignments): one person with several positions (data protection 30 %, assistant 30 %, STEM
  40 %), a lead with two positions (60/40), **one person on four positions at 25 % each**, a shared
  position (job sharing 50/50), part time, an inactive person, people without a position, special
  characters and very long names/titles (ä, ç, å, 伟 张), a chain nine levels deep, a position
  without department, 14 freelancers under one lead (width), a second root (parents' council), a
  position with all 12 symbols.
- **Tests:** the app tests read the numbers from the data instead of fixing them; a new test for
  the special cases.
- **Uploaded** into the test project (old tables on `main`; the English tables of migration 003
  were filled with the same rows). The upload ran through the Appwrite MCP, because this session
  has no API key for `upload-test-data.ts`; transactions expired on restarts, so rows were
  inserted directly.
- The organization `musterschule` is still not restored (not needed).
- (Brought over from `main` to the English names.)

## 15 Dec 2026 (main, 36) – Installable web app (PWA), step 1 (#27, part of #13)
- **What:** rooted can be installed like an app on phone, tablet and desktop (manifest, icons,
  `/offline.html`). A service worker (`app/src/sw/`, TypeScript, built into `public/sw.js`) caches
  program code (`/_next/static`) and the Rust core (`/core/`); without network the offline page
  appears. Signing out also empties this cache. (Brought over from `main` to the English names:
  `src/sw/strategy.ts` with `chooseStrategy`, component `ServiceWorker.tsx`.)
- **Why:** basis for working offline (#13) and for installing (#27).
- **Privacy:** HTML pages and data of the organization are never cached (only public files).
  Editing without network (local data, queue) is still missing and stays open in #13.

## 15 Dec 2026 (main, 35) – Storage full again (402): Appwrite now builds only `main` and `dev`
- **Bug:** Both addresses answered with 402 "This project has reached its resource limit". Several
  sessions had pushed many work branches at the same time; every Site version takes about 160 MB,
  and the free plan has 2 GB. The Function `cleanup` could not help any more: when the storage is
  full, Appwrite also blocks its API calls.
- **Also:** `main` had taken over the CSP change (32) without the fix (34) and would have crashed on
  start (502).
- **Fixed (in Appwrite, test project):** `main` was set back for a while to the last working version
  (`b76193d`); 12 old and broken Site versions were deleted by hand; the Site now builds only the
  branches `main` and `dev` automatically (setting "Branches").
- **Fixed (in the code):** this branch brings the fix (34) to `main`.

## 15 Dec 2026 (main, 34) – Fix: the dev address crashed after (32)
- **Bug:** `rooted-dev` answered with 502 ("runtime crashed"). `next.config.ts` imported the headers
  from `src/lib/security.ts`, but Appwrite Sites starts the server only with `.next` and
  `next.config.ts`, without `src/`. This did not show up locally.
- **Fixed:** The fixed headers are back directly in `next.config.ts` (`fixedHeaders`). A new test
  forbids local imports in `next.config.ts`.

## 15 Dec 2026 (branch dev, 33) – One check command for local work and CI (#56)
- **New:** `bun scripts/check.ts` runs all checks of the CI (automatic checks on GitHub), with the
  options `--fast` and `--part=core|app`. The CI (`.github/workflows/check.yml`) calls the same
  script; a test makes sure of this.
- **Why:** Local checks and CI can no longer drift apart. The first run found a bug from (32) at
  once: the project rule test still looked for the headers in `next.config.ts` and found "eval(" in
  a comment. The test was adjusted (it now checks `security.ts` and `proxy.ts`, stricter than
  before), and the comment was reworded.

## 15 Dec 2026 (branch dev, 32) – Security headers and Content Security Policy (#61)
- **New:** `app/src/proxy.ts` gives every page its own CSP (Content Security Policy: rules for what
  the browser may load) with a one-time number (nonce): scripts only from our own server and with
  the nonce (`strict-dynamic`), WebAssembly allowed, no `eval`, `connect-src 'self'`,
  `frame-ancestors 'none'`, `object-src`/`base-uri 'none'`, https required.
- **Changed:** fixed headers from `app/src/lib/security.ts`: `Referrer-Policy: no-referrer` (before
  `same-origin`), HSTS (one year), `Cross-Origin-Opener-Policy`, a wider `Permissions-Policy`.
- **Changed:** all pages are created per request (`dynamic = "force-dynamic"` in the layout), so that
  they carry the nonce. `/sign-in` used to be static.
- **Why:** protection against injected scripts, click tricks (clickjacking) and data leaks (security
  recommendation).
- Tests: 6 new (policy, nonce, headers). Checked in Chromium: no CSP errors in the console.
- **Libraries:** none new.

## 15 Dec 2026 (branch dev, 31) – Live check for `dev` fixed (#88, #91)
- **Bug 1:** The workflow "Live check" counted the Appwrite check result "neutral" as an error.
  Appwrite reports this for the Function `changes`, which only builds from `main`, on every push to
  `dev`. Now only "failure", "cancelled" and "timed_out" count.
- **Bug 2:** `scripts/tests/check-live.test.ts` used `bun:test`; the app's type check does not know
  these types (CI job "app" red). Switched to `node:test` like the other script tests.

## 15 Dec 2026 (main, 32) – Contributing files and decision notes (#59, #55)
- **New:** `CONTRIBUTING.md`, `SECURITY.md` (a private way to report security holes), issue forms
  (bug, wish) and a pull request template with a checklist; `docs/decisions/` with a template and
  six notes (Appwrite, Rust core, list of changes, Bun/TypeScript, team roles, desktop/mobile).
- **Why:** Other schools and kindergartens should be able to join in and understand the reasons
  behind the design.
- **Note for the operator:** Turn on "Private vulnerability reporting" in the GitHub settings.
- **When bringing it over to the English names:** all files translated; `docs/entscheidungen/`
  moved to `docs/decisions/` with English file names; issue forms renamed to `bug.yml` and
  `feature-request.yml`. Their visible texts stay German (issues are written in German for the
  client). They now use the existing labels `bug` and `enhancement`, because the labels `fehler` and
  `idee` do not exist in the repository.

## 15 Dec 2026 (main, 31) – Forgotten changes taken over, and the rule "pull request at the end"
- **Problem:** Several work branches (`claude/*`) were pushed but never brought to `main` with a
  pull request. So their changes were not in the project (rule "ideas first as an issue", AI review,
  roadmap, README widgets, root emblem, folding in and out without jumping).
- **Taken over (in this pull request):** `intelligent-ramanujan-c3p6w7`, `focused-euler-u7mqdg`,
  `zealous-hamilton-0v1hgt`, `zealous-mayer-uuyx0t`. Numbers that appeared twice in the CHANGELOG got
  an "a".
- **New in `CLAUDE.md`:** A change is only finished when a pull request to `main` exists; at the start
  of a session, the AI checks for branches that were left behind.
- **On purpose not touched:** `serene-carson-vsstxy` (live check, clean-up Function, security
  headers; session still running), `funny-mccarthy-ojtxfc` and `quirky-heisenberg-bh9xjq` (older
  versions of the clean-up Function, replaced by `serene-carson`), `eloquent-noether-ib0gl2`
  (renaming the project into English – waiting for a decision; merged since, see entry (29) at the
  top).

## 15 Dec 2026 (main, 31a) – Sign-in hardened (#64, first part)
- **Test project (Appwrite):** passwords are checked against a dictionary and against personal data,
  password history (5), session length 7 days, at most 5 sessions, changing the password ends all
  sessions; sign-in as anonymous, by phone, by magic URL and by email code is turned off (only
  email/password and invitations stay).
- **Why:** fewer ways to attack and better passwords, without changing the code.
- **Still open:** two-factor sign-in for admins (needs a user interface), matching settings for
  self-hosting.

## 15 Dec 2026 (branch dev, 30) – Clean-up: keep 5 deployments, `main` and `dev` always stay online
- **Task from the client:**

  > „Es soll immer die letzten 5 Deploys behalten … und trotzdem dev und main branch immer online
  > stellen, damit sie getestet werden kann.“

  English: "It should always keep the last 5 deploys … and still keep the dev and main branch
  online, so that it can be tested."
- **Changed:** `KEEP` = 5 (instead of 3). Newly protected: for each of the branches `main` and `dev`,
  the newest *finished* deployment (`PROTECTED_BRANCHES`), even if it is older than the 5 newest.
  Older states of these branches are deleted as usual. Four new tests (among them the case from
  15 Dec 2026).
- **Why:** Only `main` is activated in Appwrite; the dev state is never "active" and would have been
  deleted after five pushes to work branches – the dev address would have been empty again.

## 15 Dec 2026 (main, 30) – Tree style taken over, with root emblem and steady folding
- The tree style itself (root "Jesus" with roots drawing and Bible verse, setting "Look of the org
  chart") is described in entry (22a) of 14 Dec 2026; this entry brought it to `main`, now in
  TypeScript.
- **Taken over from the branch `claude/amazing-cannon-nyzpei` (it never reached `main`):**
  - **Folding in and out without jumping:** the card you clicked (for "fold all in/out": the root)
    stays at the same place in the picture, instead of sliding away because the width of the
    centered tree changes.
  - **Root emblem:** a round sign (cross on the hill, open grave, rising sun) above the name – pure
    vector graphics, nothing is loaded from outside. In the style "plain" with a serif name and a
    golden line, in the style "tree" with the handwriting name.
- Verse and reference are in `lib/texts.ts` (`rootVerse`, `rootVerseReference`) and can be changed
  there.
- Tests: check of the new setting in `app/tests/search-edit.test.ts`.

## 15 Dec 2026 (main, 30a) – Change log for admins (#46)
- **New:** The page `/change-log` shows the latest 100 changes (time, type, object, user ID,
  source). The link "Change log" only appears for admins (owner or permission "manage users").
- **Security:** Read access to the table `change_log` is now limited to owners and user managers
  (before: all members). The page reads with the user's session, not with the server key; the Rust
  core also checks the permission. Only a user ID is shown.
- **Note for the test project:** log rows that already exist keep their old (wider) read
  permissions; new rows get the narrower ones.
- Tests: core (read permission), app (strict reading, session instead of key).

## 15 Dec 2026 (branch dev, 29) – Keep storage free: limit deployments per Site and Function (first 3)
- **Reason:** Appwrite reported "plan limit for Storage … API access to this project is suspended".
  Every push creates a deployment (the Site is about 160 MB); storage use was at 2.8 GB for a while.
- **New:** Appwrite Function `cleanup` (Rust, `functions/cleanup`), every 60 minutes: for every Site
  **and every Function** it deletes all deployments except the 3 newest. The active deployment and
  running builds always stay. Taken over from a branch that was never merged (there: 5, Sites only).
- **Why nothing was cleaned up so far:** the Function existed in Appwrite, but its code was not on
  `main` and it had no build command – all 16 builds failed. Build command, scopes (new:
  `functions.read`/`functions.write`) and "build only from `main`" are now set in Appwrite.
- **Cleaned up once:** 6 failed deployments of the Function `cleanup` deleted.
- **Changed:** `scripts/package-function.ts` also packages Functions without the core; the CI also
  builds the new Function.
- **Libraries:** none new (the same as for `changes`).

## 15 Dec 2026 (main, 29) – Choose a new lead (#41, first part)
- **New:** The edit window has the field "Lead": choose the direct superior, or "Directly under
  Jesus". You cannot choose the position itself or anyone below it (no loop); the Rust core checks
  this again when saving.
- **Why:** an accessible alternative to dragging (keyboard, screen reader, touch). "Save" sends
  `move_position`, which already existed.
- **Not yet:** moving by dragging the card (stays open in #41).
- Tests: moving, loop protection, choice list, list of changes.

## 15 Dec 2026 (branch dev, 28) – Dev address fixed: `dev` brought up to `main`
- **Bug:** `https://rooted-dev.appwrite.network` only showed "This page is empty, activate a
  deployment". The domain rule in Appwrite points to a deployment of the branch `dev` that had been
  deleted (the plan's storage was full, deployments were removed). Since the evening of 14 Dec,
  nothing had been pushed to `dev`, so no new deployment existed that the rule could follow.
- **Also:** `dev` was 3 merges behind `main` and contained an unsolved merge conflict in the README.
  The live check (workflow, script, test) was only on `dev`, not on `main`.
- **Fixed:** merged `main` and `dev` (conflicts in README, CHANGELOG and `docs/entstehung.md`
  solved, both sides kept) and pushed to `dev` → Appwrite builds again, and the domain follows.
- **Note:** the planned Function `cleanup` (branch `claude/quirky-heisenberg-bh9xjq`, not yet on
  `main`) keeps only the active deployment and the 3 newest ones. The dev deployment is never
  "active" and would be deleted again after three pushes to other branches. Before the merge, it
  must spare deployments that a domain rule points to. (Solved in entry "branch dev, 30".)

## 15 Dec 2026 (main, 28) – Unknown user ID is not a server error
- **Fixed:** If someone calls `/create-organization` with a user ID that does not exist in the
  project (for example from the console), the Function now answers with 403 `not_an_operator`
  instead of 500. Found while testing in the test project.
- **Note:** A short 402 "storage limit of the plan" in the test project was a delayed count; old,
  inactive deployments were deleted to be safe (issue #86).

## 15 Dec 2026 (27) – Project language: English; license explained
- **Decision (client):** From now on, everything in rooted is written in English – code, comments,
  README, changelog, docs, commit messages – in plain English that everyone can understand.
  **Why:** This is what people expect from software, and it lets schools and developers outside
  German-speaking countries understand and contribute. The rule is in `CLAUDE.md` ("Sprache").
  Texts shown in the app stay multilingual (German stays available). Existing German files are
  translated step by step whenever they are touched; renaming folders, identifiers and Appwrite
  names happens in separate, planned steps (Appwrite names only with a migration script).
- **README** translated into English.
- **New README section "License":** explains that the EUPL 1.2 deliberately excludes warranty and
  liability of the developers (Articles 7 and 8), why rooted is free and public (full security
  testing is not affordable; love of open source and giving back), and invites users and
  organizations to contribute code, tests, security checks and stability reports.
- From this entry on, the changelog is written in English.

## 15 Dec 2026 (27) – Save people on positions (#40, part 2)
- **New:** "Save" now also saves the first and last name of the person on a position. New change
  type `position_person` in the Rust core (permission "edit person", checks of length and
  characters). If both names are empty, the position becomes vacant.
- The Function creates the person and the assignment, changes the name or deletes both – in the
  same transaction as structure, content and log.
- **Fixed (found while planning):** when a position is removed, its assignments now disappear too,
  and so do people who are not assigned anywhere else (before, orphaned rows were left behind).
- **Known:** a position has exactly one person; further assignments stay untouched, but cannot be edited.
- Tests: core (permissions, limits), Function (planning including clean-up), app (difference).

## 15 Dec 2026 (main, 2) – TablesDB of the test project deleted and restored
- **At the client's request:** the schema was compared with the live state of the test project
  (identical to `appwrite.config.json`), and the TablesDB `rooted` in the test project was deleted
  to create a PostgreSQL database. This fails in the free plan (Pro needed).
- **Restored:** the database and all 10 tables as in `appwrite.config.json`; the FES organization,
  departments, symbols and markers are back. Positions, people, assignments and the organization
  `musterschule` must be loaded again with `scripts/upload-test-data.ts` (a key is needed).
- Details and a pitfall (one database per project): `docs/postgresql-database.md`.

## 15 Dec 2026 (main) – PostgreSQL: state checked and corrected
- **Checked:** the raw Managed PostgreSQL of Appwrite Cloud is locked for the test project (free
  plan, all 12 variants `enabled: false`, from 10 $ per month). Nothing was booked.
- **New:** `docs/postgresql-database.md` (then `docs/datenbank-postgresql.md`) – the difference
  between TablesDB and Managed PostgreSQL, the setting `_APP_DB_ADAPTER=postgresql` for running
  rooted, and the work needed for a later switch to raw PostgreSQL.
- **Why:** the earlier note sounded as if everything already ran on PostgreSQL. But the test project
  still uses TablesDB; this is now said openly in README, CLAUDE.md, architecture and history.

## 14 Dec 2026 (26) – PostgreSQL chosen as the database engine
- **Decision (client):** Under Appwrite, PostgreSQL is used as a rule (compatibility), unless a
  reason of performance or security speaks against it. Written down in `CLAUDE.md`,
  `docs/architecture.md`, `docs/entstehung.md` and `README.md` (requirements).
- **How:** Access stays through TablesDB (row permissions, Realtime, SDK); self-hosted Appwrite runs
  with `_APP_DB_ADAPTER=postgresql`. Nothing changes in the code or the schema
  (`appwrite.config.json`), because TablesDB does not depend on the engine.
- **Why not the raw "Managed PostgreSQL":** It lacks the Appwrite layer (row permissions per team,
  Realtime, link to Auth); this is a documented reason against plain Postgres, and it would need
  our own permission code.

## 14 Dec 2026 (25) – Save the content of positions (#40, part 1)
- **New:** "Save" now also saves the title (per language), tasks, symbols and marker of a position
  on the server. New change type `position_content` in the Rust core, checked for permission,
  language code, limits of length and lines, control characters and number of symbols (new error
  code `invalid_content`).
- **Why:** Until now, everything except the structure was lost when the page was reloaded.
- The Function writes the fields in one transaction together with the log; the offline sync knows
  the new field (`Content`).
- **Not yet:** setting people on positions (#40, part 2).
- Tests: core (permissions, limits), Function (write plan), app (difference between draft and saved state).

## 14 Dec 2026 (24) – Appearance for the whole organization (#43)
- **New:** "Save for everyone" in the settings (only with the permission "Edit appearance").
  Fonts, colors and offered languages are then stored in `appearance.theme_json` and apply on every
  device that has no settings of its own (the device storage comes first, as an offline copy).
- **Security in three layers:** permission from the team role (Rust core, on the server), contrast
  check (Rust core; too little contrast is rejected) and Appwrite row permissions – writing uses the
  user's session, not the server key. Values that are read are checked strictly.
- **Not yet:** the logo stays on the device (it does not fit into the column; file storage follows,
  #42).
- Tests: round trip of the saved text, permission question in the core.

## 14 Dec 2026 (25a) – Status badges from GitHub, live widgets prepared
- **New:** the top of the README shows the status badges "Check" and "README pictures" (from GitHub
  itself; they update by themselves on every run, no third-party service).
- **Prepared, but commented out:** shields.io (last commit, commits per month, release, issues,
  stars) and star-history.com (history of stars). **Why off:** the repository is private; these
  services cannot read it and would only show error pictures. Turn them on as soon as it is public
  (note at the top of the README). Note about outside services added to the privacy section.

## 14 Dec 2026 (24a) – Interactive pictures ("widgets") in the README
- **New:** section "At a glance" in the README with four pictures: **test status** (tests per part),
  **test share of the code**, **commit heatmap** (53 weeks, from the Git history) and **roadmap and
  releases** (progress from `docs/roadmap.md`, versions from `docs/releases/`). Plus a **Mermaid
  diagram** of the building blocks (GitHub draws it itself) and sections that can be **folded in**
  for the security tests and the library lists.
- **How:** `scripts/readme-widgets.ts` (then `scripts/readme_widgets.ts`) creates SVG files in
  `docs/widgets/`. The movement (growing bars, heatmap fading in) is CSS inside the SVG and is
  turned off by the system setting "reduce motion". Every picture has a title and a description
  for screen readers; the colors reach the contrast of WCAG AA.
- **Why made by ourselves:** GitHub runs no JavaScript in the README, and ready-made services (for
  example shields.io, heatmap services) would load things from other servers – CLAUDE.md forbids
  that. Also, every organization that takes over rooted sees its own numbers.
- **On purpose not "test coverage":** real line coverage needs an extra tool (`cargo-llvm-cov`) –
  that waits for approval. So the widget is called "test share" and says so openly.
- **Keeping it current:** `.github/workflows/widgets.yml` runs every day, but never writes to `main`;
  it creates the branch `automation/widgets` and a pull request.
- Fixed along the way: in the library list, one table row was outside the table.
- Tests: `scripts/tests/readme-widgets.test.ts` (3 new).

## 14 Dec 2026 (branch dev, 2) – Two live addresses: dev and main
- **New:** `rooted-dev.appwrite.network` shows the latest state of the branch `dev`,
  `rooted.appwrite.network` shows only `main` (Appwrite domain rules, each bound to one branch – a
  domain can follow only one branch, so `dev` is a fixed branch). The live check runs for both
  (workflow on push to `dev` and `main`; script with the address). Why: try changes in practice on
  the dev state first, before they reach `main`.

## 14 Dec 2026 (branch dev, 1) – Automatic deploy checked, live check after every update
- **Checked:** the newest deployment of `main` is active in Appwrite, and the Site's domain follows
  it. Deployments of development branches stay previews (`activate: false`) – this is how Appwrite
  works, and it is wanted: what is live is what lands on `main` after the checks. The client
  confirmed on 14 Dec 2026 that it stays this way (issue #78).
- **New:** `scripts/check-live.ts` calls the start page, the sign-in page and `/status` of the Site
  after an update and checks that the environment is "test". With a small test
  (`scripts/tests/check-live.test.ts`). Why: after every update it should be confirmed in practice
  that the site really works.
- **New:** the workflow "Live check" (`.github/workflows/check-live.yml`) automatically checks the
  site through its URL on every push to `main` (after the tests and security checks, which run
  before); if it fails, an issue is created.
- **Rule:** `CLAUDE.md` says that the live check runs after every update and that an issue is
  created when something is wrong.

## 14 Dec 2026 (23) – Create an organization (#15)
- **New:** `POST /create-organization` in the Function `changes`
  (`functions/changes/src/organization.rs`). Only users with the Appwrite label `operator` (set by
  the operator in the console) can use it to create an organization: team (ID = organization ID),
  the creator as `owner`, rows in `organizations` and `appearance` with the row permissions from the
  core. If one step fails, everything is removed again. Answers: 401 not signed in, 403
  `not_an_operator`, 400 invalid, 409 `id_taken`. 3 new tests.
- **Why not a separate Function:** the Appwrite plan of the test project allows only two Functions
  (the second one is the placeholder Function `cleanup`). The logic is kept separate and can be
  split off later. The price: the Function `changes` needs the extra scopes `users.read` and
  `teams.write` for this; the code checks the label or team role.
- **Release texts** are in `docs/releases/` (this session cannot create GitHub releases).

## 14 Dec 2026 (22) – Save the structure through the Function (#10, part 2) and Git deployment
- **New:** Signed-in users with the permission see a "Save" button in edit mode. The app compares
  the draft with the last saved state (`lib/save.ts`) and sends the changes (create, move, assign
  department, remove) through a server action (`app/save.ts`) to the Appwrite Function `changes`.
  The Function checks permissions and tree rules with the Rust core; the app shows rejected changes
  as translated text. The server sets the organization – never the value from the browser.
- **New:** Signed-in users always see fresh data (no 20-second cache).
- **Function in the test project:** It is connected to `main` through Git. Because Appwrite builds
  only one folder, but the core is next to it, its build command (see README) puts together a
  self-contained `Cargo.toml` while building; the package must be called `handler` for the Rust
  runtime.
- **Not saved yet:** titles, tasks, symbols, people (the Function only knows the structure).
- Tests: `app/tests/save.test.ts` (3 new).

## 14 Dec 2026 (22a) – Tree style: Jesus as the root, with roots and a Bible verse
- **New:** The org chart can look like a real tree: the root "Jesus" is written in flowing
  handwriting (a system font, nothing is loaded from outside), below it a drawing of roots and the
  verse Revelation 22:16 (Luther 1912 and KJV – both in the public domain). The lines to leaders
  are brown branches, and two small leaves sit on every connection.
- **New:** the setting "Look of the org chart" (settings, top right): *Like a tree* (default) or
  *Plain* (as before: lines, the root as a dark capsule, no verse). Saved on the device like the
  other settings; invalid values fall back to the default.
- **Why:** the name "rooted" should become visible; the tree style is only looks (CSS/SVG) and
  changes no data and no permissions.
- Verse and reference are in `lib/texts.ts` (`rootVerse`, `rootVerseReference`) and can be changed
  there.
- Tests: check of the new setting in `app/tests/search-edit.test.ts`.

## 14 Dec 2026 (22b) – AI review and approval check on GitHub
- **New:** `.github/workflows/review.yml` – on every pull request (not drafts, not forks) Claude
  comments on the pull request, checked against `CLAUDE.md` and Appwrite details (permissions,
  scopes, test/live, maintenance). It changes no code. Why: the review should also run when the
  Appwrite credit is used up. It needs the GitHub secret `ANTHROPIC_API_KEY`; without the secret it
  is skipped.
- **New:** the job `dependencies` (`bun audit --audit-level=high`) and the summary check
  **`approval`** in `check.yml` (then `pruefen.yml`). `approval` only passes if all checks pass; it
  is set in GitHub as the required check for `main` (branch protection, by hand, see README). Why:
  Appwrite publishes every push to `main`; the lock must sit before that.
- **New:** `scripts/tests/workflows.test.ts` (2 tests): `approval` covers every check job; the review
  has a fixed version, no key in plain text, and only runs for our own pull requests.
- **Privacy:** during the review, the code of the pull requests goes to the Anthropic API (USA);
  noted in the README.
- **Changed:** a new push stops older check runs of the same branch (`concurrency`).

## 14 Dec 2026 (21) – Sign-in with email and password (#10, first part)
- **New:** Page `/sign-in` and a "Sign in"/"Sign out" button at the top right. Sign-in runs through
  Appwrite (`/account/sessions/email`, without an extra library). The session secret is kept only
  in an `httpOnly` cookie (`rooted_session`, `SameSite=Lax`, `Secure` with https), never in
  browser code.
- **New:** The edit button now appears only with the permission for `create_position`. The server
  reads the roles on every call from the **confirmed** team membership of the organization; the rule
  itself comes from the Rust core (WebAssembly). An invitation alone gives no permissions.
- **New:** Signing out deletes the local data on the device (settings, IndexedDB).
- **Data protection:** the error message for a failed sign-in does not tell apart "account unknown"
  and "wrong password".
- **Still open in #10:** saving the edits (set up the Function `changes`) and saving the appearance
  for the whole organization. Auth policies (password length, session duration) are a setting in
  the Appwrite console of the test project.
- Tests: `app/tests/session.test.ts` (4 new).

## 14 Dec 2026 (20) – Merged: target schema (#11) + TypeScript/Bun
- **Merged:** the pull request for the target schema (entry 17) and the switch to TypeScript and
  Bun (entries 18 and 19) are now combined in one state.
- **Changed:** the migration is now called `appwrite/migrations/002-target-schema.ts`, its tests
  `scripts/tests/migration-002.test.ts` – both in TypeScript, run with `bun`. The type check
  (`bun run typecheck`) also covers `appwrite/migrations/`. Why: the rule "everything in
  TypeScript, only Bun".
- **Types adjusted:** `languages` (organization) and `symbols` (position) are now lists
  (`string[]`) instead of JSON text in `app/src/lib/types.ts`.
- **New check rule:** `scripts/tests/repo-security.test.ts` reports every JavaScript file (except
  `core-wasm/core.js`, generated by wasm-bindgen), so that it stays "TypeScript only".
- Content and behavior of the migration are unchanged; all 7 migration tests run with Bun.

## 14 Dec 2026 (19) – Only Bun, no Node.js
- **Changed:** everything runs only with Bun. The commands in `app/package.json` start Next.js and
  TypeScript with `bun --bun`, so that an installed Node.js is never used; `engines` names only Bun.
  All hints at Node.js as an alternative were removed from the README, scripts and comments. Why:
  the client's wish – one runtime, locally and in Appwrite.
- Checked without a reachable Node.js: type check, app tests, script tests, test data and building
  the app.
- Stays: `node:` standard modules and `@types/node` – these are parts of Bun or their type
  description, not Node.js.

## 14 Dec 2026 (18) – Switch to TypeScript
- **Changed:** the app (`app/`) and all helper scripts (`scripts/`) are now written in
  **TypeScript** instead of JavaScript (`.ts`/`.tsx` instead of `.js`/`.mjs`). Why: the client's
  decision. TypeScript finds careless mistakes (wrong field names, forgotten empty values, wrong
  calls) while writing – especially at the border between the app and the Rust core. When running,
  it is still the same JavaScript; data from outside is checked in the code and in the core as
  before.
- **New:** `app/src/lib/types.ts` describes the table rows (as in `appwrite.config.json`), tree
  nodes and filters in one place. The core now comes with its type description
  (`core-wasm/core.d.ts`, generated by wasm-bindgen); the core itself stayed byte-identical.
- **New:** `bun run typecheck` (in the folder `app`) checks the app, app tests and scripts; the
  automatic check on GitHub does this on every push. Strict settings (`strict`,
  `noUncheckedIndexedAccess` in the app); a bit looser in tests and scripts, because there
  `assert` checks every value anyway.
- **Scripts** run directly with Bun (`bun scripts/create-test-data.ts`) or with Node.js from 22.18 –
  without a translation step. The automatic check now uses Bun for this. The generated test data is
  unchanged except for the file name in the note text.
- **Libraries (approved on 14 Dec 2026, for development only):** `typescript` 6.0.3 (Apache-2.0),
  `@types/react` 19.2.18, `@types/react-dom` 19.2.7, `@types/node` 22.20.7 (each MIT); indirectly
  `csstype` 3.2.4 and `undici-types` 6.21.0 (MIT). The package check rule knows them.
- **Check rule extended:** the search for dangerous constructs (`eval`, `innerHTML` …) in
  `scripts/tests/repo-security.test.ts` now covers `.ts`/`.tsx` – otherwise the app would no longer
  have been checked after the switch.
- `.gitignore`: files created by TypeScript/Next.js (`*.tsbuildinfo`, `next-env.d.ts`).
- **Written down:** the planned website (Astro) will also be written in TypeScript (see
  `docs/entstehung.md` and CLAUDE.md).

## 14 Dec 2026 (17) – Target schema in the test project (issue #11)
- **New: `appwrite/migrations/002-target-schema.ts`** (first written in JavaScript; only `fetch`, no
  library) in two steps: `--step=expand` creates list columns (`organizations.languages`,
  `positions.symbols`, `shares.departments`, `shares.languages`), adds `device` and `result` to the
  log, creates **one Appwrite team per organization with the same ID**, copies the data from the old
  JSON columns and sets the row permissions from the Rust core. `--step=contract` then deletes the
  old JSON columns and the empty roles table – only when all data has been copied. Why: until then
  the rows had no permissions at all, and permissions should only work through teams.
  Safeguards as for the test data upload (only `ROOTED_ENVIRONMENT=test`, dry run, confirm the
  project ID, only made-up organizations in the target project). 7 tests with a fake Appwrite.
- **Applied in the test project:** step "expand" (teams `musterschule` and `fes`, permissions on all
  rows, languages and symbols copied). Because there was no API key in this session, this was done
  through the Appwrite MCP with the same steps instead of through the script; a later run of the
  script with a test key should report "Nothing to do". "contract" was also applied after the merge
  and the rollout of the app: the old JSON columns and the empty roles table are deleted.
- **App, test data, schema:** now read and write `languages` and `symbols` as lists;
  `appwrite.config.json` without the roles table, with the new columns. The Function writes
  `result: "accepted"` in the log.
- **Test data upload:** `ROOTED_TEAM_ID` is no longer needed – the team has the same name as the
  organization.
- **`.claude/settings.json`:** Appwrite MCP calls without asking (the client's wish; there is only
  a test project). The README advises removing this permission when there is a live database.

## 14 Dec 2026 (16) – Rust core in the browser (WebAssembly, issue #12)
- **New: `core-wasm/`** makes the Rust core usable for the app as WebAssembly: check changes in
  advance (`apply`), permissions for buttons (`can`) and contrast check (`check_colors`). Why: the
  app should apply the same rules as the server, at once and also without internet.
- **New in the app:** `lib/core.ts` loads the core from our own server when needed (about 250 KB).
  First use: in the **settings**, a message appears when text or accent colors are hard to read
  (WCAG AA). The message has fixed colors that are always readable.
- **New: `scripts/build-core-wasm.ts`** builds the core with Rust 1.83 and `wasm-bindgen-cli`
  0.2.130. The result is checked in, because Appwrite Sites has no Rust; the automatic check builds
  it again and fails if it no longer matches the core. Local folder paths are replaced while
  building (the same result on every computer, no paths in the published file).
- **Library (approved on 14 Dec 2026):** `wasm-bindgen` 0.2.130 (MIT or Apache-2.0); plus the build
  tool `wasm-bindgen-cli` of the same version.
- Release builds are now optimized for size (`opt-level = "s"`, LTO).
- **Tests:** 5 Rust tests for the wrapper, 6 app tests (the same rules in JavaScript; all color
  templates pass), 3 tests for the build script.

## 14 Dec 2026 (15) – Function `changes` in Rust (issue #9)
- **New: `functions/changes/`** (then `funktionen/aenderungen/`) – the one way to write the
  structure on the server. The Function identifies the caller, reads their team roles in the
  organization, checks every change with **the same Rust core** as the browser and saves all changed
  positions together with the log in **one** Appwrite transaction (all or nothing). Changes to the
  same organization at the same time are detected as a conflict and checked again – so no cycles
  are created. Why: without a check on the server, anyone with write permission could get around
  the tree rules.
- **New in the core: `RequestError`** (`not_signed_in`, `not_a_member`, `invalid_request`,
  `request_too_large`, `unknown_organization`, `server_error`) with texts in German and English.
- **New: `scripts/package-function.ts`** packages the Function with a copy of the core, because
  Appwrite only builds the Function folder. The automatic check builds the package with
  **Rust 1.83**.
- **Libraries (approved on 14 Dec 2026):** `openruntimes-types-for-rust` 1.0.3 (MIT; that is the
  package name, in the code it is `openruntimes` – a package with the same name `openruntimes` was
  withdrawn and is **not** used), `appwrite` 0.20.0 (BSD-3) and `tokio` 1.53.3 (MIT, comes with the
  SDK anyway). Why these older versions: Appwrite only offers Rust 1.83; newer appwrite and tokio
  versions need Rust 1.88 and 1.85. Plus `rust-version = "1.83"` in the packages and
  `.cargo/config.toml`, so that `cargo update` only picks matching versions.
- The check rule for libraries (`scripts/tests/repo-security.test.ts`) knows the three new
  libraries; our own packages with a path do not count as outside libraries.
- `appwrite.config.json`: entry `functions` with runtime, scopes (`rows.read`, `rows.write`,
  `teams.read`) and permission to run it for signed-in users.
- **Still open:** setting it up in the test project and saving from the app (follows with #11 and
  #10).

## 14 Dec 2026 (15a) – Roadmap extended: quality, security, local-first, desktop and mobile
- **New on GitHub:** 46 issues (#26–#71), milestones "6 – Desktop und Mobil", "7 – Betrieb und
  Pflege", "Q – Qualität und Sicherheit (laufend)", "Später (nach Version 1)" and the labels
  `qualität`, `sicherheit`, `datenschutz`, `offline`, `desktop/mobil`, `betrieb` (the names on
  GitHub are German; English meaning in `docs/roadmap.md`).
- **Content:** tests (test strategy, end-to-end incl. offline/conflict, coverage, accessibility,
  contract tests core native/WASM/Function), clean code (linting, type check, one check command,
  Dependabot with 14 days waiting time), documentation (ADR, handbook, CONTRIBUTING/SECURITY),
  security by design (threat model, CSP, CodeQL, two-factor sign-in, protecting local data, SBOM),
  local-first (storage interface, visible sync, photos offline), missing features for version 1
  and operation (guide, backups, releases, performance).
- **Desktop and mobile:** recommendation "first an installable web app, then Tauri 2" as the
  decision issue #26 – **not approved yet**, no library added.
- `docs/roadmap.md` extended with the sections C–F, Q and "Later"; the library list in the
  implementation plan extended with the proposed tools. Why: the client asked for best practices
  and desktop/mobile support for real offline work.

## 14 Dec 2026 (14) – Calmer search bar with a glass look
- **Changed:** the search bar no longer has a colorful, turning rainbow border. Instead: milky,
  see-through glass with blur behind it, a fine light edge, a soft shadow. In focus only a gentle
  shimmer and a delicate outline in the organization's accent color. Why: the client's wish – less
  intrusive, one color, calm and high quality.
- No animation at rest any more (saves computing power, calmer for the eyes).

## 14 Dec 2026 (13) – Upload test data to the test project (issue #8)
- **New: `scripts/upload-test-data.ts`** uploads the made-up FES sample data to the Appwrite test project with upsert – without a library, only `fetch`. The default is a **dry run** that only shows what would be written; it writes only with `--write`.
- **Safeguards:** it stops if `ROOTED_ENVIRONMENT` is not explicitly `test`, if the project ID was not also confirmed with `--project=<ID>`, if the target project holds other organizations than the made-up ones (added after code review: the switch alone does not bind the target), if the address does not use https (except localhost), if IDs are invalid, if rows belong to another organization, or if there is an "@" (email address) in the data. The key is never printed.
- **Row permissions from the core:** the example program `row_permissions` writes `scripts/row-permissions.json`; the script only fills in the team ID. The automatic check creates the file again and fails if it does not match the core. Why: no second list of permissions in JavaScript.
- README "Installation" extended with the steps; `ROOTED_TEAM_ID` added to `.env.example`.

## 14 Dec 2026 (12) – Error codes of the core translated in the app (issue #7)
- **New: `core::codes`** and the example program `error_codes` print all codes of the core (tree, permissions, sync, contrast, share links), all permissions and color roles as JSON → `app/src/lib/error-codes.json`. A compiler guard makes sure that new kinds of errors are added to the list.
- **New in the app: `lib/error-texts.ts`** with `errorText(message, language)` in German and English, falling back to German; `rejected` is unpacked, permissions and colors are named in an understandable way.
- **Check:** an app test requires a text for every code in every language; the automatic check creates the code list again and fails if it does not match the core. Why: rejections should be understandable in the user's language, and no code may be forgotten.

## 14 Dec 2026 (11) – Offline sync in the core: hybrid logical clock and conflict rules (issue #6)
- **New: `core::sync`** – every change in a device's outbox gets a timestamp from a hybrid logical clock (time + counter + device; it also goes up when the device clock goes back). `merge` sorts all changes and applies them through the one way to write. Conflict rules from the implementation plan 4.2: different fields → both stay; the same field → the later one wins (`outdated`); deleting wins (`deleted`); cycle and synced mode → `rejected`. Changes sent twice (same timestamp, content and context) count once; different changes with the same timestamp – for example from two browser tabs with the same device ID – are both kept (note from the code review). Why: the basis for offline work – all devices always reach the same result.
- **Security:** timestamps more than 5 minutes ahead of the server clock are rejected (`time_in_future`); otherwise a device with a wrong or manipulated clock could win every conflict.
- **Tests:** single cases per rule and a random test over 1500 runs with three devices: the same changes in any order give the same tree, and the tree always stays valid.

## 14 Dec 2026 (10) – Filter for public share links in the core (issue #5)
- **New: `core::share`** builds the public view of a link as a **new, small** data structure: only shared departments, fields and languages; names and photos only with the person's consent (`public_allowed`); inactive people never; email and person IDs not at all. Locked and expired links return nothing. Hidden positions are skipped; the people below them hang on the next visible leader. Why: to define and check the data protection principle "hidden data never leaves the server" in one place.
- **Tests:** single cases plus a random test over 3000 random organizations and link settings. The random test found a bug (with faulty data containing a cycle, a position could appear as its own leader) – fixed.

## 14 Dec 2026 (9) – Contrast check extended (note from the code review)
- **Fixed:** the check missed the white text on accent buttons. Now also checked: white on accent
  at least 4.5 : 1. Why: a light accent used to pass, although the button text was hard to read.
- **Changed:** color template "Evening" in the app: accent `#7b55ec` instead of `#a78bfa` (white
  button text was only 2.7 : 1 before, now 4.8 : 1; still above 3 : 1 against the dark background).

## 14 Dec 2026 (9a) – Way of working: ideas first as a GitHub issue
- **New in `CLAUDE.md`:** every feature wish, every idea and every bug is first created as a GitHub
  issue with a fixed structure (why, what exactly, done when, depends on, notes). Before every
  work step, all open issues are checked and an order is proposed with reasons (security/bugs →
  dependencies → benefit/effort → bundling → roadmap phase); work starts only after approval.
  Why: ideas do not get lost, the order is easy to follow, and other organizations can see what is
  planned.

## 14 Dec 2026 (8) – Contrast check in the core (issue #4)
- **New: `core::appearance`** checks the colors of an appearance against WCAG AA: text on background at least 4.5 : 1, accent on background at least 3 : 1. Invalid color values are reported instead of being replaced silently. Results as codes (`contrast_too_low`, `invalid_color`) for translation. Why: accessibility – organizations should not be able to set unreadable colors.
- The four color templates of the app pass the check (test).

## 14 Dec 2026 (8) – Fixes from Appwrite's code review (PR 2)
- **Fixed (data protection): names only with consent.** Outside the test environment, the server
  now sends first and last names only if "Public display allowed" is set for the person; otherwise
  the card stays without a name. Before, a live configuration would have shown all names in public
  (note from Appwrite's automatic code review, implementation plan section 8).
- **Fixed:** profile pictures got no skin tone for some IDs (negative index).
- **Fixed:** the FES test data now also gives symbols and markers the prefix `fes_`, so they can be
  imported next to other sample data. Note: FES data already imported into Appwrite still has the
  old IDs and would have to be imported again.

## 14 Dec 2026 (7) – All development branches merged
- **Merged:** the move to Appwrite features (Rust core, `appwrite.config.json`, automatic check),
  the first application with automatic deploy, the redesign of the workspace with FES sample data,
  and the switch to Bun. Why: four parallel states should become one shared, working state on
  `main`.
- **Adjusted:** `appwrite.config.json` now describes exactly the tables that really exist in the
  test project and that the app reads (among them the language JSON column, `symbols`, `markers`,
  `tasks_i18n`); the roles table is marked as outdated. The Rust core knows the same tables (a test
  makes sure of this). Why: a `push` of the schema must not delete data or break the running app.
  The move to the target schema follows as a separate step.
- **Removed:** `appwrite/migrations/002_symbole_aufgaben.json` – its content is now in
  `appwrite.config.json`.
- **New:** the automatic check (GitHub Actions) also tests and builds the app (`app/`, with Bun
  1.4.4 and `bun install --frozen-lockfile` as in Appwrite) and checks that the FES sample data can
  be recreated exactly.

## 14 Dec 2026 (6b) – Automatic deploy fixed, application runs with Bun
- **Fixed: new versions no longer went live automatically.** Cause: the Appwrite Site builds the
  branch `main` from the app folder (then `anwendung/`). But this folder had never been merged into
  `main` (only on development branches). So no deployment was created on `main` at all; branches
  without the folder failed with "No files found … root directory".
  Solution: application, redesign and the switch to Bun were merged into one state that goes to
  `main`.
- **Changed: the application uses Bun.** `bun.lock` in the app folder replaces `package-lock.json`
  (taken over by Bun, all 54 packages with identical versions and checksums). Tests with
  `bun test`, build with `bun --bun run build`. Why: the same runtime locally and in Appwrite.
- **Changed in Appwrite (Site "rooted"):** install command `bun install --frozen-lockfile`, build
  command `bun --bun run build` (before `npm install` / `npm run build`, although Bun was already
  set). Site statistics turned off – they were on, against the documentation.
- **Project check:** now requires `bun.lock` and forbids an extra `package-lock.json`.

## 14 Dec 2026 (6) – Switch to Bun
- **Changed:** the JavaScript runtime is now **Bun** instead of Node.js – matching the setting in
  Appwrite. Why: Bun is faster; the same runtime runs locally and on the server.
- Commands in the README and script comments adjusted: `bun scripts/create-test-data.ts`,
  `bun test scripts/tests/`. Nothing had to change in the code itself; checked with Bun 1.4.4
  (test data byte-identical, 17 of 17 tests passed). Node.js still works.
- Implementation plan and `docs/entstehung.md`: Bun as the runtime, later packages through
  `bun install` with the lock file `bun.lock`.

## 14 Dec 2026 (5) – Automatic deploy to Appwrite fixed
- **Fixed: new versions were no longer published automatically.** Cause: the Appwrite Site was
  switched (as planned) to the production branch `main`, but the application in the app folder
  (then `anwendung/`) was only on the development branch `claude/happy-mayer-cg95ei` and had never
  been merged into `main`. So Appwrite found nothing to build on `main`.
  Solution: the application is merged into `main` with this state; after that, every push to
  `main` starts a deployment again.
- **Remember:** pushes to other branches only create preview deployments in Appwrite, which do not
  go live. Only what lands on `main` goes live.

## 14 Dec 2026 (4) – Move to Appwrite features, a basic framework for further development
Why: the whole code was checked for things we built ourselves although Appwrite already offers
them. Result and reasons: `docs/architecture.md`.
- **Permissions = Appwrite team roles** instead of our own roles table. Appwrite handles inviting,
  giving roles and removing. New in the core: `Role::from_team_roles`, `Permission::team_role`,
  `owner` = all permissions, `dept_<id>` = limit to a department.
- **New: `core::change`** – one single way for all structure changes (online and offline): first
  permissions, then tree rules, then the change. When assigning to a department, the permission for
  the old *and* the new department is checked. Unknown fields in the JSON are rejected.
- **New: `core::access`** – decides in one place which Appwrite row and file permissions each row
  or file gets. Reading directly from Appwrite (so SSR and Realtime work without our own
  interface); the app writes appearance and photos directly, and Appwrite checks.
- **Errors as codes**: rejections come back as a JSON code (`{"code":"cycle","value":"gf"}`), so
  that the user interface can translate them into any language. German error texts now name
  permissions in an understandable way ("Fotos bearbeiten" instead of "FotosBearbeiten").
- **Schema replaced:** `appwrite/migrations/001_grundschema.json` (own format, no tool)
  → `appwrite.config.json` in the official format of the Appwrite CLI, including storage buckets
  (photos; logo/fonts) with size limit, allowed file types, virus scan, encryption.
  The roles table is removed; `organizations`/`appearance` use the team ID as row ID; lists as real
  list columns instead of JSON text; colors as single columns; the log now also has device and
  result (accepted/rejected).
- **Tests:** 87 Rust tests (before 57), among them a random check of the change path, hostile team
  roles, hostile team IDs in permissions, comparison core ↔ Appwrite configuration; completeness
  check of the permission and action lists. Schema tests moved to the new format.
- **New: automatic check** on every push (`.github/workflows/pruefen.yml`): tests, clippy,
  formatting, test data up to date, project rules.
- **Documentation:** new `docs/architecture.md` (overview of Appwrite features, building blocks,
  recipes for extending) and `docs/roadmap.md`; implementation plan at version 3, README,
  `entstehung.md`.
- **Note:** the Appwrite account now has a project "rooted". It was not touched, because its ID
  does not end in `-test` (separation of test and live). See roadmap.

## 14 Dec 2026 (5) – Redesign of the workspace, symbols, markers, FES sample data
- **New: complete redesign.** Only the workspace is left (canvas, Figma style, also by touch); no
  header any more. Everything else floats above it in a glass look: search at the top center,
  settings at the top right, "Edit" at the bottom left (only with permission), the legend, which can
  be hidden, at the bottom right. Why: a calm, modern, intuitive user interface.
- **New: search with a glowing edge** (names, positions, departments, tasks, symbols, markers,
  umlauts do not matter) and filters (department, marker, symbol, filled/vacant). Matches are
  highlighted, the rest fades back, hidden leaders unfold, Enter flies to the match.
  Keys: `/` or Ctrl+K, Esc.
- **New: settings** (fonts, colors/templates, logo, offered languages). For now they apply only on
  this device (localStorage, strictly checked); saving for everyone follows with sign-in.
- **Changed: language automatically** from the browser setting (no switch, no cookie any more).
  The server sends only the raw data fields that are shown (data minimization, `reduce()`); the tree
  is built in the browser – switching and editing are instant.
- **New: editing as a draft** in the browser (add a position, name, position, department, tasks,
  marker, symbols, delete). It is NOT saved yet: that comes with sign-in, the permission check on
  the server and the Rust Functions. The button appears only if `ROOTED_EDIT_PREVIEW=yes` is set in
  the test environment.
- **New: symbols and markers** freely definable per organization (tables `symbols`, `markers`,
  migration 002), alternative text on hover, tasks per position.
- **New: generated profile pictures** (colorful SVG faces from the person ID, without using AI
  tokens). Unsplash on purpose not used (rule "nothing from outside servers", image rights/data
  protection).
- **New: FES sample data** (made up: 75 positions, 71 people, 8 departments) with the generator
  `scripts/create-test-data-fes.ts`; in the test database under the organization `fes`.
- **Tests:** project check 26, application 45; the schema test checks later migrations only for
  their new tables; the constant `SPEICHER_SCHLUESSEL` was renamed to `SPEICHER_NAME` (the word
  "Schluessel" = key matched the secret pattern).

## 14 Dec 2026 (4) – First application (Next.js, read only) and automatic deploy to Appwrite
- **New: `app/`** (then `anwendung/`; Next.js 16, SSR). Shows the org chart as an upside-down tree
  with Jesus as the root, department colors, group frames when there are many staff, a language
  switch and a test notice. Data comes from Appwrite through REST; without an explicit live
  confirmation (`ROOTED_LIVE_CONFIRMED=yes`), the test environment always applies. Why: fast loading
  (SSR) and a first visible version.
- **New: libraries** `next`, `react`, `react-dom` (exact versions, lock file; indirect packages
  younger than 14 days pinned to older versions through `overrides`).
- **New: tests** (24 in the application) and an extended project check (21): npm libraries only
  approved ones with exact versions, lock file, no dangerous constructs, security headers.
- **Fixed: deployment failed** ("package.json not found"). Cause: the Appwrite Site was set to
  framework "other"/static, root folder `./` and branch `main`; but the app is in a subfolder (then
  `anwendung/`). Now: framework Next.js, adapter SSR, root folder set to the app folder, read-only
  scopes (`databases/tables/rows.read`), site analytics turned off (no statistics services).
- **Automatic deploy:** every push to the production branch starts a deployment. For now this is
  `claude/happy-mayer-cg95ei`; after merging into `main`, switch the Site to `main`.

## 14 Dec 2026 (3) – Building starts: Rust core, schema, test data, tests
- **New: Rust core** (`core/`, then `kern/`; phase 1 of the plan). Holds the upside-down tree with
  the fixed root "Jesus" (insert, move, remove with the ones below moving up, protection against
  cycles) and the permission check (roles, manual/synced mode, department limits, interface).
  Why: these rules must apply in exactly the same way in the browser (offline) and on the server.
- **New: database schema** `appwrite/migrations/001_grundschema.json` (9 tables). Users have no
  write permissions on tables; only checked Rust Functions write.
- **New: test data** `scripts/create-test-data.ts` → the made-up "Evangelische Musterschule
  Beispielstadt" (4 departments, 45 positions, 44 people, 1 vacant position, leadership across
  department borders).
- **New: tests** (57 Rust tests, 17 Node tests): full permission check, hostile input, overload,
  random checks, schema, test data and project checks. Counter-checked with bugs built in on
  purpose: 8 of 9 bugs made tests fail; the ninth (cycle check removed) caused an endless loop, so
  the test hangs – which is also noticed at once.
- **Hardened:** IDs may only consist of letters, digits, `.`, `-`, `_` (max. 36 characters, as in
  Appwrite). "Jesus" is blocked in any spelling. The cycle check is now linear instead of quadratic
  (otherwise overload with huge inputs would be possible).
- **Libraries:** `serde` 1.0.228 and `serde_json` 1.0.154 (on purpose not the newest ones, which
  are younger than 14 days); `memchr` pinned to 2.8.3 in the lock file, for the same reason.
- README extended with "Develop and test" and the list of libraries.
- **Open:** the Appwrite MCP cannot create projects. The test project `rooted-test` must be created
  once in the Appwrite console; after that the schema is applied.

## 14 Dec 2026 (2)
- **Name chosen:** the application is called **rooted** (the client's wish).
- **Technology approved:** Astro, Next.js, Appwrite and Rust written into `CLAUDE.md` as a
  project-specific exception, with reasons, so that later work steps follow it.
- **Plan version 2** (`docs/implementation-plan.md`), updated after the client's answers:
  - HR connection kept open through the standard **SCIM 2.0** plus CSV import and a conversion
    script, so that practically any software (e.g. Atlantis) can be connected.
  - **Departments** as groups in the tree; Jesus is always the root.
  - **Permissions** per role, new accounts only "Read"; photos can be edited by permission also in
    synced mode.
  - **Public sharing** with a choice of the visible content.
  - **Appearance (corporate design)**: fonts, colors, logo per organization.
  - **Several languages** for user interface and content, by user language.
- `docs/entstehung.md`, README and `.env.example` updated to match.

## 14 Dec 2026
- **New:** implementation plan (`docs/implementation-plan.md`) and history document
  (`docs/entstehung.md`) created – the basis for agreeing on things before code is written.
- **New:** design template of the person card stored as `docs/templates/personenkarte.png`, so
  that the display can be built after it later.
- **New:** README skeleton, `.gitignore` and `.env.example`, because the project rules require them
  from the start (shareability, no credentials in the repository).
