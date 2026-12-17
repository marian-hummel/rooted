# Changelog

What changed and why, newest first: one short entry per change (what, why, issue). Details are in
the pull request and the Git history (`git log`); prompts and decisions are in
[`docs/entstehung.md`](docs/entstehung.md).

## 16 Dec 2026
- **Bucket uploads restricted (#171):** signed-in users can no longer upload files; migration
  `appwrite/migrations/004-bucket-permissions.ts` updates existing projects. Why: the app has no
  upload feature yet.
- **Version rules and release fix:** `docs/workflow.md` now explains version numbers, and the release
  workflow can close a milestone after creating its release.
- **Tidied up after the English rename (#126):** `docs/renaming-plan.md` removed (the renaming is
  done); the final table and column names and the environment variables with the switch-over guide
  are now in [`docs/contract-mapping.md`](docs/contract-mapping.md). This changelog and
  `docs/entstehung.md` shortened. Why: one place per topic, less to read.
- **Test project: old German names removed (contract step of migration 003, #163):** the 10 German
  tables, old Site variables and the Functions `aenderungen`/`aufraeumen` are gone. Why: one name
  for each thing. Other installations still run `appwrite/migrations/003-english-names.ts`.
- **Bun without npm in the GitHub checks (#136):** workflows install Bun with `oven-sh/setup-bun`
  (pinned commit, Bun 1.4.4) instead of `npm install --global bun`. Why: Bun only, no npm tool.
- **Checks no longer run twice:** `check.yml` runs on pull requests and on pushes to `main`/`dev`
  only. Why: saves run time, same result.
- **Kanban and releases (PR #135):** stages as labels (`status: …`, `priority: urgent`, …),
  `kanban.yml` moves issues and pull requests, `release.yml` makes release `vX.Y.0` when a version
  milestone is done; how it works: [`docs/workflow.md`](docs/workflow.md). Why: order and status run
  automatically and the same for everyone. Open: board mirroring needs `PROJECT_TOKEN`.
- **Issue rule uses existing labels (PR #134).** Why: no duplicate labels.
- **Security pass on auto-merge (PR #133):** merge only if the check `approval` exists and passed;
  pull requests that change `.github/`, `CLAUDE.md`, `scripts/check.ts` or `scripts/tests/` wait for
  a person. Why: a pull request must not weaken its own check.
- **One place per topic (#126, PR #128):** table "Where is what?" in the README, new
  `docs/operations.md`, decision note 0007, development in `CONTRIBUTING.md`; migration 002 and the
  unpublished release text removed; versions from Git tags. Why: easier to find your way.
- **Org chart and consent in the Rust core (#119, PR #124):** `core/src/display.rs`
  (`reduce_for_browser`, `build_tree`, language choice, symbol shapes) replaces TypeScript; the
  server sends the first tree (SSR), the browser rebuilds it with the core. Core grows 280 → 420 KB.
  Why: principle "logic in Rust", one consent rule.
- **Principle "logic in Rust, look in Next.js" and "ready-made before self-made" (PR #124):** rule in
  `CLAUDE.md`; follow-up issues #119–#123.
- **Auto-merge starts the live check for `main`.** Why: merges with the workflow token start no
  push workflows.
- **Appwrite actions in the test project without asking; auto-merge (#115):** `.claude/settings.json`
  allows the Appwrite MCP; `auto-merge.yml` merges green `claude/*` pull requests.
- **Roadmap only on GitHub:** `docs/roadmap.md` removed; the README progress picture counts
  milestones.
- **Storage: cleanup on every Site deployment, path filters per Site/Function.** Why: 12 deployments
  in 15 minutes filled the storage before the hourly cleanup ran.
## 16 Dec 2026 (main, 49) – Limit on failed sign-ins (Issue #165)
- **Security:** The sign-in page blocks an email address for 15 minutes after 5 failed attempts. It also
  blocks a client address after 30 failed attempts. The browser's user agent is passed on to Appwrite.
  Why: the app signs users in with the server key, and Appwrite does not limit requests made with a key,
  so before this change anyone could try unlimited passwords. Found in the security pass (#132).
## 16 Dec 2026 – Appearance: rows of other organizations are ignored (#169)
- **Security:** The app reads the appearance with the server key and only filtered by `organization_id`. A member
  with "edit appearance" could change that column of their own row and so disturb another organization. Now the
  app (reading and saving) takes only a row that the organization's own team may read (`read("team:<id>")`).
  Strangers cannot give that permission. Tests added. Issue #169.
## 16 Dec 2026 – Move positions by drag and drop (#41)
- **Added:** In edit mode a card can be dragged onto another card (new leader) or onto the root (directly under
  Jesus). Invalid moves (cycles) change nothing. The "Leader" select in the editor stays as the keyboard and
  touch way. Why: second half of #41; the first half (select) was done on 15 Dec.

## 16 Dec 2026 – Smaller answer for big organizations (#146, first part)
- **Changed:** Tree nodes carry only symbol keys; text, path and color are listed once in the result. The
  display refuses more than 10,000 positions or 10,000 people with `request_too_large`.
  Why: 5,000 positions with 12 symbols each used about 400 MB; now the answer stays small.
  The server now reads up to 10,001 rows per table (before: silently cut at 5,000), so too big data is refused, never cut.
  Still open in #146: select only needed columns on the server, check `startTree`, reload the server core after an error.

## 16 Dec 2026 – Names without consent are always hidden (#145)
- **Changed:** The start page always filters by consent. Before, a missing `ROOTED_ENVIRONMENT`
  counted as "test" and showed every name. Now only `ROOTED_TEST_SHOW_ALL_NAMES=yes` (test
  environment only) shows all made-up names; it never works in live mode.
  Why: a forgotten setting on a real installation must never leak names. Closes #145.
## 16 Dec 2026 – Creating positions: random IDs for people, same checks as editing (#172)
- **Security:** IDs of new people and assignments were built from the position ID. IDs are unique in the whole
  table, so another organization could take them first and block the assignment for good. Now the Function
  `changes` uses Appwrite's random `ID::unique()`.
- **Security:** A "this ID already exists" error (409) is no longer treated as "changed at the same time" (no
  useless retries, no server error); the request is refused as invalid.
- **Core:** A new position gets the same department check as "assign department", and the titles of new
  positions the same rule as "edit position" (120 characters, one line, no control characters). Tests for each.
  Issue #172.

## 16 Dec 2026 – Buckets: no upload for every signed-in user (#171)
- **Security:** The buckets `photos` and `appearance` had the bucket permission `create("users")`: every signed-in
  user could upload, make the file public and fill up the storage. The app has no upload yet (#42), so
  `appwrite.config.json` now has no bucket permissions; only the server key can upload. New migration
  `appwrite/migrations/004-bucket-permissions.ts` (with tests) fixes existing projects; `docs/operations.md`
  explains it. The test project has no buckets at the moment and its Storage service is off for clients. Issue #171.

## 16 Dec 2026 (main, 48) – Test project: old German names removed (contract step of migration 003)
- **Done in the Appwrite test project** (only made-up data): the 10 German tables (`einrichtungen` …
  `markierungen`) are deleted; the app has read the English tables since #125. The old Site variables
  (`UMGEBUNG`, `ROOTED_EINRICHTUNG_ID`, `ROOTED_DATENBANK_ID`, `ROOTED_BEARBEITEN_VORSCHAU`) and the old
  path filter `anwendung/**` are removed. The Functions `aenderungen` and `aufraeumen` are replaced by
  `changes` and `cleanup` (same settings, built from `main`, both ready).
- **Why:** the German and English tables only existed side by side for the switch ("expand, then
  contract"), so that the running app never broke. Now there is one name for each thing.
- Team roles and user labels needed no change (no memberships, no `betreiber` label in the test project).
  Other installations still run `appwrite/migrations/003-english-names.ts` (see `docs/operations.md`).

## 16 Dec 2026 (main, 47) – Bun without npm in the GitHub checks
- **Changed:** All workflows install Bun with the official action `oven-sh/setup-bun` (v2.2.0, pinned to commit
  `0c5077e`, Bun 1.4.4) instead of `npm install --global bun`. Why: the owner wants Bun only, no npm tool. The
  packages (Next.js, React, TypeScript) still come from the npm registry, installed by `bun install` from `bun.lock`.
  The commit is from 14 Mar 2026, older than 14 days.

## 16 Dec 2026 – Version rules (SemVer) and release fix
- **Added:** `docs/workflow.md` explains when major, minor and patch change (Semantic Versioning 2.0.0, made concrete for rooted); label `breaking change`.
- **Fixed:** `release.yml` may close the milestone after creating the release (`issues: write`); the last step failed with 403 on the first run. Release `v0.1.0` was created.

## 16 Dec 2026 (main, 46) – Checks no longer run twice
- **Changed:** `check.yml` runs on pull requests and on pushes to `main` and `dev` only. Before, every
  push to a work branch with an open pull request ran all checks twice (push and pull request).
  Why: saves run time; the result is the same.

## 16 Dec 2026 (main, 45) – Kanban on GitHub, releases from milestones (from PR #135)
- **What:** Kanban stages as labels (`status: backlog/triage/ready/in progress/in review/blocked/done`,
  `priority: urgent`, `needs info`, `triage: rejected`); workflow `kanban.yml` (issues and pull
  requests move by themselves, hint on possible duplicates, asks for details on very short issues);
  `release.yml` (a version milestone such as "1.0" with no open issues → release `v1.0.0`); script
  `.github/scripts/kanban.sh` (only `gh` and `jq`), test `scripts/tests/kanban.test.ts`, how it works:
  `docs/workflow.md`. Rule in `CLAUDE.md` ("Roadmap und Kanban").
- **Milestones renamed** into versions: 0.1 to 0.5, 1.0, 1.1, 2.0 and "Quality (ongoing)" (no release).
- **Why:** order and status should run dynamically and automatically, the same for everyone; no person
  needed for now, possible later.
- **Open:** mirroring into the project board needs the secret `PROJECT_TOKEN` and the variable
  `PROJECT_NUMBER` (see `docs/workflow.md`).

## 16 Dec 2026 (main, 44) – Issue rule: use the existing labels (from PR #134)
- **Changed in `CLAUDE.md`:** the example labels (`feature`, `fehler`, `idee`) did not exist in the
  repository. The rule now names the labels that do exist (`enhancement`, `bug`, `doku`,
  `sicherheit` …); new labels only after asking. Why: otherwise there would be duplicate labels with
  the same meaning.

## 16 Dec 2026 (main, 43) – Security pass on auto-merge (from PR #133)
- **Fixed:** `auto-merge.yml` merged as soon as no check was open or red. A pull request that deletes
  `check.yml` could so have gone to `main` (and live) without any check. Now the summary check
  `approval` must exist **and** have passed.
- **New:** pull requests that change `.github/`, `CLAUDE.md`, `scripts/check.ts` or `scripts/tests/`
  are not merged automatically; they wait for a person. Why: a pull request could otherwise weaken
  its own check and then pass it (the check runs in the version of the pull request).
- Test: `scripts/tests/workflows.test.ts` (1 new).

## 16 Dec 2026 (main, 42) – Project tidied up: one place per topic, shorter docs (Issue #126, from PR #128)
- **What:** every question now has exactly one place in the docs (README, table "Where is what?").
  New `docs/operations.md` takes over everything about running rooted on Appwrite (database
  engine, tables and test data, Site, Functions, sign-in settings, GitHub); it replaces
  `docs/postgresql-database.md`. Development and testing moved from the README to
  `CONTRIBUTING.md`. The PostgreSQL decision is now decision note
  [0007](docs/decisions/0007-postgresql.md). README, implementation plan, architecture,
  `docs/entstehung.md` and this changelog are much shorter (older entries condensed; the full text
  stays in the Git history). `CLAUDE.md` got the rule "one place per topic, keep it short, no
  temporary files".
- **Removed:** migration 002 and its test (a one-off step; the test project was moved long ago and
  migration 003 builds on its result), and the unpublished release text `docs/releases/v0.1.0.md`.
  The README picture now reads versions from Git tags (`v1.2.3`) instead of that folder.
- **Why:** less to read, easier to find your way, no documents that contradict each other.
- **Brought over:** PR #128 was written with the old German names on `main`; it is re-done here with
  the English names. The roadmap stays only on GitHub (no `docs/roadmap.md`), and the README keeps
  all required sections, including the license section with the disclaimer.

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

## 15 Dec 2026
- **Everything renamed into English; clean code rules (#113, PR #125):** folders `core/`,
  `core-wasm/`, `functions/changes`, `functions/cleanup`, `app/`; English names in code, Appwrite
  (migration `appwrite/migrations/003-english-names.ts`), environment variables and routes;
  rules in [`docs/conventions.md`](docs/conventions.md), shared names in
  [`docs/contract-mapping.md`](docs/contract-mapping.md). Kept German: app texts, sample data,
  `LICENSE`, `CLAUDE.md`. Users sign in once again (cookie `rooted_session`). Why: decision of the
  client; cheapest now, with only test data.
- **Parallel work from `main` and `dev` brought over to the English names.** Why: nothing lost.
- **Test data with special cases:** FES data with many positions per person, job sharing, part
  time, deep chains, special characters and more. Why: find display and permission errors early.
- **Installable web app, step 1 (#27):** manifest, icons, offline page, service worker that caches
  only public files. Privacy: organization data is never cached.
- **Storage full (402): Appwrite builds only `main` and `dev`.** Why: work branches filled the 2 GB
  storage and blocked the API.

## 15 Dec 2026 (older entries, condensed)
- **Fix (main, 34):** the dev address crashed with 502, because `next.config.ts` imported from
  `src/` (Appwrite Sites starts without that folder). A project rule test now forbids this.
- **One check command (#56):** `bun scripts/check.ts` – locally the same as the CI.
- **Security headers and CSP (#61):** Content Security Policy with nonce, HSTS, `nosniff`, strict
  Permissions-Policy.
- **Live check for `dev` fixed (#88, #91).**
- **Contributing files and decision notes (#59, #55):** `CONTRIBUTING.md`, `SECURITY.md`, issue and
  pull request templates, `docs/decisions/`.
- **Rule:** every piece of work ends with a pull request to `main`; forgotten branches taken over.
- **Sign-in hardened (#64, part 1):** password rules, session limits, only email/password (settings
  in the test project, recommendation in `docs/operations.md`).
- **Function `cleanup`:** keeps 5 deployments per Site/Function; active and running ones and the
  newest of `main`/`dev` stay (the storage of the plan was full and the API was blocked).
- **Tree style:** root "Jesus" with lettering, roots and Revelation 22:16; switch between *like a
  tree* and *plain*; a card stays in place when folding.
- **Change log for admins (#46):** page `/change-log`, only the user ID.
- **Choose a new lead (#41, part 1):** field "Lead" in the edit window, protection against loops.
- **Dev address fixed:** `dev` brought up to the state of `main`.
- **Fixed:** an unknown user ID at `/create-organization` gives 403 instead of 500.
- **Project language English; license explained:** from now on everything is written in English
  (rule in `CLAUDE.md`); new README section "License" with the disclaimer (EUPL Art. 7 and 8), why
  rooted is free and public, and an invitation to contribute.
- **Save people on positions (#40, part 2):** first and last name, one person per position.
- **PostgreSQL checked:** raw Managed PostgreSQL is locked in the free plan; the TablesDB of the
  test project was deleted for the test and fully restored.

## 14 Dec 2026 (condensed)
- **PostgreSQL** chosen as the database engine under Appwrite (decision note 0007).
- **Save the content of positions (#40, part 1):** title, tasks, symbols, marker.
- **Appearance for the whole organization (#43):** "Save for everyone" with permission and contrast
  check in the core.
- **README pictures:** test status, test share, commit heatmap, roadmap progress (own SVGs); GitHub
  status badges; third-party badges prepared but off.
- **Create an organization (#15):** `/create-organization` in the Function, only label `operator`.
- **Two addresses:** `rooted-dev` shows `dev`, `rooted` shows `main`; live check after every push.
- **Save the structure (#10, part 2):** app → server action → Function; Function deployed via Git.
- **AI review and approval check:** review of every pull request on GitHub, combined check
  "Approval", `bun audit`.
- **Sign-in (#10, part 1):** email/password, httpOnly cookie, permissions from the team membership.
- **TypeScript instead of JavaScript, only Bun instead of Node.js** (decision note 0004).
- **Target schema in the test project (#11):** one team per organization, list columns, row
  permissions from the core.
- **Core in the browser (#12):** WebAssembly through `wasm-bindgen`; first for the contrast warning.
- **Function `changes` (#9):** the one way to write, in Rust, one transaction per request.
- **Roadmap extended:** quality, security, local-first, desktop and mobile as issues and milestones.
- **Calmer search bar** with a glass look.
- **Core basics:** test data upload (#8), translated error codes (#7), offline sync with a hybrid
  logical clock (#6), filter for public links (#5), contrast check (#4).
- **Way of working:** ideas and wishes first as a GitHub issue.
- **Fixes from the code review:** outside the test environment, names only with consent.
- **Merged:** all development branches on `main`; auto deploy fixed (the app folder was missing on
  `main`).
- **Move to Appwrite features:** permissions = team roles, one way to write, `appwrite.config.json`,
  automatic checks (`docs/architecture.md`).
- **Redesign:** only workspace, search, settings, legend, edit; FES sample data.
- **First application:** Next.js (read only), auto deploy through Appwrite Sites.
- **Building starts:** Rust core (tree, permissions), schema, made-up test data, security tests.
- **Name and technology:** rooted; Astro, Next.js, Appwrite, Rust as an approved exception
  (`CLAUDE.md`).
- **Start:** implementation plan, history document (`docs/entstehung.md`), design template of the
  person card.
