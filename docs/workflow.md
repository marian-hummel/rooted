# How work flows: Kanban, quality gates, releases

This is the single place that explains how issues, pull requests, milestones and releases fit
together. The roadmap itself lives only on GitHub (issues, milestones, the Project board), not in
this repository. No dates and no sprints: only *what is next, what is done, what is checked*.

## Stages

| Stage | Label | Meaning | Who moves it |
|---|---|---|---|
| Backlog | `status: backlog` | Raised, not evaluated yet | automatic (new issues start in triage; old ones sit here) |
| Triage | `status: triage` | Evaluation: relevant? really a bug? duplicate? in scope (project brief, `docs/steckbrief.md`)? needs a library or a decision? | automatic on open; evaluation by an agent (later: a human for decisions) |
| Design | `status: design` | Mockup in Penpot; **waits for the owner's approval** (human in the loop) | the evaluating agent; leaves it when a human adds `design: approved` |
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
5. **Version?** Assign a milestone (see below).
6. **Mockup needed?** Anything with new screens or new behaviour goes to `status: design` (next
   section). Otherwise add `design: not needed` with a reason; the issue moves to `status: ready`.

## Design first (Penpot)
Since 16 Dec 2026 every feature with visible UI or new behaviour is **drawn and approved in Penpot
before any code is written**. Talking about a mockup is cheaper than rebuilding code.
Reason: [decision 0008](decisions/0008-design-first-in-penpot.md).
1. The agent draws the mockup through the Penpot MCP (allowed without asking, see `CLAUDE.md`).
   Penpot project `rooted`, file `rooted – mockups`: **one page per issue**, named `#123 Title`.
   On the page: one board per screen and state (empty, loading, error, offline, phone, desktop)
   and a board `Behaviour` with short notes (what happens on click, which rules apply).
   Only made-up data. Shared colours and fonts live in the file's library (design tokens).
2. The agent posts the link to the page and a short summary in the issue, then waits.
3. **Only the owner approves**: label `design: approved` (the issue moves to `status: ready`
   automatically) or a comment "freigegeben". Change requests go into the mockup, not into code.
4. Build exactly what was approved. If something must differ, update the mockup and ask again.
   A pull request that names an issue still in design gets a warning comment.
5. `design: not needed`: bugs without new UI, purely technical or security work, docs, small fixes.

If Penpot is not connected (the MCP plugin is not open in Penpot), the agent says so and works on
another issue instead.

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
- **A human is in the loop for designs:** only the owner approves Penpot mockups (see above).
  Further planned places for a human, once wanted:
  decisions (`wartet auf Entscheidung`), new libraries, scope beyond the project brief, changes to
  `.github/`, `CLAUDE.md` and the check scripts (these already wait for a human, see `auto-merge.yml`),
  and the final sign-off of a major version (1.0).

## Mirroring into the GitHub Project board (optional)
The labels are the source of truth the automation can write. To mirror them into the board:
1. Create a token (fine-grained, scope *Projects: read and write*) and store it as repository
   secret `PROJECT_TOKEN`; store the board's number as repository variable `PROJECT_NUMBER`.
2. Give the board's **Status** field the options `Backlog`, `Triage`, `Design`, `Ready`, `In progress`,
   `In review`, `Blocked`, `Done`. Group the board view by Status and by Milestone.
3. Turn on the board's own workflows "Item added", "Item closed" and "Pull request merged".
Without the secret the automation still works; only the board is then moved by hand.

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
