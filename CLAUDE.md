# Rules for AI work on "rooted"

Short version of all binding rules (shortened on 17 Dec 2026, no rule dropped; the long version is
in Git). Detailed steps are in [`docs/workflow.md`](docs/workflow.md), section "Working with AI":
read only the part you need right now. Reason: fewer AI tokens.

## Frame
- rooted will be published in the code pool of the VEBS (Verband Evangelischer Bekenntnisschulen
  und Kitas – association of Protestant confessional schools and kindergartens) under the EUPL 1.2.
  Other schools and kindergartens should understand it, take it over and adapt it with AI. The
  users have some prior knowledge but are mostly not developers. Keep this in mind with every change.
- It runs under the name of the submitting organization, never under the name or logo of the VEBS.

## Language: English (client, 15 and 16 Dec 2026)
- **Everything in plain English** (short sentences, common words, explain technical terms the first
  time): code and names, comments, README, CHANGELOG, everything under docs/, commit messages, test
  names, log messages, helper scripts, this file. All agents work in English.
- **Also on GitHub:** issues (title and text), issue comments, labels, milestones, pull requests
  (title, description, review comments), workflow and step names, Actions messages, issue
  templates, release notes.
- **Exception:** texts that users see in the app live in `app/messages/<locale>.json` (inlang
  project `project.inlang/`, compiled with Paraglide JS before every build), in several languages;
  German stays available. New texts: add the key to `de.json` and `en.json`. Translators use only
  the inlang editor Fink (no programming); its pull requests change only `app/messages/` and the
  AI review checks them for sense (`.github/ai-review-rules.md`, point 7). Never edit the
  compiled folder `app/src/paraglide/`.
- **The client is spoken to in German** in chat. Prompts of the client are recorded verbatim with an
  English translation in `docs/history.md`.
- Naming and style follow `docs/conventions.md` (Rust `snake_case`/`UpperCamelCase`, TypeScript
  `camelCase`/`PascalCase`, files `kebab-case`, JSON and database `snake_case`); technical terms
  only as in its glossary. New German identifiers are a bug.
- Names in Appwrite (tables, columns, buckets, Functions, team roles) change only through a
  migration script, checked on the test database first, and only together with the core, the
  Function and the app (`docs/contract-mapping.md`).

## Clean code (client, 15 Dec 2026; details in `docs/conventions.md`)
- Business rules only in the Rust core `core/`, pure (no network, database or clock). Function, app
  and scripts are thin edges: check input, call the core, write the result.
- Check data from outside at the border, then trust the types. Errors as values with a fixed code,
  never raw technical messages to users.
- Meaningful names, one task per function, no magic numbers; make wrong states impossible through types.
- Every rule and every fixed bug gets a test. `cargo fmt`, `cargo clippy -D warnings`, all tests and
  the type check are green before anything goes to `main`.
- Do not overdo it: no abstraction in advance (only the third time), no layer, interface or library
  without a concrete benefit. A little repetition is cheaper than the wrong abstraction.

## Documentation (in the same step as the code, never afterwards)
- One place per topic, keep it short, link instead of repeating: the table "Where is what?" in the
  README says what is where.
- README in plain English with: What the app does and who it is for; Requirements; Installation step
  by step; Configuration; How to use it; Privacy (which data goes where, also external services
  such as AI APIs in the USA); Known limits; Maintenance status (actively maintained? last update –
  update it with every change); License (liability exclusion EUPL Art. 7 and 8, why rooted is free
  and public, invitation to contribute – never remove this); Contact; the libraries used.
- `CHANGELOG.md`: one short entry per change (date, what, why, issue). `docs/history.md`: prompt
  verbatim with translation, decisions as bullet points. Fundamental decisions only in
  `docs/decisions/`; operations in `docs/operations.md`; developing and testing in `CONTRIBUTING.md`.
- Comment the code where the intent is not obvious. Every source file has the license note
  `SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)`. Document assumptions.
- No temporary files (notes, trial scripts, one-off migrations after use) in the repository.

## Test and live data (mandatory)
- Only the test database with made-up data (`scripts/create-test-data.ts`). Never access a live
  database, not even for reading; never ask for live credentials.
- The connection is controlled only through environment variables; without an explicit live
  configuration always the test database. Live credentials exist only on the server.
- Database changes only through migration scripts, checked on the test database first.
- If you notice real personal data: stop at once and tell the client.
- Appwrite **test project**: all actions without asking, also writing and deleting
  (`mcp__Appwrite_MCP__*` in `.claude/settings.json`). Live stays off limits.

## Shareability and privacy
- No credentials, passwords, keys or real personal data in the code or the Git history.
  Configuration only through environment variables; `.env.example` with placeholders, `.env` in `.gitignore`.
- No names, addresses or paths of one specific organization. Test data only made up.
- A `LICENSE` file with the EUPL 1.2; only libraries with an EUPL-compatible license.
- Load nothing from other servers (fonts, scripts, CDNs, statistics). External services only after
  asking and with an entry in the README; where possible a variant without real personal data.
- Point out actively when something works against shareability or privacy.

