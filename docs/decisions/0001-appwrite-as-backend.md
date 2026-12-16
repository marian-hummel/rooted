# 0001 – Appwrite as backend-as-a-service

- **Status:** accepted
- **Date:** 14 Dec 2026

## Context
The org chart needs sign-in, permissions per organization, a database, file storage, live updates
and scheduled tasks. Building all of this ourselves means a lot of security-critical code. The data
should be able to stay with the organization.

## Options
1. Our own server (Flask + SQLite, the default in `CLAUDE.md`).
2. Appwrite (open source, self-hosted or in the cloud in Frankfurt).
3. Another service (for example Firebase), with the data at a US provider.

## Decision
Appwrite. Sign-in, teams and roles, database (TablesDB), file storage, Realtime and Functions are
ready and tested. Our own logic only where Appwrite does not know the rules (tree rules), written in
Rust.

## Consequences
Less security code of our own. The limits of the cloud plan (for example only 2 Functions) shape the
design. When self-hosted, PostgreSQL is the database engine. See also [0005](0005-team-roles-instead-of-role-table.md).
