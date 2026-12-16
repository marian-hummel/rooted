# Implementation plan for "rooted"

> Last updated: 14 Dec 2026 · Status: **version 3** – functional concept agreed; the technical
> design was moved to Appwrite features (see [`architecture.md`](architecture.md)), next steps in
> [roadmap on GitHub](https://github.com/marian-hummel/rooted/milestones). Open questions in section 13 · License: EUPL 1.2

This document describes how the org chart software is built. It is written on purpose so that
people who are not developers can follow how it is put together.

---

## 1. The idea in one sentence

An org chart for Christian organizations that is built **upside down**: the root is
**always Jesus**, the departments and staff stand on it, and leaders stand **below** the people
they serve (servant leadership, Mark 10:43–45). It also works **without internet** and syncs
later.

**Name: rooted** – "rooted and built up in him" (Colossians 2:7; German: *in ihm verwurzelt und
gegründet*).

```
   ┌─ Realschule ──────────────┐ ┌─ Kita ───────────────┐ ┌─ Verwaltung ─────────┐
   │ Lehrkraft Lehrkraft  …    │ │ Erzieherin Erzieher  │ │ Sekretariat  Technik │
   │        \     |    /       │ │       \     /        │ │        \     /       │
   │     Realschulleitung      │ │     Kitaleitung      │ │  Verwaltungsleitung  │
   └────────────┬──────────────┘ └─────────┬────────────┘ └──────────┬───────────┘
                 \__________________________|_________________________/
                                    Geschäftsführung
                                            |
                                  ══════  Jesus  ══════        ← root, always there
```

(The example uses German sample data: *Realschule* = secondary school, *Kita* = kindergarten,
*Verwaltung* = administration, *Geschäftsführung* = management.)

## 2. Features (version 1)

1. **Upside-down tree** with a fixed root "Jesus" that cannot be deleted.
2. **Departments** (e.g. secondary school, kindergarten, administration) as groups with a colored
   frame in the tree – you see at a glance who belongs to whom and who leads whom. They can be
   folded in and out.
3. **Person card** following the template `docs/templates/personenkarte.png`: round picture
   (a silhouette if there is no photo), first and last name in bold, position in gray in
   brackets.
4. **Add staff** with a few clicks: "+" on a card → insert a person above it.
5. **Move** by dragging or with "Choose new leader" (with protection against cycles).
6. **Set roles/positions** (head of school, teacher, kindergarten teacher, caretaker …).
7. **Search** by name, position, department – instant, also offline.
8. **Filter** by department, position, location, "vacant positions".
9. **Offline-first**: create and edit without internet, sync later.
10. **Switchable data source**: *manual* **or** *synced* (SCIM interface, see section 6).
    In synced mode the structure cannot be changed by hand.
11. **Fine-grained permissions**: by default, new accounts may **only read**.
12. **Public sharing** by link, with a choice of what is visible (departments, names, roles,
    pictures …).
13. **Website** (Astro) with an introduction, documentation and a "Sign in" button to the app.
14. **Own look (corporate design)** per organization: fonts for headings (departments) and for
    names/texts, colors, logo – can be set without programming skills.
15. **Several languages**: user interface and content (positions, department names …) in several
    languages; each user sees their own default language.

Not in version 1: printing/PDF export, history ("What did it look like a year ago?").

## 3. Technology

| Part | Technology | Job |
|---|---|---|
| Website | **Astro** (generated as static files) | Introduction, documentation, sign-in |
| App | **Next.js** (App Router, SSR) + React | View, edit and share the org chart |
| Backend | **Appwrite** | Sign-in, teams/permissions, database, photos, Realtime, Functions |
| Own logic | **Rust** (Appwrite Functions + WebAssembly in the browser) | Rules, sync, SCIM, shares |
| Local data | **IndexedDB** in the browser | Offline work |
| JavaScript runtime | **Bun** (locally and in Appwrite) | Scripts, tests, building app and website (`bun install`, `bun.lock`) |
| Language (except Rust) | **TypeScript** (since 14 Dec 2026) | App, website (Astro), tests and helper scripts; type check while developing |

The client explicitly approved this exception from the standard project rules. The reasons and
benefits are in `CLAUDE.md` (section "Projektspezifische Abweichung", project-specific exception)
and in `docs/entstehung.md`.

### 3.1 Why Rust runs twice

One shared Rust module, **`core`**, holds all business logic:

- tree rules (exactly one root "Jesus", no cycles, no orphaned cards),
- applying and merging changes (solving conflicts),
- permission checks (who may do what in which mode),
- search index and filters,
- calculating the tree layout, including the department frames,
- the share filter for public links.

It is **compiled twice**: as **WebAssembly** for the browser (runs offline) and as part of the
**Appwrite Functions** (the binding check on the server). So browser and server can never
disagree.

## 4. Architecture

```
  ┌──────────────────────┐        ┌───────────────────────────────────────────┐
  │ Website (Astro)       │  link  │ App (Next.js, SSR)                         │
  │ www.<domain>          │ ─────► │ app.<domain>                               │
  │ Introduction, docs    │        │  ├─ Server: first page rendered ready      │
  └──────────────────────┘        │  ├─ Service worker: app available offline   │
                                  │  ├─ IndexedDB: local data + outbox          │
  Public link  ─────────────────► │  ├─ /share/<code>: public view              │
  (without sign-in)               │  └─ core.wasm (Rust)                        │
                                  └──────────────┬──────────────────────────────┘
                                                 ▼
                                  ┌───────────────────────────────────────────┐
                                  │ Appwrite                                   │
                                  │  ├─ Auth + Teams (roles)                   │
                                  │  ├─ TablesDB (data)                        │
                                  │  ├─ Storage (photos, logo, fonts)          │
                                  │  ├─ Sites (hosts website and app)          │
                                  │  ├─ Realtime (live updates)                │
                                  │  └─ Functions (Rust):                      │
                                  │       • changes – every structure change (online + offline)
                                  │       • scim    – SCIM 2.0 interface        │
                                  │       • import  – files/fetching (CSV, JSON)│
                                  │       • share   – filter the public view    │
                                  └──────────────▲─────────────────────────────┘
                                                 │ SCIM 2.0 (standard)
                        ┌────────────────────────┴───────────────────────┐
                        │ HR/administration software, e.g. Atlantis,      │
                        │ identity services, or a conversion script       │
                        └────────────────────────────────────────────────┘
```

### 4.1 Fast loading (SSR + local)

- **First visit**: Next.js renders the org chart on the server (sign-in through the Appwrite
  session cookie) → visible at once. Public links are also delivered by SSR (server-side
  rendering), so they can be read even without JavaScript.
- **Every later visit**: the app comes from the service worker cache, the data from IndexedDB →
  almost no waiting, even without network. Sync runs in the background.

### 4.2 Offline-first and sync

Appwrite offers (as of today) **no ready-made offline sync for web apps**. So we build it
ourselves, simple and easy to follow – based on Appwrite Functions and Realtime:

1. Every edit is saved **locally at once** and also written as a **change** into a queue
   ("outbox"), e.g. `{ "type": "move_position", "id": "X", "new_leader": "Y" }` (type `Change`
   in the core).
2. Every change gets a **timestamp** (hybrid logical clock) and the device ID.
3. As soon as there is internet, the app sends the outbox to the Function **`changes`** (Rust).
   Online exactly the same happens, only at once – there is no second way to write.
4. `changes` checks permissions and rules (with `core`), accepts valid changes and answers with
   all changes the device does not know yet.
5. Through **Appwrite Realtime**, other open devices learn about it at once.

**Conflict rules:**

| Case | Rule |
|---|---|
| Two people change **different fields** of the same card | Both changes stay. |
| Two people change **the same field** | The later change wins; the other one appears under "Not applied". |
| A move would create a **cycle** | The later move is rejected, with a message. |
| A card was deleted, but was still edited offline | Deleting wins; the edit appears under "Not applied". |
| Synced mode is on, but the structure was changed offline | The change is rejected. |

## 5. Departments and display

- A **department** (secondary school, kindergarten, administration …) has a name, a color, a sort
  order and, optionally, a leader position.
- Every position belongs to exactly one department (or to none, e.g. the management).
- Display: every department appears as a **colored frame** around its branch, with a heading.
  Departments can be folded in (then only the leader and the number of people are shown).
- Who leads whom is stored separately from the department. So a leader can also lead across
  departments (e.g. the head of administration leads the caretakers of both locations); this is
  drawn as a line across the frames.
- The layout (upside-down tree, spacing, frames) is calculated by `core` – without an extra
  library.

## 6. Data source: manual or synced (SCIM)

Each organization has a setting `data_source = manual | synced`.
Only admins may switch it, with a preview ("What would change?").

### 6.1 An open standard instead of one connection per product

Instead of building its own connection for every software product, rooted offers a
**SCIM 2.0 interface** (RFC 7643/7644, an open standard for exchanging data about people and
groups). With it, almost anything can be connected:

| Way | For whom |
|---|---|
| **Directly via SCIM** | Systems that already speak SCIM (e.g. many identity services and HR systems). |
| **Conversion script** | Systems without SCIM (e.g. Atlantis by Softwarehaus Heiner – export options still to be checked): export → a small script converts it to SCIM → sends it to rooted. We provide an example script. |
| **File import** (CSV/JSON) | One-time import, or systems that can only export files. Uses the same logic inside. |

This keeps rooted open, and adjustments for a certain software happen **outside** the
application – every organization can write its own conversion script (also with AI).

### 6.2 What is sent through SCIM

| SCIM field | Meaning in rooted |
|---|---|
| `User` (`name.givenName`, `name.familyName`, `title`) | Person with first/last name and position |
| `externalId` | Unique ID from the source system (used to match records during sync) |
| `enterprise:manager` | **Who leads this person** → tree structure |
| `enterprise:department` or `Group` | **Department** (secondary school, kindergarten …) |
| `photos` | **Photo** – is fetched and saved in Appwrite Storage |
| `active` | People who have left are hidden instead of being deleted for good |

- The Function **`scim`** (Rust) offers the endpoints `/Users` and `/Groups`, protected by a
  secret key per organization (shown only once, can be renewed at any time).
- People without a leader in the source system are placed under the top position (e.g. the
  management) or directly on the root "Jesus".
- A **sync log** shows admins what was accepted or rejected, and when.

### 6.3 What can still be edited in synced mode

- **Structure, people, positions, departments**: only through the interface. The lock applies
  **on the server** (Appwrite row permissions + check in the Function `changes`), not only in the
  user interface.
- **Photos**: come through the interface, but can **also** be changed in rooted – if the role has
  the permission "Edit photos". A photo changed by hand is marked and is not overwritten by the
  next sync (can be set).
- **Display** (appearance, sort order of departments) and **translations**: stay editable.

## 7. Permissions

Permissions are given per **role**; admins can create their own roles and tick boxes.
**Every new account automatically gets the role "Read"** – nothing else.

| Permission | Read (default) | Editing | Admin |
|---|:-:|:-:|:-:|
| View, search and filter the org chart | ✔ | ✔ | ✔ |
| Create, change and move people/positions (manual mode only) | | ✔ | ✔ |
| Manage departments (manual mode only) | | ✔ | ✔ |
| Edit photos (in both modes) | | can be set | ✔ |
| Create/revoke public links | | can be set | ✔ |
| Invite users, give roles | | | ✔ |
| Switch data source, manage SCIM keys | | | ✔ |
| Edit appearance (fonts, colors, logo) | | can be set | ✔ |
| Edit translations | | can be set | ✔ |
| Choose own language | ✔ | ✔ | ✔ |

Technically: **Appwrite Teams** – one organization = one team, every permission = one **team role**
(e.g. `edit_photos`), `owner` = admin. Appwrite handles inviting and giving roles.
"Roles" such as *Editing* are templates in the user interface that set several team roles.
The structure is only written through the Function `changes`, which checks with the core **on
every call**. The app writes appearance and photos directly; Appwrite then checks the team role
through row or file permissions. Permissions can be limited to single departments
(team role `dept_<department>`, e.g. the kindergarten lead may only edit the kindergarten).
Details: [`architecture.md`](architecture.md), section 6.

## 8. Public sharing

- People with the permission create a **share link** (`app.<domain>/share/<random code>`).
- For each link they choose:
  - **which departments** are visible (all or a selection),
  - **which fields**: names (full / first name only / hidden), positions/roles, pictures,
    department names, vacant positions,
  - optionally an **expiry date**.
- Links can be **revoked** at any time; several links with different choices are possible
  (e.g. one for the website with departments and roles, one for parents with names and pictures).
- **Data protection principle**: the server (Function `share`) sends **only** the shared fields –
  hidden data never leaves the server, not even hidden in the page source.
- **Consent per person**: a person's name and picture appear in public only if "Public display
  allowed" is set for them (default: off). Otherwise the card appears only with the position and a
  silhouette.
- Optional: embed it in your own website with an `<iframe>`.

## 8a. Appearance (corporate design) per organization

Admins (or roles with the permission "Edit appearance") adapt everything to their organization's
corporate design under **Settings → Appearance**, with a live preview:

| Setting | Example |
|---|---|
| **Font for headings** (departments, root, large names) | the organization's own font |
| **Font for names and texts** (person cards, positions) | e.g. Roboto (default) |
| **Colors**: main color, accent color, background, text, lines, card background | hex values or color picker |
| **Department colors** | one color per department for its frame and heading |
| **Logo** | appears in the header and in public views |

How it is done:
- Fonts are uploaded as a file (**WOFF2**, or TTF/OTF) and stored in **Appwrite Storage** –
  loaded from our own server, **never from Google Fonts or similar** (data protection).
  Some free fonts come with rooted (e.g. Roboto, Source Sans 3, Merriweather), so it works at once
  without an upload.
- Note at upload: the organization must own the **license for web use** of the font.
- Technically, the settings are set as **CSS variables** (e.g. `--color-main`,
  `--font-heading`) – already during server rendering, so nothing "flashes".
- `core` checks the **contrast** between text and background color (accessibility, WCAG AA)
  and warns when texts would be hard to read.
- Public links use the same appearance – matching the organization's website.
- The appearance stays freely adjustable in synced mode too, and it works offline (fonts are
  cached by the service worker).

## 8b. Several languages

Two levels:

1. **User interface** (buttons, menus, messages): translation files per language
   (`app/sprachen/de.json`, `en.json` … in the original plan). Start with **German and English**;
   every organization can add more languages with a new file (easy to translate with AI). Built
   by ourselves in a few lines, without an extra library.
2. **Content** (positions such as "Head of school", department names, the label of the root):
   each of these fields can have its own text per language, e.g.
   `{ "de": "Schulleitung", "en": "Head of School", "uk": "Директор школи" }`.

Rules:
- The organization decides **which languages** are active and which is the **default language**.
- The app shows the **user's language** (saved in their profile, taken from the browser the first
  time). If a translation is missing, the organization's default language appears.
