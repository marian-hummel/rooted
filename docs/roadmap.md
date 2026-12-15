# Roadmap – what comes next

> Last updated: 15 Dec 2026 · License: EUPL 1.2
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
5. Optional: a second view **Table**, grouped by **Labels** (for example `sicherheit`, `offline`).

The board itself can only be created in the browser (the GitHub access of this work environment
only allows issues, milestones and labels).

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

After that: operating guide (#65), security review, publication in the VEBS code pool.

### C. Missing features for version 1 (milestones 2 and 4)

| Issue | Content | Depends on |
|---|---|---|
| [#40](https://github.com/marian-hummel/rooted/issues/40) | Edit **and save** people and positions | #9, #10 |
| [#41](https://github.com/marian-hummel/rooted/issues/41) | Move by dragging, and "choose a new lead" (accessible) | #40, #12 |
| [#42](https://github.com/marian-hummel/rooted/issues/42) | Upload photos – only with consent | #10 |
| [#43](https://github.com/marian-hummel/rooted/issues/43) | Save the appearance on the server | #10 |
| [#44](https://github.com/marian-hummel/rooted/issues/44) | Manage members and permissions in the app | #10 |
| [#45](https://github.com/marian-hummel/rooted/issues/45) | Maintain content in several languages | #11 |
| [#46](https://github.com/marian-hummel/rooted/issues/46) | Change log for admins | #9, #18 |
| [#47](https://github.com/marian-hummel/rooted/issues/47) | Privacy package (access requests, export, deletion concept, templates) | – |
| [#61](https://github.com/marian-hummel/rooted/issues/61) | Security headers and Content Security Policy | – |
| [#64](https://github.com/marian-hummel/rooted/issues/64) | Harden sign-in (two-factor sign-in for admins) | #10 |

### D. Local-first (milestone 3, adds to #12 and #13)

"Local-first" means: the data lives on the device first, so you can work without internet.

| Issue | Content |
|---|---|
| [#36](https://github.com/marian-hummel/rooted/issues/36) | **Storage interface**: one contract for IndexedDB (browser) and SQLite (apps) – the basis for everything else |
| [#37](https://github.com/marian-hummel/rooted/issues/37) | Make the sync visible: status, "not applied" |
| [#38](https://github.com/marian-hummel/rooted/issues/38) | Protect local data: delete it when signing out and when a membership is removed |
| [#39](https://github.com/marian-hummel/rooted/issues/39) | Photos and fonts offline (cache with a limit) |

Guideline: **Appwrite stays the source that counts** (permissions, rules, storage); every device
has a complete local copy of its organization and an outbox. There is exactly one way to write
(`Change` → Function `changes`), online and offline.

### E. Desktop and mobile (milestone 6)

Recommendation (waiting for a decision in [#26](https://github.com/marian-hummel/rooted/issues/26)):
**first an installable web app (PWA), then Tauri 2** for Windows, macOS, Linux, Android and iOS.
Reasons: in Tauri the Rust core runs **natively** (the same rules as on the server), the React
user interface is reused, the apps are very small (they use the system's web view instead of
shipping their own browser), and by default Tauri forbids everything that is not explicitly
allowed. Also compared: Capacitor/Ionic (good for mobile, desktop only through Electron), React
Native (the user interface would have to be rewritten) and Electron (large, more security
pitfalls). Comparison table in the issue.

| Order | Issue | Content |
|---|---|---|
| 1 | [#26](https://github.com/marian-hummel/rooted/issues/26) | Decision on Tauri 2 (approval needed) |
| 2 | [#27](https://github.com/marian-hummel/rooted/issues/27) | Installable web app (PWA) |
| 3 | [#33](https://github.com/marian-hummel/rooted/issues/33) | Touch and mobile user interface |
| 4 | [#28](https://github.com/marian-hummel/rooted/issues/28) | User interface for a static export (one code base) |
| 5 | [#29](https://github.com/marian-hummel/rooted/issues/29) | Tauri desktop basic framework with strict security rules |
| 6 | [#30](https://github.com/marian-hummel/rooted/issues/30) | Native data storage (SQLite) and sync in Rust |
| 7 | [#31](https://github.com/marian-hummel/rooted/issues/31) | Sign-in in the apps (system browser, deep link, keychain) |
| 8 | [#32](https://github.com/marian-hummel/rooted/issues/32) | Tauri mobile (Android, iOS) |
| 9 | [#34](https://github.com/marian-hummel/rooted/issues/34) | Compatibility targets and tests on all browser engines |
| 10 | [#35](https://github.com/marian-hummel/rooted/issues/35) | Sign, distribute and update safely |

### F. Operation and maintenance (milestone 7)

[#65](https://github.com/marian-hummel/rooted/issues/65) Operating guide ·
[#66](https://github.com/marian-hummel/rooted/issues/66) Backups with a restore test ·
[#67](https://github.com/marian-hummel/rooted/issues/67) Versions and releases ·
[#68](https://github.com/marian-hummel/rooted/issues/68) Monitoring without third parties ·
[#69](https://github.com/marian-hummel/rooted/issues/69) Performance budget (1,000+ people) ·
[#63](https://github.com/marian-hummel/rooted/issues/63) SBOM (list of all parts of the software) and proof of origin

### Q. Quality and security – ongoing, alongside all phases (milestone Q)

| Topic | Issues |
|---|---|
| **Tests** | [#48](https://github.com/marian-hummel/rooted/issues/48) Test strategy · [#49](https://github.com/marian-hummel/rooted/issues/49) End-to-end incl. offline/conflict · [#50](https://github.com/marian-hummel/rooted/issues/50) Test coverage · [#51](https://github.com/marian-hummel/rooted/issues/51) Accessibility · [#52](https://github.com/marian-hummel/rooted/issues/52) Contract tests core native/WASM/Function |
| **Clean code** | [#53](https://github.com/marian-hummel/rooted/issues/53) Formatting/linting (Biome) · [#54](https://github.com/marian-hummel/rooted/issues/54) Type check (planned with JSDoc; now done with TypeScript) · [#56](https://github.com/marian-hummel/rooted/issues/56) One check command, local = CI · [#57](https://github.com/marian-hummel/rooted/issues/57) Dependabot with 14 days waiting time, license check |
| **Documentation** | [#55](https://github.com/marian-hummel/rooted/issues/55) Decision notes (ADR) · [#58](https://github.com/marian-hummel/rooted/issues/58) Handbook for users, admins, developers · [#59](https://github.com/marian-hummel/rooted/issues/59) CONTRIBUTING, SECURITY, templates |
| **Security by design** | [#60](https://github.com/marian-hummel/rooted/issues/60) Threat model · [#61](https://github.com/marian-hummel/rooted/issues/61) CSP and security headers · [#62](https://github.com/marian-hummel/rooted/issues/62) CodeQL, secret scan, harden workflows · [#64](https://github.com/marian-hummel/rooted/issues/64) Two-factor sign-in for admins · [#38](https://github.com/marian-hummel/rooted/issues/38) Protect local data |

**Proposal for the next steps without a new library:** #48, #55, #56, #59, #60, #61, #62
(settings), #36, #27 – they make everything later safer and easier.

### Later (after version 1)
[#70](https://github.com/marian-hummel/rooted/issues/70) Print/PDF export ·
[#71](https://github.com/marian-hummel/rooted/issues/71) History

### Labels
The labels on GitHub keep their German names: `qualität` (quality), `sicherheit` (security),
`datenschutz` (privacy), `offline`, `desktop/mobil` (desktop/mobile), `betrieb` (operation) (new),
as well as `enhancement`, `documentation`, `accessibility` and `wartet auf Entscheidung` (waiting
for a decision: needs approval of a library or a decision).

## Always

- Update README, CHANGELOG, `entstehung.md` and this roadmap in the same step as the code.
- Libraries only after approval, with exact versions, at least 14 days old.
- New business rules always go into the core first, with a test – never only into the user
  interface or the Function.
- Every change goes through a pull request to `main`; the automatic check must be green.
- Every change comes with tests; every bug that is found gets a test first.
- Security by design: for new building blocks, first extend the threat model (#60).
