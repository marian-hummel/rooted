# rooted – an org chart for Christian organizations

[![Check](https://github.com/mighty-media/rooted/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/mighty-media/rooted/actions/workflows/check.yml)

<!--
  LIVE WIDGETS FROM THIRD PARTIES – only turn them on when the repository is PUBLIC.
  shields.io and star-history.com cannot read private repositories (they would show errors).
  To turn them on, remove the comment marks. If another organization takes over rooted, replace
  "mighty-media/rooted" with your own repository. See the note in the section "Privacy".

[![Last commit](https://img.shields.io/github/last-commit/mighty-media/rooted)](https://github.com/mighty-media/rooted/commits/main)
[![Commits per month](https://img.shields.io/github/commit-activity/m/mighty-media/rooted)](https://github.com/mighty-media/rooted/graphs/commit-activity)
[![Release](https://img.shields.io/github/v/release/mighty-media/rooted)](https://github.com/mighty-media/rooted/releases)
[![Open issues](https://img.shields.io/github/issues/mighty-media/rooted)](https://github.com/mighty-media/rooted/issues)
[![Stars](https://img.shields.io/github/stars/mighty-media/rooted?style=social)](https://github.com/mighty-media/rooted/stargazers)

<a href="https://star-history.com/#mighty-media/rooted&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=mighty-media/rooted&type=Date&theme=dark">
    <img alt="History of GitHub stars" src="https://api.star-history.com/svg?repos=mighty-media/rooted&type=Date" width="600">
  </picture>
</a>
-->

> **Status: in development, made-up test data only.** Reading, searching, signing in and editing
> with saving work; offline work, public links and the website will follow.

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

`bun scripts/readme-widgets.ts` creates these pictures from the project itself – nothing is loaded
from outside services. "Test share" is test code compared with the other code, **not** test
coverage.

## Where is what?
Every question has exactly one place:

| Question | Place |
|---|---|
| What is rooted, how do I install and use it? | this README |
| What should rooted be able to do (concept)? | [`docs/implementation-plan.md`](docs/implementation-plan.md) |
| How is it built, how do I extend it? | [`docs/architecture.md`](docs/architecture.md) |
| How do I set up Appwrite, the Site and the Functions? | [`docs/operations.md`](docs/operations.md) |
| How do I develop and test, how can I help? | [`CONTRIBUTING.md`](CONTRIBUTING.md) |
| Names, code style, glossary | [`docs/conventions.md`](docs/conventions.md) |
| Why was something decided this way (big decisions)? | [`docs/decisions/`](docs/decisions/) |
| With which instructions (prompts) was it made? | [`docs/history.md`](docs/history.md) |
| What changed when? | [`CHANGELOG.md`](CHANGELOG.md) |
| Where are the texts of the app, how do I add a language? | `app/messages/<language>.json`; [How to add a language](#how-to-add-a-language) |
| What comes next? | [Roadmap on GitHub](https://github.com/mighty-media/rooted/milestones) (issues, milestones, project board) |
| How do issues, checks and releases work? | [`docs/workflow.md`](docs/workflow.md) |
| What should a new feature look like? | Mockup in OpenPencil; how it works: [`docs/workflow.md`](docs/workflow.md) ("Design first") |
| How were the names moved to English? | [`docs/contract-mapping.md`](docs/contract-mapping.md) |
| Report a security hole | [`SECURITY.md`](SECURITY.md) |
| Rules for working with AI | [`CLAUDE.md`](CLAUDE.md) |

Since 15 Dec 2026, all code, comments and documents are in English; since 16 Dec 2026 also issues,
labels, pull requests and the rules for AI agents (`CLAUDE.md`). Texts in the app stay available
in German and English.

## What does the app do, and who is it for?
An org chart for Christian schools, kindergartens and organizations, built as an upside-down tree:
the root is Jesus, and leaders sit *below* the people they serve (servant leadership). You can add,
search and filter staff. Departments (for example secondary school, kindergarten, administration)
are shown as groups. Fonts, colors and logo can be matched to your own design. Planned: working
without internet, taking data from HR software (through the standard interface SCIM) and sharing
publicly with content you choose.

## How the project is organized
```
core/                  Rust: all business rules (tree, permissions, changes, sharing, display, sync)
core-wasm/             the same core as WebAssembly for the browser
functions/             Appwrite Functions in Rust: changes (the one way to write), cleanup (storage)
app/                   Next.js app in TypeScript (runs with Bun)
appwrite.config.json   tables and storage buckets for Appwrite
appwrite/migrations/   scripts that move existing data to a new schema (tested on the test project first)
scripts/               test data, check command, build and packaging helpers, README pictures (TypeScript)
docs/                  documentation (see "Where is what?"); widgets/ = generated pictures
```

## Requirements
- **Bun** version 1.4 or newer (https://bun.sh) – for the app, the scripts and the tests. Bun is a
  JavaScript runtime that runs TypeScript directly. Node.js is not needed.
- **Rust** (current stable version, https://rustup.rs); for the Functions and WebAssembly also
  Rust 1.83 (details in [`CONTRIBUTING.md`](CONTRIBUTING.md)).
- For running it: an **Appwrite** project, self-hosted with PostgreSQL as the database engine, or
  Appwrite Cloud (Frankfurt region).

## Installation
1. Create an Appwrite **test project**, create the tables and upload the made-up test data, set up
   the app as a Site and the Functions – step by step in [`docs/operations.md`](docs/operations.md).
   The live project exists only on the server.
2. Try it out locally:
   ```bash
   cd app && bun install --frozen-lockfile
   ```
   ```bash
   cd app && bun --bun run dev
   ```
   The app then runs at http://localhost:3000 (credentials only through `.env`).

## Configuration
Only through environment variables, template: [`.env.example`](.env.example). Without an explicit
live setting (`ROOTED_ENVIRONMENT=live` **and** `ROOTED_LIVE_CONFIRMED=yes`), the test database is
always used. Names of people without consent are hidden in every environment; only the extra test switch `ROOTED_TEST_SHOW_ALL_NAMES=yes` (test environment only) shows all made-up names. Credentials never belong in the project. Since 15 Dec 2026 the variables have English
names (for example `ROOTED_ENVIRONMENT` instead of `UMGEBUNG`); to switch an older installation, see
[`docs/contract-mapping.md`](docs/contract-mapping.md#environment-variables-and-script-options).

## How to use it
- **Install as an app:** in the browser choose "Install app", on the iPhone share icon → "Add to
  Home Screen". Without internet the app so far only shows a notice page.
- **Move/zoom:** drag, mouse wheel/trackpad, Ctrl + mouse wheel, two-finger pinch, buttons at the
  bottom center.
- **Tap a leader:** folds the people below them in or out; the "i" opens tasks and symbols.
- **Search (top center):** type, or press `/` or Ctrl+K; filters through the icon on the right;
  Enter jumps to the result.
- **Settings (top right):** style (*like a tree* or *plain*), fonts, colors, logo, languages. If
  colors are hard to read (contrast below WCAG AA), a note appears. With the permission "edit
  appearance", "Save for everyone" stores the look for the whole organization (the logo stays on the
  device). The display language follows the browser.
- **Legend (bottom right):** department colors, markers, symbols.
- **Sign in / sign out (top right):** email and password. The organization creates accounts in
  Appwrite (member of the organization's team). Signing out deletes the local data on the device.
- **Edit (bottom left, only with permission):** add positions, move them (drag a card onto its new leader, or use the field "Lead"; a card dropped on Jesus goes to the top level),
  department, title, tasks, symbols, marker, person (first/last name), remove; "Save" writes to
  the server.
- **Change log (top right, admins only):** the latest changes with the user ID (no name).
- **Permissions:** one organization is one Appwrite team, each permission is a team role
  ([`docs/architecture.md`](docs/architecture.md), section "Permissions").

## How to add a language
The texts of the app (buttons, notices, error messages) are in `app/messages/<language>.json`,
one file per language, German (`de.json`) is the source. They are managed with
[inlang](https://inlang.com) (an open format for translations) and compiled with Paraglide JS
([decision 0011](docs/decisions/0011-localization-with-inlang.md)).
1. Add the language code (e.g. `fr`) to `locales` in `project.inlang/settings.json`.
2. Translate in the browser with the inlang editor "Fink"
   ([CONTRIBUTING.md](CONTRIBUTING.md#translating)) – or copy `app/messages/en.json` to
   `app/messages/fr.json` and translate the texts. Keep placeholders such as `{count}` exactly as
   they are.

Nothing else: the texts are compiled automatically before every build and check (`bun run messages`,
needs network); the CI fails if a text is missing.

No code change is needed. The app shows a language when the organization has switched it on and
the browser asks for it; otherwise German. Right-to-left languages (Arabic, Hebrew …) are shown
right to left. The contents (positions, departments) are translated in the data, not here (#45).

## Privacy
- All data (names, positions, later photos) is stored in the organization's Appwrite – self-hosted,
  or Appwrite Cloud in Frankfurt with a data processing agreement. Files are stored encrypted there
  and checked for viruses. Members do not see the email addresses of other members.
- The **app** sends no data to external AI services or to servers in the USA and loads nothing from
  other servers (fonts, scripts and the Rust core come from your own server).
- The org chart sends only the displayed fields to the browser (no email addresses, timestamps or
  permissions). Without signing in, outside the test environment, names are only shown for people
  with "public display allowed". This rule lives in one place in the Rust core
  (`core/src/display.rs`).
- The change log (table `change_log`) stores only the user ID, not the name or email address; only
  admins can read it.
- The cache of the installed app holds only program files, no data of the organization.
- Only the **AI review on GitHub** sends code to AI services, and only the changes of a code pull
  request (documentation-only pull requests get no AI review): to **Groq** (Groq, USA; free tier, no
  payment data) and **GitHub Models** (Microsoft, USA; free quota) on every code pull request, and
  to the **Anthropic API** (Claude, USA)
  only for security-relevant changes or as a backup. Acceptable because the repository and its pull
  requests are public anyway and hold only made-up test data. To turn it off, delete
  `.github/workflows/review.yml`; details in [decision 0010](docs/decisions/0010-ai-review-with-backups.md).
- The commented-out badges (shields.io, star-history.com) would, when turned on, only pass on the
  public repository name; GitHub loads them through its own proxy.
- **Mockups in OpenPencil** (drawn before coding, external service `cloud.openpencil.dev`) contain
  only made-up data. They are stored with the OpenPencil service, not in this repository.
- **Translating the interface** with the inlang editor "Fink" (external service, in the
  translator's browser) handles only the texts in `app/messages/`, never data of an organization.
  If machine translation is used later, it too sends only these interface texts.
- At the moment only **made-up test data** is used.

## Known limits
- The org chart can be read without signing in; signing in only unlocks editing.
- Saved are the structure, the content of positions and **one** person per position; photos,
  consent and several people per position will follow.
- A successful write with a real user session has not been tried yet; neither whether Appwrite
  reliably reports changes to the same organization at the same time as a conflict.
- The display handles at most 10,000 positions and 10,000 people per organization; more is refused with a clear message (#146).
- At most 40 changes per save (Appwrite: 100 operations per transaction in the smallest plan).
- Profile pictures are generated placeholders.
- Building the app needs network: the interface texts are compiled with an inlang plugin from a
  CDN (decision 0011). The finished app loads nothing from it.
- Failed sign-ins are counted in the memory of each server instance (#165). With several instances
  the limit is higher, and a restart resets it.
- Signed-in users could upload files without linking them to a person (cleanup: #18).
- The Content Security Policy allows inline styles (`style-src 'unsafe-inline'`) for the
  organization's colors; scripts stay strictly blocked.
- `.claude/settings.json` allows the AI all Appwrite calls without asking – **remove this when you
  connect a live database.**

## Libraries used
<details>
<summary>Open the tables (Rust core and Functions, app)</summary>

Rust (core, Functions), pinned in `Cargo.lock`:

| Library | Version | Used for | License |
|---|---|---|---|
| serde, serde_json | 1.0.228, 1.0.157 | reading and writing JSON | MIT or Apache-2.0 |
| openruntimes-types-for-rust (in code: `openruntimes`) | 1.0.3 | connects the Functions to the Appwrite runtime (Functions only) | MIT |
| appwrite (official Rust SDK) | 0.20.0 | tables, teams and transactions (Functions only) | BSD-3-Clause |
| tokio | 1.53.3 | runs the SDK (the SDK brings it anyway) | MIT |
| wasm-bindgen | 0.2.130 | the core as WebAssembly (only `core-wasm`) | MIT or Apache-2.0 |
| (indirect) e.g. serde_core, itoa, memchr, zmij, reqwest, hyper, rustls | see `Cargo.lock` | JSON; HTTP and TLS for the SDK | MIT / Apache-2.0 / BSD / ISC / Unicode-3.0 / Unlicense |

App (`app/`), pinned in `app/bun.lock`:

| Library | Version | Used for | License |
|---|---|---|---|
| next | 16.4.6 | app framework (creates pages on the server) | MIT |
| react, react-dom | 19.2.9 | user interface | MIT |
| typescript | 6.0.3 | type check (development only) | Apache-2.0 |
| @types/react, @types/react-dom, @types/node | 19.2.18, 19.2.7, 22.20.7 | type descriptions (development only; no Node.js) | MIT |
| (indirect) csstype, undici-types | 3.2.4, 6.21.0 | needed by the type descriptions (development only) | MIT |
| @inlang/paraglide-js | 3.2.2 | compiles the interface texts in `app/messages/` into small functions (development only; runs before every build) | MIT |
| (indirect, for Paraglide) e.g. @inlang/sdk, @lix-js/sdk, kysely, oxc-minify, binaryen, @bytecodealliance/jco-transpile | see `app/bun.lock` | reading the inlang project, building the output (development only) | MIT / Apache-2.0 / BSD-2-Clause |

Tools, not in the app: `wasm-bindgen-cli` 0.2.130 (MIT or Apache-2.0) to build the WebAssembly
core; on GitHub `actions/checkout` v4.4.0 (MIT, pinned to a commit), `oven-sh/setup-bun` v2.2.0 (MIT, pinned to a commit; installs Bun 1.4.4, replaces `npm install`) and, for the AI
review, `anthropics/claude-code-action` (MIT, pinned to the commit of v1.0.294) with the Anthropic API
and GitHub Models and Groq, both called with `curl` (services, no code in the project). The inlang
tools (Fink, the Paraglide compiler) load the file-format plugin `@inlang/plugin-message-format`
4.6.3 (MIT) from `cdn.jsdelivr.net`; the app itself does not. Security
scans on GitHub (#137): `gitleaks` v8.30.1 (MIT) and `cargo-audit` 0.23.0 (MIT or Apache-2.0),
both built from source with a fixed version; nothing of them ends up in the app.

All licenses are compatible with the EUPL 1.2. Versions are pinned exactly and are at least 14 days
old. For the Functions, older versions were chosen on purpose that still build with Rust 1.83.
TypeScript 6 instead of 7: the last version written in JavaScript, no extra packages. More libraries
(Appwrite CLI, Astro …) are proposed in the [roadmap on GitHub](https://github.com/mighty-media/rooted/milestones)
and are only added after a careful check.
</details>

## Maintenance status
Actively developed. Last updated: 17 Dec 2026 (automatic security scans that block the merge: secret scan and `cargo audit`, #137; `serde_json` 1.0.157 closes three security holes, #216; interface texts with inlang and Paraglide JS, Fink can open the project, #214; AI review: diff measured against `main`, a free PASS on a cut-off diff no longer approves alone, Groq retry on rate limit, #200; review rules and agent settings always from `main`, #168; neutral sample data, #143; OpenPencil connected; English clean-up, #126; workflows tidied up: no `dev` branch, one issue for live check failures, kanban fixed, fewer pull requests merged by hand, weekly platform tests #183 and branch cleanup, Gemini removed, design tool OpenPencil; `docs/entstehung.md` renamed to `docs/history.md`, Penpot tools allowed without asking; all UI texts in one place, #175; repository moved to `mighty-media/rooted`; AI review fixes: verdicts in any spelling, merge after code scanning; deleted teams cannot open old data, #170; Groq added as a free AI reviewer; AI review with free backups: GitHub Models and Google Gemini on every code pull request, Claude only for security-relevant changes, no AI review for documentation only, #193; AI review updated; GitHub rules and workflows tidied up: AI review fixed and cheaper, faster checks with caches, design first in Penpot for UI features, release titles "Version X.Y.Z", safer auto-merge, storage cleanup started from GitHub; creating positions checked like editing, random IDs for people, #172; no upload into the buckets for every user, #171; old German names removed from the test project; GitHub checks install Bun without npm; Kanban automation and releases from milestones, #135; auto-merge security pass and label rule, #133, #134; project tidied up: one place per topic, shorter
docs, #126; before that: org chart and consent prepared in the Rust core, #119; whole project
renamed into English).

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md) (report bugs, suggest changes, develop and test),
[SECURITY.md](SECURITY.md) (report security holes privately) and the decision notes in
[docs/decisions/](docs/decisions/).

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