- Names of people are never translated.
- Search finds words in all active languages.
- Public links show the viewer's language (from the browser) with a switch; the available
  languages can be limited per link.
- In synced mode, the text in the default language comes from the interface;
  **translations may also be maintained in rooted** (permission "Edit translations"),
  because HR systems usually deliver only one language. *(Assumption – please confirm)*
- An overview screen "Missing translations" helps to fill in the gaps.

## 9. Data model (Appwrite TablesDB)

| Table | Important fields |
|---|---|
| `organizations` (row ID = team ID) | name, data_source (manual/synced), photos_manual_override, languages, default_language, root label (per language, default "Jesus") |
| `appearance` (row ID = team ID) | heading font (file ID), body font (file ID), logo (file ID), colors: main, accent, background, text, lines, card |
| `departments` | organization, name (per language), color, sort_order, external_id |
| `positions` (cards in the tree) | organization, title (per language), **led_by** (the position below, or the root), department, location, sort_order, source, external_id |
| `people` | first_name, last_name, photo (file ID), photo_manual, email (optional), external_id, active, public_allowed |
| `assignments` | position, person, percentage (optional) |
| `shares` | organization, code (stored only as a hash), departments, fields, expires_at, revoked |
| `change_log` | log of all changes (who, when, what, source, device, accepted/rejected with reason) |

