# How work flows: Kanban, quality gates, releases

This is the single place that explains how issues, pull requests, milestones and releases fit
together. The roadmap itself lives only on GitHub (issues, milestones, the Project board), not in
this repository. No dates and no sprints: only *what is next, what is done, what is checked*.

## Stages

| Stage | Label | Meaning | Who moves it |
|---|---|---|---|
| Backlog | `status: backlog` | Raised, not evaluated yet | automatic (new issues start in triage; old ones sit here) |
| Triage | `status: triage` | Evaluation: relevant? really a bug? duplicate? in scope (project brief, `docs/steckbrief.md`)? needs a library or a decision? | automatic on open; evaluation by an agent (later: a human for decisions) |
| Ready | `status: ready` | To do. Evaluated, acceptance criteria clear, next in line | the evaluating agent |
| In progress | `status: in progress` | Being built. **At most one per agent** (WIP limit) | automatic when a draft pull request names the issue |
| In review | `status: in review` | Built; pull request open; quality gate running | automatic when the pull request is ready |
| Done | `status: done` (issue closed) | Merged, all checks green, live check passed | automatic on merge |
| Blocked | `status: blocked` | Waits for a decision or another issue | whoever finds the block |

Side labels: `priority: urgent` (jumps to the top, e.g. a security hole: create the issue, label
`security` or urgent, work on it at once), `needs info` (author must add details), `triage:
rejected` (not relevant, duplicate, out of scope; closed with a reason, never silently).

## Evaluation (triage)
Every new issue gets `status: triage`, a duplicate hint and, if it is too short, `needs info`.
The evaluating agent then decides and writes the reason into the issue:
1. **Relevant and correct?** For bugs: reproduce it with the made-up test data. If it is not a bug, close as *not planned* with `triage: rejected`.
2. **Duplicate?** Close and point to the other issue.
3. **In scope?** Anything beyond `docs/steckbrief.md` is reported to the client before building.
4. **Sized small enough?** Split big wishes into issues that can each be tried out.
5. **Version?** Assign a milestone (see below). Then `status: ready`.

## Quality gate (what "done" means)
A pull request closes an issue only when all of these hold (see the pull request template):
tests and `bun scripts/check.ts` are green, rights are checked on the server, the security
review ran for security-relevant changes, documentation was updated in the same step, and the
change was checked live on `dev`. Problems found during review become **new issues**, not
silent extras. `auto-merge.yml` merges only when the required checks are green.

## Milestones are versions
Milestones are named like releases: `0.2`, `0.3`, `1.0`, `1.1`, `2.0`. The milestone `Quality
(ongoing)` is not a release. When the **last open issue of a version milestone is closed**,
`release.yml`/`kanban.yml` creates the release `vX.Y.0` on `main` (generated notes from the merged
pull requests) and closes the milestone. A daily run and a manual start are the safety net.
Fixes for a released version go into a new milestone such as `1.0.1`.

## Who may do what
- **Anyone** (people, agents, forks) can open issues and pull requests. Automation reacts the
  same way for everyone. Pull requests from forks never get secrets.
- **Today no human is in the loop.** Planned places for a human, once wanted:
  decisions (`wartet auf Entscheidung`), new libraries, scope beyond the project brief, changes to
  `.github/`, `CLAUDE.md` and the check scripts (these already wait for a human, see `auto-merge.yml`),
  and the final sign-off of a major version (1.0).

## Mirroring into the GitHub Project board (optional)
The labels are the source of truth the automation can write. To mirror them into the board:
1. Create a token (fine-grained, scope *Projects: read and write*) and store it as repository
   secret `PROJECT_TOKEN`; store the board's number as repository variable `PROJECT_NUMBER`.
2. Give the board's **Status** field the options `Backlog`, `Triage`, `Ready`, `In progress`,
   `In review`, `Blocked`, `Done`. Group the board view by Status and by Milestone.
