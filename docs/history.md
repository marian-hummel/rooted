# How rooted was made (history)

License: EUPL 1.2 · The instructions (prompts) given to the AI and the decisions made along the way,
so that other organizations can rebuild or adapt rooted with AI. For each task: the prompt (German
original, then an English translation), then the decisions as short bullet points. Big, lasting
decisions are explained in [`decisions/`](decisions/); the details of every change are in the
[CHANGELOG](../CHANGELOG.md) and in the Git history. Entries from 14 Dec 2026 are condensed (the
full text is in the Git history); the prompts stay word for word.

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

Attached: design template for a person card → `docs/templates/person-card.png` (was `personenkarte.png`)
(placeholder, no real personal data).

**Answers to the follow-up questions:** HR connection open and standardized (SCIM; e.g. Atlantis by
Softwarehaus Heiner is converted first) · runs on Appwrite; the exception from the technology
standard in CLAUDE.md is explicitly wanted · „Jesus als Wurzel soll immer da sein.“ (English:
"Jesus as the root should always be there.") · show departments/groups nicely (who belongs to whom,
who leads whom) · photos may be synced and edited by permission · default permission: read only ·
share publicly with a choice of what is shown · name: **rooted** (Colossians 2:7).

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

**Decisions:**
- Functional concept in [`implementation-plan.md`](implementation-plan.md); technology Astro,
  Next.js, Appwrite, Rust as an approved exception in `CLAUDE.md`
  ([0001](decisions/0001-appwrite-as-backend.md), [0002](decisions/0002-rust-core-compiled-twice.md)).
- SCIM 2.0 instead of single connections (`manager` → lead, `department` → department), plus CSV/JSON
  import and an example conversion script.
- Offline sync built ourselves (Appwrite has none for web apps): queue of changes, "the later change
  wins" per field, protection against cycles.
- The lock in synced mode lives on the server; photos, look and translations stay editable by
  permission.
- The root is fixed in the core, not a record that can be deleted.
- Public links: the server filters; consent per person (default: off).
- Fonts from our own file storage, CSS variables, contrast check; several languages without a library.

**Assumptions:** normal case one organization with several departments; Appwrite preferably
self-hosted (Appwrite Cloud in Frankfurt works without code changes); translations can be kept in
rooted also in synced mode; starting languages German and English.

## 14 Dec 2026 – Start of building

> Fange an zu bauen. Nutze das Appwrite online MCP … Arbeite ganz gründlich

English: "Start building. Use the Appwrite online MCP … Work very thoroughly"

> arbeite immer weiter, ohne Rückfragen

English: "keep working, without asking questions"

> erstelle auch gleich Tests für Sicherheit und mehr

English: "also create tests for security and more right away"

- IDs only `a-z A-Z 0-9 . - _`, 1–36 characters (like Appwrite IDs); "jesus" reserved in any case.
- Linear cycle check (protection against huge inputs on purpose); removing a position moves the
  people below up – never "orphans".
- SCIM may only write in synced mode; fields in several languages as JSON text in `…_i18n` columns.
- Tests check promises for *all* combinations, with a counter-check by bugs built in on purpose.
- serde 1.0.228, serde_json 1.0.154 (the newest versions were younger than 14 days).
- Learned: the Appwrite MCP cannot create a project; another project in the account was not touched.

## 14 Dec 2026 – First application and auto deploy
- Appwrite Site with GitHub connection (Next.js, SSR, root folder of the app, read scopes only); access
  through the short-lived key that Sites sends with every request; site statistics off.
- The project "rooted" counts as the test environment; the default is always the test environment.
- First JavaScript with `fetch` (replaced by TypeScript the same day); the tree in pure CSS.
- Learned: without framework and root folder, the Site builds in the repository root and finds
  nothing.

## 14 Dec 2026 – Redesign of the workspace

Prompt (in meaning):

> „Kein Header, nur der Canvas. Oben Mitte eine magische Suchleiste mit Glow, die auch
> filtert und Treffer markiert. Legende unten rechts, ausblendbar. Oben rechts Einstellungen (Schrift, Logo,
> Farben, verfügbare Sprachen; Anzeigesprache automatisch aus dem Browser). Unten links Bearbeiten, wenn man
> das Recht hat, dynamisch gelöst. Modern, smooth, intuitiv.“

English: "No header, only the canvas. Top center a magic search bar with a glow that also filters
and highlights matches. Legend bottom right, can be hidden. Top right settings (font, logo, colors,
available languages; display language automatically from the browser). Bottom left editing, if you
have the permission, solved dynamically. Modern, smooth, intuitive."