Roles and permissions are **not** stored in a table; they are team roles in Appwrite.
The full definition is in `appwrite.config.json`.

The root "Jesus" is **not** a record that could be deleted; it is fixed in `core`. Several
organizations (e.g. a provider with a school and a kindergarten in different places) are possible
through Appwrite Teams; the normal case is **one organization with several departments**.

Database changes only through `appwrite.config.json` (format of the Appwrite CLI), pushed to the
test project first; data rebuilds also as a numbered script in `appwrite/migrations/`.

## 10. Project layout (one repository)

```
rooted/
├─ core/                    Rust: business rules (→ WebAssembly + Functions)  [exists]
├─ appwrite.config.json     Database and storage (Appwrite CLI)               [exists]
├─ scripts/                 Test data and checks                              [exists]
├─ docs/                    Plan, architecture, history                       [exists]
├─ .github/workflows/       Automatic check on every push                     [exists]
├─ functions/               Rust Functions: changes, share, scim …            [roadmap phase 3+]
├─ app/                     Next.js: the actual application                   [roadmap phase 4]
├─ website/                 Astro: introduction + documentation               [roadmap phase 10]
└─ examples/conversion/     Example script: export → SCIM                     [roadmap phase 9]
```

Folders are only created when there is content for them – no empty placeholders.

