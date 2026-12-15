# Roadmap – what comes next

> Last updated: 14 Dec 2026 · License: EUPL 1.2
> Every step is a GitHub issue (feature request) and ends with something you can
> **try out** or check. New libraries only after approval (CLAUDE.md).
> After every larger phase: security review (agent *sicherheits-pruefer*, or task C).

## The roadmap on GitHub

GitHub is what counts: every step is an issue, and the phases are
[milestones](https://github.com/marian-hummel/rooted/milestones). This file is the overview to
read, and it is updated in the same step.

To set up a project board (tab "Projects") – once, about 2 minutes:
1. In the repository, open the tab **Projects** → **New project** → template **Roadmap**.
2. Name, e.g. "rooted Roadmap" → **Create project**.
3. At the bottom click **+ Add item** → type `#` → choose the repository `rooted` → add all open
   issues (or, in the project settings under **Workflows**, turn on "Auto-add to project" for this
   repository; then new issues are added by themselves).
4. Choose the view **Board** and group by **Milestone** – this gives the order shown below.

## Done

| Phase | Result |
|---|---|
| 0 Foundations | Plan, technology decision, project rules |
| 1 Core | Tree, permissions, security tests and random tests |
| 1a Move to Appwrite | Permissions = team roles, one way to write (`change`), row permissions from the core, schema as `appwrite.config.json`, automatic check. See [`architecture.md`](architecture.md). |
| 2 First application | Next.js app (read only) with search, settings, editing a draft; automatic deploy from `main` through Appwrite Sites; runs with Bun |
| 3 Core basics (milestone 1) | Contrast check (#4), share filter (#5), offline sync (#6), translated error codes (#7), test data upload (#8) |
| 4 Function `changes` (#9) | Rust Function: membership → role → core checks → one transaction; packaged for Appwrite, built with Rust 1.83 in the automatic check. Set up in the test project through Git; the app saves the structure through it |
| 5 Core in the browser (#12) | `core-wasm` with wasm-bindgen; built with Rust 1.83, the result is checked in and rebuilt in the automatic check; contrast warning in the settings. Buttons by permission and the pre-check while editing follow with sign-in (#10) and offline work (#13) |
| 6b Appearance (#43) | "Save for everyone": colors, fonts, languages in `appearance.theme_json`; permission and contrast checked with the core, written with the user's session; the logo stays on the device |
| 6a Sign-in (#10) | Email/password through Appwrite, httpOnly cookie, roles from the team membership, edit button by permission, signing out deletes local data; saving the structure through the Function (set up in the test project through Git). Continued in #40 (save content), #43 (appearance), #64 (harden sign-in) |
| 6 Target schema (#11) | Migration 002 using `fetch`: list columns, one team per organization, row permissions from the core, the roles table is removed; applied in the test project |
| 2a Merge | All development branches on `main`; schema = what the test project really has; app in the automatic check |

## Order of the work

### A. Without a new library – ✅ done (14 Dec 2026)

| No. | Issue | Why first |
|---|---|---|
| 1 | [#4](https://github.com/marian-hummel/rooted/issues/4) Contrast check (WCAG AA) in the core | Small, a pure business rule, accessibility |
| 2 | [#5](https://github.com/marian-hummel/rooted/issues/5) Filter for share links in the core | The data protection heart of sharing, can be tested without Appwrite |
| 3 | [#6](https://github.com/marian-hummel/rooted/issues/6) Hybrid logical clock and conflict rules | Basis for offline work; test the hardest logic well first |
| 4 | [#7](https://github.com/marian-hummel/rooted/issues/7) Translate error codes (de/en) | So that rejections are understandable as soon as saving works |
| 5 | [#8](https://github.com/marian-hummel/rooted/issues/8) Upload test data to the test project | Test project with made-up data that can be recreated at any time |

### B. Waiting for approval or a decision (label "wartet auf Entscheidung", waiting for decision)

| No. | Issue | What is missing |
|---|---|---|
| 6 | [#9](https://github.com/marian-hummel/rooted/issues/9) Function `changes` (Rust) | ✅ done (14 Dec 2026) |
| 7 | [#10](https://github.com/marian-hummel/rooted/issues/10) Sign-in in the app | ✅ done (14 Dec 2026) |
| 8 | [#11](https://github.com/marian-hummel/rooted/issues/11) Move the test database to the target schema | ✅ done (14 Dec 2026), including the "contract" step in the test project |
| 9 | [#12](https://github.com/marian-hummel/rooted/issues/12) Core as WebAssembly | ✅ done (14 Dec 2026) |
| 10 | [#15](https://github.com/marian-hummel/rooted/issues/15) Function path `create-organization` | ✅ done (14 Dec 2026): only with the label `operator` |
| 11 | [#13](https://github.com/marian-hummel/rooted/issues/13) Work offline | builds on 3, 6, 9 |
| 12 | [#14](https://github.com/marian-hummel/rooted/issues/14) Public sharing | builds on 2 and 6; maybe `sha2` |
| 13 | [#16](https://github.com/marian-hummel/rooted/issues/16) SCIM and CSV import | Find out how the Atlantis export works |
| 14 | [#18](https://github.com/marian-hummel/rooted/issues/18) Function `cleanup` | Decide the deletion periods |
| 15 | [#17](https://github.com/marian-hummel/rooted/issues/17) Website with Astro | Approval: `astro` |

After that: operating guide (self-hosting or Cloud Frankfurt, backups, domains),
security review, publication in the VEBS code pool.

## Always

- Update README, CHANGELOG, `entstehung.md` and this roadmap in the same step as the code.
- Libraries only after approval, with exact versions, at least 14 days old.
- New business rules always go into the core first, with a test – never only into the user
  interface or the Function.
- Every change goes through a pull request to `main`; the automatic check must be green.
