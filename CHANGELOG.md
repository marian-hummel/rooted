# Changelog

What changed and why, newest first: one short line per change. Details are in the pull request
and the Git history; prompts and decisions are in [`docs/history.md`](docs/history.md).

## 17 Dec 2026
- **Org chart: less load on the server (#146, rest):** the server asks Appwrite only for the columns the display needs (list from the Rust core, `loaded_columns`), so email addresses, photos and external IDs are not loaded and do not count towards the 16 MB limit; after an unexpected error the server loads a fresh core (`withServerCore`); `startTree` checked and kept (first page and fallback). Why: security review of #119.
- **Merging pull requests allowed without asking (owner decision):** `.claude/settings.json` allows `gh api -X PUT repos/mighty-media/rooted/pulls/*/merge`. Why: the owner does not want approval prompts; the required checks and the AI review stay.
- **AI review: no approval on a cut-off diff; rules from `main` (#200, #168):** the diff is measured against the merge base with `main`; if it is bigger than the free reviewers see (16 kB), Claude must review or the check stays red; Groq retries once after 60 s on HTTP 429; `.claude/`, `CLAUDE.md`, `.mcp.json`, the review rules and helper scripts are taken from `main`. Why: on #159 a Groq PASS on 16 of 269 kB approved the change; a pull request must not change how it is reviewed.
- **Interface texts with inlang and Paraglide JS (#214):** all texts moved from `texts.ts` and `error-texts.ts` into `app/messages/de.json` and `en.json`; inlang project `project.inlang/settings.json` at the root; the app calls the compiled functions (`app/src/paraglide/`, compiled before every build, check and test; not committed); server pages follow the browser language; `<html lang>` and `dir` set; seven unused texts removed; a test checks that every text exists in every language with the same placeholders. Why: many languages later, translators can use Fink ("No unpacked project.inlang/settings.json found").
- **Neutral sample data (#143):** the made-up test organizations are now `sample_org` ("Sample Christian Organization", `scripts/create-test-data-large.ts`, English IDs) and `sample_school`; files `sample-org.json` and `sample-school.json`; test project and Site variable updated. Why: sample data must not name a real organization.
- **OpenPencil connected; English report names:** `.mcp.json` adds the OpenPencil MCP (token only from the environment), `.claude/settings.json` allows it instead of Penpot; internal report names in English; operations guide no longer points to the removed migration 003.
- **Workflows tidied up (#183):** `dev` branch retired (only `main` deploys to the Appwrite test project); live check: one issue instead of duplicates, closes itself, no 20-minute runs piling up; kanban runs again (`pull_request`); fewer pull requests need a manual merge; weekly platform tests (Linux, Windows, macOS) and branch cleanup; actions pinned to commits; Gemini removed; design tool now OpenPencil. Why: owner's wish for a clean, cheap, automatic pipeline.
- **English clean-up (#126):** `docs/history.md`, this changelog and `docs/contract-mapping.md` cut to the essentials; finished migration 003 removed; English EUPL text in `LICENSE`. Why: one place per topic, less to read.
- **`docs/entstehung.md` is now `docs/history.md`; Penpot tools allowed without asking.** Why: everything in English; design work without questions.
- **AI review with free backups (#193):** Groq and GitHub Models review every code pull request for free and never block when they fail; Claude reviews security-relevant changes or steps in when both fail; Gemini removed (its free tier needs payment data here); docs-only pull requests get no AI review. Why: no merge stop when credits run out, fewer paid tokens.
- **AI review fixes (#193):** `claude-code-action` v1.0.294 (old version got API error 400); any spelling of "Verdict: PASS" counts; auto-merge waits up to 10 minutes for CodeQL.
- **All UI texts in `app/src/lib/texts.ts` (#175),** with English versions; bilingual offline page. Why: easy to translate.
- **Repository moved to `mighty-media/rooted`:** links and badges updated.
- **Deleted teams cannot open old data (#170):** the Function refuses a team newer than the organization row.
- **Lost owner prompts restored (#126)** from the replaced PRs #155, #157, #161, #177; decision 0009.
- **Rules and workflows tidied up (#187):** `CLAUDE.md` in English and half as long; stage `status: design` (decision 0008); caches and a docs-only path in `check.yml`; `cleanup.yml` every 6 hours; `widgets.yml` removed. Why: fewer AI tokens and Actions minutes.

## 16 Dec 2026
- **Sign-in limit (#165):** 5 failed attempts block an email for 15 minutes, 30 a client address.
- **Appearance of other organizations ignored (#169).** Why: a member could disturb another organization.
- **Move positions by drag and drop (#41);** the "Leader" select stays for keyboard and touch.
- **Smaller answer for big organizations (#146, part 1):** over 10,000 rows gives `request_too_large`.
- **Names without consent always hidden (#145),** except with `ROOTED_TEST_SHOW_ALL_NAMES=yes` in the test environment.
- **New positions get random IDs (#172).** Why: another organization could block IDs.
- **Bucket uploads restricted (#171):** migration `appwrite/migrations/004-bucket-permissions.ts`.
- **Version rules** in `docs/workflow.md`; the release workflow closes its milestone.
- **Renaming plan removed (#126):** final names in [`docs/contract-mapping.md`](docs/contract-mapping.md).
- **Test project: old German names removed (#163)** (contract step of migration 003).
- **Bun without npm in the checks (#136):** `oven-sh/setup-bun`, pinned commit.
- **Checks no longer run twice:** `check.yml` on pull requests and pushes to `main`/`dev` only.
- **Kanban and releases (PR #135):** stages as labels, `kanban.yml`, `release.yml` from milestones.
- **Issue rule uses existing labels (PR #134).**
- **Auto-merge security pass (PR #133):** needs a passed `approval`; changes to rules and checks wait for a person.
- **One place per topic (#126, PR #128):** README table "Where is what?", `docs/operations.md`, decision 0007; migration 002 removed.
- **Org chart and consent in the Rust core (#119, PR #124):** `core/src/display.rs` replaces TypeScript.
- **Principle "logic in Rust, look in Next.js" (PR #124):** rule in `CLAUDE.md`; issues #119–#123.
- **Auto-merge starts the live check for `main`.**
- **Appwrite MCP allowed in the test project; auto-merge for `claude/*` pull requests (#115).**
- **Roadmap only on GitHub:** `docs/roadmap.md` removed.
- **Cleanup on every Site deployment; path filters per Site/Function.** Why: storage filled up between hourly runs.

## 15 Dec 2026
- **Everything renamed into English; clean code rules (#113, PR #125):** code, Appwrite names, variables and routes; rules in [`docs/conventions.md`](docs/conventions.md).
- **Parallel work from `main` and `dev` brought over to the English names.**
- **Test data with special cases** (many positions per person, job sharing, deep chains, special characters).
- **Installable web app, step 1 (#27):** service worker caches only public files.
- **Appwrite builds only `main` and `dev`.** Why: work branches filled the storage (402).
- **Fix:** `next.config.ts` must not import from `src/` (502 on Appwrite Sites); a test forbids it.
- **One check command (#56):** `bun scripts/check.ts`, locally the same as the CI.
- **Security headers and CSP with nonce (#61).**
- **Live check for `dev` fixed (#88, #91);** dev address brought up to `main`.
- **Contributing files and decision notes (#59, #55).**
- **Rule:** every piece of work ends with a pull request to `main`.
- **Sign-in hardened (#64, part 1):** password rules, session limits, email/password only.
- **Function `cleanup`:** keeps 5 deployments; the active one and the newest of `main`/`dev` stay.
- **Tree style:** root "Jesus" with emblem and Revelation 22:16; *tree* or *plain*; cards stay in place when folding.
- **Change log page for admins (#46).**
- **Choose a new leader (#41, part 1)** with loop protection.
- **Fix:** an unknown user at `/create-organization` gives 403 instead of 500.
- **Project language English; license section in the README** (EUPL Art. 7 and 8).
- **Save people on positions (#40, part 2).**
- **PostgreSQL checked:** raw Managed PostgreSQL is locked in the free plan.

## 14 Dec 2026
- **PostgreSQL** as the engine under Appwrite (decision 0007).
- **Save the content of positions (#40, part 1).**
- **Appearance for the whole organization (#43)** with contrast check in the core.
- **README pictures** (own SVGs) and GitHub status badges.
- **Create an organization (#15)** in the Function, only label `operator`.
- **Two addresses:** `rooted-dev` shows `dev`, `rooted` shows `main`; live check after every push.
- **Save the structure (#10, part 2):** app → server action → Function.
- **AI review and combined check "Approval";** `bun audit`.
- **Sign-in (#10, part 1):** email/password, httpOnly cookie, permissions from the team.
- **TypeScript and only Bun** (decision 0004).
- **Target schema in the test project (#11):** one team per organization.
- **Core in the browser (#12)** through WebAssembly.
- **Function `changes` (#9):** the one write path, in Rust.
- **Roadmap extended:** quality, security, local-first, desktop and mobile.
- **Calmer search bar** with a glass look.
- **Core basics:** test data upload (#8), error codes (#7), offline sync (#6), public link filter (#5), contrast check (#4).
- **Way of working:** ideas first as a GitHub issue.
- **Fix:** outside the test environment, names only with consent.
- **All branches merged; auto deploy fixed.**
- **Move to Appwrite features:** team roles, one write path, `appwrite.config.json`.
- **Redesign:** workspace, search, settings, legend, edit.
- **First application:** Next.js, auto deploy through Appwrite Sites.
- **Building starts:** Rust core, schema, made-up test data, security tests.
- **Start:** name rooted, technology, implementation plan, history document, person card template.