3. Turn on the board's own workflows "Item added", "Item closed" and "Pull request merged".
Without the secret the automation still works; only the board is then moved by hand.

## Working with AI
The short rules are in `CLAUDE.md`. The detailed steps are here, so the AI reads them only when
needed and fewer tokens are used ([decision 0008](decisions/0008-saving-ai-tokens.md)).

### Start of a session or a block of work
- At the start of each session: point out branches with commits that are not in `main`, and open
  bug issues (for example from "Check live").
- At the start of a block of work (not before every step): list the open issues in short form,
  suggest an order with a reason, then start. The order lives on GitHub (labels, milestones).
  ```bash
  gh api "repos/marian-hummel/rooted/issues?state=open&per_page=100" --jq '.[]|select(.pull_request|not)|"#\(.number) \(.title) [\(.labels|map(.name)|join(","))]"'
  ```
  Read the full text only for the issue you work on: `gh api repos/marian-hummel/rooted/issues/NR --jq .body`.
- Order, most important first: 1. security, privacy and bugs that block users; 2. dependencies
  (basics such as `core` or the schema first); 3. big benefit for little work; 4. bundle what
  belongs together; 5. matching the version (milestone) and the project brief.

### Creating an issue
- Search for duplicates first; if one exists, add to it.
- Written in German, for non-developers. Title: what is different at the end.
- Sections: **Worum geht es / Warum** (benefit for the organization, teachers, parents) ·
  **Was genau** (bullet points, also what is *not* included) · **Fertig, wenn** (things one can
  try out) · **Hängt ab von** (`#number` or "nichts") · **Hinweise** (affected parts `core`, app,
  website, Function, schema; privacy; new libraries; assumptions; for screens the Penpot link).
- Only existing labels; a milestone if clear. Split big wishes into small issues. Note anything
  beyond `docs/steckbrief.md` and tell the client. No real personal data, credentials or internal
  addresses (issues are public). Then share the link.

### Finishing a change
1. Run the matching tests and `bun scripts/check.ts`. After bigger changes, remind the client of
   the security pass.
2. Documentation in the same commit, reading only the part you change: one short `CHANGELOG.md`
   entry at the top (look only at the first lines), "Maintenance status" in the README, a new
   instruction in `docs/entstehung.md` (prompt word for word with translation, decisions as bullet
   points), big decisions only in `docs/decisions/`. No temporary files.
3. Commit message in English, naming `Issue #number`.
4. Push the working branch and the same state to `dev` (`git push origin HEAD:dev`). Do not wait
   for the deployment: "Check live" tests `dev` and `main` and opens an issue if something fails.
5. Pull request to `main` without asking, following the template, `Closes #number` for each issue
   (at most about 3 closely related issues). First merge the current `main`. Fix red checks.
6. Share the link and explain the change in simple words. Then start a new session for the next task.

### Checking a new library
First: can the language itself, Appwrite or a few clear lines of our own do it? Then no library.
Never build password hashing, HTML cleaning or encryption yourself. Check and write down:
origin (only the official registry, spell the name exactly – fake packages exist), stability,
security (`bun audit`, `cargo audit`, known holes), future (active care, several maintainers,
wide use), licence (compatible with EUPL 1.2), size and dependency tree, accessibility, privacy,
offline, nothing loaded from other servers. If it fails, do not add it. If it passes: pin the exact
version (lock file), record the result in `docs/entstehung.md`, list it in the README. New versions
only after about 14 days, unless they close a security hole.

### Design first, then code (Penpot)
For new screens, new building blocks and bigger redesigns. Small things (a text, one spacing, a
bug) are changed directly.
1. The issue links to an **approved** Penpot board. If not, ask for it instead of guessing. The
   design shows all needed states: empty, with data, error, offline, narrow (phone), wide (desktop).