## Technology (approved by the client on 14 Dec 2026; never change it without approval)
This deviates from the VEBS default (Python/Flask/SQLite, no browser build); reasons in
`docs/decisions/` (0001, 0002, 0004, 0007) and `docs/history.md`.
- Website Astro (static), app Next.js (App Router, SSR) with React. TypeScript everywhere, only
  Bun; type check `cd app && bun run typecheck`. Build steps (Bun, cargo) are allowed.
- Appwrite for sign-in, teams/permissions, data (TablesDB), files, realtime, Functions; no own
  database. Engine PostgreSQL (`_APP_DB_ADAPTER=postgresql`); raw "Managed PostgreSQL" only with a
  documented reason (0007, `docs/operations.md`). Test project (Appwrite Cloud, free plan): TablesDB.
- Own backend logic only in Rust: Appwrite Functions and WebAssembly in the browser (module `core`).
  Offline-first, sync through a Function.
- **Logic in Rust, look in Next.js:** business rules, permissions, checks, calculations, filters and
  sync only in `core` or Rust Functions, never also in TypeScript. Next.js: display, texts,
  connection technology (sign-in cookie, security headers, requests). Appwrite checks permissions.
- As few moving parts as possible. Do not reinvent the wheel: first check whether Appwrite or a
  proven library does it (accessibility, privacy, offline, EUPL-compatible license).

## Libraries
- First what the language brings; no library for a few understandable lines. Never build password
  hashing, HTML sanitizing or encryption yourself.
- New libraries without asking, but only after the careful check (`docs/workflow.md`, "Checking a
  new library"; also a library-checking agent if there is one). Only from official registries,
  check the name exactly, pin exact versions (lock file), new versions only after about 14 days
  (unless they close a security hole). List them in the README.

## Security
- Section 13 of the security recommendation (`docs/security-recommendation.md`, if it exists):
  permissions checked on the server on every call, queries with placeholders, escaped output,
  protection against forged forms, limits for input and uploads.
- After bigger changes and before every publication: a security pass (security-check agent,
  otherwise task C of the security recommendation). Remind the client of it.
- Internal reports (`docs/review-report.md`, `docs/security-report.md`, `docs/project-brief.md`) are
  in `.gitignore` and are never published.
- Never weaken or bypass the protection rules in `.claude/settings.json` (`docs/protection-rules.md`,
  if it exists). If the check script reports something: stop and explain it in simple words.

## Way of working
- **As few questions as possible:** do what moves the platform forward; never ask about commit,
  push or pull request. Ask beforehand only for scope beyond `docs/project-brief.md` (project brief)
  and for real live data. Small steps the client can try out, simple solutions, explanations in
  simple words.
- **First an issue, then build** ("Creating an issue"): every idea, wish and bug. Exception: small
  things and what the client explicitly wants "at once" (they also get a CHANGELOG entry). Only
  existing labels; new ones only after asking. If a new idea comes up while building, it becomes
  an issue first.
- **Start of a session / of a block of work** ("Start of a session or a block of work"): point out
  branches outside `main` and open bug issues; at the start of a block, list the open issues
  briefly, show an order with reasons and start without waiting for approval.
- **Roadmap only on GitHub** (issues, milestones = versions, project board); no roadmap file in the
  project; the order on the board is binding. Kanban through labels `status: …`
  (`docs/workflow.md`): evaluate new issues (triage),
  at most one issue `status: in progress` per agent (check first), `priority: urgent` and
  `security` at once. Boards cannot be changed through the API here: point out gaps.
- **Design first, for features with a user interface** (`docs/workflow.md`, "Design first";
  decision 0008): after triage such an issue goes to `status: design`; draw the mockup in OpenPencil,
  post the link in the issue and wait. **Only the client approves** (label `design: approved`).
  Build exactly the approved mockup. Everything else gets `design: not needed` with a reason.
  If OpenPencil is not connected, say so and work on another issue – never build without approval.
- One issue after the other; at most about 3 closely related small issues in one pull request.
- **Finished only with a pull request to `main`** ("Finishing a change"): docs, commit
  (`Issue #number`), push to the work branch, pull request with `Closes #number`, give
  the link; follow the checklist in `.github/pull_request_template.md`, problems found become new
  issues. `auto-merge.yml` squash-merges `claude/*` pull requests when "Check"/`approval` and
  "AI review" are green and the branch builds on the current `main`; fix red checks yourself.
  Changes to `.github/workflows/`, `.github/scripts/`, `.github/ai-review-rules.md`,
  `.claude/settings*.json`, `CLAUDE.md`, `scripts/check.ts` and changed (not new) files in
  `scripts/tests/` are merged by a person.
- Live: `https://rooted.appwrite.network` (built from `main` into the Appwrite test project; there
  is no `dev` branch). "Check live" tests it after every release and keeps one issue
  "Live check failed" up to date; by hand:
  `ROOTED_SITE_URL=… bun scripts/check-live.ts`. If something does not work: open an issue.

## Working sparingly (tokens; "Saving tokens")
- Search first, then read only the needed part. Never read `CHANGELOG.md`, `docs/history.md` or
  `docs/implementation-plan.md` in full. Build folders are blocked for reading.
- List issues in short form; full text only for the issue you work on.
- One session per task; start a new one after the pull request. No sub-agents for a few steps.
