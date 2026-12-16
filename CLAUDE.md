## Frame: this project is shared in the VEBS code pool

This project will later be published in the code pool of the VEBS (Verband Evangelischer
Bekenntnisschulen und Kitas – association of Protestant confessional schools and kindergartens)
under the EUPL 1.2 license. Other schools and kindergartens should be able to understand it,
take it over and adapt it for themselves with AI. The users have some prior knowledge but are
mostly not developers. Keep this in mind with every change.

### Language: English (set by the client on 15 Dec 2026 and 16 Dec 2026, applies to "rooted")
Everything in rooted is written in **English**, as people expect from software – so that schools,
kindergartens and developers outside the German-speaking world can understand the project and
work on it. All agents work in English.
- **English:** code (names of variables, functions, types, files, folders), code comments,
  README.md, CHANGELOG.md, everything under docs/, commit messages, test names, error messages
  in logs, helper scripts, and this file.
- **Also English on GitHub:** issues (title and text), issue comments, labels, milestones,
  pull requests (title, description, review comments), workflow names, step names and messages
  of GitHub Actions, issue templates, release notes.
- **Plain English:** short sentences, common words; explain technical terms briefly the first
  time. Goal: someone without developer knowledge and with school English understands it.
- **Exception user interface:** texts that users see in the app are not code. They live in one
  place (`app/src/lib/texts.ts`) and are offered in several languages; German stays available as
  a language of the app.
- **Talking to the client:** the client (the person who gives the tasks in chat) is still spoken
  to in **German**. Everything that is written into the repository or onto GitHub is English.
  Prompts of the client are recorded verbatim in the original language with an English translation
  (docs/entstehung.md).
- **Accepted conventions:** naming, structure and style follow `docs/conventions.md` (Rust:
  `snake_case`/`UpperCamelCase`, TypeScript: `camelCase`/`PascalCase`, files `kebab-case`, JSON
  and database `snake_case`). Technical terms only as in the glossary there – the same thing has
  the same name everywhere.
- The renaming of the existing code was finished on 15 Dec 2026 (docs/contract-mapping.md).
  New German identifiers are a bug.
- **Names in Appwrite** (tables, columns, buckets, Functions, team roles) only change through a
  migration script that is checked on the test database first, and only together with the core,
  the Function and the app (list of shared names: docs/contract-mapping.md).

### Clean code (set by the client on 15 Dec 2026)
Goal: rooted should be easy to extend and scale and stay secure. Detailed rules:
`docs/conventions.md`.
- **Business rules only in the Rust core (`core/`)**, pure and without network, database or
  clock. Function, app and scripts are thin edges: check input, call the core, write the result.
- **Check data from outside at the border**, then trust the types. Errors as values with a fixed
  code, never raw technical messages to users.
- **Meaningful names, one task per function, no magic numbers**; make wrong states impossible
  through types.
- **Every rule has a test**, every fixed bug gets a test. `cargo fmt`, `cargo clippy -D warnings`,
  all tests and the type check must be green before anything goes to `main`.
- **Do not overdo it:** no abstraction in advance (only the third time), no layer, interface or
  library without a concrete benefit. A little repetition is cheaper than the wrong abstraction.

### Documentation (mandatory, keep it up to date)
- README.md in plain English, understandable for non-developers, with these sections: What the
  app does and who it is for; Requirements; Installation step by step; Configuration; How to use
  it; Privacy (which data is processed where); Known limits; Maintenance status; License
  (including the liability exclusion and the invitation to contribute); Contact.
- CHANGELOG.md: every change with date, what and why.
- docs/entstehung.md (history of how rooted was made): record the main requirements, prompts and
  decisions, so that others can rebuild or adapt it with AI (prompts of the client verbatim in
  the original language and with an English translation).
- Comment the code where the intent is not obvious.
- Update the documentation in the same step as the code, never afterwards.
- **One place per topic, keep it short (client, 15 Dec 2026).** The table "Where is what?" in the
  README says what is where – do not record anything twice, link instead. CHANGELOG: one short
  entry per change (what, why, issue); entstehung.md: prompt (verbatim with translation) +
  decisions as bullet points; fundamental decisions only in docs/decisions/; operations in
  docs/operations.md, developing and testing in CONTRIBUTING.md. Do not leave temporary files
  (notes, trial scripts, one-off migrations after use) in the repository.

### External AI services
- State in the README whether and where data flows to external services (e.g. AI APIs in the USA).
- Where possible, offer a variant without real personal data.

### Separation of test and live data (mandatory)
- Every project has a test database with made-up data only. There is a script for it:
  `scripts/create-test-data.ts`.
- You work only with the test database. Never access a live database, not even for reading,
  and do not ask for its credentials.
- The connection is controlled only through environment variables. The live credentials exist
  only on the server, never in this project.
