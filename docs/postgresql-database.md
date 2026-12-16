# Database: PostgreSQL under Appwrite

License: EUPL 1.2 · Last updated: 15 Dec 2026

## The rule

The client wants **PostgreSQL** as the database, because it works well with many other tools
(compatibility). This document explains what that means in practice, what works today and what
does not.

## Two things you must keep apart

| Term | What it is | Runs on PostgreSQL? |
|---|---|---|
| **TablesDB** | The data layer of Appwrite (tables, row permissions, Realtime, SDK). An "engine" (the actual database program) works underneath it. | With **self-hosted** Appwrite: yes (`_APP_DB_ADAPTER=postgresql`, the default). You can also choose MariaDB or MongoDB – we do **not** use them. In Appwrite Cloud, Appwrite chooses the engine itself. |
| **Managed PostgreSQL** | A raw PostgreSQL database from Appwrite Cloud. You reach it directly with SQL, without the Appwrite layer (no row permissions, no Realtime). | Yes, it is PostgreSQL. **Only in paid plans** (from 10 $ per month). |

## State of the test project (checked on 15 Dec 2026)

- The Appwrite test project "rooted" (Appwrite Cloud, Frankfurt) belongs to an organization on the
  free plan. All 12 variants of Managed PostgreSQL are **locked** for this organization. So the
  test project keeps using TablesDB with the tables from `appwrite.config.json`.
- The data there is only made-up test data.
- Tried to create one on 15 Dec 2026: Appwrite refuses with `billing_plan_not_allowed` –
  "Dedicated databases require a Pro plan or higher". The reason is the **plan**, not the number of
  databases per project. Deleting the existing TablesDB does not help and is not recommended.

## TablesDB of the test project: deleted and restored (15 Dec 2026)

To try out PostgreSQL, the TablesDB `rooted` in the **test project** was deleted (made-up data
only). Creating a PostgreSQL database then failed because of the plan (see above). After that, the
TablesDB was restored:

- Database `rooted` (type TablesDB) with all 10 tables, columns and indexes as in
  `appwrite.config.json` – the sizes (`bytesUsed`) of the result are the same as before.
- Note: the free plan allows only **one** database per project. An extra (empty) database created
  in the console blocks creating a new one with the ID `rooted`.
- Data: the made-up FES test data is **complete** again (organization, 8 departments, 12 symbols,
  3 markers, 110 positions, 103 people, 107 assignments) – now including the special cases (see
  CHANGELOG 15 Dec 2026 (main, 37)). The organization `musterschule` is still missing. To load the
  data again (needs a key of the test project with the permissions `rows.read` and `rows.write`):
  `ROOTED_ENVIRONMENT=test bun scripts/upload-test-data.ts --write --project=<ID>` (upsert: rows
  that already exist are replaced). Note: Appwrite transactions only work for this when inserting
  and committing run right after each other – otherwise they expire.
- Users and teams (`musterschule`, `fes`) were never stored in the database and were kept.

**Restore from scratch** (if needed): create a database with the ID `rooted` of type TablesDB,
create the tables as in `appwrite.config.json` (`appwrite push tables` or the Appwrite MCP), then
upload the test data as above.

## Recommended setup with PostgreSQL (free, self-hosted)

Whoever runs rooted for an organization hosts Appwrite themselves (Docker Compose). The database
underneath is then **PostgreSQL**:

1. Install Appwrite following the official guide (https://appwrite.io/docs/advanced/self-hosting).
2. Make sure the `.env` file of Appwrite contains:
   ```
   _APP_DB_ADAPTER=postgresql
   _APP_DB_HOST=postgresql
   _APP_DB_PORT=5432
   ```
   (This is the default in newer Appwrite versions. Do **not** set it to `mariadb` or `mongodb`.
   The engine cannot easily be changed after installation – choose the right one from the start.)
3. Create the tables as described in the README (`appwrite.config.json`). Code and schema stay the
   same, because the TablesDB interface is the same for every engine.
4. Keep the database credentials (`_APP_DB_PASS` and so on) only on the server, never in the
   project.

## Why not use raw PostgreSQL directly?

In rooted, row permissions per team, sign-in, Realtime and the offline sync are built on TablesDB.
With raw PostgreSQL, permissions, reading and syncing would all have to be built by ourselves (a Rust
Function with an SQL driver, permission checks in our own code, no Realtime). That is a lot more
security-critical code of our own, and the switch needs a paid plan in Appwrite Cloud.

## If raw PostgreSQL is wanted after all (proposal for later)

Requirement: a paid plan in Appwrite Cloud **or** a self-hosted Appwrite with its own PostgreSQL.
Work needed: access only on the server (Rust Function with an SQL driver, Next.js server),
permission checks from the core (`core/`) in every query, the schema as migration scripts in SQL
(`appwrite/migrations/`), and no more Realtime. That would be a separate, bigger project (it needs
a new library for SQL access, see the library rules) and only happens if it is explicitly asked for.