## 11. Test and live data, data protection, security

**Test/live**
- Two separate **Appwrite projects**: `rooted-test` and `rooted-live`. Live credentials exist only
  on the server.
- Controlled only through environment variables. **Without `ROOTED_ENVIRONMENT=live`, the app
  refuses every project ID that does not end in `-test`** → the default is always test.
- `scripts/create-test-data.ts`: the made-up "Evangelische Musterschule Beispielstadt" with the
  departments primary school, secondary school, kindergarten and administration, about 60
  made-up people, placeholder pictures and vacant positions; plus a made-up SCIM data set and a
  made-up CSV to test synced mode.

**Data protection**
- Appwrite **self-hosted** (recommended) or Appwrite Cloud in the **Frankfurt** region with a
  data processing agreement – no data goes to the USA. This is explained in the README.
- Nothing is loaded from outside: fonts (e.g. Roboto, Apache-2.0) and icons are in the project.
- Offline data is stored in the browser → work devices only; signing out deletes the local data.
- Photos only with consent; public display only with a separate consent (section 8).

**Security**
- Check permissions on the server for **every** call: structure only through the Function (the
  core checks), everything else through Appwrite row and file permissions. No table permissions
  for users.
- Store SCIM keys and share codes only as a hash; use long random values.
- Limit input (lengths, image size 5 MB, only JPEG/PNG/WebP), escape output (React does it by
  default, no `dangerouslySetInnerHTML`), protect against forms from other sites (CSRF).