- Zoom and drag with a CSS transform on the element (React does not redraw); level of detail per zoom.
- Language automatically from the browser; search as a pure, tested function (ä/ae both found).
- Settings first only on the device, strictly checked; editing as a draft; generated profile
  pictures (no outside servers, no image rights). FES IDs with the prefix `fes_`.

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

- Every Appwrite feature checked; we use what replaces our own code (overview:
  [`architecture.md`](architecture.md), section "Appwrite features").
- Permissions = team roles ([0005](decisions/0005-team-roles-instead-of-role-table.md)); one way to
  write ([0003](decisions/0003-one-write-path-change.md)); row permissions from one place in the core;
  schema as `appwrite.config.json`; errors as codes; no relationships.
- Learned: if the production branch is switched, the app folder must already be there – otherwise no
  deployment is created, without an error message.

## 14 Dec 2026 – Bun, TypeScript, only Bun (prompts, verbatim)

> ich habe jetzt bun benutzt in appwrite und es umgestellt wegen der Performance. Stelle das im
> projekt um, wenn nötig, dass es mit bun läuft alles.

English: "I have now used Bun in Appwrite and switched to it because of performance. Change the
project, if needed, so that everything runs with Bun."

> irgendwie werden die neuesten versionen nicht mehr in appwrite automatisch deployed fixe das

English: "somehow the newest versions are no longer deployed automatically in Appwrite, fix that"

> mache alles so, dass es mit bun geht

English: "make everything work with Bun"

> warum wurde sich für javascript anstatt typescript entschieden bei nextjs?

English: "why was JavaScript chosen instead of TypeScript for Next.js?"

> typescript basiert auf python, richtig? ist das kritisch? ist es gut gewartet? was ist sicherer
> javascript oder typescript?

English: "TypeScript is based on Python, right? Is that critical? Is it well maintained? What is
safer, JavaScript or TypeScript?"

> Dann baue alles in typescript um, das will ich dann auch in astro nutzen. halte das fest

English: "Then rebuild everything in TypeScript, I want to use that in Astro too. Write that down."

> ich will kein nodejs! ich will einfach nur alles auf bun laufen lassen geht das nicht typescript in bun allein?

English: "I don't want Node.js! I just want to run everything on Bun, doesn't TypeScript work in
Bun alone?"

> „merge danach alle pull requests zusammen und schaue, dass wirklich alles eingehalten ist wie
> gewünscht mit typescript, bun usw."

English: "after that, merge all pull requests together and make sure that everything is really
followed as wanted, with TypeScript, Bun etc."

- [0004](decisions/0004-bun-and-typescript.md). Made clear first: TypeScript has nothing to do with
  Python; it is JavaScript with types and only helps while developing.
- TypeScript 6.0.3 (last version written in JavaScript, no extra packages) instead of 7.x; app with
  `strict` + `noUncheckedIndexedAccess`; core types come from wasm-bindgen (`core.d.ts`).
- Cause of the missing deploy: the app folder was missing on `main`. `bun.lock` instead of
  `package-lock.json`; Appwrite commands `bun install --frozen-lockfile`, `bun --bun run build`.
- Commands as `bun --bun …`, otherwise `bun run` would prefer an installed Node.js; `node:` modules
  are part of Bun. A test reports every new `.js` file (exception: the generated `core.js`).
- Names in public only with consent (`public_allowed`); only the test environment shows everyone.

## 14 Dec 2026 – Merging, feature issues, building (prompts, verbatim)

> merge alle pull requests in github, sodass es funktioniert. erstelle dann issues mit feature
> request, die umgesetzt werden sollen und dann eine roadmap und führe dann eins nach dem
> anderen aus.

English: "merge all pull requests on GitHub so that it works. Then create issues with feature
requests that should be built, then a roadmap, and then do them one after the other."

> setze die nächsten issues um

English: "build the next issues"

> mach weiter

English: "keep going"

Answers to questions: #9 Rust libraries – „Ja, beide“ (English: "Yes, both"; openruntimes,
appwrite); #12 – „wasm-bindgen“; #11 – „Ja, per fetch-Skript“ (English: "Yes, with a fetch
script"); #10/#15 – „E-Mail/Passwort, Label betreiber“ (English: "email/password, label operator").

- Schema = reality: where plan and test project disagree, the test project wins (a `push` would
  otherwise delete data).