- Build the code so that without an explicit live configuration it always uses the test database.
- Database changes only through migration scripts that are checked on the test database first.
- If you notice real personal data, stop at once and tell the client.

### Shareability
- No credentials, passwords, API keys or real personal data in the code or in the version
  history. Configuration only through environment variables; keep a .env.example with
  placeholders, and .env in .gitignore.
- Do not build in names, addresses or paths of one specific organization.
- Test data only made up.
- A LICENSE file with the EUPL 1.2, and in every source file a short license note
  (`SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)`).
- The README explains that the license deliberately excludes the developers' liability (EUPL
  Art. 7 and 8), why rooted is therefore free and public, and invites users and organizations to
  contribute (code, tests, security checks, experience reports). Do not remove this section.
- Use only libraries whose license is compatible with the EUPL. List them in the README.
- Projects do not run under the name or logo of the VEBS but under the name of the submitting
  organization.

### Technology
- Decide the technology before writing code, based on the server the application will run on
  (docs/steckbrief.md – project brief, "Technik und Rahmen"). Record the choice with reasons in
  docs/entstehung.md and never change it without the client's approval.
- Default: Python with Flask and SQLite, on the server with Docker Compose. PostgreSQL only when
  SQLite is shown not to be enough. Only a web space package with PHP: PHP without a framework,
  PDO with placeholders, MySQL/MariaDB or SQLite. No shared data needed: HTML, CSS and JavaScript
  without any server.
- As few moving parts as possible: one application, one database, no build step for the browser
  (such as React with npm), no extra services as long as it works without them.

#### Project-specific exception "rooted" (approved by the client on 14 Dec 2026)
For this project the following applies instead of the default above:
- **Website:** Astro (statically generated) – introduction, documentation, sign-in.
- **App:** Next.js (App Router, SSR) with React.
- **Backend-as-a-Service:** Appwrite (sign-in, teams/permissions, database, file storage,
  realtime, Functions). Data access goes through Appwrite, not through an own database.
- **Own backend logic:** only Rust – as Appwrite Functions and as WebAssembly in the browser
  (shared module `core`).
- **Offline-first:** editing without internet, later sync through an Appwrite Function.
- **Language for app, website and helper scripts:** TypeScript (not JavaScript), set by the
  client on 14 Dec 2026 – also for the Astro website. Type check: `cd app && bun run typecheck`.
  Reasons in docs/entstehung.md.
- Build steps (Bun, cargo) are explicitly allowed for this.
- **Database engine: PostgreSQL (set by the client on 14 Dec 2026).** Principle: in Appwrite,
  only PostgreSQL is used unless there is another reason (performance, security or similar)
  against it (for compatibility). In detail: Appwrite itself runs with
  `_APP_DB_ADAPTER=postgresql` (not MariaDB/MongoDB); data access still through the Appwrite
  layer TablesDB. The raw "Managed PostgreSQL" of Appwrite is only chosen when a reason is
  documented (see docs/decisions/0007-postgresql.md and docs/operations.md). Implement without
  asking. Current state: the test project in Appwrite Cloud (free plan) uses TablesDB, because raw
  PostgreSQL is locked there; self-hosted operation with PostgreSQL.

Advantages that justify this exception:
- Sign-in, roles, file storage, live updates and scheduled functions are ready and tested in
  Appwrite – less self-built, security-critical code.
- Offline work and SSR (fast loading) are well possible with Next.js + IndexedDB, hardly with
  Flask without a browser build.
- Rust allows the same business rules in the browser and on the server – app and server can
  never contradict each other.
- Appwrite is open source (BSD-3) and can be self-hosted: data stays with the organization.

Still: as few extra libraries as possible, nothing loaded from other servers; new libraries only
after the careful check (see "Libraries").

**Principle "logic in Rust, look in Next.js" (client, 15 Dec 2026):**
- Everything that is logic (business rules, permissions, checks, calculations, filters, sync)
  lives in the Rust core `core` or in Rust Functions – never additionally in TypeScript. Next.js
  is responsible for the look and only calls the core (WebAssembly in the browser, core on the
  server).
- Stays in Next.js: display, texts, connection to the web server and Appwrite (sign-in cookie,
  security headers, requests). Appwrite checks sign-in, teams and permissions.
- **Do not reinvent the wheel:** before building something yourself, check whether Appwrite
  (services) or a well-known, actively maintained library can do it and fully meets our
  expectations (accessibility, privacy, offline, EUPL-compatible license, nothing from other
  servers). Then use it – after the careful check in the section "Libraries" (protection against
  fake packages).
- Load nothing from other servers (fonts, scripts, CDNs, statistics): everything is in the
  project. External services only after asking and with an entry in the README.

### Libraries (rule: docs/bibliotheken.md, if it exists)
- First use what the programming language brings. No library for something that can be written
  in a few understandable lines. Exception: never build password hashing, HTML sanitizing and
  encryption yourself; use a proven library.
