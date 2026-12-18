# Contributing to rooted

Thank you for wanting to help! rooted is an org chart (organization chart) for Christian
organizations (schools, kindergartens). It is shared in a public code pool. You do not need to be a
developer: bug reports, wishes and better documentation help, too. Where to find which document:
README, section "Where is what?".

## Report a bug or ask for something
Open an **issue** (a ticket on GitHub; forms are ready). Say in simple words what you expected and
what happened. **No real personal data, passwords or internal addresses** in issues, screenshots or
examples. Use made-up data instead (see `scripts/test-data/`).

Please do **not** report **security holes** as a public issue. Report them privately (see `SECURITY.md`).

## Rules for changes
1. Small steps that can be tried out one by one: one issue, one pull request.
2. Work only with the **test database** (made-up data). Credentials never go into the project:
   settings only through environment variables (`.env.example`); `.env` stays out of Git.
3. Business rules (permissions, tree rules) live **only in the Rust core** (`core/`). App and
   Function use the same code. A new kind of change = a new variant in `Change`; the compiler then
   shows every place that needs work. The server checks permissions on **every** call, limits
   inputs and escapes outputs.
4. **Documentation in the same step:** `CHANGELOG.md` (one short entry: what, why, issue), the date
   in "Maintenance status" in `README.md`, for a new task `docs/history.md`, for a big, lasting
   decision `docs/decisions/`. One place per topic – link instead of copying.
5. Put the **license header** into every new source file (line `SPDX-License-Identifier: EUPL-1.2`).
6. **New libraries** only after a careful check: check the name closely (there are fakes with almost
   the same name), the license must work with the EUPL, pin the exact version, load nothing from
   other servers.
7. Temporary things (notes, trial scripts, reports) do not belong in the repository.
8. **Everything in plain English:** code, comments, documents, commit messages, issues, issue
   comments, pull requests and labels. Only the texts users see in the app are translated
   (`app/messages/<language>.json`, see "Translating" below).

Names, style and the glossary: see `docs/conventions.md`.

## Development and testing
Run all commands in the project folder. One command checks everything like the CI (the automatic
checks on GitHub). If it passes, the CI will pass too:
```bash
bun scripts/check.ts
```
With `--fast` it skips the slow builds with Rust 1.83 and WebAssembly; with `--part=core` or
`--part=app` it checks only one part. The single commands:

| Command | What it does |
|---|---|
| `cargo test` | Rust tests (tree, permissions, security, test data) |
| `cargo clippy --all-targets -- -D warnings` / `cargo fmt` | check the Rust code for typical mistakes / format it |
| `bun test scripts/tests/` | schema, test data, project rules (no secrets, nothing loaded from other servers, license headers) |
| `cd app && bun install --frozen-lockfile` | install exactly the versions from `app/bun.lock` |
| `cd app && bun test tests/` | app tests |
| `cd app && bun run typecheck` | type check of the app, its tests and the helper scripts |
| `cd app && bun --bun run dev` | start the app locally at http://localhost:3000 (credentials only through `.env`) |
| `bun scripts/create-test-data.ts` / `bun scripts/create-test-data-large.ts` | create the made-up test data again |
| `bun scripts/build-core-wasm.ts` | build the core as WebAssembly again – needed after every change to the core |
| `bun scripts/package-function.ts changes` | package the Function with a copy of the core into `dist/` |
| `bun scripts/readme-widgets.ts` | create the README pictures again (`--check`: only report; the roadmap picture needs `gh`) |

Once, for WebAssembly and the Functions (Appwrite only offers Rust 1.83):
```bash
rustup toolchain install 1.83 && rustup target add wasm32-unknown-unknown --toolchain 1.83
```
```bash
cargo install wasm-bindgen-cli --version =0.2.130 --locked
```

TypeScript only checks while developing, not while the app runs. That is why data from outside is
still checked in the code and in the Rust core.

