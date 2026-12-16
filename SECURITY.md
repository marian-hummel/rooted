# Security

## Report a security hole
Please do **not** open a public issue. On GitHub, use the tab **Security → Report a vulnerability**
("Private vulnerability reporting"), so only the maintainers see the report. If that does not work:
write to the contact person from `README.md` (section "Contact"). Do **not** give any details there
until a safe way has been agreed.

Helpful: what you found, how to reproduce it, what could happen. **No real personal data** in the
report.

## What we promise
- We usually answer a report within **7 days**.
- We check and fix the hole and name you in `CHANGELOG.md` (if you want).
- Please give us fair time for a fix before you make the hole public.

## Supported versions
The project is in early development (version 0.x). Fixes are made only for the **current state of
`main`**.

## What is already built in
The server checks permissions (Rust core), inputs are limited, Appwrite row permissions (rules for
who may read or change a row) per organization, security headers with a Content Security Policy, no
other servers when the page loads, tests against hostile inputs (`core/tests/security.rs`). Details:
`docs/architecture.md` and the comments in the security tests.
