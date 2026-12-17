# How work flows: Kanban, quality gates, releases

This is the single place that explains how issues, pull requests, milestones and releases fit
together. The roadmap itself lives only on GitHub (issues, milestones, the Project board), not in
this repository. No dates and no sprints: only *what is next, what is done, what is checked*.

## Stages

| Stage | Label | Meaning | Who moves it |
|---|---|---|---|
| Backlog | `status: backlog` | Raised, not evaluated yet | automatic (new issues start in triage; old ones sit here) |
| Triage | `status: triage` | Evaluation: relevant? really a bug? duplicate? in scope (project brief, `docs/project-brief.md`)? needs a library or a decision? | automatic on open; evaluation by an agent (later: a human for decisions) |
| Design | `status: design` | Only for features with a user interface: mockup in OpenPencil; **waits for the owner's approval** (human in the loop) | the evaluating agent; leaves it when a human adds `design: approved` |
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
3. **In scope?** Anything beyond `docs/project-brief.md` is reported to the client before building.
4. **Sized small enough?** Split big wishes into issues that can each be tried out.
5. **Version?** Assign a milestone (see below).
6. **Mockup needed?** A feature with a user interface (new screen, new building block, bigger
   redesign) goes to `status: design` (next section). Everything else gets `design: not needed`
   with a reason; the issue then moves to `status: ready` by itself.

## Design first (OpenPencil)
Since 16 Dec 2026 every feature with a user interface is **drawn and approved before any code is
written** (a mockup is a drawn draft of the screens). Talking about a mockup is cheaper than
rebuilding code, and it saves AI tokens. Tool since 17 Dec 2026: **OpenPencil** (before: Penpot).
Reason: [decision 0008](decisions/0008-design-first.md).
1. The agent draws the mockup through the OpenPencil MCP (the OpenPencil connection for AI tools,
   `https://cloud.openpencil.dev/mcp`, configured in `.mcp.json`). The access key is never in the
   repository: in cloud sessions it is a network secret of the environment (sent only to
   `cloud.openpencil.dev`); on your own computer set the environment variable `OPENPENCIL_TOKEN`.
   **One page per issue**, named `#123 Title`: one board per screen and state (empty, loading,
   error, offline, phone, desktop) and a board `Behaviour` with short notes (what happens on click,
   which rules apply). Only made-up data. Shared colours and fonts as design tokens.
2. The agent posts the link to the page and a short summary in the issue, then waits.
3. **Only the owner approves**: label `design: approved` (the issue moves to `status: ready`
   automatically) or a comment that says it is approved. Change requests go into the mockup, not
   into code.
4. Build exactly what was approved, in one pass. Colours, fonts and spacing come only from the CSS
   variables in `app/src/app/globals.css` (the mockup uses the same names; a new value first becomes
   a variable). Then compare a screenshot with the mockup export and fix only the differences.
   If something must differ, update the mockup and ask again.
   A pull request that names an issue still in design gets a warning comment.
5. `design: not needed`: bugs without new UI, purely technical or security work, docs, small fixes.

If OpenPencil is not connected, the agent says so and works on another issue instead.

## Quality gate (what "done" means)
A pull request closes an issue only when all of these hold (see the pull request template):
tests and `bun scripts/check.ts` are green, rights are checked on the server, the security
review ran for security-relevant changes, documentation was updated in the same step, and the
change was checked live after the merge ("Check live"). Problems found during review become **new issues**, not
silent extras. `auto-merge.yml` merges only when the required checks are green.

