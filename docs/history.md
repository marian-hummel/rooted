# How rooted was made (history)

License: EUPL 1.2 · The owner's instructions (prompts) to the AI and the decisions made along the
way, so that other organizations can rebuild or adapt rooted with AI. For each task: the prompt
(German original, then an English translation), then the decisions as short bullets. Lasting
decisions are explained in [`decisions/`](decisions/); details of every change are in the
[CHANGELOG](../CHANGELOG.md) and in the Git history (which also holds the longer, older text of
this file).

## 14 Dec 2026 – Starting task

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

English: "I want to build org chart software for Christian organizations. The leader stands below
the staff member, so the org chart is built like a tree, with a root called Jesus and things
standing above it. It should be very easy to add staff, set roles, and search and filter staff. It
should load really fast, ideally with SSR, and run only on the web (no desktop or mobile app). A
website made with Astro presents it, with documentation and a login to the actual app, made with
Next.js. As BaaS (backend as a service), an Appwrite instance. Everything else that is backend in
Rust – as Appwrite Functions, but also locally. Local-first is important: create and edit without
internet, sync later, using Appwrite features. A switchable HR software integration would be great:
either everything manual or everything fed in from outside. Make a plan and think of a good name."

Attached: a design template for a person card (`docs/templates/person-card.png`, placeholder only).
Answers to follow-up questions: HR connection open and standardized (SCIM) · runs on Appwrite ·
„Jesus als Wurzel soll immer da sein.“ ("Jesus as the root should always be there.") · show
departments nicely · photos synced and editable by permission · default permission read only ·
public sharing with a choice of fields · name **rooted** (Colossians 2:7).

> Man soll organisationsspezifisch festlegen können, welche Schriftart für die großen Namen
> wie Abteilungen etc. und für die Namen benutzt wird, genauso die Farben, damit es ganz
> einfach an die CI jeder Organisation angepasst werden kann. Außerdem soll man
> Mehrsprachigkeit einstellen können, sodass Titel usw. in verschiedenen Sprachen verfügbar
> sind, je nachdem, was der Nutzer als Standard hat.

English: "Each organization should be able to choose the font for large names such as departments
and for the names, and the colors, to match its corporate design easily. It should also be possible
to set up several languages, so that titles etc. are available in the user's default language."
- Plan in [`implementation-plan.md`](implementation-plan.md); Astro, Next.js, Appwrite and Rust as
  an approved exception ([0001](decisions/0001-appwrite-as-backend.md),
  [0002](decisions/0002-rust-core-compiled-twice.md)).
- SCIM 2.0 instead of single connections; own offline sync ("the later change wins", no cycles).
- The root is fixed in the core; public links filtered on the server, consent per person (off).
- Fonts from our own storage, CSS variables, contrast check; languages without a library.

## 14 Dec 2026 – Start of building

> Fange an zu bauen. Nutze das Appwrite online MCP … Arbeite ganz gründlich

English: "Start building. Use the Appwrite online MCP … Work very thoroughly"

> arbeite immer weiter, ohne Rückfragen

English: "keep working, without asking questions"

> erstelle auch gleich Tests für Sicherheit und mehr

English: "also create tests for security and more right away"
- IDs `a-z A-Z 0-9 . - _`, 1–36 characters; `jesus` reserved. Removing a position moves the people
  below up. Tests check promises for all combinations.
- First Appwrite Site with GitHub connection; the project "rooted" is the test environment.

## 14 Dec 2026 – Workspace redesign
Prompt (in meaning):

> „Kein Header, nur der Canvas. Oben Mitte eine magische Suchleiste mit Glow, die auch
> filtert und Treffer markiert. Legende unten rechts, ausblendbar. Oben rechts Einstellungen (Schrift, Logo,
> Farben, verfügbare Sprachen; Anzeigesprache automatisch aus dem Browser). Unten links Bearbeiten, wenn man
> das Recht hat, dynamisch gelöst. Modern, smooth, intuitiv.“

English: "No header, only the canvas. Top center a magic search bar with a glow that also filters
and highlights matches. Legend bottom right, can be hidden. Top right settings (font, logo, colors,
available languages; display language from the browser). Bottom left editing, if you have the
permission. Modern, smooth, intuitive."
- Zoom and drag with a CSS transform; search as a pure, tested function; generated profile pictures.

## 14 Dec 2026 – Use Appwrite features