- #4 contrast: lines of the tree are not checked (assumption); values are rounded down when reported.
- #5 share filter: the public view is built up fresh instead of filtered; missing consent = none.
- #6 sync: hybrid logical clock, at most 5 minutes ahead (assumption); "deleting wins".
- #7 error codes generated from the core, translations in the app. #8 test data upload needs
  `ROOTED_ENVIRONMENT=test` explicitly and the confirmed project ID; no fixed project ID in the code.
- #9 Function: logic (`logic.rs`) and connection (`lib.rs`) apart; Rust 1.83 (the only version at
  Appwrite) → older `appwrite`/`tokio`; the core is copied in when packaging; at most 40 changes.
  Package name checked closely: `openruntimes` is another, withdrawn package. Every transaction
  "touches" the organization row (assumption: Appwrite then reports a conflict).
- #12 WebAssembly: own wrapper `core-wasm`, JSON as the interface, result checked in and rebuilt byte
  for byte in the CI.
- #11 target schema in two steps (expand, then contract); team ID = organization ID.
- #10 sign-in with `fetch` and server actions, session in an `httpOnly` cookie, roles on every call
  from the membership; signing out deletes local data.
- Prompts in between (verbatim):

  > kannst du nicht einfach machen, dass alle aktionen in appwrite mcp automatisch immer erlaubt
  > werden, ich will nicht jedesmal drücken..

  English: "can't you just make all actions in the Appwrite MCP always allowed automatically, I
  don't want to click every time.."

  > es gibt aber keine live-datenbank, deshalb kannst du das jetzt problemlos machen...

  English: "but there is no live database, so you can do that now without any problem..."

  → `.claude/settings.json` allows the Appwrite MCP (remove it when there is a live database).

## 14 Dec 2026 – Calmer search bar (prompt, verbatim)

> mir gefällt nicht, dass die farbe um die suchleiste so bunt sind. etwas weniger penetrant und
> leichtere farbe, einfarbig, so wie bei apple of mit effekts, dass es einfach gut aussieht,
> leicht transparent usw.

English: "I don't like that the colors around the search bar are so colorful. A bit less
intrusive and a lighter color, one color, like Apple often does with effects, so that it simply
looks good, slightly transparent etc."

- Glass surface (paper color, 72 % opacity, `backdrop-filter`), edge as inner lines, focus ring in
  the accent color – fits every organization's color.

## 14 Dec 2026 – Free hand, saving, PostgreSQL (prompts, verbatim)

> ich will, dass du mich nie mehr fragst, wenn du etwas in appwrite machst, bis wir die ersten offiziellen releases haben [...] jetzt haben wir dummy daten usw. du darfst also einfach alles in appwrite machen. mache einfach und höre nicht auf. frage mich allgemein nichts mehr, sondern implementiere einfach ein feature nach dem anderen. wenn dir zwischendrin bugs, sicherheitslücken o.ä. auffallen erstelle sie als issues und setze auch sie um...

English: "I want you never to ask me again when you do something in Appwrite, until we have the
first official releases [...] now we have dummy data etc., so you may simply do everything in
Appwrite. Just do it and don't stop. In general, don't ask me anything any more, just implement one
feature after the other. If you notice bugs, security holes or similar along the way, create them
as issues and fix them too..."

Prompt (in meaning): „Ich will grundsätzlich Postgres als Datenbank, weil die Kompatibilität so gut
ist. Wenn nichts aus Leistung, Sicherheit o. Ä. dagegen spricht, nutze in Appwrite nur Postgres.
Setz das um, frag nicht nach.“ – English: "As a rule I want Postgres as the database, because the
compatibility is so good. If nothing in performance, security or similar speaks against it, use
only Postgres in Appwrite. Do it, don't ask."

- Free hand in the **test project**; live access stays ruled out.
- PostgreSQL under TablesDB, not the raw Managed PostgreSQL ([0007](decisions/0007-postgresql.md);
  setup in [`operations.md`](operations.md)).
- Functions through the Git connection, with a build command that builds a self-contained package
  `handler`. Saving: draft → list of changes → server action → Function.
- #15 a second path `/create-organization` in the same Function (the plan allows two Functions), only
  label `operator`; #43 look in `appearance.theme_json`, written with the user's session; #40 change
  types `position_content` and `position_person` (one person per position); #41 first the choice
  field "Lead" (accessible), dragging later.
- GitHub releases cannot be created from this kind of session (403); versions now come from Git tags.

## 14 Dec 2026 – Tree style (prompt: „… das ganze Organigramm vom Stil her etwas einem Baum ähnlich, die Wurzel Jesus in einem schönen Schriftzug und die Bibelstelle darunter … einstellbar: wirklich wie ein Baum oder ganz normal“)

