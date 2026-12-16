# How rooted was made (history)

This document records the requirements, prompts and decisions, so that other organizations can
rebuild or adapt the project with AI. License: EUPL 1.2

The client's prompts are quoted in the German original and followed by an English translation.

## 14 Dec 2026 – Starting task (prompt, complete in meaning)

> Ich will eine Organigramm-Software für christliche Organisationen erstellen. Dabei soll das
> System verfolgt werden, dass der Leiter unter dem Mitarbeiter steht, also das Organigramm soll
> wie ein Baum aufgebaut sein mit einer Wurzel, die Jesus heißt, und dann Dingen, die darüber
> stehen. Man soll dort ganz einfach neue Mitarbeiter hinzufügen, Rollen setzen, Mitarbeiter
> suchen und filtern können. Es soll richtig schnell laden, am liebsten mit SSR, und nur im Web
> laufen (keine Desktop- oder Mobile-App). Zum Vorstellen soll es eine Website mit Astro geben,
> mit Dokumentation und Login zur eigentlichen App, die mit Next.js programmiert wird. Als BaaS
> eine Appwrite-Instanz. Alles, was sonst Backend ist, soll in Rust programmiert sein – als
> Appwrite-Functions, aber auch lokal. Wichtig ist ein Local-first-Ansatz: ohne Internet
> erstellen und bearbeiten, später synchronisieren, dabei Appwrite-Funktionen nutzen. Eine
> umschaltbare Integration einer HR-Software wäre toll: entweder alles manuell oder alles von
> außen eingespeist. Erstelle einen Plan zur Umsetzung und überlege dir einen guten Namen.

English: "I want to build org chart software for Christian organizations. It should follow the
idea that the leader stands below the staff member, so the org chart should be built like a tree,
with a root called Jesus and things standing above it. It should be very easy to add new staff,
set roles, and search and filter staff. It should load really fast, ideally with SSR, and run only
on the web (no desktop or mobile app). To present it there should be a website made with Astro,
with documentation and a login to the actual app, which is programmed with Next.js. As BaaS
(backend as a service), an Appwrite instance. Everything else that is backend should be programmed
in Rust – as Appwrite Functions, but also locally. A local-first approach is important: create and
edit without internet, sync later, using Appwrite features. A switchable integration of HR software
would be great: either everything manual or everything fed in from outside. Make a plan for
building it and think of a good name."

Attached: design template for a person card → `docs/templates/personenkarte.png`
(placeholder, no real personal data).

## 14 Dec 2026 – The client's answers to the follow-up questions

1. HR connection: e.g. Atlantis (Softwarehaus Heiner), but so open that practically anything can
   be connected – standardized, for example through **SCIM**; other systems are converted into the
   right format first.
2. Runs on **Appwrite**.
3. An exception from the technology standard in CLAUDE.md is **explicitly wanted**; CLAUDE.md may
   be changed and the reasons written down, including the use of Appwrite as the backend.
4. **Jesus as the root is always there.**
5. There are **departments/groups** (secondary school, kindergarten, administration …); show
   nicely who belongs to whom and who leads whom.
6. **Photos** may be synced; editing them in addition can be allowed by permission.
   **Default permission: read only.**
7. **Share publicly**, with a choice of what is shown (departments, names, roles, pictures …).
8. Name: **rooted**.

Addition on the same day:

> Man soll organisationsspezifisch festlegen können, welche Schriftart für die großen Namen
> wie Abteilungen etc. und für die Namen benutzt wird, genauso die Farben, damit es ganz
> einfach an die CI jeder Organisation angepasst werden kann. Außerdem soll man
> Mehrsprachigkeit einstellen können, sodass Titel usw. in verschiedenen Sprachen verfügbar
> sind, je nachdem, was der Nutzer als Standard hat.

English: "Each organization should be able to decide which font is used for the large names such
as departments etc. and for the names, and the same for the colors, so that it can be adapted very
easily to the corporate design of every organization. It should also be possible to set up several
languages, so that titles etc. are available in different languages, depending on what the user
has as their default."

## Result

- Implementation plan: `docs/implementation-plan.md` (version 2)
- The technology exception, with reasons, was added to `CLAUDE.md`.

## Decisions

| Topic | Decision | Reason |
|---|---|---|
| Name | **rooted** | The client's wish; Colossians 2:7 "rooted and built up in him". |
| Technology | Astro, Next.js, Appwrite, Rust | Explicitly approved. Benefits: sign-in, permissions, files, Realtime ready in Appwrite; SSR + offline with Next.js; the same rules in browser and server thanks to Rust. |
| Rust twice | One module `core` → WebAssembly (browser) + Appwrite Functions | Offline and server check in exactly the same way. |
| Offline sync | Own queue of changes + Function `sync`, "the later change wins" per field, protection against cycles | Appwrite has no ready-made offline sync for the web; a simple own solution is easier to understand than a CRDT framework. |
| HR connection | **SCIM 2.0** as the input interface + CSV/JSON import + an example conversion script | An open standard instead of single connections; adapting to a specific software happens outside the app. |
| Tree structure from HR | SCIM field `manager` → leader, `department`/groups → department | Already part of the SCIM standard (enterprise extension). |
| Lock in sync mode | On the server; photos, display and translations stay editable by permission | The lock must not exist only in the user interface. |
| Permissions | Roles with single permissions, new accounts automatically "Read" | The client's wish; a safe default. |
| Public sharing | Revocable links with a choice of fields and departments; the server filters; consent per person | Hidden data must never leave the server (data protection). |
| Root | Fixed in `core`, not a record that can be deleted | „Jesus als Wurzel soll immer da sein.“ (English: "Jesus as the root should always be there.") |
| Corporate design | Fonts uploaded to Appwrite Storage, colors/logo, CSS variables, contrast check | No external font services (data protection); easy to adapt without programming. |
| Several languages | User interface through one JSON file per language; content as text per language; user language in the profile, falling back to the default language | No extra library, easy to add more languages. |

## Assumptions (please say so if they are wrong)

- Normal case: **one organization with several departments**; several organizations are possible
  through Appwrite Teams.
- Appwrite is preferably **self-hosted**; Appwrite Cloud (Frankfurt) works without changing code.
- Name and photo are shown in public only with the person's separate consent (default: off).
- Translations may be maintained in rooted also in synced mode.
- Starting languages of the user interface: German and English.

## 14 Dec 2026 – Start of building

Prompts:

> Fange an zu bauen. Nutze das Appwrite online MCP … Arbeite ganz gründlich

English: "Start building. Use the Appwrite online MCP … Work very thoroughly"

Afterwards:

> arbeite immer weiter, ohne Rückfragen

English: "keep working, without asking questions"

> erstelle auch gleich Tests für Sicherheit und mehr

English: "also create tests for security and more right away"

Done: phase 1 (Rust core) and groundwork for phase 2 (schema, test data).

| Topic | Decision | Reason |
|---|---|---|
| IDs | Only `a-z A-Z 0-9 . - _`, 1–36 characters, first character a letter or digit | The same form as Appwrite IDs; rules out control characters, spaces and look-alike characters. |
| "jesus" | Reserved for the root, in any upper/lower case | No position may be confused with the root. |
| Cycle check | Linear (every position is visited once) | Quadratic effort could be abused with huge inputs on purpose. |
| Removing a position | The people below move up to the leader of the removed position | There are never any "orphans". |
| Interface (SCIM) | May only write in synced mode, and only structure and photos | Smallest permissions needed. |
| Fields in several languages | JSON text in one column (`…_i18n`) | Appwrite tables without an extra table per language; easy to extend. |
| Test data script | JavaScript without a library (today TypeScript with Bun, see below), the result is always the same | Tests that are easy to follow, no extra dependency. |
| Tests | Assertions for *all* combinations instead of single examples; counter-check with bugs built in on purpose | Shows that the tests really find bugs. |
| Libraries | serde 1.0.228, serde_json 1.0.154 | Approval was assumed together with the approval to build (assumption); the newest versions were less than 14 days old, so older ones were used. |

Learned while working: the Appwrite MCP can manage tables, Functions and storage in an existing
project, but it **cannot create a new project**. The client's account had only one other project
("Beloved"), which was on purpose not touched (separation of test and live data).

## First application and publication on Appwrite (14 Dec 2026)

| Decision | Choice | Reason |
|---|---|---|
| Language of the app | JavaScript (not TypeScript), REST with `fetch` instead of `node-appwrite` | Fewer libraries and build steps; the Rust core covers the strict rules. **Replaced by TypeScript on 14 Dec 2026** (see section "Switch to TypeScript"). |
| How the site reaches Appwrite | A short-lived key that Appwrite Sites sends with every request in the header `x-appwrite-key` (read scopes only) | No permanent secret in the project or in variables. |
| Environment | The project "rooted" counts as the **test environment** (it holds only made-up data); the default is always `ROOTED_ENVIRONMENT=test` | Rule "without explicit live configuration, always the test database". Real data belongs in a separate project. |
| Automatic deploy | Appwrite Site with GitHub connection, root folder `app` (then `anwendung`), framework Next.js (SSR) | Every push starts a deployment. The production branch is `main` (since 14 Dec 2026). Other branches only create preview deployments. |
| Tree | Pure CSS (nested lists), leaf groups of 5 or more people in a frame | No script needed, very fast loading; wide levels stay readable. |
| Site analytics | Turned off | No statistics services (data protection rule). |