> gehe den kompletten Code in Github durch und prüfe, was wirklich relevant ist.
> Prüfe was gelöst wurde durch eigenen Code, obwohl man es viel einfacher in appwrite hätte
> lösen können. Prüfe allgemein alle funktionen von Appwrite und nutze sie alle, damit die
> Entwicklung immer besser wird. Baue jetzt das Grundgerüst so um, dass man richtig gut
> weiterentwickeln kann. Plane die Dinge so, dass alles dem Prinzip Clean-Code folgt und einfach
> erweiterbar ist. Prüfe die Sinnhaftigkeit von dem, was du gemacht hast, das das Repo einfach
> richtig aufgeräumt und dokumentiert ist. Dann erstelle eine Roadmap, wie man weitermachen kann.

English: "Go through the complete code on GitHub and check what is really relevant. Check what our
own code solves that Appwrite could solve much more easily. Check all Appwrite features and use
them. Rebuild the basic framework so it can be developed further well, following clean code and
easy to extend. Check that it makes sense and that the repo is tidy and documented. Then create a
roadmap."
- Permissions = team roles ([0005](decisions/0005-team-roles-instead-of-role-table.md)); one write
  path ([0003](decisions/0003-one-write-path-change.md)); schema in `appwrite.config.json`.

## 14 Dec 2026 – Bun and TypeScript only

> ich habe jetzt bun benutzt in appwrite und es umgestellt wegen der Performance. Stelle das im
> projekt um, wenn nötig, dass es mit bun läuft alles.

English: "I now use Bun in Appwrite because of performance. Change the project so that everything
runs with Bun."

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

English: "after that, merge all pull requests and make sure everything follows the wish: TypeScript,
Bun etc."
- [0004](decisions/0004-bun-and-typescript.md); TypeScript is JavaScript with types (not Python).
- Missing deploy: the app folder was missing on `main`. `bun.lock`; commands as `bun --bun …`.

## 14 Dec 2026 – Merge, feature issues, build them

> merge alle pull requests in github, sodass es funktioniert. erstelle dann issues mit feature
> request, die umgesetzt werden sollen und dann eine roadmap und führe dann eins nach dem
> anderen aus.

English: "merge all pull requests on GitHub so that it works. Then create feature request issues,
then a roadmap, and then do them one after the other."

> setze die nächsten issues um

English: "build the next issues"

> mach weiter

English: "keep going"

Answers: #9 „Ja, beide“ ("Yes, both"); #12 „wasm-bindgen“; #11 „Ja, per fetch-Skript“ ("Yes, with
a fetch script"); #10/#15 „E-Mail/Passwort, Label betreiber“ ("email/password, label operator").

> kannst du nicht einfach machen, dass alle aktionen in appwrite mcp automatisch immer erlaubt
> werden, ich will nicht jedesmal drücken..

English: "can't you make all actions in the Appwrite MCP always allowed, I don't want to click
every time.."

> es gibt aber keine live-datenbank, deshalb kannst du das jetzt problemlos machen...

English: "but there is no live database, so you can do that now without any problem..."
- Sync with a hybrid logical clock; error codes generated from the core; sign-in with an `httpOnly`
  cookie; the Appwrite MCP is allowed in `.claude/settings.json` (test project only).

## 14 Dec 2026 – Calmer search bar

> mir gefällt nicht, dass die farbe um die suchleiste so bunt sind. etwas weniger penetrant und
> leichtere farbe, einfarbig, so wie bei apple of mit effekts, dass es einfach gut aussieht,
> leicht transparent usw.

English: "I don't like the colorful glow around the search bar. Less intrusive, a lighter single
color, like Apple's effects, so it simply looks good, slightly transparent etc."
- Glass surface with `backdrop-filter`, focus ring in the accent color.

## 14 Dec 2026 – Free hand in the test project, PostgreSQL

> ich will, dass du mich nie mehr fragst, wenn du etwas in appwrite machst, bis wir die ersten offiziellen releases haben [...] jetzt haben wir dummy daten usw. du darfst also einfach alles in appwrite machen. mache einfach und höre nicht auf. frage mich allgemein nichts mehr, sondern implementiere einfach ein feature nach dem anderen. wenn dir zwischendrin bugs, sicherheitslücken o.ä. auffallen erstelle sie als issues und setze auch sie um...

English: "Never ask me again when you do something in Appwrite, until the first official releases
[...] we have dummy data, so you may do everything in Appwrite. Just do it and don't stop. Don't ask
me anything, implement one feature after the other. Bugs or security holes you notice become issues
and get fixed too..."