2. Read only that board, once, with the Penpot tools: layout, texts, colours, spacing.
3. Colours, fonts and spacing come only from the CSS variables in `app/src/app/globals.css`
   (for example `--accent`, `--text`, `--link-length`); Penpot uses the same names. A new value is
   first added as a variable.
4. Build it in one pass: look in Next.js, logic only in the Rust core; accessible (contrast,
   keyboard, labels); user texts in `app/src/lib/texts.ts`.
5. Take a screenshot and compare it with the Penpot export; fix only the differences. At most one
   round of fixes; bigger wishes go back into the design.
Only made-up names and photos in designs.

### Saving tokens
- Search first, then read only the part you need. Never read `CHANGELOG.md`, `docs/entstehung.md`
  or `docs/implementation-plan.md` in full. Build folders are blocked in `.claude/settings.json`.
- One session per task; start a new one after the pull request.
- No sub-agents for things that take only a few steps.
- Model: cheaper models for docs and clear small tasks, the strongest for architecture, security
  and hard bugs ([decision 0008](decisions/0008-saving-ai-tokens.md)).

## Version numbers: when does which part change?
rooted follows [Semantic Versioning 2.0.0](https://semver.org) (`MAJOR.MINOR.PATCH`, tag `vMAJOR.MINOR.PATCH`).
The "public contract" that others rely on is: the Appwrite data schema and the migrations, the
requests and answers of the Functions and the core's error codes, the environment variables and
setup steps in `docs/betrieb.md`, the permission model (roles and what they may do), and what the
app visibly offers to users.

| Part | Change it when | Examples in rooted | Milestone |
|---|---|---|---|
| **MAJOR** (`2.0.0`) | A change is **not backward compatible**: operators or users must do something, or something they used is gone | schema change that old data cannot survive without a "contract" migration; renamed or removed environment variable; removed or changed Function endpoint or error code; changed role/permission meaning; removed feature | new milestone `2.0` |
| **MINOR** (`1.3.0`) | New functionality that is **backward compatible**; or something is deprecated (still works) | new screen, new role right that is off by default, additive migration ("expand": new table or column), new optional setting | milestone `1.3` |
| **PATCH** (`1.3.2`) | Backward-compatible **fixes** only: bugs, security fixes, performance, docs, dependency updates without visible change | wrong contrast check, fixed permission bug, texts, library patch update | milestone `1.3.2` (only for a fix to an already released version) |

Rules of thumb:
1. **Decide by the worst change in the milestone.** One breaking change makes it a major; otherwise one new feature makes it a minor; otherwise it is a patch.
2. **Below 1.0** (`0.y.z`) the product is still taking shape: anything may change. By convention a breaking change then raises the **minor** (`0.2` → `0.3`), fixes raise the patch. `1.0.0` is the first stable release: from then on the table above is binding.
3. **Never change a published release.** A mistake is fixed by the next patch; a tag is never moved or reused. A broken release is marked as such in its notes.
4. **Pre-releases** use a suffix (`1.0.0-rc.1`); they sort before the final release and are created by hand, not by the milestone automation.
5. **Breaking changes are announced**: the issue gets the label `breaking change`, the pull request description starts with a "Migration" paragraph (what operators do), and the release notes list it first. Deprecate first (minor), remove later (major) wherever possible.
6. **Commit and pull request titles** can follow Conventional Commits to make this visible: `feat:` → minor, `fix:` → patch, `feat!:` or a `BREAKING CHANGE:` line → major. Not mandatory, but the milestone version must match the worst entry.
7. Only the **milestone name** decides the version: a milestone named like a version (`0.2`, `1.0`, `1.0.1`) becomes a release when its last issue is closed. Other milestones (`Quality (ongoing)`) never do.

## Files
`.github/workflows/kanban.yml` (issues and pull requests), `.github/workflows/release.yml`
(releases), `.github/scripts/kanban.sh` (logic; only `gh` and `jq`, no third-party actions),
`scripts/tests/kanban.test.ts` (guards them).