## Milestones are versions
Milestones are named like releases: `0.2`, `0.3`, `1.0`, `1.1`, `2.0`. The milestone `Quality
(ongoing)` is not a release. When the **last open issue of a version milestone is closed**,
`release.yml` creates the release `vX.Y.0` on `main` (generated notes from the merged pull
requests), titled **"Version X.Y.Z"** (for example "Version 0.2.0"; owner's wish, 16 Dec 2026), and
closes the milestone. After its own merges `auto-merge.yml` runs the same check, because a merge by
the workflow token starts no "issue closed" event. A weekly run and a manual start are the safety net.
Fixes for a released version go into a new milestone such as `1.0.1`.

## Who may do what
- **Anyone** (people, agents, forks) can open issues and pull requests. Automation reacts the
  same way for everyone. Pull requests from forks never get secrets.
- **A human is in the loop for designs:** only the owner approves the mockups (see above).
  Further planned places for a human, once wanted:
  decisions (`waiting for decision`), new libraries, scope beyond the project brief, changes to
  workflows, `CLAUDE.md` and the check scripts (these already wait for a human, see `auto-merge.yml`),
  and the final sign-off of a major version (1.0).

## Mirroring into the GitHub Project board (optional)
The labels are the source of truth the automation can write. To mirror them into the board:
1. Create a token (fine-grained, scope *Projects: read and write*) and store it as repository
   secret `PROJECT_TOKEN`; store the board's number as repository variable `PROJECT_NUMBER`.
2. Give the board's **Status** field the options `Backlog`, `Triage`, `Design`, `Ready`, `In progress`,
   `In review`, `Blocked`, `Done`. Group the board view by Status and by Milestone.
3. Turn on the board's own workflows "Item added", "Item closed" and "Pull request merged".
Without the secret the automation still works; only the board is then moved by hand.

## Working with AI
The short rules are in `CLAUDE.md`. The detailed steps are here, so the AI reads only the part it
needs and uses fewer tokens (a token is a small piece of text the AI reads or writes; every token
costs money).

### Start of a session or a block of work
- At the start of each session: point out branches with commits that are not in `main`, and open
  bug issues (for example from "Check live").
- At the start of a block of work (not before every step): list the open issues in short form and
  the order on the board, suggest an order with a reason per issue, then start without waiting for
  approval. Record the order on GitHub (labels, milestones). Suggest outdated or duplicate issues
  for closing; do not close them on your own.
  ```bash
  gh api "repos/{owner}/{repo}/issues?state=open&per_page=100" --jq '.[]|select(.pull_request|not)|"#\(.number) \(.title) [\(.labels|map(.name)|join(","))]"'
  ```
  Read the full text only for the issue you work on: `gh api repos/{owner}/{repo}/issues/NUMBER --jq .body`.
- Order, most important first: 1. security, privacy and bugs that block users; 2. dependencies
  (basics such as `core` or the schema first); 3. big benefit for little work; 4. bundle what
  belongs together; 5. matching the version (milestone) and the project brief.
- Before taking an issue, check that no other agent has it in `status: in progress`.

### Creating an issue
- Search for duplicates first; if one exists, add to it.
- Through `gh api`, in plain English, for non-developers. Title: what is different at the end
  (e.g. "Contrast check for own colors").
- Sections: **What and why** (benefit for the organization, teachers, parents) · **What exactly**
  (bullet points, also what is *not* included) · **Done when** (things one can try out) ·
  **Depends on** (`#number` or "nothing") · **Notes** (affected parts `core`, app, website,
  Function, schema; privacy; new libraries; assumptions; for screens the mockup link).
- Only existing labels (e.g. `enhancement`, `bug`, `documentation`, `security`, `privacy`,
  `accessibility`, `offline`, `operations`, `quality`, `waiting for decision`); new labels only
  after asking. A milestone if clear. Split big wishes into small issues that can each be tried
  out. Note anything beyond `docs/project-brief.md` and tell the client. No real personal data,
  credentials or internal addresses (issues are public). Then share the link.

### Finishing a change
1. Run the matching tests and `bun scripts/check.ts`. After bigger changes, remind the client of
   the security pass.
2. Documentation in the same commit, reading only the part you change: one short `CHANGELOG.md`
   entry at the top (look only at the first lines), "Maintenance status" in the README, a new
   instruction in `docs/history.md` (prompt word for word with translation, decisions as bullet
   points), big decisions only in `docs/decisions/`. No temporary files.
3. Commit message in English, naming `Issue #number`.
4. Push the work branch. There is no `dev` branch (retired on 17 Dec 2026): only `main` is built,
   into the Appwrite test project. You do not need to wait for the deployment: after the merge
   "Check live" tests `https://rooted.appwrite.network` and keeps one issue "Live check failed" up
   to date. By hand: `ROOTED_SITE_URL=https://rooted.appwrite.network bun scripts/check-live.ts`.
5. Pull request to `main` without asking, following the template, `Closes #number` for each issue
   (one issue per pull request; at most about 3 closely related small ones). First bring in the
   current `main`. Fix red checks yourself.
6. Share the link and explain the change in simple words. Then start a new session for the next task.

### Checking a new library
First: can the language itself, Appwrite or a few clear lines of our own do it? Then no library.
Never build password hashing, HTML cleaning or encryption yourself. Check and write down:
origin (only the official registry, spell the name exactly – fake packages exist), stability
(maturity, version history, open bugs), security (`bun audit`, `cargo audit`, known holes,
handling of reports), future (active care, several maintainers, wide use), licence (compatible
with EUPL 1.2), size and dependency tree, accessibility, privacy, offline, nothing loaded from
other servers. If it fails, do not add it. If it passes: pin the exact version (lock file), record
the result in `docs/history.md`, list it in the README. New versions only after about 14 days,
unless they close a security hole.

### Saving tokens
- Search first, then read only the part you need. Never read `CHANGELOG.md`, `docs/history.md`
  or `docs/implementation-plan.md` in full. Build folders (`target`, `node_modules`, `.next`,
  `dist`, `pkg`) are blocked for reading in `.claude/settings.json`.
- One session per task; start a new one after the pull request. No sub-agents for a few steps.
- Model: cheaper models for docs and clear small tasks, the strongest for architecture, security,
  permissions, offline sync and hard bugs.
- The AI review on GitHub checks the whole pull request once, then only the new changes of each
  push (at most 30 steps for Claude). Documentation-only pull requests get no AI review. Code pull
  requests: GitHub Models and Groq (free, one call each, diff size limited) always, Claude
  only for security-relevant files, for a diff bigger than the free reviewers can see (a free PASS
  on a part does not count alone; without Claude the check is red, #200) or as a backup. Green only if at least one reviewer finished and
  none said `VERDICT: BLOCK`; if all failed for technical reasons it is red and a person must review.
  The review rules for all reviewers are in `.github/ai-review-rules.md`
  ([decision 0010](decisions/0010-ai-review-with-backups.md)).

## Version numbers: when does which part change?
rooted follows [Semantic Versioning 2.0.0](https://semver.org) (`MAJOR.MINOR.PATCH`, tag `vMAJOR.MINOR.PATCH`).
The "public contract" that others rely on is: the Appwrite data schema and the migrations, the
requests and answers of the Functions and the core's error codes, the environment variables and
setup steps in `docs/operations.md`, the permission model (roles and what they may do), and what the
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
(releases), `.github/workflows/auto-merge.yml` (the same steps after its own merges, which start no
other workflow), `.github/scripts/kanban.sh` (logic; only `gh` and `jq`, no third-party actions),
`scripts/tests/kanban.test.ts` (guards them).