Prompt (in meaning): „Ich will grundsätzlich Postgres als Datenbank, weil die Kompatibilität so gut
ist. Wenn nichts aus Leistung, Sicherheit o. Ä. dagegen spricht, nutze in Appwrite nur Postgres.
Setz das um, frag nicht nach.“ – English: "As a rule I want Postgres as the database, because the
compatibility is so good. If nothing in performance, security or similar speaks against it, use
only Postgres in Appwrite. Do it, don't ask."
- Free hand in the test project only; PostgreSQL under TablesDB ([0007](decisions/0007-postgresql.md)).

## 14 Dec 2026 – Tree style

> … das ganze Organigramm vom Stil her etwas einem Baum ähnlich, die Wurzel Jesus in einem schönen
> Schriftzug und die Bibelstelle darunter … einstellbar: wirklich wie ein Baum oder ganz normal

English: "… the whole org chart a bit like a tree in style, the root Jesus in beautiful lettering
and the Bible verse below it … adjustable: really like a tree, or quite normal"
- Setting `tree_style` (`tree`/`plain`), CSS and a small SVG; Revelation 22:16 (public domain).

## 14 Dec 2026 – Folding without jumping, new root emblem

> wenn ich die untergeordneten User einfahre, dann verschiebt sich der user selbst komplett, sodass
> man wieder dorthin muss, also es verschwindet aus dem sichtfeld. wenn ich ein- oder ausfahre, dann
> soll sich nichts verschieben, sondern ich will, dass es am selben platz bleibt vom anschauen her

English: "when I fold in the people below, the person itself moves completely, so I have to go back
there; it disappears from view. When I fold in or out, nothing should move; it should stay in the
same place on screen."

> Jesus als Wurzel ist noch nicht schön umgesetzt, überlege dir etwas schöneres, vielleicht ein
> symbol mit kreuz und offenem Grab und einem schönen Schriftzug Jesus.

English: "Jesus as the root is not nicely done yet, think of something nicer, maybe a symbol with a
cross and an open tomb and beautiful lettering Jesus."
- The clicked card is measured before and after redrawing; the view is moved by the difference.
- Root emblem as inline SVG (cross, open tomb, stone, morning sun); system serif fonts only.

## 14 Dec 2026 – Ideas first as an issue

> Verändere das CLAUDE.md so, dass jeder neue Feature-Wunsch oder eine Idee erstmal als
> sinnvolles Issue in Github angelegt wird. Dann soll immer geprüft werden welche Issues und
> Feature Requests offen sind und sinnvollerweise in welcher Reihenfolge umgesetzt werden sollten.

English: "Change CLAUDE.md so that every new feature wish or idea is first created as a sensible
GitHub issue. Then always check which issues are open and in which order to build them."
- Order: security, privacy and bugs; then dependencies; then benefit compared with effort.

## 14 Dec 2026 – AI review and approval check

> ich will das appwrite review von claude machen lassen für jeden PR … mir ist es ganz egal wie du
> es machst, wegen mir kannst du auch in github selbst das machen … ich will einfach, dass prs
> automatisch geprüft werden direkt, auch wenn die credits bei appwrite aus sind … baue in github
> außerdem sonst noch wichtige tests die immer passen müssen, damit deployed werden kann

English: "I want the review done by Claude for every PR … I don't care how, you can also do it in
GitHub itself … I just want PRs checked automatically right away, even when the Appwrite credits are
used up … also build other important tests in GitHub that must pass before deploying"
- Review on GitHub with a pinned action, comments only; a combined check `approval` protects `main`.

## 14 Dec 2026 – Roadmap with best practices, desktop and mobile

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