## Automatic checks on GitHub
- `check.yml`: calls `scripts/check.ts`, plus `bun audit`; on pull requests, pushes to `main`,
  weekly and by hand. The job `security` scans every new commit for secrets (gitleaks) and the Rust
  crates for known holes (`cargo audit`); a finding makes `approval` red (#137). Locally:
  `cargo install cargo-audit --version =0.23.0 --locked && cargo audit`. Rust and Bun downloads and build results are cached. A pull request that
  changes only documentation (`*.md`, `docs/**`) runs only `bun test scripts/tests/`. The job
  **Approval** always reports and only passes when every job that had to run passed.
- `review.yml`: AI review of code pull requests (comments only; none for documentation only) by
  GitHub Models and Groq, plus Claude for security-relevant files or as a backup. After
  the first review, a new push is reviewed only for its new changes. The diff is measured against
  the merge base with `main`; a diff bigger than the free reviewers see needs Claude (#200). Rules
  and agent settings come from `main`, not from the pull request (#168). Rules for all reviewers:
  `.github/ai-review-rules.md`; details in `docs/workflow.md` ("Saving tokens").
- `auto-merge.yml`: merges `claude/*` pull requests with squash once all checks are green **and**
  the summary check `approval` exists and has passed. Pull requests that change the check rules
  themselves (`.github/workflows/`, `.github/scripts/`, `.github/ai-review-rules.md`,
  `.claude/settings*.json`, `CLAUDE.md`, `scripts/check.ts`, changed or deleted files in
  `scripts/tests/` – new test files are fine; also when a file is renamed) are **never** merged automatically – a person looks at them. Why: the checks
  run in the version of the pull request, so without this rule a pull request could weaken its own
  check and then pass it. After its own merge it moves the linked issues to "done", checks for a
  finished release and starts the live check (a merge by the workflow starts no other workflows).
- `check-live.yml`: checks the published Site after every push to `main` (there is no `dev` branch);
  failures go into one issue "Live check failed", which closes itself when the check passes again.
- `platforms.yml`: core and app tests on Linux, Windows and macOS – weekly, by hand and for release
  tags, not on pull requests and not a required check (#183).
- `branch-cleanup.yml`: deletes stale branches once a week (see `docs/operations.md`, section 6).
- `kanban.yml`, `release.yml`: board stages and releases (see [`docs/workflow.md`](docs/workflow.md)).
- `cleanup.yml`: starts the Appwrite Function `cleanup` (see `docs/operations.md`, section 6).
- The README pictures (`docs/widgets/`) are made by hand with `bun scripts/readme-widgets.ts`.

## What the security tests protect
- **Permissions:** for all combinations of permissions, actions, data source modes and departments:
  whoever may not read may not change anything; in synced mode nobody changes the structure by
  hand; department borders hold; a new account may only read; misspelled team roles give nothing.
- **Tree:** the root "Jesus" cannot be changed or imitated; hostile IDs are rejected; loops are
  impossible; tens of thousands of random changes never make the tree invalid.
- **Overload:** 50,000 positions are checked within seconds; deeply nested JSON gives an error, not
  a crash.
- **Appwrite configuration:** core and `appwrite.config.json` know the same tables; only row
  permissions; no dangerous file types; virus scan and encryption on; the project ID ends with `-test`.
- **Security headers:** Content Security Policy with a nonce, no `eval`, no embedding in other sites
  (`app/tests/security.test.ts`).
- **Project:** no `.env` or key files, no secrets, nothing loaded from other servers.

Details are in the comments at the top of `core/tests/security.rs` and
`scripts/tests/repo-security.test.ts`. These tests do **not** replace the security review before a
release.

## Pull request
Say briefly what changes and why, and tick the checklist of the template. A pull request is merged
only when all checks are green.

## Behavior
We treat each other with respect and kindness, especially because organizations with different
levels of knowledge work together here.

## License
By contributing, you agree that your contribution is published under the **EUPL 1.2** (see `LICENSE`).

## Translating
The texts of the app are in `app/messages/<language>.json` (German `de.json` is the source). The
inlang project is `project.inlang/settings.json` at the root of the repository.
- **In the browser with Fink** (inlang's editor, no programming needed): open
  [fink.inlang.com](https://fink.inlang.com), sign in with GitHub and open this repository. Fink
  finds the project, shows every text next to the German one and opens a pull request with your
  changes. Keep placeholders such as `{count}` or `{value}` unchanged.
- **By hand:** edit the JSON file in any editor.
- That is all: the texts are compiled automatically before every build, check and test
  (`bun run messages`, needs network for the inlang plugin). The CI fails if a text is missing in a
  language or a placeholder differs.
- A new language: README, "How to add a language".
