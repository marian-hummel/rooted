# 0009 – Using fewer AI tokens

- **Status:** accepted
- **Date:** 16 Dec 2026 (recorded 17 Dec 2026 from PR #155)
- **Issues:** #147, #148, #149, #150, #151, #152

## Situation
Working with AI (Claude Code and the AI review on GitHub) used very many tokens. A token is a small
piece of text the AI reads or writes; every token costs money. The main causes:
- `CLAUDE.md` (about 23 KB) is sent with every single message.
- The AI review checked the whole pull request again after every push.
- Each change took many steps (read all issues, wait for the deployment) and sessions ran long.
- The look of a screen was tuned in rounds directly in the code.
- Large files such as `CHANGELOG.md` or `docs/history.md` were read in full.

## Decision
Do all six measures below. For each one we name the possible downside and how we prevent it.

| Measure | Possible downside | How we prevent it |
|---|---|---|
| **1. Design first, then code** (#147): new screens are drawn in a design tool (Penpot, since 17 Dec 2026 OpenPencil), approved, and then built in one pass | Extra work for small things; design and code drift apart; real people in mock-ups | Only for new screens and bigger redesigns. Colours, fonts and spacing come only from the CSS variables in `app/src/app/globals.css`; Penpot uses the same names. After building, compare a screenshot with the design. Only made-up names in designs |
| **2. Short `CLAUDE.md`** (#148): a short version of all rules; detailed steps move to `docs/workflow.md`, which the AI reads only when needed | A rule gets lost; the AI forgets to read the details | Every rule stays as a short line; the old text is in Git. `CLAUDE.md` names the exact section of `docs/workflow.md` for each task. The AI review still checks against `CLAUDE.md` |
| **3. Review only what is new** (#149): after the first review, later pushes are checked only for the new changes, with at most 30 steps | A bug that only shows together with older changes; the review stops at the limit | Opening the pull request and "ready for review" still check everything. The review may read nearby files. If the new part cannot be computed (e.g. after a force push), everything is checked. If the review stops, the check turns red and nothing is merged (safe state). The review is still required for every state before auto-merge |
| **4. Fewer steps per change** (#150): sort issues only at the start of a block of work, list issues in short form, leave the live check to the "Check live" workflow, up to 3 closely related small issues in one pull request | A bug on `dev` is noticed later; a pull request becomes harder to read | "Check live" opens an issue by itself when something fails, and every session first looks at open bug issues. Each issue still gets its own `Closes #…` |
| **5. One session per task, the right model** (#151) | Knowledge from the session is lost; a cheaper model makes mistakes | The knowledge is kept in the pull request, the changelog and the issues; a new session reads it from there. Model choice see below; security and architecture always with the strongest model. The AI review checks every pull request either way |
| **6. Read only what is needed** (#152): read large docs in parts, block reading of build folders | The AI misses something in a large file; library source code is needed for debugging | Search for the right place first, then read that part. The block only covers the read tool; in rare cases the command line still works. Lock files are not blocked (needed for checking libraries) |

### Which model for what (the person starting the session chooses)
- **Cheaper (Sonnet; Haiku for very small tasks):** documentation, changelog, issue texts, small
  changes with a clear plan, building a screen from an approved design.
- **Strongest (Opus):** architecture, security, permissions, offline sync, hard bugs.

## Consequences
- Fewer tokens for every message, every push and every new screen.
- The detailed steps for AI work are in `docs/workflow.md` ("Working with AI").
- Assumption: the Penpot steps follow the client's separate Penpot conversation. Its content was not
  available here; `docs/workflow.md` describes the general flow and can be extended.