English: "Create the rooted roadmap on GitHub, with more features and important things for best
practices: tests, clean code, good documentation, security by design, local-first with Appwrite. I
would like desktop and mobile support so that offline-first really works: Tauri, or weigh what fits
best – lightweight, secure, fast and very compatible; React Native, Ionic or similar are possible
too. And whatever else you think is important."
- First an installable web app (PWA), then Tauri 2 ([0006](decisions/0006-desktop-and-mobile-later.md), #26).

## 14 Dec 2026 – README widgets

> baue in das readme file coole interaktive widgets ein, wie z.B. den teststand oder die
> testabdeckung oder eine commit oder release heatmap. überlege, was du reinpasst...

> ich will die widgets als richtige widgets wie in anderen projekten wo man die star-history sieht
> … das sich automatisch aktualisiert und keine png files

English: "build cool interactive widgets into the README, e.g. test status, test coverage or a
commit or release heatmap. Think about what fits..." and "I want real widgets like the star history
in other projects … that update automatically, and no PNG files"
- Own SVGs from `scripts/readme-widgets.ts`, nothing loaded from other servers.

## 14 Dec 2026 – Automatic deploy, live check, two addresses
Prompts (in meaning):

> Irgendwie wird nicht mehr automatisch die neueste Version in Appwrite aktiviert. Stelle es so ein, dass das immer passiert. Prüfe bei jedem Update praktisch über die Site-URL, ob alles funktioniert. Wenn etwas nicht klappt wie erwartet, erstelle ein Issue.

English: "The newest version is no longer activated automatically in Appwrite. Make it always
happen. With every update, check through the Site URL that everything works. If not, create an issue."

> rooted-dev.appwrite.network (letzter Dev-Stand), rooted.appwrite.network (nur main). Hier kannst du live testen, ob alles funktioniert. Implementiere, dass das immer so gemacht wird.

English: "rooted-dev.appwrite.network (latest dev state), rooted.appwrite.network (main only). Test
live there whether everything works. Make sure it is always done this way."
- Only `main` goes live; `dev` has its own address. `scripts/check-live.ts` and the workflow
  "Check live" open an issue on failure.

## 15 Dec 2026 – Project language English, license and liability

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

English: "From now on, do everything in rooted in English, coded the way people expect. README,
comments etc. in English, but so simple that everyone understands. Change this in CLAUDE.md. Also,
the README should explain that the license deliberately removes the developers' liability. It is
free and public because security testing on a scale that would pay off is not possible, and because
I love open source and want to give back. Users and organizations should feel free to commit, run
tests, confirm stability, or otherwise help it mature for everyone."
- App texts stay multilingual (German stays). The README license section describes EUPL Art. 7 and 8.

> „ja, erstelle den Plan für die Umbenennung ins Englische“

English: "yes, create the plan for renaming into English"
- Five phases by risk, the last one Appwrite names via a migration ("expand – switch – contract");
  a fixed glossary German → English.

## 15 Dec 2026 – Dev address empty

> irgendwie klappt das testen von der dev branch noch nicht in appwrite

English: "somehow testing the dev branch in Appwrite does not work yet"
- The `dev` domain follows only the next finished deployment of `dev`; a push to `dev` fixed it.

## 15 Dec 2026 – Function `cleanup`: limit deployments

> „Ein Problem ist: This organization has reached its plan limit for Storage. API
> access to this project is suspended. … Um das zu vermeiden muss irgendwie automatisch bei Sites immer
> alles gelöscht werden außer die letzten 3-4 Deployments. Setze das um.“

English: "One problem: the organization reached its storage plan limit and API access is suspended.
… To avoid this, Sites must automatically delete everything except the last 3–4 deployments. Do it."

> schaue, dass das nicht gemacht wird. es soll immer die letzten 5 deploys nur behalten, damit der
> storage nicht voll läuft und sonst alles aufräumen und trotzdem dev und main branch immer online
> stellen, damit sie getestet werden kann.

English: "make sure that this does not happen. Always keep only the last 5 deploys so the storage
does not fill up, clean up everything else, and still keep the dev and main branch online for testing."

> falls es weiterhin zu problemen kommt, soll es so umgesetzt werden bei den aufräumarbeiten, dass
> einfach immer die letzte Version von der Main branch und die letzte Version von der dev branch
> behalten wird, damit weiterhin über rooted. und rooted-dev. darauf zugegriffen werden kann

English: "if there are still problems, the clean-up should always keep the last version of the main
and the dev branch, so they can still be reached through rooted. and rooted-dev."

> irgendwie haben wir ein problem, weil jede änderung in appwrite direkt ein neues deploy erzeugt,
> das ist an sich nicht schlecht, aber erzeugt immer dasselbe ding: der storage läuft voll und das
> aufäumen kann es nicht rechtzeitig beseitigen oder?

English: "every change in Appwrite creates a new deploy. Not bad in itself, but the storage fills up
and the cleanup cannot remove it in time, right?"
- Rust Function `cleanup` keeps 5 deployments (Sites and Functions), never the active one, and the
  newest finished one of `main` and `dev`.
- Runs on every new Site deployment and every 60 minutes; Appwrite builds only `main` and `dev`.

## 15 Dec 2026 – Working through the issues

> „Arbeite Vollgas in Richtung Fertigstellung, alle Issues abarbeiten.“

English: "Work full speed towards finishing, work through all issues."
- #61 security headers: CSP with a nonce per request; `next.config.ts` must not import from `src/`.
- #56 one check command `scripts/check.ts`; #46 change log page; #64 sign-in settings in Appwrite.
- #27 installable web app: service worker caches only static files, never organization data.

## 15 Dec 2026 – Carry out the renaming, clean code

> „Ja, setze alles um und schau, dass die Änderungen in der Main branch landen, wenn sie geprüft
> sind und in zukunft alles sauber englisch mit anerkannten Konventionen geschrieben wird. Gehe
> dabei auch gleich das Thema Clean Code an, wie man sich da vorstellt, damit wir einfach erweitern
> und skalieren können und sehr flexibel und sicher aufgestellt sind. Das müsste schon ein bekanntes
> Issue sein. In Zukunft soll alles absolut clean umgsetzt werden, aber natürlich nicht so, dass es
> den Sinn von Clean Code verfehlt und absolut übertrieben ist!"

English: "Yes, do all of it, make sure the changes land on main once checked, and that from now on
everything is written cleanly in English with accepted conventions. Also tackle clean code, so we
can extend and scale easily and are flexible and secure. From now on everything should be clean –
but not so much that it misses the point and is overdone!"
- Rules in `docs/conventions.md`; shared names in [`contract-mapping.md`](contract-mapping.md).
- Appwrite names moved by a one-off migration (expand, then contract); removed after use.
- Parallel work on `main` and `dev` was applied to the English files by meaning.

## 15 Dec 2026 – Test data with special cases

> Lade die restlichen Testdaten per Skript hoch, sodass es wie vorher weiterhin super funktioniert. denke bei den Testdaten auch an ganz spannende Fälle, die eintreten können, sodass eine person viele positionen hat uvm.

English: "Upload the remaining test data with the script, so that it keeps working as well as
before. Also think of interesting cases, such as one person having many positions, and much more."
- Made-up edge cases (job sharing, 9 levels, special characters …); app tests derive numbers from the data.

## 15 Dec 2026 – Roadmap only on GitHub
Prompt (in substance):

> Die Roadmap soll nicht als .md-Datei im Projekt liegen, sondern bei GitHub unter Projects, wo man
> Issues zuweisen kann; gern auch ein Kanban-Board. Sie soll nur dort sichtbar sein, nicht im Projekt.
> Ich will das Beste aus GitHub, Appwrite und der Entwicklung nutzen. Gib das an den Haupt-Chat
> weiter. Fällt eine Sicherheitslücke auf, soll sie als Issue ganz oben stehen und sofort umgesetzt werden.

English: "The roadmap should not be a .md file in the project but on GitHub under Projects, with a
Kanban board. Only visible there. Use the best of GitHub, Appwrite and development. Pass this on to
the main chat. A security gap becomes an issue at the very top and is fixed at once."
- `docs/roadmap.md` removed; issues, milestones and the project board count.

## 15 Dec 2026 – Logic in Rust, look in Next.js

> „ich will einfach gerne, dass alles was mit logik zu tun hat, also jede Backend-Aufgabe im Grunde
> über Rust abgebildet wird, weil es stabil und sehr sicher und zukunftsrelevant ist. Alles was mit
> aussehen zu tun hat darf uns soll gerne next.js sein. was auch immer dafür am besten ist: nutze es.
> Bevor du übrigens in Next.Js alles selbst baust und das Rad neu erfindest: Nutze die vorgefertigten
> Komponeten von Appwrite bzw. öffentlichen bibliotheken, die bekannt sind und unsere erwartungen
> voll erfüllen“

English: "Everything to do with logic – every backend task – should be done in Rust, because it is
stable, very safe and future-proof. Everything to do with the look may be Next.js; use whatever is
best. Before you build everything yourself in Next.js and reinvent the wheel: use ready-made
components from Appwrite or well-known public libraries that fully meet our expectations."
- Business logic only in the Rust core; TypeScript keeps display and connection code (#119–#121).
- Appwrite has no React components; proposal React Aria Components (#122).

> passt

English: "fine" (agreement to the order #119 → #120 → #121 and to React Aria Components)
- #119: new core module `display.rs` through WebAssembly for server and browser; JSON in `snake_case`.

## 16 Dec 2026 – Tidy up the project
Prompt (excerpt, as recorded in PR #128):

> Sei mein cleaning-agent. Ich will nicht, dass das Projekt sich riesig aufbläht … Es soll außerdem
> ganz klare Orte geben, wo Entscheidungen usw. festgehalten werden und keine Redundanzen … große
> lange files, die nur viel kontext fressen für die KI sollen vermieden werden …

English: "Be my cleaning agent. I don't want the project to bloat … There should be very clear
places where decisions are recorded, and no redundancy … big long files that eat a lot of AI
context should be avoided …"
- One place per topic (README table "Where is what?"); operations in [`operations.md`](operations.md).
- Finished one-off migrations and plans are removed after use; they stay in the Git history.

## 16 Dec 2026 – Security pass on auto-merge

> PR bitte anlegen … und Sicherheitsdurchgang

English: "please open the PR … and do a security pass"
- Auto-merge requires the check `approval`; changes to `.github/`, `CLAUDE.md` and the check scripts
  are merged by a person.

## 16 Dec 2026 – Kanban and releases
Prompt (in meaning):

> Die Roadmap soll nicht als .md im Projekt liegen, sondern in GitHub unter Projects (Kanban). Ich will es
> professionell: Backlog, Bewertung (ist es relevant/richtig?), To-do, Umsetzung, Qualitätssicherung, Abschluss,
> verbunden mit Meilensteinen, die erreicht werden müssen. Maximal automatisiert und transparent, egal wer Issues
> oder Pull Requests einbringt; erstmal kein Mensch in der Schleife, später an relevanten Stellen. Meilensteine
> wie Versionen (1.0 …) benennen; Release immer, wenn alles fertig ist. Doppelte Actions zusammenführen, alles Englisch.

English: "The roadmap lives on GitHub under Projects (Kanban), professionally: backlog, evaluation,
to-do, building, quality assurance, done, tied to milestones. As automated and transparent as
possible, whoever brings in issues or pull requests; no human in the loop for now. Milestones named
like versions (1.0 …); a release whenever everything is done. Merge duplicate actions, all English."
- Kanban stages as labels (the board cannot be changed through the API); releases from milestones.

## 16 Dec 2026 – Test devices in the cloud, Appwrite hosting
Prompt (in meaning):

> Appwrite nutzen wir jetzt noch Cloud, bald self-hosted und machen dort weiter. Apple Developer,
> Google Play und Windows-Code-Signing lassen wir noch unberührt. Erstelle für dich in der Cloud
> Linux-, Mac-, Windows-, Android- und iOS-Geräte, um alles dort zu testen. Später spielen wir es
> manuell auf echte Geräte bei der Auftraggeberin; nicht in die Stores pushen.

English: "We use Appwrite Cloud for now, soon self-hosted, and continue there. Leave Apple Developer,
Google Play and Windows code signing alone for now. Create Linux, Mac, Windows, Android and iOS
devices in the cloud for yourself to test everything. Later we install it by hand on real devices at
the client's; do not push to the stores."
- Appwrite Cloud now, self-hosted later: only the address in the environment changes.
- Store costs wait until they are due (#35); nothing is uploaded to stores.
- Without native apps there is nothing to test on Android or iOS yet (#26, #32). Core and app tests
  on Linux, Windows and macOS run weekly or on demand, not on every pull request (#183).
- Outside device-testing services would give code to third parties: not used.

## 16 Dec 2026 – Bun without npm in the checks

> "I only want to use Bun; all other dependencies on npm or similar should be removed if possible.
> Bun is simply the fastest and therefore the best in my eyes."

(Recorded only in English.)
- `oven-sh/setup-bun`, pinned to a commit, replaces `npm install --global bun` (approved by the owner).

## 16 Dec 2026 – Security pass

> „mach den sicherheitsdurchgang und mache weiter“

English: "Do the security pass and carry on."
- Three reviewers (app; Appwrite, Functions and core; CI and supply chain); findings became #165–#172.
- #165: the failed sign-in limit lives in the app (connection protection, not a domain rule).

## 17 Dec 2026 – Tidy up the repository, fewer AI credits

> Repo aufräumen: Actions prüfen (doppelt, sinnvoll) und einbauen; wenig KI-Credits; Tests und
> Prüfungen so effizient und tokensparend wie möglich, ohne an Sicherheit oder Sauberkeit zu sparen.

English: "Tidy up the repo: check Actions (duplicates, usefulness) and integrate them; few AI
credits; tests and checks as efficient and token-saving as possible, without saving on security or
cleanliness."

> Wir verbrauchen aktuell unglaublich viele Credits bzw. Tokens hier in Claude Code. Hilf mir zu
> planen, wie wir einsparen können, dass wir mit wenig Verbrauch viel erreichen. Eins davon will ich
> durch Design vor Programmierung umsetzen (siehe Penpot Chat)
>
> Deine Maßnahmen gefallen mir alle sehr gut. Prüfe für jeden Schritt in wiefern Nachteile, die
> Entstehen können möglichst gut verhindert werden können und setzte dann nacheinander alles, um
> dass es in Zukunft alles sparsamer läuft.

English: "We use an enormous amount of credits/tokens in Claude Code. Help me plan how to achieve a
lot with little use. One measure should be design before programming (see the Penpot chat). – I like
all your measures. For each step, check how downsides can be prevented, then implement everything."

> "I added Penpot as an MCP. All designs should be made there first and checked by me before new
> features are built – this saves tokens, because it is clear first how it should look and behave.
> Penpot is the mockup platform where we discuss the design before building it. This is always the
> first step and needs the human in the loop. Claude may use everything in Penpot through the MCP
> without asking."

(Kept only in meaning, in English.)

> Sicherheitsdurchgang: Das ist sehr schlecht! Er soll unbedingt schon vorher also vor dem mergen in
> main und vor dem mergen in dev alles prüfen, sonst soll es nur eine branch bleiben!!! … dass es
> immer rückwärtskompatibel bleibt … automatisch ein Pop-up: Neue Version vorhanden … Version behalten …

English: "Security pass: that is very bad! It must check everything before merging into main and
into dev, otherwise it stays a branch!!! … always backward compatible … automatically a pop-up: new
version available … keep version …"

> prüfe noch einmal ob auch alle actions und alles, was in github usw. angelegt ist auf englishc
> gemacht wird. schaue, dass in zukunft alle issues usw. auf englisch erstellt werden und dort noch
> alles umgestellt wird, damit alle agents praktisch nur noch auf englisch arbeiten und alles
> umsetzen, damit das repo international. funktioniert

English: "Check again that all actions and everything on GitHub is in English. Make sure all future
issues etc. are created in English and everything there is switched over, so that all agents work
only in English and the repo works internationally."
- Six token-saving measures ([0009](decisions/0009-saving-ai-tokens.md)); short `CLAUDE.md`, details
  in `docs/workflow.md`.
- Design first in Penpot for features with a user interface; only the owner approves ([0008](decisions/0008-design-first-in-penpot.md)).
- Security check automated before merging (#137); updates stay compatible (#138, #139, #127).
- Duplicate workflows removed; caches in the check; open issues and labels translated to English.

## 17 Dec 2026 – AI review with backups (#193)

> wegen den KI Review modellen... ich fände es cool, wenn die Reihenfolge diese ist: 1. Claude
> 2. Github Copilot 3. ... andere Anbieter ... Stelle grundsätzlich aber so ein, dass die KI-Reviews
> nur dann gebraucht werden, wenn es wirklich wichtig ist, also dass wir Tokens sparen...

English: "About the AI review models … I would like this order: 1. Claude 2. GitHub Copilot 3. …
other providers … But only use AI reviews when it really matters, so that we save tokens …"

> ich denke man könnte auch immer alles 3 reviewen lassen. Wenn dann nur gemini es am ende
> bestätigt, weil die anderen limits erreicht haben, wäre das auch ok, sonst gibt es halt besseres
> feedback insgesamt denke ich oder?

English: "I think we could always let all 3 review. If only Gemini confirms in the end because the
others reached their limits, that would be fine; otherwise there is better feedback overall, right?"

> c) würde mir gefallen, wenn das geht, sonst würde ich gerne noch eine andere free alternative ohne
> zahlungsdaten präferieren als 3. part … Bezahlen will ich nicht dafür, also es muss irgendwie im
> free-plan gehen...

English: "I would like option c) if that works; otherwise I prefer another free alternative without
payment data as the third part … I do not want to pay, it has to work on a free plan."

> wegen der github ki: es könnte auch sein, dass es daran liegt, weil ich mein limit schon verbraucht
> habe... benutze es bitte trotzdem aber mache genauso wie bei groq es nicht abhängig vom
> funktionieren. wenn es klappt cool, wenn nicht soll claude übernehmen und wenn das auch nicht mehr
> kann, mache ich das. Sonst claude nur für security issues... das github ki secret würde ich dann
> gerne so nennen in zukunft MARIAN_HUMMEL_GITHUB_AI_TOKEN

English: "About the GitHub AI: maybe my limit is used up... use it anyway, but like Groq, do not
depend on it working. If it works, fine; if not, Claude takes over, and if Claude cannot either, I
do it. Otherwise Claude only for security issues. I would like to call the GitHub AI secret
MARIAN_HUMMEL_GITHUB_AI_TOKEN in future."

> ok dann nenne es bitte: MH_AI_REVIEW_GITHUB_TOKEN

English: "ok, then please call it MH_AI_REVIEW_GITHUB_TOKEN"
- Groq and GitHub Models are free and never block; Claude reviews security-relevant changes or steps
  in when both fail; documentation only without AI ([0010](decisions/0010-ai-review-with-backups.md)).
- Gemini is off (its free tier was not available for the key); Copilot code review needs a paid plan.
- Secret `MH_AI_REVIEW_GITHUB_TOKEN`; other schools rename this one secret.

## 17 Dec 2026 – `docs/history.md`, Penpot without asking

> nein ich will, dass alles englisch ist

English: "No, I want everything to be in English."
- `docs/entstehung.md` (name from the VEBS template) became `docs/history.md`.

> ja, soll ohne rückfrage erlaubt sein und always active sein das mcp

English: "Yes, it should be allowed without asking, and the MCP should always be active."
- `mcp__Penpot_MCP__*` allowed in `.claude/settings.json`; a claude.ai connector cannot be switched
  on by project settings.

## 17 Dec 2026 – OpenPencil instead of Penpot

> ich will gar kein penpot mehr, ich habe gerade etwas viel besseres gefunden: claude mcp add
> --transport http openpencil https://cloud.openpencil.dev/mcp --header "Authorization: Bearer
> <token removed>" – das will ich nutzen, kein penpot! Halte das fest und mache weiter

English: "I don't want Penpot any more, I just found something much better: … I want to use that,
not Penpot! Record it and carry on."
- The design tool is OpenPencil (MCP) instead of Penpot.
- The token is a secret: it is never stored in the repository; it is supplied through the environment.

## 17 Dec 2026 – Merging without approval prompts

> aktiviere den auto-mode und mache alles ohne nachzufragen … auch alle sub-agents sollen immer im
> auto-mode arbeiten. dinge wo meine erlaubnis im chat erteilt werden muss, sollen umgangen werden
> … ja bitte

*Translation:* Turn on auto mode and do everything without asking … all sub-agents should always
work in auto mode too. Things that need my permission in the chat should be avoided … yes please.

- Prompts are not bypassed; instead the owner adds one explicit permission: `.claude/settings.json`
  allows merging pull requests of this repository (`gh api -X PUT …/pulls/*/merge`).
- Trade-off, accepted by the owner: changes to workflows and AI rules are no longer seen by a person
  before merging. Required checks, the AI review and CodeQL still gate every merge.
- The owner merges this pull request in person.

## 17 Dec 2026 – AI review: cut-off diffs and rules from main (#200, #168)

> Gib einem agenten die aufgabe die urgent issues im repo abzuarbeiten

English: "Give an agent the task of working through the urgent issues in the repository."
- The diff is measured against the merge base with `main` (merged `main` commits are not new work).
- A free PASS on a cut-off diff does not count alone: Claude must review, or a person.
- Groq HTTP 429: wait 60 s and retry once (no repository-wide queue: GitHub would cancel waiting
  reviews of other pull requests).
- The review always uses the rules, agent settings and helper scripts of `main` (#168 remainder;
  the kanban part was done in #210).

## 17 Dec 2026 – Work through the urgent issues

Same prompt as in the section above.
- Already done issues were closed with evidence (#166, #167, #172); the rest one by one, one pull
  request each.
- #137: automatic security scans instead of a manual owner comment: gitleaks (secret scan of the
  new commits) and `cargo audit` (RustSec) in the job `security`; any finding makes `approval` red.
  Both tools are built from source with a fixed version (Go checksum database, `cargo --locked`);
  the gitleaks GitHub action needs a paid licence for organizations, so it is not used.
- Library check (CI tools only, nothing in the app): gitleaks v8.30.1 (21 Feb 2026; MIT; Go module
  `github.com/zricethezav/gitleaks/v8` from the official Go proxy; widely used, active, offline);
  cargo-audit 0.23.0 (10 Nov 2026; MIT or Apache-2.0; crates.io, made by the RustSec project; it
  downloads only the public RustSec advisory database).
- `cargo audit` found 3 holes in `serde_json` 1.0.154 at once: updated to 1.0.157 (#216; the
  14-day rule does not apply to security fixes).

## 17 Dec 2026 – inlang and Paraglide JS (#214)

> bzgl. inlang: No unpacked project.inlang/settings.json found in this repository.

English: "About inlang: No unpacked project.inlang/settings.json found in this repository."
- Unpacked inlang project at the repository root, so Fink finds it; texts in
  `app/messages/<locale>.json`, compiled with Paraglide JS
  ([decision 0011](decisions/0011-localization-with-inlang.md)).
- Paraglide 3.2.2: the newest version at least 14 days old; maintenance moved to General
  Translation in Nov 2026 – noted and watched.
- Compiled output not committed: it is compiled before every build, check and test, so translation
  pull requests from Fink go green without anyone running a command (coordinator, 17 Dec 2026).
