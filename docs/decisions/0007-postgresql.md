# 0007 – PostgreSQL as the database engine under Appwrite

- **Status:** accepted
- **Date:** 14 Dec 2026 (updated 15 Dec 2026)

## Context
The client wants PostgreSQL because it works well with many other tools (compatibility) – "unless
performance, security or a similar reason speaks against it". Appwrite offers two ways: TablesDB
(the Appwrite data layer with row permissions, Realtime and SDK) on an engine you can choose, or a
raw "Managed PostgreSQL" without this layer. (An *engine* is the actual database program that
stores the data.)

## Options
1. TablesDB on PostgreSQL (`_APP_DB_ADAPTER=postgresql`).
2. Raw Managed PostgreSQL with our own SQL access.
3. TablesDB on MariaDB or MongoDB.

## Decision
Option 1. Raw PostgreSQL would have no row permissions per team, no Realtime and no link to the
sign-in – we would have to build all of that ourselves (a lot of security-critical code, a new SQL
library). In the free plan of Appwrite Cloud it is also locked (`billing_plan_not_allowed`).

## Consequences
Schema and code stay the same, whatever engine TablesDB runs on. The test project (Appwrite Cloud,
free plan) uses TablesDB; production runs self-hosted on PostgreSQL (#92). Decide again if SQL
reports directly on the database are needed. Setup: [`../operations.md`](../operations.md).