Lesson from the first failed deployment: an Appwrite Site that is created without a framework and
a subfolder builds in the repository root (framework "other", static) and finds no
`package.json`. It needs framework **Next.js**, adapter **SSR**, root folder **`app`** (then
`anwendung`) and read scopes (`databases.read`, `tables.read`, `rows.read`).

## Redesign of the workspace (14 Dec 2026)

Prompt (in meaning):

> „Kein Header, nur der Canvas. Oben Mitte eine magische Suchleiste mit Glow, die auch
> filtert und Treffer markiert. Legende unten rechts, ausblendbar. Oben rechts Einstellungen (Schrift, Logo,
> Farben, verfügbare Sprachen; Anzeigesprache automatisch aus dem Browser). Unten links Bearbeiten, wenn man
> das Recht hat, dynamisch gelöst. Modern, smooth, intuitiv.“

English: "No header, only the canvas. Top center a magic search bar with a glow that also filters
and highlights matches. Legend bottom right, can be hidden. Top right settings (font, logo, colors,
available languages; display language automatically from the browser). Bottom left editing, if you
have the permission, solved dynamically. Modern, smooth, intuitive."

Before that: symbols, markers (new / leaving / wanted), tasks per position, zoom like Figma,
folding in and out, FES dummy data.

Decisions:
- **Canvas moved by a CSS transform directly on the element** (React does not redraw while
  dragging/zooming), a smooth flight to cards with a short CSS animation. Level of detail per zoom
  level.
- **Language automatically from the browser**, the language switch was removed (it was slow and is
  not wanted). The server sends reduced raw data; the tree is built in the browser (`reduce()`,
  `buildTree`).
- **Search as a pure function** (`lib/search.ts`), tested; both spellings of
  umlauts (ä/ae) are found.
- **Settings only on the device** (localStorage, strictly validated: hex colors, known font keys,
  logo only as a checked image data URL ≤ 300 KB). Saving for the whole organization follows with
  sign-in (phase 6a).
- **Editing as a draft** (`lib/edit.ts`, with functions that do not change
  their input), because saving needs a permission check on the server (Appwrite Function + Rust
  core). Visible only with `ROOTED_EDIT_PREVIEW=yes` (test).
- **Generated profile pictures** instead of Unsplash: no outside servers, no image rights, no real
  people.
- IDs are unique per table across the whole project, so the FES data has the prefix `fes_`.

## 14 Dec 2026 – Move to Appwrite features (prompt, verbatim)

> gehe den kompletten Code in Github durch und prüfe, was wirklich relevant ist.
> Prüfe was gelöst wurde durch eigenen Code, obwohl man es viel einfacher in appwrite hätte
> lösen können. Prüfe allgemein alle funktionen von Appwrite und nutze sie alle, damit die
> Entwicklung immer besser wird. Baue jetzt das Grundgerüst so um, dass man richtig gut
> weiterentwickeln kann. Plane die Dinge so, dass alles dem Prinzip Clean-Code folgt und einfach
> erweiterbar ist. Prüfe die Sinnhaftigkeit von dem, was du gemacht hast, das das Repo einfach
> richtig aufgeräumt und dokumentiert ist. Dann erstelle eine Roadmap, wie man weitermachen kann.

English: "go through the complete code on GitHub and check what is really relevant. Check what was
solved with our own code although it could have been solved much more easily in Appwrite. Check
all features of Appwrite in general and use them all, so that development keeps getting better.
Now rebuild the basic framework so that it can be developed further really well. Plan things so
that everything follows the clean code principle and is easy to extend. Check that what you did
makes sense, so that the repo is simply properly tidied up and documented. Then create a roadmap
for how to continue."

How we worked: read all the code, checked the Appwrite documentation (through the Appwrite MCP) on
CLI configuration, Teams, Functions (Rust runtime, short-lived keys), Storage and Sites, then
rebuilt. Full overview of features: `docs/architecture.md`, section 3.

| Topic | Decision | Reason |
|---|---|---|
| "Use all Appwrite features" | Every feature was checked; we use what replaces our own code or improves data protection/security. On purpose not: relationships, team preferences, other database types, SMS/push, GraphQL, webhooks. | Every extra feature is one more moving part (CLAUDE.md). Reasons per feature are in the architecture document. |
| Permissions | Appwrite team roles instead of a roles table; role names = permission names in the core | Invitations and giving roles are ready in Appwrite; the same names in the core and in Appwrite permissions. |
| Admin | Team role `owner` = all permissions | Only `owner` may invite in Appwrite; so the model fits without a special case. |
| Reading | Directly from Appwrite through row permissions `read("team:<id>")` | SSR and Realtime without our own read Function. |
| Writing | Structure only through the Function + core; appearance/photos directly with team role permissions | Appwrite cannot check the cycle protection and the sync lock; simple settings it can. |
| One way to write | `core::change::Change` for online *and* offline | No duplicate code; a new kind of change = one enum variant, the compiler shows the rest. |
| Access permissions | Created in one place in `core::access`; a test compares them with `appwrite.config.json` | No second list that could differ; protection against permissions smuggled in through team IDs. |
| Schema | `appwrite.config.json` (CLI format) instead of our own migration format | Can be pushed with one command; declarative, changes are easy to follow in Git. |
| Errors | JSON codes instead of German texts in the interface | Several languages: the user interface translates. |
| Relationships | Not used | "Remove and move the ones below up" fits none of the delete rules; flat rows are easier offline. |
| Hosting | Appwrite Sites for website and app | One platform instead of running our own Docker. |
| CI (automatic checks) | GitHub Actions with tools that are already there, only `actions/checkout` | Checks run automatically, no new library in the project. |
| Tree code | Not rebuilt | It works and is tested; rebuilding it would only have thrown over the tests. |
| Existing Appwrite project "rooted" | Not touched | Its ID does not end in `-test`; the client decides whether it is test or live. |

Assumptions (please say so if they are wrong):
- Team roles may have the names of the permissions (`edit_photos` …) and `dept_<id>` for
  departments; admins are team `owner`s.
- A current Appwrite version is required (column type `varchar`, TablesDB).

Lesson from the automatic deploy that did not happen (14 Dec 2026): if the production branch of
the Site is switched to `main`, the app folder (then `anwendung/`, now `app/`) must be merged into
`main` first. Otherwise Appwrite finds nothing to build there, and new versions no longer go live –
without an error message, because no deployment is created at all.

## 14 Dec 2026 – Switch to Bun (prompt, verbatim)

> ich habe jetzt bun benutzt in appwrite und es umgestellt wegen der Performance. Stelle das im
> projekt um, wenn nötig, dass es mit bun läuft alles.

English: "I have now used Bun in Appwrite and switched to it because of performance. Change the
project, if needed, so that everything runs with Bun."

| Topic | Decision | Reason |
|---|---|---|
| JavaScript runtime | **Bun** instead of Node.js – locally for scripts/tests and in Appwrite (Functions/Sites) | The client's decision because of speed; the same runtime locally and on the server. |
| Changes to the code | None needed | The scripts only use `node:` standard modules, which Bun includes. Checked: `bun scripts/testdaten_erzeugen.mjs` (today `scripts/create-test-data.ts`) creates byte-identical test data, `bun test scripts/tests/` → 17 of 17 tests passed (Bun 1.4.4). |
| Node.js | Stays usable as an alternative – **cancelled on 14 Dec 2026: only Bun** (see below) | Whoever has no Bun (other schools) can run the same commands with `node`. |
| Later app/website | Packages with `bun install`; the lock file `bun.lock` is kept in version control | Exact versions (project rule); one lock file instead of `package-lock.json`. |
| Rust Functions | Rust runtime in Appwrite, unchanged | By project rule, our own backend logic stays Rust only; Bun only concerns the JavaScript parts. |

## 14 Dec 2026 – Automatic deploy fixed, application with Bun (prompts, verbatim)

> irgendwie werden die neuesten versionen nicht mehr in appwrite automatisch deployed fixe das

English: "somehow the newest versions are no longer deployed automatically in Appwrite, fix that"

> mache alles so, dass es mit bun geht

English: "make everything work with Bun"

| Topic | Decision | Reason |
|---|---|---|
| Cause | The app folder (then `anwendung/`) was missing on `main` | The Site only builds `main` live; without the folder no deployment is created (no error message). |
| Root folder | Stays the app folder (then `anwendung`, now `app`) | There is no `package.json` in the repository root; the setting was right. |
| Lock file | `bun.lock` instead of `package-lock.json`, taken over with `bun install` | The same versions and checksums (54 packages checked); exactly one lock file. |
| Appwrite commands | `bun install --frozen-lockfile`, `bun --bun run build` | `--frozen-lockfile` only builds what is in the lock file; `--bun` makes Next.js run under Bun too (checked locally). |
| Site statistics | Turned off | It was on, against the documentation; rule "no statistics services". |
| Names in public | Default: only with consent (`public_allowed`); only the test environment shows everyone | The page has no sign-in yet, so it is public. A safe default instead of turning it off by hand. |

## 14 Dec 2026 – Merging, feature issues, building (prompt, verbatim)

> merge alle pull requests in github, sodass es funktioniert. erstelle dann issues mit feature
> request, die umgesetzt werden sollen und dann eine roadmap und führe dann eins nach dem
> anderen aus.