English: "… the whole org chart a bit like a tree in style, the root Jesus in beautiful lettering
and the Bible verse below it … adjustable: really like a tree, or quite normal"

- Setting `tree_style` (`tree`/`plain`), only CSS and a small SVG; lettering from system fonts.
- Revelation 22:16 (Luther 1912, KJV – both public domain); root emblem above the name; the clicked
  card stays in place when folding.

## 14 Dec 2026 – Ideas first as an issue (prompt, verbatim)
> Verändere das CLAUDE.md so, dass jeder neue Feature-Wunsch oder eine Idee erstmal als
> sinnvolles Issue in Github angelegt wird. Dann soll immer geprüft werden welche Issues und
> Feature Requests offen sind und sinnvollerweise in welcher Reihenfolge umgesetzt werden sollten.

English: "Change CLAUDE.md so that every new feature wish or idea is first created as a sensible
issue on GitHub. Then it should always be checked which issues and feature requests are open and
in which order they should sensibly be built."

- New section in `CLAUDE.md` with a fixed issue structure; order: security/privacy/bugs, then
  dependencies, then benefit compared with effort.
- Assumption: small things and "right away" wishes need no issue.

## 14 Dec 2026 – AI review and approval check (prompt: „ich will das appwrite review von claude machen lassen für jeden PR … mir ist es ganz egal wie du es machst, wegen mir kannst du auch in github selbst das machen … ich will einfach, dass prs automatisch geprüft werden direkt, auch wenn die credits bei appwrite aus sind … baue in github außerdem sonst noch wichtige tests die immer passen müssen, damit deployed werden kann“)

English: "I want to have the Appwrite review done by Claude for every PR … I really don't care how
you do it, as far as I'm concerned you can also do it in GitHub itself … I just want PRs to be
checked automatically right away, even when the credits at Appwrite are used up … also build other
important tests in GitHub that must always pass before something can be deployed"

- Review on GitHub (`anthropics/claude-code-action`, pinned version), comments only, never for forks;
  only repeatable checks may block.
- Combined check **Approval** + branch protection on `main`, because Appwrite does not wait for
  GitHub; new `bun audit --audit-level=high`.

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