- Only widespread, actively maintained libraries from the official registry (npmjs.com,
  crates.io …), never directly from an address. Check the name carefully: there are fakes with
  almost the same name, and invented package names are a known risk.
- **You may add new libraries without asking (client, 15 Dec 2026)** if you have checked them
  carefully: stability (maturity, version history, open bugs), security (known holes,
  `bun audit`, handling of reports), future (active maintenance, several maintainers, spread,
  roadmap), license (EUPL-compatible), size/dependency tree, and whether the problem cannot be
  solved in a few own lines. Record the result with reasons in docs/bibliotheken.md or
  docs/entstehung.md and add the library to the README. If there is a library-checking agent,
  let it check as well. What fails the check is not added.
- Pin versions exactly (lock file). New versions only after about 14 days, unless they close a
  security hole.

### Security
- Follow section 13 of the security recommendation (docs/sicherheitsempfehlung.md, if it exists):
  check permissions on the server on every call, database queries with placeholders, escape
  output, protection against forged forms, limits for input and uploads.
- After bigger changes and before every publication: a security pass with the security-check
  agent (otherwise task C of the security recommendation). Remind the client of it.
- Internal reports (docs/pruefbericht.md, docs/sicherheitsbericht.md, docs/steckbrief.md) are in
  .gitignore and are never published.
- Never weaken or bypass the protection rules in .claude/settings.json (docs/schutzregeln.md, if
  it exists). If the check script reports something, stop and explain to the client in simple
  words what it found.

### Maintenance status (README: "Maintenance status")
- The README says whether the project is actively maintained and when it was last updated.
- Update this entry with every change.

### Way of working
- **As few questions as possible (client, 15 Dec 2026):** do what moves the platform forward
  without asking. This explicitly includes commit, push and the **pull request to `main` at the
  end of every piece of work** – never ask for it again, just open it and give the link. Only
  ask beforehand for changes beyond the scope of the project brief and for real live data (see
  "Separation of test and live data").
- **Merging into `main` is automatic (client, 15 Dec 2026):** the workflow
  `.github/workflows/auto-merge.yml` squash-merges a pull request from a `claude/*` branch as soon
  as all checks on GitHub ("Check"/`approval`, "AI review") have passed and the branch builds on
  the current `main`. You do not have to wait for an approval; but make sure the checks turn
  green, and fix failures yourself. Changes to `.github/`, `CLAUDE.md`, `scripts/check.ts` and
  `scripts/tests/` are merged by a person.
- **Appwrite operations without asking (client, 15 Dec 2026):** all Appwrite actions (database,
  tables, storage, Functions, Sites etc.) in the test project may be done without consent, also
  writing/deleting – it is a test environment. Set up in `.claude/settings.json`
  (`mcp__Appwrite_MCP__*`). Only for the test project; the live database stays off limits.
- **Two live addresses (client, 14 Dec 2026):** `https://rooted-dev.appwrite.network` shows the
  latest state of the branch `dev`, `https://rooted.appwrite.network` only `main`. Steps for every
  change: check the work branch (tests, security) → push the same state to `dev`
  (`git push origin HEAD:dev`) → wait until the deployment is finished → test live with
  `ROOTED_SITE_URL=https://rooted-dev.appwrite.network bun scripts/check-live.ts`. After the merge
  into `main` the same with `https://rooted.appwrite.network`. The GitHub workflow "Check live"
  (`.github/workflows/check-live.yml`) does the same on every push to `dev` and `main` and opens
  an issue on failure. If something does not work as expected, open an issue.
- If docs/steckbrief.md (project brief from the start conversation) exists, stay within the
  scope agreed there. If a wish goes beyond it, tell the client before building.
- Work in small steps that the client can try out, and explain in simple words what you changed.
- Prefer simple, maintainable solutions to complex and opaque ones.
- When you make assumptions, document them explicitly.
- Point out actively when something works against shareability or privacy.
- **Changes must arrive in `main` (mandatory).** A change is only finished when there is a pull
  request for it to `main`. Open it yourself at the end of every piece of work (follow the
  pull request template) and give the client the link. Only pushing to a work branch is not
  enough – that is how changes were left behind before. Merging into `main` is done by
  `auto-merge.yml` as soon as the checks are green; check beforehand that the branch builds on
  the current `main`. At the start of every session, check briefly whether branches with commits
  that are not in `main` still exist, and tell the client.

### Ideas and wishes: first an issue, then build (mandatory)
Every new feature wish, every idea and every bug found is **first created as a GitHub issue** in
the repository – not built at once. Exception: pure small things (typos, one line of
documentation) and changes the client explicitly wants "at once"; they also get their
CHANGELOG entry.

