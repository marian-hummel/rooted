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
review passed (for every change, see below), documentation was updated in the same step, and the
change was checked live on `dev`. Problems found during review become **new issues**, not
silent extras. `auto-merge.yml` merges only when the required checks are green.

### Security gate (mandatory before `dev` and `main`, issue #137)
Every change gets a security and privacy review **before** it is pushed to `dev` and **before**
it is merged into `main`. Without a passed review it stays a working branch.
1. `bun scripts/check.ts` is green.
2. Security review of the whole diff against `main` (agent `sicherheits-pruefer`, otherwise a review
   agent with task C of the security recommendation). Critical and high findings are fixed first;
   the rest become issues labelled `sicherheit`.
3. The result goes into the pull request as a comment by the repository owner's account whose last
   line reads exactly `Sicherheitsprüfung bestanden: <full commit SHA>`.
4. Only then: push to `dev`, live check, and `auto-merge.yml` merges. The SHA binds the approval to
   exactly that state; every new commit needs a new review. Nobody merges by hand.

Limit: agents write with the owner's account, so the comment proves that the review was done, it is
not a human sign-off. Recommended for the owner (GitHub settings, an agent cannot do it): branch
protection for `main` and `dev` with the required check `approval`.
If the repository moves to an organization, `repository_owner` becomes the organization: then
adjust the gate, otherwise nothing is merged automatically.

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

## Files
`.github/workflows/kanban.yml` (issues and pull requests), `.github/workflows/release.yml`
(releases), `.github/scripts/kanban.sh` (logic; only `gh` and `jq`, no third-party actions),
`scripts/tests/kanban.test.ts` (guards them).
