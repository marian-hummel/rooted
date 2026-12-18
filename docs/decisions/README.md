# Decision notes

Here – and only here – are the **big, lasting** technical decisions, one short file each:
context, options, decision, consequences. So every organization (and every AI) can understand *why*
something is the way it is, and can choose to do it differently. Smaller decisions about a single
task are noted briefly in [`../history.md`](../history.md).

New note: copy [`0000-template.md`](0000-template.md) to `NNNN-short-title.md` (English,
`kebab-case`), count the number up by one and add it to the table below. A decision is never
deleted; a new note "replaces" it (change the status).

| No. | Title | Status |
|---|---|---|
| [0001](0001-appwrite-as-backend.md) | Appwrite as backend-as-a-service | accepted |
| [0002](0002-rust-core-compiled-twice.md) | One Rust core, compiled twice (server and browser) | accepted |
| [0003](0003-one-write-path-change.md) | One single write path: the list of changes | accepted |
| [0004](0004-bun-and-typescript.md) | Bun and TypeScript instead of Node.js and JavaScript | accepted |
| [0005](0005-team-roles-instead-of-role-table.md) | Team roles in Appwrite instead of our own role table | accepted |
| [0006](0006-desktop-and-mobile-later.md) | Desktop and mobile later (Tauri 2 recommended) | proposed |
| [0007](0007-postgresql.md) | PostgreSQL as the database engine under Appwrite | accepted |
| [0008](0008-design-first.md) | Design first (OpenPencil since 17 Dec 2026, before Penpot), then build | accepted |
| [0009](0009-saving-ai-tokens.md) | Using fewer AI tokens | accepted |
| [0010](0010-ai-review-with-backups.md) | AI review with free backups, Claude only where it matters | accepted |
| [0011](0011-localization-with-inlang.md) | Interface texts with inlang and Paraglide JS | accepted |