**1. Create the issue** (through `gh api`, **in plain English**, understandable for
non-developers):
- Title: short, what is different at the end (e.g. "Contrast check for own colors").
- Text with these sections:
  - **What and why:** benefit for the organization, teachers or parents.
  - **What exactly:** scope in bullet points; what explicitly does *not* belong to it.
  - **Done when:** checkable criteria you can try out.
  - **Depends on:** other issues (`#number`), otherwise "nothing".
  - **Notes:** affected parts (`core`, app, website, Appwrite Function, schema), privacy, new
    libraries, assumptions.
- Only set existing labels (e.g. `enhancement` for wishes, `bug` for bugs, `documentation`,
  `security`, `privacy`, `accessibility`, `offline`, `operations`, `quality`,
  `waiting for decision`); new labels only after asking. If clear, assign a milestone (version).
- Search for duplicate issues first; if there is one, add to it instead of opening a new one.
- Split big wishes into several small issues that can each be tried out on their own.
- If a wish goes beyond the scope of docs/steckbrief.md, note it in the issue and tell the client.
- No real personal data, credentials or internal addresses in issues – issues become public with
  the project.
- Then tell the client, with the link to the issue.

**2. Before every implementation: check open issues and suggest an order.**
Before starting a new piece of work, read all open issues and feature requests
(`gh api "repos/{owner}/{repo}/issues?state=open&per_page=100"`; entries with `pull_request` are
pull requests, not issues) and suggest a sensible order. Criteria, in this order:
1. Security, privacy and bugs that hinder users.
2. Dependencies: foundations (e.g. `core`, schema) before what builds on them.
3. Big benefit with little effort first.
4. Bundle what belongs together, so that parts are not touched several times.
5. Fitting the version (milestone) and the scope of the project brief.

Show the client the order briefly with a reason per issue and then start (do not wait for
approval, see "As few questions as possible"). Record it **on GitHub** (board/labels, see
"Roadmap and Kanban" below). Suggest outdated or duplicate issues to the client for closing – do
not close them on your own.

**3. Build and finish.**
- Always exactly one issue after the other; commits and pull request name the issue
  (`Issue #number`, in the pull request `Closes #number`).
- Update the CHANGELOG entry with the issue number and the maintenance status in the README in
  the same step; update the status of the issue or the project board on GitHub.
- If a new idea comes up while building, it first becomes an issue again (step 1).

### Roadmap lives on GitHub, not in the project (client, 15 Dec 2026)
- The roadmap exists **only on GitHub**: issues + milestones (versions) + a **GitHub project
  board** ("Projects", views Roadmap and Board/Kanban). There is **no** `docs/roadmap.md` and no
  copy of the roadmap in the repository; documents only link to GitHub.
- Order, priority and status change there dynamically: move an issue, assign a milestone, set the
  status. If a security hole is found, an issue with the label `security` is created at once, put
  at the top of the board and built directly.
- Before any work, read the open issues and the order on the board; the board is binding.
- From this working environment, project boards cannot be created or changed through the API
  (only issues, milestones, labels). Tell the client if the board is missing or issues are not on
  it; the board's auto-add workflow adds new issues by itself.
- Use the best of GitHub (issues, board, Actions), Appwrite (sign-in, data, Functions, Sites) and
  development (tests, core in Rust) – each tool for what it does best.

### Roadmap and Kanban (client, 15/16 Dec 2026)
The process is in [`docs/workflow.md`](docs/workflow.md); in short:
- **Kanban without dates:** Backlog → Triage (evaluation) → Ready → In progress → In review →
  Done. The stage is in labels `status: …`; the workflow `kanban.yml` sets them on issues and pull
  requests by itself (link the pull request with `Closes #number`!). Closed issue = finished and
  checked.
- **You evaluate new issues (triage):** relevant? really a bug (reproduce with test data)?
  duplicate? within the scope of the project brief? small enough? Write the reason into the issue,
  set the milestone, then `status: ready`. Close what is not relevant with a reason
  (`triage: rejected`), never silently.
- **WIP limit:** at most one issue `status: in progress` per agent. Before you take one: look at
  open issues with `status: in progress` through `gh api`, so that two agents do not build the
  same thing.
- **Urgent** (security hole, outage): issue with the label `priority: urgent`, build it at once.
- **Milestones are versions** (`0.2`, `1.0`, …; "Quality (ongoing)" is not one). When all issues
  of a version milestone are closed, `release.yml` creates the release `vX.Y.0` and closes the
  milestone.
- **Quality gate before "Done":** checklist in `.github/pull_request_template.md`; problems found
  in the check become new issues. Changes to `.github/`, `CLAUDE.md` and the check scripts are
  still merged by a person.
- Project boards cannot be changed through the API from the working environment; the labels are
  the way. Optional mirroring into the board: `docs/workflow.md`.