English: "merge all pull requests on GitHub so that it works. Then create issues with feature
requests that should be built, then a roadmap, and then do them one after the other."

Decisions:
- There were no open pull requests, but three development branches that were not merged. They were
  merged into one branch and then brought to `main` with a pull request.
- **Schema = reality:** where the planned target schema and the existing test project disagree, the
  test project wins, because the app runs on it and a `push` would otherwise delete data. For this
  the schema was only read (list of tables), no rows.
- According to the client, the Appwrite project "rooted" is the **test environment** (made-up data
  only).
- The work after that is planned as GitHub issues (feature requests); `docs/roadmap.md` points to
  them in the order of the work.

### Building the issues (14 Dec 2026)
- **#4 Contrast check:** checks text/background (4.5 : 1, WCAG 1.4.3) and accent/background
  (3 : 1, WCAG 1.4.11). **Assumption:** the lines of the tree are not checked, because the
  structure can be seen from the layout even without them, and soft lines are wanted (the "Light"
  template would otherwise have only 2.4 : 1). Values are rounded down when reported, so 4.499 never
  shows as "4.5". The display in the app follows with the core as WebAssembly (#12).
  Added after Appwrite's code review: white text on the accent color (4.5 : 1), because the app
  labels its accent buttons in white; the "Evening" template was adjusted for this.
- **#5 Share filter:** the public view is **built up fresh** instead of deleting things out of the
  full data – what is not put in explicitly cannot slip through. If the consent information is
  missing, consent counts as **not** given; if field settings are missing, as little as possible is
  shown. The core does not read a clock: the Function passes in the current time (testable).
  **Assumption:** if a selection of departments is set, positions without a department (e.g. the
  overall management) do not appear; the people below them then hang directly on the root.
- **#6 Sync:** a hybrid logical clock instead of plain device time, because device clocks can be
  wrong; the order (time, counter, device) is complete, so chance never decides. "The same field" is
  decided after applying: the winner is the last **accepted** change; if the later one is rejected
  (e.g. cycle), the earlier one stays valid. "Deleting wins" also applies backwards to earlier edits
  of the same position.
  **Assumption:** being 5 minutes ahead of the server clock is allowed; anything more is rejected
  (protection against manipulated timestamps). Only an operation with the same timestamp, content
  **and** context counts as "sent twice" (code review). The app should still use its own device ID
  per browser tab (note for #13).
- **#7 Error codes:** the list of codes is **generated from the core** (an example program), not
  kept by hand; the translations are in the app (`lib/error-texts.ts`),
  because they are user interface texts. The spelling of the codes comes directly from the JSON
  output of the Rust types – there is no second list that could differ.
- **#8 Upload test data:** the FES sample data is uploaded, because it is already in the row format
  of the Appwrite tables; the Musterschule stays the basis for checking the core.
  The script requires `ROOTED_ENVIRONMENT=test` **explicitly** (stricter than the app, which assumes
  "test" when nothing is set), because it writes. The client starts the real run with the key of
  the test project; I only ran the dry run.
  Added after the code review: confirm the project ID explicitly (`--project=<ID>`) and, before
  writing, check that the target project holds only made-up organizations (needs `rows.read`).
  An even tighter binding – the ID of one specific test project fixed in the code – was on purpose
  **not** built: organization-specific IDs must not go into the shared project (shareability).
  The last safeguard stays: live keys exist only on the server.

## 14 Dec 2026 – Build the next issues (prompt, verbatim)

> setze die nächsten issues um

English: "build the next issues"

Questions and answers: #9 Rust libraries for the Function – „Ja, beide“ (English: "Yes, both";
openruntimes, appwrite); #12 WebAssembly – „wasm-bindgen“; #11 rebuild the test project – „Ja, per
fetch-Skript“ (English: "Yes, with a fetch script"); #10/#15 sign-in – „E-Mail/Passwort, Label
betreiber“ (English: "email/password, label operator"; only users with the Appwrite label
`operator` – then `betreiber` – may create organizations). Order: #9 → #12 → #11 → #10 → #15.

Decisions on #9 (Function `changes`, then called `aenderungen`):
- **Logic and connection kept apart:** `logic.rs` without network (fully tested), `lib.rs` only
  Appwrite calls. Business rules stay only in the core.
- **Rust 1.83:** Appwrite offers only this Rust runtime. So appwrite 0.20.0 instead of 0.28.0 and
  tokio 1.53.3 instead of 1.54.1 (both would otherwise need newer Rust versions). `resolver = "3"`
  does not work, because Cargo 1.83 does not know it; `.cargo/config.toml` is used instead. Checked
  with real Rust 1.83 locally and in the automatic check.
- **Package name:** the library is called `openruntimes-types-for-rust` (maintained by
  Appwrite/Open Runtimes). The package named `openruntimes` was withdrawn and has nothing to do with
  it – an example of why package names are checked carefully.
- **tokio directly:** the SDK works asynchronously, but the Appwrite runtime calls `main`
  synchronously. tokio is in the SDK anyway; the Function only starts a small runtime with it.
- **Changes at the same time:** Appwrite detects conflicts only on rows that a transaction itself
  changes. Two requests that move different positions could together make a cycle. So every
  transaction "touches" the organization row (same value). **Assumption:** writing an unchanged
  value also counts as a change for Appwrite; this is checked with #11 in the test project, otherwise
  a counter column is added.
- **Packaging instead of rebuilding:** Appwrite only builds the Function folder; a small script puts
  the core into it. So the core stays in one place in the project.
- **Log without names:** `change_log` only holds the user ID (`user:<id>`).
- **At most 40 changes per request**, because the smallest Appwrite plan allows 100 operations per
  transaction; the Function counts exactly once more before writing.

Decisions on #12 (core as WebAssembly):
- **Own small wrapper `core-wasm`** instead of `wasm-bindgen` in the core itself: the core stays
  free of browser technology and is used unchanged on the server.
- **JSON texts as the interface:** no extra library (such as `serde-wasm-bindgen`) needed; in
  JavaScript `JSON.parse` is enough. Faulty input returns the code `invalid_request`.
- **Result checked in:** Appwrite Sites only builds with Bun. So that nobody misses an outdated
  file, the automatic check builds it again and compares byte by byte. This needs fixed versions
  (Rust 1.83, wasm-bindgen-cli 0.2.130) and `--remap-path-prefix` against local paths in the file.
- **Loaded when needed** from our own server (`public/core/`), nothing from outside servers.
- **First visible use: contrast warning** in the settings. Buttons by permission need sign-in
  (#10), the pre-check while editing needs saving through the Function (#10/#13).
- Found while trying it out: the warning was first shown in the (hard to read) text color – now it
  uses fixed colors.

Decisions on #11 (target schema in the test project, answer „Ja, per fetch-Skript“):
- **Two steps instead of one:** "expand" only adds (new columns, teams, permissions, copied data);
  "contract" deletes only when the app reads the new columns. So the app on `main` is never broken.
  Before deleting, "contract" checks that every row was copied, and it deletes the roles table only
  if it is empty.
- **Team ID = organization ID:** no extra mapping table; `ROOTED_TEAM_ID` is no longer needed.
- **Invalid list entries** (not an ID, not a language) are left out when copying.
- **Run in this session through the Appwrite MCP**, because no API key is available here (secrets
  are on purpose not shown). The steps match the script; bulk updates per organization or per
  identical symbol list. Checked before: the project holds only the made-up organizations
  `musterschule` and `fes`.
- **Observed:** the FES positions in the test project point to symbols without the `fes_` prefix
  (state of an older upload); the symbols table matches this. Taken over as found.
- Prompts in between (verbatim):

  > kannst du nicht einfach machen, dass alle aktionen in appwrite mcp automatisch immer erlaubt
  > werden, ich will nicht jedesmal drücken..

  English: "can't you just make all actions in the Appwrite MCP always allowed automatically, I
  don't want to click every time.."

  > es gibt aber keine live-datenbank, deshalb kannst du das jetzt problemlos machen...

  English: "but there is no live database, so you can do that now without any problem..."

  → `.claude/settings.json` allows the Appwrite MCP; the README advises removing this when there is
  a live database.

## 14 Dec 2026 – Calmer search bar (prompt, verbatim)

> mir gefällt nicht, dass die farbe um die suchleiste so bunt sind. etwas weniger penetrant und
> leichtere farbe, einfarbig, so wie bei apple of mit effekts, dass es einfach gut aussieht,
> leicht transparent usw.

English: "I don't like that the colors around the search bar are so colorful. A bit less
intrusive and a lighter color, one color, like Apple often does with effects, so that it simply
looks good, slightly transparent etc."

Decisions: removed the rainbow gradient and the turning animation. A glass surface made from
`--papier` (the paper color) with 72 % opacity and `backdrop-filter: blur(20px) saturate(1.6)`;
the edge as **inner lines** (`inset box-shadow`), because a gradient behind see-through glass colors
the whole surface. Focus: a 4 px ring in the accent color with 12 % opacity – it adapts to every
organization's color. Checked light and dark with a local preview on made-up FES data.

## 14 Dec 2026 – Switch to TypeScript (prompts, verbatim)

> warum wurde sich für javascript anstatt typescript entschieden bei nextjs?

English: "why was JavaScript chosen instead of TypeScript for Next.js?"

> typescript basiert auf python, richtig? ist das kritisch? ist es gut gewartet? was ist sicherer
> javascript oder typescript?

English: "TypeScript is based on Python, right? Is that critical? Is it well maintained? What is
safer, JavaScript or TypeScript?"

> Dann baue alles in typescript um, das will ich dann auch in astro nutzen. halte das fest

English: "Then rebuild everything in TypeScript, I want to use that in Astro too. Write that down."

Made clear before the decision: TypeScript has nothing to do with Python. It is JavaScript with
type information (Microsoft, Apache-2.0, well maintained) and is turned into JavaScript before it
runs. So when running it is exactly as safe as JavaScript. It helps while developing, because it
finds careless mistakes early. It does **not** check data from outside while running.

| Topic | Decision | Reason |
|---|---|---|
| Language | **TypeScript** for the app (`app/`), app tests and helper scripts (`scripts/`); also binding for the planned **website (Astro)** | The client's decision. Mistakes at the border between app and Rust core (field names, answer shapes) show up while writing; one language for all JavaScript parts. Astro supports TypeScript out of the box. |
| Version | `typescript` **6.0.3** (not 7.x) | 6.0 is the last version written in JavaScript: no extra packages, directly supported by Next.js, proven since April 2026. TypeScript 7 (rewritten in Go) brings its own program package per operating system; whether Next.js already checks with it was unclear. Switching later as a separate step. |
| Type descriptions | `@types/react` 19.2.18, `@types/react-dom` 19.2.7 (matching React 19.2), `@types/node` 22.20.7 (matching Node 22) | Needed for React and Node. All older than 14 days. Development only, not used when running. |
| Strictness | App: `strict` + `noUncheckedIndexedAccess`; app tests and scripts: `strict` without `noUncheckedIndexedAccess` | In the app every missing value should be thought about. In tests `assert` checks every value anyway; there the rule would only force exclamation marks. |
| Shared types | `app/src/lib/types.ts` (table rows, nodes, filters); answers of the core in `lib/core.ts` | One place instead of scattered assumptions. Fields from the database are on purpose almost all optional – the display must cope with incomplete rows. |
| Core types | wasm-bindgen creates `core-wasm/core.d.ts` (switch `--no-typescript` removed) | The types come from the Rust code itself and cannot go out of date; the automatic check compares them too. The core (`.wasm`) stayed byte-identical. |
| Scripts | `.ts`, run directly with Bun (at first also with Node.js ≥ 22.18 – dropped the same day, see below) | No translation step, no extra file. |
| Type check of the scripts | With the app's TypeScript (`cd app && bun run typecheck`), types for Node through `typeRoots` | No second `package.json`/lock file in the project root. |
| Automatic check | New step "check types"; scripts run there with Bun instead of Node | Node on the GitHub runners is not surely ≥ 22.18; Bun is the project runtime. |
| Check rule | The search for `eval`, `innerHTML` … in the repository security test also covers `.ts`/`.tsx` | Otherwise the app would have gone unchecked after renaming (the rule only looked at `.js`/`.mjs`). |
| Not changed | Rust core and Functions (stay Rust); the generated `core-wasm/core.js` (stays JavaScript, with `core.d.ts` next to it) | Project rule: our own backend logic only in Rust. |

Learned during the rebuild:
- On the first build, Next.js adds paths to `tsconfig.json` by itself and creates `next-env.d.ts`;
  this file and `*.tsbuildinfo` are in `.gitignore`.
- TypeScript also checks the tests. This showed that some test data was built without `$id` – added,
  so that it matches the real table shape.

## 14 Dec 2026 – Only Bun, no Node.js (prompt, verbatim)

> ich will kein nodejs! ich will einfach nur alles auf bun laufen lassen geht das nicht typescript in bun allein?

English: "I don't want Node.js! I just want to run everything on Bun, doesn't TypeScript work in
Bun alone?"

| Topic | Decision | Reason |
|---|---|---|
| Runtime | **Only Bun** – scripts, tests, type check, Next.js (develop, build, start). Node.js is no longer named or needed anywhere. | The client's decision. Bun runs TypeScript by itself. |
| `package.json` | Commands with `bun --bun …` (`next dev/build/start`, `tsc`); `engines` names only Bun | The programs `next` and `tsc` are marked as Node programs. Without `--bun`, `bun run` would prefer an installed Node.js. Checked on a computer without a reachable Node.js. |
| `node:` modules, `node:test` | Stay | These are the names of the standard modules (files, paths, tests) that Bun itself includes – not Node.js. A switch to `bun:test` would need another type package. |
| `@types/node` | Stays | Only a type description of these standard modules; Bun's own type package also builds on it. |
| GitHub check | Bun is still installed there with `npm install --global bun@1.4.4` | npm is pre-installed on the GitHub computers; after that everything runs with Bun. Switching to the action `oven-sh/setup-bun` would be a new dependency (waiting for approval). |


## 14 Dec 2026 – Pull requests merged, rules checked (prompt, verbatim)

> „merge danach alle pull requests zusammen und schaue, dass wirklich alles eingehalten ist wie
> gewünscht mit typescript, bun usw."

English: "after that, merge all pull requests together and make sure that everything is really
followed as wanted, with TypeScript, Bun etc."

| Topic | Decision | Reason |
|---|---|---|
| Target schema PR (#11) | Merged together with the switch to TypeScript/Bun; migration and its tests as `.ts`, run with `bun` | The PR was still written in JavaScript (`.mjs`, `node …`). |
| Types | `languages` and `symbols` as `string[]` in `types.ts`; the type check covers `appwrite/migrations/` | Schema = reality; migrations should be checked too. |
| New check rule | The repository security test reports every `.js`/`.mjs`/`.cjs`/`.jsx` file; the only exception is `core-wasm/core.js`, generated by wasm-bindgen | So JavaScript cannot come back unnoticed. |
| Checked without Node.js | Type check, app tests (55), script tests (40), Rust tests, `cargo fmt`/`clippy`, test data (unchanged), building the app | Proof that really only Bun is needed. |


## 14 Dec 2026 – Sign-in (#10)

Prompts:

> setze die nächsten issues um

English: "build the next issues"

> mach weiter

English: "keep going"

| Topic | Decision | Reason |
|---|---|---|
| Method | Email/password, no Microsoft login (the client's answer) | Fewer dependencies, no outside service |
| How | Appwrite REST with `fetch`, Next.js server actions, no new library | Rule "no library without approval"; Next.js checks where actions come from by itself |
| Session | The secret from the answer (sign-in with the server key) in an `httpOnly` cookie | Scripts in the browser cannot read it; Appwrite Sites delivers the key with every request |
| Roles | On every call, from the confirmed team membership (team ID = organization ID), read with the server key | Never trust the browser about permissions; independent of the privacy settings of the member list |
| Buttons | The Rust core (`can`, WebAssembly) decides whether "Edit" appears | The same rule as on the server |
| Signing out | Deletes localStorage, sessionStorage and IndexedDB | Shared devices |
| Partial scope | Saving and appearance follow separately | The Function `changes` is not set up in the test project yet |

## 14 Dec 2026 – Saving, Git deployment, way of working (prompts, verbatim)

> ich will, dass du mich nie mehr fragst, wenn du etwas in appwrite machst, bis wir die ersten offiziellen releases haben [...] jetzt haben wir dummy daten usw. du darfst also einfach alles in appwrite machen. mache einfach und höre nicht auf. frage mich allgemein nichts mehr, sondern implementiere einfach ein feature nach dem anderen. wenn dir zwischendrin bugs, sicherheitslücken o.ä. auffallen erstelle sie als issues und setze auch sie um...

English: "I want you never to ask me again when you do something in Appwrite, until we have the
first official releases [...] now we have dummy data etc., so you may simply do everything in
Appwrite. Just do it and don't stop. In general, don't ask me anything any more, just implement one
feature after the other. If you notice bugs, security holes or similar along the way, create them
as issues and fix them too..."

| Topic | Decision | Reason |
|---|---|---|
| Database engine | **PostgreSQL** as the engine under Appwrite (`_APP_DB_ADAPTER=postgresql`); access still through TablesDB. Not the raw "Managed PostgreSQL". | The client (14 Dec 2026, prompt in meaning: „Ich will grundsätzlich Postgres als Datenbank, weil die Kompatibilität so gut ist. Wenn nichts aus Leistung, Sicherheit o. Ä. dagegen spricht, nutze in Appwrite nur Postgres. Setz das um, frag nicht nach.“ – English: "As a rule I want Postgres as the database, because the compatibility is so good. If nothing in performance, security or similar speaks against it, use only Postgres in Appwrite. Do it, don't ask."). According to the Appwrite documentation, the raw Managed PostgreSQL has no Appwrite layer (row permissions, Realtime, SDK) – this is the documented reason for using TablesDB on PostgreSQL instead. Nothing changes in the schema. Addendum 15 Dec 2026: the raw Managed PostgreSQL is locked in the test project (free plan) and costs from 10 $ per month; so the test project stays on TablesDB, and running rooted for real happens self-hosted on PostgreSQL. All details in `docs/postgresql-database.md`. |
| Way of working | Until the first releases: free hand in the Appwrite **test project**, no questions; findings are created as issues and fixed | The client; there is only test data. Before the first release the architecture will be secured again. Live access stays ruled out. |
| Function deployment | Git connection to `main` with a build command that builds a self-contained package | The MCP access cannot upload files; the repo is private. The runtime requires the package `handler` and does not accept its own `[workspace]`. |
| Saving | The app compares the draft → list of changes → server action → Function (with the user's session) | The Function stays the one way to write; the app does not trust the browser (the organization is set on the server). |

## 14 Dec 2026 – Create organization and appearance (#15, #43)

| Topic | Decision | Reason |
|---|---|---|
| #15 Who may create? | Only users with the label `operator` (then `betreiber`) (the client's answer) | The operator sets the label in the console; no self-service creation |
| #15 One or two Functions? | A second path (`/create-organization`) in the Function `changes`, logic in its own file | The Appwrite plan allows only two Functions; they can be split later |
| #43 Where is the look stored? | `appearance.theme_json` (fonts, colors, languages); the logo stays local | Column size 2000 characters; the logo belongs in file storage (#42) |
| #43 Who writes? | The app with the user's session, not with the server key; the core checks permission and contrast beforehand | Appwrite's row permissions are the last layer; "directly through Appwrite" as the architecture says |
| GitHub releases | This session may not create releases (403); the text is in `docs/releases/` | A limit of this kind of session, not worked around |
| #40 Save content | New change type `position_content` (title/tasks as complete language maps, symbols, marker); limits in the core (`limits`) | One check for browser and server; maps are replaced as a whole, so the offline sync stays clear |
| #40 Save people | Change type `position_person` (first/last name, one person per position); the Function creates, changes or deletes the person + assignment; removed positions also clean up their assignments | The smallest step that covers the edit window; the IDs `p_<position>`/`b_<position>` are predictable and never collide |
| #41 Moving | First the choice field "Lead" (accessible), dragging later | Keyboard/screen reader first; loop protection in the app and in the core |

## 14 Dec 2026 – Tree style (prompt: „… das ganze Organigramm vom Stil her etwas einem Baum ähnlich, die Wurzel Jesus in einem schönen Schriftzug und die Bibelstelle darunter … einstellbar: wirklich wie ein Baum oder ganz normal“)

English: "… the whole org chart a bit like a tree in style, the root Jesus in beautiful lettering
and the Bible verse below it … adjustable: really like a tree, or quite normal"

| Topic | Decision | Reason |
|---|---|---|
| Switch | Setting `tree_style` = `tree` (default) or `plain` (then `baumstil` = `baum`/`schlicht`), saved on the device, checked strictly | The wish: adjustable; the same mechanism as colors/fonts |
| How | Only CSS and a small SVG (`RootsDrawing` in `Tree.tsx`); class `style-tree` or `style-plain` on the tree | No build extra, no library, nothing from other servers |
| Lettering | System fonts in a handwriting order (Segoe Script, Snell Roundhand, Brush Script, Chancery, `cursive`) | Load no outside font; the organization's own font will come later from its own file storage |
| Bible verse | Revelation 22:16: „Ich bin die Wurzel des Geschlechtes David, der helle Morgenstern.“ (Luther 1912; in English the KJV: "I am the root and the offspring of David, and the bright and morning star.") | The clearest verse for "Jesus is the root"; both translations are in the public domain (the Luther Bible 2017 is not) |
| Leaves | Two CSS leaves per connection (`.leaf`), left out in groups of staff | Groups already have a frame; otherwise it gets restless |
| Assumption | Verse/reference are in `lib/texts.ts`, not yet adjustable per organization | Move them into the organization's data only when needed |
| Root emblem | Round emblem (cross, open grave, sun) above the name, in both styles | An earlier wish ("root emblem Jesus") was only on a work branch and never in `main`; merged with the tree style |
| Folding in/out | The clicked card stays in place in the picture (remember an anchor before redrawing, then move the view) | An earlier wish ("user position when folding in/out"), which also never reached `main` |

## 14 Dec 2026 – Ideas first as an issue (prompt, verbatim)
> Verändere das CLAUDE.md so, dass jeder neue Feature-Wunsch oder eine Idee erstmal als
> sinnvolles Issue in Github angelegt wird. Dann soll immer geprüft werden welche Issues und
> Feature Requests offen sind und sinnvollerweise in welcher Reihenfolge umgesetzt werden sollten.

English: "Change CLAUDE.md so that every new feature wish or idea is first created as a sensible
issue on GitHub. Then it should always be checked which issues and feature requests are open and
in which order they should sensibly be built."

Decisions:
- A new section „Ideen und Wünsche: erst Issue, dann bauen“ (ideas and wishes: issue first, then
  build) in `CLAUDE.md` with a fixed issue structure, so that issues are understandable and
  checkable for non-developers too.
- Measures for the order: security/privacy/bugs first, then dependencies, then benefit compared
  with effort, bundling, fit with the roadmap phase.
- **Assumption:** small things (typos, one line of docs) and changes that are explicitly wanted
  "right away" need no issue, so that the process does not get too heavy.
- **Assumption:** the proposed order is only built after approval; issues are never closed without
  asking. `docs/roadmap.md` stays the overview that is kept up to date.

## 14 Dec 2026 – AI review and approval check (prompt: „ich will das appwrite review von claude machen lassen für jeden PR … mir ist es ganz egal wie du es machst, wegen mir kannst du auch in github selbst das machen … ich will einfach, dass prs automatisch geprüft werden direkt, auch wenn die credits bei appwrite aus sind … baue in github außerdem sonst noch wichtige tests die immer passen müssen, damit deployed werden kann“)

English: "I want to have the Appwrite review done by Claude for every PR … I really don't care how
you do it, as far as I'm concerned you can also do it in GitHub itself … I just want PRs to be
checked automatically right away, even when the credits at Appwrite are used up … also build other
important tests in GitHub that must always pass before something can be deployed"

| Topic | Decision | Reason |
|---|---|---|
| Where the review runs | GitHub Actions instead of Appwrite | Independent of the Appwrite credit; the Appwrite plugin for Claude Code is a toolbox (SDK knowledge, MCP, deploy commands), not a PR checker, and only works locally |
| Tool | `anthropics/claude-code-action`, pinned to the commit of v1.0.97 | Official action; fixed version according to the library rule (a version that is on purpose a bit older) |
| Appwrite knowledge | As a checklist in the prompt (permissions, scopes, test/live, migrations) | Using the plugin inside the action is not documented; the rules are in `CLAUDE.md` anyway |
| Role of the review | Comments only, **not** blocking | AI judgments can be wrong and the service can be down; only fixed, repeatable checks should block |
| Lock before deploy | Summary check `approval` (then `freigabe`) + branch protection on `main` | Appwrite deploys every push to `main` and does not wait for GitHub; only branch protection stops unchecked code |
| New required check | `bun audit --audit-level=high` | Known holes in app packages should never go live; Rust/format/type/build checks existed already |
| Pull requests from others | Review only for pull requests in our own repository, never `pull_request_target` | Outside code must never see the API key |
| Assumption | The secret `ANTHROPIC_API_KEY` and branch protection are set in GitHub by the client | Credentials never belong in the project; repository settings are not part of the code |

## 14 Dec 2026 – Roadmap with best practices, desktop and mobile (prompt, verbatim)

> erstelle in github die rooted roadmap. Erstelel dazu noch weitere features und wichtige sachen,
> damit best-practises umgesetzt werden.
> * Tests * Clean Code * gute Dokumentation * Security by Design
> * Local-First (offline usable) but with Appwrite as BaaS
> * ich will doch gerne Desktop und Mobile support dazu haben damit das offline first richtig
>   rauskommen kann. Dafür bitte Tauri implementieren bzw. nochmal abwägen, was am besten passt,
>   aber es soll lightweight, sicher und schnell sein und unglaublich gut funktionen (kompatibel
>   sein). Auch React Native oder so wäre denkbar, wenn das einfach so geht oder ionic oder was
>   es da alles gibt...
> * was du noch für wichtig hältst in diesem ganzen Kontext

English: "Create the rooted roadmap on GitHub. Also create more features and important things for
it, so that best practices are followed.
* Tests * Clean code * good documentation * Security by design
* Local-first (usable offline) but with Appwrite as BaaS (backend as a service)
* I would like to have desktop and mobile support too, so that offline-first really comes out well.
  For this, please implement Tauri or weigh again what fits best, but it should be lightweight,
  secure and fast and work incredibly well (be compatible). React Native or similar would also be
  possible, if that simply works, or Ionic or whatever else there is...
* whatever else you think is important in this whole context"

Decisions:
- **Roadmap = GitHub issues + milestones**, as before. The project board ("Projects") cannot be
  created from this work environment; the steps for it are in `roadmap.md`.
- **Desktop and mobile – recommendation, not built yet:** first an installable web app (PWA), then
  **Tauri 2**. What decided it: the Rust core runs natively there (the same rules as on the server,
  without the WebAssembly detour), the React user interface stays, the apps are small, and the
  security model forbids everything by default. Weighed and rejected: Capacitor/Ionic (desktop only
  through Electron), React Native (rewrite the user interface, the core only through a bridge),
  Electron (large, more pitfalls), only a PWA (Safari/iOS can delete local data). Because CLAUDE.md
  allows technology changes and new libraries only with approval, this is a decision issue (#26),
  not a rebuild.
- **Effect on the architecture:** Next.js SSR does not run inside a Tauri app. So there are two
  preparing issues without a library: a storage interface (#36, IndexedDB in the browser, SQLite in
  the apps) and a static export of the user interface (#28). Appwrite stays the source that counts;
  there stays one way to write, through the Function `changes`.
- **Also considered important:** protecting local data (signing out and removing a membership delete
  it, #38), accessibility according to BITV (the German accessibility rules, #51), a privacy package
  for organizations (#47), backups with a restore test (#66), a performance budget for large
  organizations (#69), a confidential way to report security holes (#59).
- **Assumptions:** supported systems as proposed in #34 (among them Safari from 17, WebKitGTK from
  2.44); the costs for signing certificates/an Apple account are not clear yet (#35).

## 14 Dec 2026 – README widgets (prompt: „baue in das readme file coole interaktive widgets ein, wie z.B. den teststand oder die testabdeckung oder eine commit oder release heatmap. überlege, was du reinpasst...“)

English: "build cool interactive widgets into the README file, for example the test status or the
test coverage or a commit or release heatmap. Think about what fits in..."

| Topic | Decision | Reason |
|---|---|---|
| What "interactive" can mean | A GitHub README runs no JavaScript. What works: CSS animations and tooltips in SVG pictures, Mermaid diagrams, `<details>` sections that fold in | Say honestly what works; "clickable" widgets would only exist on the planned website |
| How they are made | Our own Bun script `scripts/readme-widgets.ts` (then `readme_widgets.ts`) writes SVGs to `docs/widgets/`, no service like shields.io | CLAUDE.md: load nothing from other servers; no new library |
| Content | Test status, test share, commit heatmap, roadmap progress with releases, Mermaid diagram of the building blocks | Everything can be derived from the project itself; fits organizations that take over rooted |
| Test coverage | Not called "coverage" but "test share" (test code compared with other code) | Real coverage needs `cargo-llvm-cov` or similar – new tools only after approval. **Open:** ask for approval |
| Result "passed" | Not shown; only counted | Only a test run knows whether tests pass; the Actions badge is there for that |
| Updating | Daily workflow, pull request instead of writing to `main` | Project rule "every change through a pull request" |
| Same output every time | "Today" = date of the last commit, no time of day in the files | Otherwise there would be pointless changes every day |
| Accessibility | Title/description in every SVG, alternative texts, contrast ≥ WCAG AA, `prefers-reduced-motion` | Users are not developers; pictures must not shut anyone out |
| Assumption | Card color fixed dark green instead of depending on light/dark | An SVG inside `<img>` does not know GitHub's color scheme; a fixed card is readable in both |

## 14 Dec 2026 – Live widgets (prompt: „ich will die widgets als richtige widgets wie in anderen projekten wo man die star-history sieht … das sich automatisch aktualisiert und keine png files“)

English: "I want the widgets as real widgets like in other projects where you see the star history
… that update automatically, and no PNG files"

| Topic | Decision | Reason |
|---|---|---|
| Third-party services | shields.io and star-history.com prepared, but commented out | The client wants such widgets (so the question required by CLAUDE.md is answered); they cannot read the **private** repository |
| Active right away | GitHub's own workflow badges (`…/badge.svg`) | They update themselves, no third party, and work in the private repo for people with access |
| Our own SVG pictures | Stay (they are SVG, not PNG) | They show test numbers and test share, which no service knows |
| Open | Turn them on when published in the code pool; replace the repository name then if needed | An organization-specific name must not stay built in |

## 15 Dec 2026 – Project language English, license and liability (prompt, verbatim)
> „setze ab jetzt in rooted alles so um, dass es auf englisch ist, also dass es so gecoded wird,
> wie man es erwartet. Readme, Kommentare usw. sollen alles auf englisch sein, aber so einfach,
> dass es jeder versteht. Ändere das im CLAUDE.md
>
> Außerdem soll im Readme erklärt werden, dass mit der Lizenz absichtlich die Haftung für die
> Entwickler entfällt. Es soll deswegen öffentlich kostenlos zugänglich sein, weil eigene
> Sicherheitstests nicht in dem Rahmen durchgeführt werden können, dass es sich zahlen würde und
> weil ich open source liebe und gerne an die community weitergeben will. Die Nutzer und
> Organisationen sollen sich frei fühlen zu comitten, Tests durchzuführen und die Stabilität des
> Systems zu bestätigen oder sonst für die Allgemeinheit dazu beizutragen, dass es reifer wird."

English translation: "From now on, do everything in rooted in English, coded the way people
expect. README, comments etc. should all be in English, but so simple that everyone understands.
Change this in CLAUDE.md. Also, the README should explain that the license deliberately removes the
developers' liability. It is free and public because security testing on a scale that would pay off
is not possible, and because I love open source and want to give back to the community. Users and
organizations should feel free to commit, run tests, confirm the stability of the system, or
otherwise help it mature for everyone."

Decisions and assumptions:
- `CLAUDE.md` gets a new section "Sprache" (language). `CLAUDE.md` itself stays in German for now,
  because it is the client's working agreement (based on the VEBS template).
- **Assumption:** Texts that users see in the app are not code. They stay multilingual; German
  stays available as an app language.
- **Assumption:** The switch happens step by step. Each touched file is translated; renaming folders
  (`anwendung/`, `kern/` …), identifiers across many files and Appwrite names (tables, columns,
  buckets, Functions) are separate, planned steps, because Appwrite names need a migration that is
  first tested on the test database.
- The license section describes EUPL Articles 7 and 8 correctly: liability is excluded except for
  wilful misconduct and damage caused directly to people, which the EUPL itself keeps.
- New entries in this file are written in English; the client's prompts are quoted in the original
  and translated.

## 15 Dec 2026 – Renaming plan (prompt, verbatim)
> „ja, erstelle den Plan für die Umbenennung ins Englische“
> (English: "yes, create the plan for renaming into English")

Result: `docs/renaming-plan.md`. Key decisions in the plan:
- Five phases ordered by risk: (1) words only, (2) internal names, (3) folders, (4) contracts
  between app, Function and WebAssembly, (5) Appwrite names via migration 003
  ("expand – switch – contract", like migration 002).
- A fixed glossary German → English, so the same word is always translated the same way.
- Recommendation to rename Appwrite names now, while there is only test data.
- Open decisions are listed at the end of the plan and wait for the client.
## 14 Dec 2026 – Automatic deploy and live check (prompt, in meaning; from branch `dev`)

> Irgendwie wird nicht mehr automatisch die neueste Version in Appwrite aktiviert. Stelle es so ein, dass das immer passiert. Prüfe bei jedem Update praktisch über die Site-URL, ob alles funktioniert. Wenn etwas nicht klappt wie erwartet, erstelle ein Issue.

English: "Somehow the newest version is no longer activated automatically in Appwrite. Set it up so
that this always happens. With every update, check in practice through the Site URL that
everything works. If something does not work as expected, create an issue."

| Topic | Decision | Reason |
|---|---|---|
| Activation | Stays "only `main` goes live automatically" (follow-up question answered) | Appwrite Sites only activates pushes to the production branch. Putting every branch live would make unchecked code public at once (and the combined check could be bypassed). The domain followed the active deployment; that was correct. |
| Live check | `scripts/check-live.ts`, address only from an environment variable or argument | No organization-specific address in the code; it only checks public pages and that the environment is "test". |
| Network | The Site's host allowed in the cloud environment | Without this, the check could not run (issue #78). |

## 14 Dec 2026 – Two addresses: dev and main (prompt, in meaning)

> rooted-dev.appwrite.network (letzter Dev-Stand), rooted.appwrite.network (nur main). Hier kannst du live testen, ob alles funktioniert. Implementiere, dass das immer so gemacht wird.

English: "rooted-dev.appwrite.network (latest dev state), rooted.appwrite.network (main only).
Here you can test live whether everything works. Make sure it is always done this way."

| Topic | Decision | Reason |
|---|---|---|
| Dev state | A fixed branch `dev`; the domain rule in Appwrite is bound to `dev` | An Appwrite domain can follow only one branch; changing work branches could not be bound. The client's answer. |
| Workflow | Work branch → push to `dev` → test live → merge into `main` → test the main address | Bugs show up on the dev state, not on the main address. |
| Automation | Workflow "Live check" for `dev` and `main`, an issue on failure | The check should not depend on someone remembering it. |

## 15 Dec 2026 – Dev address empty

Prompt:

> irgendwie klappt das testen von der dev branch noch nicht in appwrite

English: "somehow testing the dev branch in Appwrite does not work yet"

| Topic | Finding / decision | Reason |
|---|---|---|
| Cause | The domain rule `rooted-dev…` pointed to a deleted deployment; nothing had been pushed to `dev` since 14 Dec | A domain bound to a branch only switches at the next finished deployment of that branch. Without a push it stays empty. |
| Fix | Merged `main` into `dev` and pushed to `dev` (no change to the domain rule) | A push starts the deployment; the rule follows by itself. So the documented workflow stays the only way. |
| Conflicts | Both sides kept (docs on the live check and on the features from `main`) | Nothing from either branch should get lost. |
| Clean-up | The Function `cleanup` must protect deployments that a domain rule points to | Otherwise it deletes the dev state, because it is never "active" (only `main` is activated). |

## 15 Dec 2026 – Function `cleanup`: limit deployments

Prompt (verbatim):

> „Ein Problem ist: This organization has reached its plan limit for Storage. API
> access to this project is suspended. … Um das zu vermeiden muss irgendwie automatisch bei Sites immer
> alles gelöscht werden außer die letzten 3-4 Deployments. Setze das um.“

English: "One problem is: This organization has reached its plan limit for Storage. API access to
this project is suspended. … To avoid this, somehow everything in Sites must always be deleted
automatically except the last 3–4 deployments. Do it."

| Question | Decision | Reason |
|---|---|---|
| How automatically? | Rust Function with a 60-minute interval | Appwrite's `deploymentRetention` only knows days, not a number; own logic only in Rust (CLAUDE.md); no secret needed (short-lived Function key) |
| How many to keep? | 3 (`KEEP`) | The task said "3–4"; 3, because storage is tight |
| Only Sites? | Sites **and** Functions | Function builds also take storage (`changes` 12 × 6 MB, `cleanup` 16 failed builds) |
| What is never deleted? | The active deployment, running builds | Otherwise the website would be gone or a build would be cut off; so for a short time there can be more than 3 |
| Why did the first try never run? | Code not on `main`, no build command | Build command like for `changes`; the package is called `handler` while building; only `main` builds |
| Assumption | Deleted deployments free their build storage; Appwrite's display can lag behind | According to the list there were only about 0.4 GB, while the display showed 2.8 GB for a while |

## 15 Dec 2026 – Clean up without emptying the test addresses (prompt, verbatim)

> schaue, dass das nicht gemacht wird. es soll immer die letzten 5 deploys nur behalten, damit der
> storage nicht voll läuft und sonst alles aufräumen und trotzdem dev und main branch immer online
> stellen, damit sie getestet werden kann.

English: "make sure that this does not happen. It should always keep only the last 5 deploys, so
that the storage does not fill up, and clean up everything else, and still keep the dev and main
branch online, so that it can be tested."

| Question | Decision | Reason |
|---|---|---|
| How many to keep? | 5 (`KEEP`) | The client's rule; replaces the 3 from before |
| How to protect `dev`/`main`? | For each branch, the newest deployment with the status "ready" | The domain rule follows the newest finished state of the branch; a failed build does not replace it. No extra scope needed (the branch is stored on the deployment). |
| Why not through the domain rules? | Branch name instead of asking for the rules | That would need the extra scope `rules.read`; the branch name is enough and easy to test. |
| Fixed branch names in the code? | Yes, `main` and `dev` (`PROTECTED_BRANCHES`) | Part of the documented workflow (CLAUDE.md), not organization-specific. |

## 15 Dec 2026 – Security headers and CSP (#61)

Task (in meaning):

> „Arbeite Vollgas in Richtung Fertigstellung, alle Issues abarbeiten.“

English: "Work full speed towards finishing, work through all issues."

#61 came first, because it matters for security and needs no new library.

| Question | Decision | Reason |
|---|---|---|
| Where to set them? | CSP with nonce in `app/src/proxy.ts` (Next.js 16), fixed headers in `next.config.ts` (for a short time moved to `app/src/lib/security.ts`; moved back on 15 Dec 2026, because Appwrite Sites starts the server without `src/`, see CHANGELOG) | The nonce must be new for every request; fixed headers also apply to static files |
| Static pages? | All dynamic (`force-dynamic`) | Pre-built pages would have no nonce; the pages are small, and SSR is the default anyway |
| Inline styles | Allowed (`style-src 'unsafe-inline'`) | Department and marker colors come as a `style` attribute. Styles do not run code; switching to classes would have meant creating a CSS rule for every color |
| WebAssembly | `'wasm-unsafe-eval'` | Only for compiling Wasm (the Rust core), no `eval()` for JavaScript |
| connect-src | Only `'self'` | All Appwrite calls run on the server; the browser needs no outside address |
| Development | `'unsafe-eval'` and no HSTS/https requirement only with `next dev` | React's development mode needs `eval`; localhost has no https |

## 15 Dec 2026 – One check command (#56)

| Question | Decision | Reason |
|---|---|---|
| Language | TypeScript with Bun (`scripts/check.ts`), only `node:` modules | Project rule; no library |
| CI | The CI installs the tools itself; the checks run through the script | Installing is the job of the environment; the list of checks exists only once |
| Slow steps | `--fast` skips the Rust 1.83 and WebAssembly builds | These tools are often missing locally; the CI always checks them |
| Commands | Started as lists, without a shell | No problems with spaces or placeholders |

## 15 Dec 2026 – Clean-up: wish confirmed

> falls es weiterhin zu problemen kommt, soll es so umgsetzt werden bei den aufräumarbeiten, dass einfach
> immer die letzte Version von der Main branch und die letzte Version von der dev branch behalten wird

English: "if there are still problems, the clean-up should simply always keep the last version of
the main branch and the last version of the dev branch"

Already done this way (`PROTECTED_BRANCHES`): the newest finished version of `main` and `dev` is
never deleted.

## 15 Dec 2026 – Change log and sign-in hardening (#46, #64)

| Topic | Decision | Reason |
|---|---|---|
| #46 Change log | Page `/change-log`; read access to the table narrowed to owners + user managers; the page reads with the user's session | Uses as little data as possible (only the user ID) and is protected twice: core + row permissions |
| #64 Harden sign-in (part 1) | Only settings in the test project through MCP, not in the code; only email/password + invitations | Free hand in the test project; for production as a recommendation in the README |

Lesson (15 Dec 2026): `next.config.ts` must stand on its own. Appwrite Sites starts the Next.js
server only with the built `.next` folder and the configuration file; an import from `src/` made it
crash (502). The project rule test now forbids this.

## 15 Dec 2026 – Storage full because of work branches (402)
The client's wish (verbatim): „falls es weiterhin zu problemen kommt, soll es so umgesetzt werden
bei den aufräumarbeiten, dass einfach immer die letzte Version von der Main branch und die letzte
Version von der dev branch behalten wird, damit weiterhin über rooted. und rooted-dev. darauf
zugegriffen werden kann“

English: "if there are still problems, the clean-up should simply always keep the last version of
the main branch and the last version of the dev branch, so that they can still be reached through
rooted. and rooted-dev."

| Question | Decision | Reason |
|---|---|---|
| Which branches does Appwrite build? | Only `main` and `dev` (`providerBranches`) | Work branches need no address of their own: testing happens through `dev`. Saves storage and build time. |
| Why not just clean up more often? | When the storage is full, Appwrite also blocks the Function's API | Prevent instead of cleaning up; the Function stays as a second safeguard |
| Broken `main` version | Set back by hand to the last working one | A pull request with the fix follows; until then the main address keeps working |

## 15 Dec 2026 – Carry out the renaming, clean code (prompt, verbatim)
> „Ja, setze alles um und schau, dass die Änderungen in der Main branch landen, wenn sie geprüft
> sind und in zukunft alles sauber englisch mit anerkannten Konventionen geschrieben wird. Gehe
> dabei auch gleich das Thema Clean Code an, wie man sich da vorstellt, damit wir einfach erweitern
> und skalieren können und sehr flexibel und sicher aufgestellt sind. Das müsste schon ein bekanntes
> Issue sein. In Zukunft soll alles absolut clean umgsetzt werden, aber natürlich nicht so, dass es
> den Sinn von Clean Code verfehlt und absolut übertrieben ist!"

English: "Yes, do all of it and make sure the changes land on main once checked, and that from now
on everything is written cleanly in English with accepted conventions. Also tackle clean code the
way people expect, so we can extend and scale easily and are flexible and secure. That should
already be a known issue. From now on everything should be absolutely clean – but of course not so
much that it misses the point of clean code and is overdone!"

How it was done and why:
- **No clean-code issue existed** (related: #53 linting, #55 decision notes, #56 one check command).
  The rules now live in `docs/conventions.md` and a short section "Clean Code" in `CLAUDE.md`. They
  describe what the code already does well (pure core, thin edges, checks at the border, errors as
  codes) and add naming rules and a list of things *not* to do ("When is it too much?").
- **Order of work:** first a binding glossary and name list, then the folders, then the core (it
  decides all shared JSON names, written to `docs/contract-mapping.md`), then Function, app and
  scripts in parallel, then the documents. Each part was checked on its own; at the end
  `bun scripts/check.ts` ran all 17 checks together.
- **The `dev` branch** had 10 newer commits (security headers, Function `cleanup`, live check). It
  was merged first, so this work did not get lost, and translated too.
- **Appwrite names** changed with migration 003 in "expand – switch – contract" style, like 002,
  so the running app never breaks.
- **Kept German on purpose:** app texts (German stays an app language), sample data, the official
  German `LICENSE` text and `CLAUDE.md`.
- **Assumption:** IDs of assignments created by the Function keep the prefix `b_` (from
  "Besetzung"), because existing rows already use it; changing it would change stored data for
  no benefit.


## 15 Dec 2026 – Bringing parallel work over to the English names
While the renaming was in progress, other sessions kept working on `main` and `dev` with the old
German names. Their changes were applied to the English files by meaning, not copied line by line.

| Question | Decision | Reason |
|---|---|---|
| CHANGELOG numbers | Entries from `main` are marked "main, N" (like "branch dev, N"), each number kept | The numbers on `main`, `dev` and this branch overlap; the label keeps every entry findable without renumbering history |
| Entries that appeared twice | Kept once; a later entry that only re-applied an earlier change points to it | "Every entry, no duplicates" |
| Old environment variables | Not read any more; documented in `docs/renaming-plan.md` with a switch-over guide | One name per thing; a forgotten old name must show up at once, not be used silently |
| `docs/datenbank-postgresql.md` | Moved to `docs/postgresql-database.md` and translated | File names in English, `kebab-case` (docs/conventions.md) |

> Decisions in detail: see [`docs/decisions/`](decisions/) (template and overview there).

## 15 Dec 2026 – Installable web app (#27, step 1)
| Question | Decision | Reason |
|---|---|---|
| Service worker in which language? | TypeScript, built with `bun build` into `public/sw.js` (not committed) | Project rule "only TypeScript"; no new package needed |
| What is cached? | Only `/_next/static`, `/core/`, the offline page | HTML contains data of the organization; privacy before comfort |
| Decision logic | Pure function `chooseStrategy` (testable) | The worker itself cannot be checked without a browser |
| Signing out | The cache is deleted together with the local data | Shared devices |

## 15 Dec 2026 – Test data with special cases

> Lade die restlichen Testdaten per Skript hoch, sodass es wie vorher weiterhin super funktioniert. denke bei den Testdaten auch an ganz spannende Fälle, die eintreten können, sodass eine person viele positionen hat uvm.

*Translation:* "Upload the remaining test data with the script, so that it keeps working as well as
before. For the test data, also think of really interesting cases that can happen, such as one
person having many positions, and much more."

| Topic | Decision | Reason |
|---|---|---|
| Special cases | Generator `create-test-data-fes.ts` extended (several positions, job sharing, part time, inactive, without position, special characters, long titles, 9 levels, without department, 14 siblings, second root, all symbols) | Edge cases show errors in display, search and permissions early; everything made up |
| Tests | App tests derive numbers from the data | New test data should not break tests |
| Upload | Through the Appwrite MCP directly into the tables, not with `upload-test-data.ts` | No API key in this session (keys are not revealed); Appwrite transactions expired on restarts |

## 15 Dec 2026 – Cleaning up in time (event instead of only interval)
- **Prompt (verbatim):** „irgendwie haben wir ein problem, weil jede änderung in appwrite direkt ein neues
  deploy erzeugt, das ist an sich nicht schlecht, aber erzeugt immer dasselbe ding: der storage läuft voll
  und das aufäumen kann es nicht rechtzeitig beseitigen oder?“
- *Translation:* "Somehow we have a problem, because every change in Appwrite directly creates a new
  deploy. That is not bad in itself, but it always causes the same thing: the storage fills up and the
  cleanup cannot remove it in time, right?"

| Question | Decision | Reason |
|---|---|---|
| When to clean up? | On every new Site deployment (event) plus every 60 minutes | 12 Site deployments in 15 minutes (about 2 GB) – hourly is too late, and a blocked project cannot rescue itself |
| Function events too? | No | Appwrite refuses Function events as the trigger of a Function; Function builds are small (about 6 MB) |
| Fewer builds? | Path filter per Site/Function | Docs changes need no new deployment; previews per branch stay (wanted by the client) |
| Runs at the same time | Only log delete errors, go on | Two events shortly after each other can try to delete the same deployment |

(Brought over on 16 Dec 2026 from the branch `claude/quirky-heisenberg-bh9xjq`, which had no pull request.)

## 15 Dec 2026 – Roadmap only on GitHub (prompt, in substance)

> Die Roadmap soll nicht als .md-Datei im Projekt liegen, sondern bei GitHub unter Projects, wo man
> Issues zuweisen kann; gern auch ein Kanban-Board. Sie soll nur dort sichtbar sein, nicht im Projekt.
> Ich will das Beste aus GitHub, Appwrite und der Entwicklung nutzen. Gib das an den Haupt-Chat
> weiter. Fällt eine Sicherheitslücke auf, soll sie als Issue ganz oben stehen und sofort umgesetzt werden.

*Translation:* "The roadmap should not be a .md file in the project, but on GitHub under Projects,
where issues can be assigned; a Kanban board is welcome too. It should only be visible there, not in
the project. I want to use the best of GitHub, Appwrite and development. Pass this on to the main
chat. If a security gap is found, it should be an issue at the very top and be fixed at once."

Decisions:
- `docs/roadmap.md` is removed. Issues, milestones (phases) and the project board are what counts.
- A rule for it in `CLAUDE.md` ("Roadmap liegt auf GitHub"), so that every session knows it.
- The README progress picture now counts from the GitHub milestones (`gh api`), no longer from Markdown.
- Assumption: the board itself has to be created in the browser; the API of this environment only
  allows issues, milestones and labels.
- Brought over on 16 Dec 2026 from the branch `claude/epic-galileo-625lzg`, which had no pull request.

## 15 Dec 2026 – Principle "logic in Rust, look in Next.js" and ready-made building blocks (prompt, verbatim; from PR #124)
> „ich will einfach gerne, dass alles was mit logik zu tun hat, also jede Backend-Aufgabe im Grunde
> über Rust abgebildet wird, weil es stabil und sehr sicher und zukunftsrelevant ist. Alles was mit
> aussehen zu tun hat darf uns soll gerne next.js sein. was auch immer dafür am besten ist: nutze es.
> Bevor du übrigens in Next.Js alles selbst baust und das Rad neu erfindest: Nutze die vorgefertigten
> Komponeten von Appwrite bzw. öffentlichen bibliotheken, die bekannt sind und unsere erwartungen
> voll erfüllen“

English translation: "I would simply like everything that has to do with logic – basically every
backend task – to be done in Rust, because it is stable, very safe and relevant for the future.
Everything that has to do with the look may and should be Next.js. Whatever is best for that: use
it. By the way, before you build everything yourself in Next.js and reinvent the wheel: use the
ready-made components of Appwrite or public libraries that are well known and fully meet our
expectations."

| Topic | Decision | Reason |
|---|---|---|
| Logic | All business logic in the Rust core; TypeScript keeps only the display and the connection code | One rule in one place: browser, server and later apps cannot disagree. Rust is strict, safe and runs everywhere (WebAssembly, Function, Tauri). |
| Still found in TypeScript | Consent filter and tree preparation (#119), editing and the list of changes (#120), search and checking the settings (#121) | Inventory of `app/src/lib/` on 15 Dec 2026. |
| Stays in Next.js | `session.ts` (cookie), `security.ts` (CSP), `change-log.ts` (loading), texts, components, `toCssVariables` | Connection to web server and Appwrite, no business rule. |
| Appwrite components | There are none for React/Next.js; the design system "Pink" is only for Svelte | From Appwrite we use the ready-made services (sign-in, teams, storage, realtime). |
| Interface building blocks | Proposal React Aria Components (Apache-2.0) for dialogs, lists, menus (#122); check React Flow (MIT) for the org chart canvas (#123) | Accessibility ready and tested, without a foreign look (own color themes stay). |
| Library rule | "Ready-made before self-made" adds to the rule "as few libraries as possible" | Assumption: "use it" means the direction, not skipping the check of each package. Since then the client allowed new libraries after a careful check without asking (`CLAUDE.md`, "Bibliotheken"); the port follows that newer rule. |

## 15 Dec 2026 – #119 Preparing the org chart in the Rust core (prompt: „passt“ – agreement to the order #119 → #120 → #121 and to React Aria Components; from PR #124)
English translation of the prompt: "fine".

| Topic | Decision | Reason |
|---|---|---|
| Place | New module `core/src/display.rs`, through `core-wasm` for server and browser | One consent rule for the Next.js server, the browser and later apps. |
| Flow | Server: `reduce_for_browser` and the first `build_tree`; browser: load the core, build the tree again on changes; until then the tree from the server applies | The page still arrives ready (SSR); in the browser language and draft take effect at once. No waiting for the core for the first picture. |
| Editing | Button only with a loaded core | Otherwise changes would not appear in the tree. |
| Outdated core | Test call `buildTree({})` after loading; if it fails, the tree from the server applies | The service worker (#27) delivers the core "stale while revalidate"; the clean solution with a versioned address is #127. |
| Interface | JSON texts as before; a rejection `{"error":…}` becomes a `CoreError` in `lib/core.ts` | No extra library; the server shows a notice on errors, the browser keeps the last tree. |
| JSON field names | `snake_case` (`count_below`, `first_name`, `root_label` …); the app types follow | `docs/conventions.md`: JSON fields are `snake_case`. Decided when bringing PR #124 over to the English names (the PR used camelCase). |
| Input limit | 16 MB for the display functions (otherwise 2 MB) | On the server all fields of all rows arrive, also with 1,000+ people (#69). |
| Symbol shapes | The built-in shapes now live in the core (`BUILT_IN_SHAPES`) | Checking the path and the fallback belong together; so the core delivers finished paths and the components stay unchanged. |
| Sorting | Own comparison without umlauts and upper/lower case | `localeCompare` does not exist in Rust; a library for it would be too much. |
| Rest in TypeScript | `readI18n` stays until #120 (needed for editing) | One issue after the other. |
| Size | Core 420 KB instead of 280 KB (packed for the transfer 141 instead of 96 KB) | Acceptable, loaded once; measuring with large organizations in #69. |
