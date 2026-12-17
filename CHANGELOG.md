# Changelog

What changed and why, newest first: one short entry per change (what, why, issue). Details are in
the pull request and the Git history (`git log`); prompts and decisions are in
[`docs/entstehung.md`](docs/entstehung.md).

## 17 Dec 2026
- **Workflows tidied up (#183):** `dev` branch retired (only `main` deploys to the Appwrite test project); live check: one issue instead of duplicates, closes itself, no 20-minute runs piling up; kanban runs again (`pull_request`); fewer pull requests need a manual merge; weekly platform tests (Linux, Windows, macOS) and branch cleanup; actions pinned to commits; Gemini removed; design tool now OpenPencil. Why: owner's wish for a clean, cheap, automatic pipeline.
- **`docs/entstehung.md` renamed to `docs/history.md`; Penpot tools allowed without asking:** all
  references updated; `mcp__Penpot_MCP__*` added to `.claude/settings.json`. Why: owner's wish
  (everything in English; design work in Penpot without questions).
- **GitHub Models back as a free reviewer (#193):** it runs when the secret `MH_AI_REVIEW_GITHUB_TOKEN`
  is set and, like Groq, never blocks when it fails (empty answer, quota used up). Claude reviews
  security-relevant changes and takes over when all free reviewers fail. Why: owner's wish.
- **All UI texts in one place (#175):** German texts of the start page, sign-in, change log, page
  title and manifest moved into `app/src/lib/texts.ts`, with English versions; the offline page is
  bilingual; the design template is now `docs/templates/person-card.png`. Why: easy to translate.
- **Repository moved to `mighty-media/rooted`:** links, badges and the star history in the README
  and `docs/implementation-plan.md` point to the new address. Why: the old links only redirect.
- **AI review fixes (#193):** a verdict like "**Verdict:** PASS" now counts (any spelling);
  auto-merge waits up to 10 minutes for code scanning (CodeQL), which finishes last and cannot start
  auto-merge itself; Gemini is off by default (needs payment data here); GitHub Models is off too (it answered only "OK"; switch on with `USE_GITHUB_MODELS`, optionally with a personal token `GH_MODELS_TOKEN`).
  Why: green pull requests stayed unmerged, and two reviewers failed on every run.
- **Deleted teams cannot open old data (#170):** the Function `changes` refuses a team that is newer
  than the organization row; `docs/operations.md` explains how to delete rows together with a team.
  Why: a new team with the same ID would reach the old rows.
- **Groq as a third free AI reviewer (#193):** `review.yml` also asks Groq (free tier, no payment
  data, secret `GROQ_API_KEY`). Why: the Gemini free tier is not available for the owner's Google
  project, and the owner wants a free backup without payment data.
- **AI review with backups (#193):** documentation-only pull requests get no AI review (the check
  says "skipped – docs only"). Code pull requests are reviewed by GitHub Models and Google Gemini
  (both free); Claude only for security-relevant changes or when both free reviewers failed. Green
  only with at least one finished review and no `BLOCK`. A failed Claude run prints its error text.
  Why: when the Anthropic credit ran out, no pull request could be merged; and fewer paid tokens.
- **AI review works again:** `review.yml` uses `claude-code-action` v1.0.294 (pinned commit) instead
  of v1.0.97. Why: the old version sent a setting that current models refuse (API error 400), so
  the review failed on every pull request.
- **Lost owner prompts and the token decision restored (#126):** the prompts from the replaced
  PRs #155, #157, #161 and #177 are back in `docs/entstehung.md`, verbatim with translation; the
  reasoning of #155 is [decision 0009](docs/decisions/0009-saving-ai-tokens.md). Why: an audit of
  closed pull requests found only these documentation losses.
- **Rules and GitHub workflows tidied up in one change (#187, closes #147–#152, #158, #164, #178, #186):**
  `CLAUDE.md` in English and half as long; the AI review works again (`id-token: write`) and checks
  only new changes; new stage `status: design` (Penpot, decision 0008); `check.yml` with caches and a
  docs-only path; `auto-merge.yml` also runs the Kanban and release steps; new `cleanup.yml` every
  6 hours; `widgets.yml` removed. Why: fewer AI tokens and Actions minutes, same security.

## 16 Dec 2026
- **Sign-in limit (#165):** an email address is blocked for 15 minutes after 5 failed attempts, a
  client address after 30. Why: Appwrite does not limit requests made with the server key.
- **Appearance of other organizations ignored (#169):** the app only reads and saves an appearance
  row that the organization's own team may read. Why: a member could disturb another organization.
- **Move positions by drag and drop (#41):** drop a card on another card or on the root; cycles
  change nothing. The "Leader" select stays for keyboard and touch.
- **Smaller answer for big organizations (#146, part 1):** symbols listed once; more than 10,000
  positions or people gives `request_too_large` instead of a silent cut. Why: 5,000 positions used
  about 400 MB.
- **Names without consent always hidden (#145):** only `ROOTED_TEST_SHOW_ALL_NAMES=yes` in the test
  environment shows all names. Why: a forgotten setting must never leak names.
- **Creating positions: random IDs, same checks as editing (#172):** the Function `changes` uses
  `ID::unique()`; a 409 is refused as invalid. Why: another organization could block IDs.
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