- Limit the number of calls (rate limit) for SCIM and public links: Appwrite's built-in abuse
  limits (Appwrite Cloud also has firewall rules), no own counter.
- Security review (agent *sicherheits-pruefer*, or task C of the security recommendation) after
  every phase.

## 12. Building it in small steps that can be tried out

The phases, with their state and the next steps, are on GitHub as [milestones](https://github.com/marian-hummel/rooted/milestones).

### 12.1 Libraries that will probably be needed (for approval, not added yet)

| Library | What for | License |
|---|---|---|
| astro | Website | MIT |
| next, react, react-dom | App | MIT |
| appwrite (web SDK), node-appwrite (server SDK for SSR, also runs on Bun) | Connection to Appwrite | BSD-3-Clause |
| appwrite-cli (tool, not part of the app) | Push `appwrite.config.json` into the project | BSD-3-Clause |
| openruntimes, appwrite (Rust) | Rust Functions: runtime and official SDK | BSD-3-Clause |
| serde, serde_json (Rust) | Read/write data | MIT/Apache-2.0 |
| wasm-bindgen (Rust) | Rust in the browser | MIT/Apache-2.0 |
| reqwest (Rust) | Fetch photos from SCIM (only if the Appwrite SDK is not enough) | MIT/Apache-2.0 |
| csv (Rust) | CSV import | MIT/Unlicense |
| sha2, rand (Rust) | Create and hash keys/codes (never build cryptography yourself) | MIT/Apache-2.0 |
| tauri, tauri-build, @tauri-apps/cli, @tauri-apps/api | Desktop and mobile apps (proposal, #26) | MIT/Apache-2.0 |
| tauri-plugin-deep-link, tauri-plugin-updater, keyring | Sign-in in the apps, signed updates, system keychain (#31, #35) | MIT/Apache-2.0 |
| rusqlite (with `bundled`) | Local data in the apps (#30) | MIT |
| @playwright/test, @axe-core/playwright (development only) | End-to-end and accessibility tests (#49, #51) | Apache-2.0 / MPL-2.0 |
| @biomejs/biome, typescript (development only) | Formatting, linting, type check (#53, #54) | MIT/Apache-2.0 / Apache-2.0 |
| cargo-deny, cargo-llvm-cov (CI only) | Licenses and security advisories, test coverage (#57, #50) | MIT/Apache-2.0 |

On purpose **without** an extra library: IndexedDB access, service worker, tree layout, search and
SCIM processing (the format is simple JSON). All licenses are compatible with the EUPL 1.2.
Every library is proposed on its own before it is added.

## 13. Remaining questions

1. **Host Appwrite yourself or use Appwrite Cloud (Frankfurt)?** Both work with the same code
   (only a different address in `.env`). Recommendation: host it yourself.
2. **Atlantis**: Which export options (file, interface) do you have there? The example conversion
   script depends on this. A made-up example export is enough (no real data!).
3. **Translations in synced mode**: may they also be maintained in rooted (section 8b)?
4. **Starting languages**: German and English – more from the start (e.g. Ukrainian, Arabic)?
   Arabic would also need right-to-left writing.