- Roadmap = GitHub issues + milestones. Desktop/mobile: first an installable web app (PWA), then
  Tauri 2 (recommendation, [0006](decisions/0006-desktop-and-mobile-later.md), decision in #26).
- Preparing: storage interface (#36), static export (#28); also considered important: #38, #51, #47,
  #66, #69, #59.

## 14 Dec 2026 – README widgets (prompts: „baue in das readme file coole interaktive widgets ein, wie z.B. den teststand oder die testabdeckung oder eine commit oder release heatmap. überlege, was du reinpasst...“ and „ich will die widgets als richtige widgets wie in anderen projekten wo man die star-history sieht … das sich automatisch aktualisiert und keine png files“)

English: "build cool interactive widgets into the README file, for example the test status or the
test coverage or a commit or release heatmap. Think about what fits in..." and "I want the widgets
as real widgets like in other projects where you see the star history … that update automatically,
and no PNG files"

- Own SVGs from `scripts/readme-widgets.ts` (nothing from other servers); "test share" instead of
  "test coverage", because real coverage would need a new tool.
- GitHub's own workflow badges active; shields.io/star-history prepared but commented out until the
  repository is public.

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

Result: a renaming plan (done on 15 Dec 2026 and removed afterwards; the final names are in
[`contract-mapping.md`](contract-mapping.md)). Key decisions:
- Five phases ordered by risk: (1) words only, (2) internal names, (3) folders, (4) contracts
  between app, Function and WebAssembly, (5) Appwrite names via migration 003
  ("expand – switch – contract", like migration 002).
- A fixed glossary German → English, so the same word is always translated the same way.
- Recommendation to rename Appwrite names now, while there is only test data.

## 14 Dec 2026 – Automatic deploy, live check, two addresses (prompts, in meaning; from branch `dev`)

> Irgendwie wird nicht mehr automatisch die neueste Version in Appwrite aktiviert. Stelle es so ein, dass das immer passiert. Prüfe bei jedem Update praktisch über die Site-URL, ob alles funktioniert. Wenn etwas nicht klappt wie erwartet, erstelle ein Issue.

English: "Somehow the newest version is no longer activated automatically in Appwrite. Set it up so
that this always happens. With every update, check in practice through the Site URL that
everything works. If something does not work as expected, create an issue."

> rooted-dev.appwrite.network (letzter Dev-Stand), rooted.appwrite.network (nur main). Hier kannst du live testen, ob alles funktioniert. Implementiere, dass das immer so gemacht wird.

English: "rooted-dev.appwrite.network (latest dev state), rooted.appwrite.network (main only).
Here you can test live whether everything works. Make sure it is always done this way."

- Only `main` goes live automatically (otherwise unchecked code would be public at once); the branch
  `dev` has its own address, because an Appwrite domain can follow only one branch.
- Workflow: work branch → `dev` → check live → `main` → check the main address (CLAUDE.md,
  "Arbeitsweise"). `scripts/check-live.ts` takes the address only from a variable or argument; the
  workflow "Live check" creates an issue on failure.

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
| Old environment variables | Not read any more; listed in `docs/contract-mapping.md` with a switch-over guide | One name per thing; a forgotten old name must show up at once, not be used silently |
| `docs/datenbank-postgresql.md` | Moved to `docs/postgresql-database.md` and translated | File names in English, `kebab-case` (docs/conventions.md) |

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

## 16 Dec 2026 – Tidy up the project (#126, from PR #128; prompt, excerpt as recorded in PR #128)

> Sei mein cleaning-agent. Ich will nicht, dass das Projekt sich riesig aufbläht … Es soll außerdem
> ganz klare Orte geben, wo Entscheidungen usw. festgehalten werden und keine Redundanzen … große
> lange files, die nur viel kontext fressen für die KI sollen vermieden werden …

English: "Be my cleaning agent. I don't want the project to bloat hugely … There should also be very
clear places where decisions etc. are recorded, and no redundancy … big long files that only eat a
lot of context for the AI should be avoided …"

- Every question has exactly one place (README, table "Where is what?"). Big decisions in
  `decisions/`, a task and its small decisions here, changes in the CHANGELOG (one short entry each).
- Operations in [`operations.md`](operations.md) (replaces `postgresql-database.md`, together with
  decision note [0007](decisions/0007-postgresql.md)); development and testing in `CONTRIBUTING.md`;
  README, CHANGELOG, this file, implementation plan and architecture shortened.
- Removed: migration 002 and its test (the test project was moved long ago; the script stays in the
  Git history) and the unpublished release text (versions now come from Git tags).
- Ported to the English branch: the roadmap stays only on GitHub (no `roadmap.md`, unlike PR #128);
  the README keeps all sections required by `CLAUDE.md`, including the license section; the client's
  prompts stay word for word with a translation; entries from 15 and 16 Dec 2026 stay complete.
- Second pass after the English rename (#125): `docs/renaming-plan.md` removed (done; final names
  and environment variables moved to `contract-mapping.md`), CHANGELOG entries of 15/16 Dec cut to
  one entry each, a duplicate prompt removed here. Migration 003 stays until its "contract" step
  has run on every installation.

## 16 Dec 2026 – Security pass on auto-merge (from PR #133; prompt: „PR bitte anlegen … und Sicherheitsdurchgang“ – "please open the PR … and do a security pass")

| Topic | Decision | Reason |
|---|---|---|
| Finding 1 | Auto-merge requires the check `approval` explicitly (exists and `success`) | Before, "no check red or open" was enough: a pull request without `check.yml` would have counted as green and gone live |
| Finding 2 | Pull requests that change `.github/`, `CLAUDE.md`, `scripts/check.ts`, `scripts/tests/` are not merged automatically | The check runs in the version of the pull request and could weaken itself; a person decides here |
| Left open on purpose | The AI review still blocks nothing; without the secret it counts as "green" | No access to repository settings; only fixed checks are binding. Branch protection in GitHub stays recommended as an extra lock |
| Limit | Not checked: settings in GitHub (branch protection, secrets, who has write access) | No access from this session; the real test is the first pull request |

## 16 Dec 2026 – Roadmap only on GitHub, Kanban, releases (prompt, in meaning; from PR #135)

> Die Roadmap soll nicht als .md im Projekt liegen, sondern in GitHub unter Projects (Kanban). Ich will es
> professionell: Backlog, Bewertung (ist es relevant/richtig?), To-do, Umsetzung, Qualitätssicherung, Abschluss,
> verbunden mit Meilensteinen, die erreicht werden müssen. Maximal automatisiert und transparent, egal wer Issues
> oder Pull Requests einbringt; erstmal kein Mensch in der Schleife, später an relevanten Stellen. Meilensteine
> wie Versionen (1.0 …) benennen; Release immer, wenn alles fertig ist. Doppelte Actions zusammenführen, alles Englisch.

*Translation:* The roadmap should not be a .md file in the project but live on GitHub under Projects
(Kanban). Professional: backlog, evaluation (is it relevant/correct?), to-do, building, quality
assurance, done, tied to milestones that must be reached. As automated and transparent as possible,
whoever brings in issues or pull requests; no human in the loop for now, later at the relevant places.
Name milestones like versions (1.0 …); a release whenever everything is done. Merge duplicate
actions, everything in English.

Decisions: Kanban instead of Scrum (no dates, WIP limit); stages as labels, because the project board
cannot be changed through the API (mirroring optional with a token); no third-party actions, only
`gh`/`jq`; releases from milestones.

## 16 Dec 2026 – Bun without npm in the GitHub checks (prompt, verbatim, translated)

> "I only want to use Bun; all other dependencies on npm or similar should be removed if possible.
> Bun is simply the fastest and therefore the best in my eyes."

Decision: `oven-sh/setup-bun` v2.2.0 pinned to commit `0c5077e`, Bun 1.4.4, replaces `npm install --global bun`.
This is a third-party action, approved by the owner with this request (it overrides the earlier note
"no third-party actions" for this one official Bun action). Packages stay on the npm registry, installed only by
Bun. The `typescript` package stays: Bun runs TypeScript but does not check types.

## 16 Dec 2026 – Security pass (prompt, verbatim, translated)

> „mach den sicherheitsdurchgang und mache weiter“

*Translation:* "Do the security pass and carry on."

Decisions:
- No `sicherheits-pruefer` agent exists, so three reviewers each checked one part: the app, Appwrite
  with the functions and the core, and CI with the supply chain. Every finding was checked again by
  hand and filed as an issue (#165–#172). The internal report is not published.
- #165: the failed-attempt limit lives in the app. Appwrite does not rate-limit requests made with the
  server key, and SSR sign-in needs the key to receive the session secret. This is connection
  protection, not a domain rule, so it stays in TypeScript and is not in the core. The counter is kept
  in memory per server instance. Assumption: this is enough for now; a shared counter can come later.

## 17 Dec 2026 – Repository tidied up: rules, Actions, fewer AI credits (one change replacing PRs #155, #157, #161 in part, #162, #177)

> Repo aufräumen: Actions prüfen (doppelt, sinnvoll) und einbauen; wenig KI-Credits; Tests und
> Prüfungen so effizient und tokensparend wie möglich, ohne an Sicherheit oder Sauberkeit zu sparen.

*Translation:* Tidy up the repo: check Actions (duplicates, usefulness) and integrate them; few AI
credits; tests and checks as efficient and token-saving as possible, without saving on security or
cleanliness.

The prompts behind the replaced pull requests follow (recorded from PRs #155, #157, #161 and #177;
the release title #164 had no own prompt).

**Fewer AI tokens (#147–#152, PR #155):**
> Wir verbrauchen aktuell unglaublich viele Credits bzw. Tokens hier in Claude Code. Hilf mir zu
> planen, wie wir einsparen können, dass wir mit wenig Verbrauch viel erreichen. Eins davon will ich
> durch Design vor Programmierung umsetzen (siehe Penpot Chat)
>
> Deine Maßnahmen gefallen mir alle sehr gut. Prüfe für jeden Schritt in wiefern Nachteile, die
> Entstehen können möglichst gut verhindert werden können und setzte dann nacheinander alles, um
> dass es in Zukunft alles sparsamer läuft.

*Translation:* We are using an enormous amount of credits/tokens in Claude Code. Help me plan how to
save, so we achieve a lot with little use. One measure should be "design before programming" (see
the Penpot chat). – I like all your measures. For each step, check how possible downsides can best
be prevented, then implement everything one after the other so that everything runs more cheaply.
Six measures with downsides and safeguards: [decision 0009](decisions/0009-saving-ai-tokens.md).

**Design first in Penpot (#158, PR #157; prompt only kept in meaning, in English):**
> "I added Penpot as an MCP. All designs should be made there first and checked by me before new
> features are built – this saves tokens, because it is clear first how it should look and behave.
> Penpot is the mockup platform where we discuss the design before building it. This is always the
> first step and needs the human in the loop. Claude may use everything in Penpot through the MCP
> without asking."

**Security pass before merging; updates stay compatible (#137, #138, #139, PR #161):**
> Sicherheitsdurchgang: Das ist sehr schlecht! Er soll unbedingt schon vorher also vor dem mergen in
> main und vor dem mergen in dev alles prüfen, sonst soll es nur eine branch bleiben!!! … dass es
> immer rückwärtskompatibel bleibt … automatisch ein Pop-up: Neue Version vorhanden … Version behalten …

*Translation:* The security pass must check everything before merging into main and into dev,
otherwise it stays a branch. Always backward compatible; a "new version available" pop-up
(reload/download, or keep the old version, which keeps working). The owner-comment gate from #161
was not taken (agents write with the owner's account, so it proves little); #137 gets an automated
security check instead. Updates: issues #138, #139, #127.

**GitHub and agents in English (PR #177):**
> prüfe noch einmal ob auch alle actions und alles, was in github usw. angelegt ist auf englishc
> gemacht wird. schaue, dass in zukunft alle issues usw. auf englisch erstellt werden und dort noch
> alles umgestellt wird, damit alle agents praktisch nur noch auf englisch arbeiten und alles
> umsetzen, damit das repo international. funktioniert

*Translation:* Check once more whether all actions and everything created on GitHub etc. is in
English. Make sure that in future all issues etc. are created in English and that everything there
is switched over, so that all agents practically only work in English and the repo works
internationally. Decisions: open issues translated in place (links and history stay); German labels
renamed, `doku` merged into `documentation`; German UI texts outside `texts.ts` became issue #175.

- **Base text** is the English `CLAUDE.md` from #177, shortened as planned in #155: every rule stays
  as one line, the detailed steps are in `docs/workflow.md` ("Working with AI"), linked, not copied.
- **AI review:** `id-token: write` (it failed on every pull request without it). After the first
  review, a push is reviewed only from the last *passed* review on (not from the previous push,
  whose review may have been cancelled); after a force push the whole pull request again.
  `--max-turns 30`; a stopped review is red, so nothing is merged.
- **Design first:** only for features with a user interface; only the owner approves
  (`design: approved`). One decision note, 0008. The Penpot permission in `.claude/settings.json`
  was left out on purpose (permission changes stay a separate, visible step).
- **Check:** no second run for `dev` (its pull request checks it), weekly run for `bun audit`;
  caches (`actions/cache` pinned to a commit) for crates, `target`, wasm-bindgen and Bun;
  wasm-bindgen installed from crates.io in exactly the `Cargo.lock` version (cargo checks the
  checksums), cached. Documentation-only pull requests skip "core" and "app" but still run
  `bun test scripts/tests/` (it reads README and docs); `approval` passes for skipped jobs only then.
- **Auto-merge:** from #161 only the small fixes (`--paginate`, only `clean`, `.claude/` and renamed
  files protected, double-run race). Not taken: the owner-comment security gate and the app changes.
  After its own merge it runs the Kanban "merged" step and the release check, because merges with
  the workflow token start no other workflows; the script is read from the merged commit, never
  checked out from the pull request.
- **Duplicates removed:** the release step in `kanban.yml` (`release.yml` owns releases);
  `widgets.yml` (its pull requests from `automation/widgets` can never pass the required check;
  the pictures are made by hand).
- **Cleanup from GitHub** (from `dev`, commit eb3148e): taken, but every 6 hours instead of hourly
  (free Actions minutes); pushes to `main`/`dev` still start it at once.

## 17 Dec 2026 – AI review with backups (issue #193; prompts verbatim, translated)

> wegen den KI Review modellen... ich fände es cool, wenn die Reihenfolge diese ist: 1. Claude
> 2. Github Copilot 3. ... andere Anbieter ... Stelle grundsätzlich aber so ein, dass die KI-Reviews
> nur dann gebraucht werden, wenn es wirklich wichtig ist, also dass wir Tokens sparen...

*Translation:* About the AI review models … I would like this order: 1. Claude 2. GitHub Copilot
3. … other providers … But in general set it up so that the AI reviews are only used when it really
matters, so that we save tokens …

> ich denke man könnte auch immer alles 3 reviewen lassen. Wenn dann nur gemini es am ende
> bestätigt, weil die anderen limits erreicht haben, wäre das auch ok, sonst gibt es halt besseres
> feedback insgesamt denke ich oder?

*Translation:* I think we could also always let all 3 review. If in the end only Gemini confirms it
because the others reached their limits, that would be fine too; otherwise there is better feedback
overall, I think, right?

- Free reviewers (GitHub Models, Google Gemini) on every code pull request; Claude only for
  security-relevant changes or as a backup; documentation only without AI
  ([decision 0010](decisions/0010-ai-review-with-backups.md)).
- Green only with at least one finished review and no `BLOCK`; all failed: red and a person reviews.
  The label `needs: human review` does not exist yet, so the workflow writes a comment instead (it
  uses the label once the owner creates it).
- GitHub Models first through `actions/ai-inference` v2.1.1 (v3 only supports the Copilot command
  line tool); see the test runs below for why it is now called with `curl`. Model
  defaults `openai/gpt-4.1` and `gemini-flash-latest` (always Google's current Flash model on the
  free tier); both can be changed with repository variables.
- First test run (this pull request): `claude-code-action` skips itself on a pull request that
  changes `review.yml` and still ends "successfully"; that must not count as a review, so Claude
  counts only when its output `conclusion` is `success`. GitHub Models answered only "OK" on the
  general endpoint, so the organization endpoint was tried. Gemini answered HTTP 403 "free tier is
  not available for this project" – a setting of the Google key, not of the workflow.
- Second test run: `actions/ai-inference` failed on both endpoints with only "response was not
  valid JSON (OK)" and hid the real answer. GitHub Models is now called with `curl` like Gemini:
  the log shows the HTTP status and the error message, and there is one action less.

## 17 Dec 2026 – Groq as a free AI reviewer (#193)

> c) würde mir gefallen, wenn das geht, sonst würde ich gerne noch eine andere free alternative ohne
> zahlungsdaten präferieren als 3. part … Bezahlen will ich nicht dafür, also es muss irgendwie im
> free-plan gehen...

*Translation:* I would like option c) (a Gemini key from a private Google account) if that works;
otherwise I would prefer another free alternative without payment data as the third part … I do
not want to pay for it, so it has to work on a free plan.

- The first test showed "Gemini API free tier is not available for this project" (403).
- Groq added next to Gemini: free tier without payment data, OpenAI-compatible API, called with
  `curl`; diff cut to 16 kB because of the free token limit. Model: the first available one from a short preference list, or the variable `GROQ_MODEL`.
- Copilot code review needs a paid plan, so it is not used; GitHub Models stays the free GitHub option.

## 17 Dec 2026 – GitHub Models as a non-blocking free reviewer (#193)

> wegen der github ki: es könnte auch sein, dass es daran liegt, weil ich mein limit schon verbraucht
> habe... benutze es bitte trotzdem aber mache genauso wie bei groq es nicht abhängig vom
> funktionieren. wenn es klappt cool, wenn nicht soll claude übernehmen und wenn das auch nicht mehr
> kann, mache ich das. Sonst claude nur für security issues... das github ki secret würde ich dann
> gerne so nennen in zukunft MARIAN_HUMMEL_GITHUB_AI_TOKEN

*Translation:* About the GitHub AI: maybe my limit is already used up... please use it anyway, but
like Groq, do not depend on it working. If it works, fine; if not, Claude takes over, and if Claude
cannot either, I do it. Otherwise Claude only for security issues. I would like to call the GitHub
AI secret MARIAN_HUMMEL_GITHUB_AI_TOKEN in future.

- GitHub Models runs whenever its token secret is set and never blocks on a technical failure.
- Secret name: first proposed `AI_REVIEW_GITHUB_TOKEN` instead of a full personal name (the workflow
  is public and should work for other schools; GitHub forbids names that start with `GITHUB_`).
  The owner chose `MH_AI_REVIEW_GITHUB_TOKEN` ("ok dann nenne es bitte: MH_AI_REVIEW_GITHUB_TOKEN" –
  "ok, then please call it MH_AI_REVIEW_GITHUB_TOKEN"). Other schools rename this one secret.

## 17 Dec 2026 – `docs/history.md` and Penpot without asking (prompts verbatim, translated)

> nein ich will, dass alles englisch ist

*Translation:* No, I want everything to be in English.

- Answer to the question whether to keep the German file name `docs/entstehung.md` that the VEBS
  template asks for. The file is now `docs/history.md`; all references were updated.

> ja, soll ohne rückfrage erlaubt sein und always active sein das mcp

*Translation:* Yes, it should be allowed without asking, and the MCP should always be active.

- `mcp__Penpot_MCP__*` is in the `allow` list of `.claude/settings.json`, so Penpot tools run
  without a question. No deny rule was changed.
- "Always active": Penpot is a claude.ai connector, not a server from a `.mcp.json` file in the
  project. Project settings cannot switch such a connector on (`enabledMcpjsonServers` only covers
  `.mcp.json` servers), so no setting was invented. The owner keeps it switched on in claude.ai.
