# Contributing to rooted

Thank you for wanting to help! rooted is an org chart (organization chart) for Christian
organizations (schools, kindergartens). It is shared in a public code pool. You do not need to be a
developer: bug reports, wishes and better documentation help, too.

## Report a bug or ask for something
Open an **issue** (a ticket on GitHub; forms are ready). Say in simple words what you expected and
what happened. **No real personal data, passwords or internal addresses** in issues, screenshots or
examples. Use made-up data instead (see `scripts/test-data/`).

Please do **not** report **security holes** as a public issue. Report them privately (see `SECURITY.md`).

## Change something
1. Small steps that can be tried out one by one: one issue, one pull request.
2. Work only with the **test database** (made-up data). Credentials never go into the project:
   settings only through environment variables (`.env.example`); `.env` stays out of Git.
3. **Tests and checks** run with one command: `bun scripts/check.ts` (the same as in the CI, the
   automatic checks on GitHub).
4. **Documentation in the same step:** `README.md` (including the date in "Maintenance status"),
   `CHANGELOG.md` (date, what, why) and, for decisions, `docs/entstehung.md` or `docs/decisions/`.
5. Put the **license header** into every new source file (line `SPDX-License-Identifier: EUPL-1.2`).
6. **New libraries** only after agreement: check the name closely (there are fakes with almost the
   same name), the license must work with the EUPL, pin the exact version, load nothing from other
   servers.
7. Business rules (permissions, tree rules) live **only in the Rust core** (`core/`). App and
   Function use the same code. A new kind of change = a new variant in `Change`; the compiler then
   shows every place that needs work.
8. The server checks permissions on **every** call, limits inputs and escapes outputs.

Names, style and the glossary: see `docs/conventions.md`.

## Pull request
Say briefly what changes and why, and tick the checklist of the template. A pull request is merged
only when all checks are green.

## Behavior
We treat each other with respect and kindness, especially because organizations with different
levels of knowledge work together here.

## License
By contributing, you agree that your contribution is published under the **EUPL 1.2** (see `LICENSE`).
