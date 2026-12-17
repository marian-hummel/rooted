# Functional concept of "rooted" (implementation plan)

License: EUPL 1.2 · **What** rooted should be able to do – agreed with the client. How it is built:
[`architecture.md`](architecture.md); what comes next: [roadmap on GitHub](https://github.com/mighty-media/rooted/milestones).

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
3. **Person card** following the template `docs/templates/person-card.png`: round picture
   (a silhouette if there is no photo), first and last name in bold, position in gray in
   brackets.
4. **Add staff** with a few clicks: "+" on a card → insert a person above it.
5. **Move** by dragging or with "Choose new leader" (with protection against cycles).
6. **Set roles/positions** (head of school, teacher, kindergarten teacher, caretaker …).
7. **Search** by name, position, department – instant, also offline.
8. **Filter** by department, position, location, "vacant positions".
9. **Offline-first**: create and edit without internet, sync later.
10. **Switchable data source**: *manual* **or** *synced* (SCIM interface, see section 5).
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

## 3. Fast loading and working offline

### 3.1 Fast loading (SSR + local)

- **First visit**: Next.js renders the org chart on the server (sign-in through the Appwrite
  session cookie) → visible at once. Public links are also delivered by SSR (server-side
  rendering), so they can be read even without JavaScript.
- **Every later visit**: the app comes from the service worker cache, the data from IndexedDB →
  almost no waiting, even without network. Sync runs in the background.

### 3.2 Offline-first and sync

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

## 4. Departments and display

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

## 5. Data source: manual or synced (SCIM)

Each organization has a setting `data_source = manual | synced`.
Only admins may switch it, with a preview ("What would change?").

### 5.1 An open standard instead of one connection per product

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

### 5.2 What is sent through SCIM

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

### 5.3 What can still be edited in synced mode

- **Structure, people, positions, departments**: only through the interface. The lock applies
  **on the server** (Appwrite row permissions + check in the Function `changes`), not only in the
  user interface.
- **Photos**: come through the interface, but can **also** be changed in rooted – if the role has
  the permission "Edit photos". A photo changed by hand is marked and is not overwritten by the
  next sync (can be set).
- **Display** (appearance, sort order of departments) and **translations**: stay editable.

## 6. Permissions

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
Details: [`architecture.md`](architecture.md), section "Permissions".

## 7. Public sharing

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

## 7a. Appearance (corporate design) per organization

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

## 7b. Several languages

Two levels:

1. **User interface** (buttons, menus, messages): texts per language in one place
   (`app/messages/<language>.json`, inlang and Paraglide JS since #214,
   [0011](decisions/0011-localization-with-inlang.md)). Start with **German and English**; every
   organization can add more languages (translators use the inlang editor Fink).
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

## 8. Open questions

1. **Host Appwrite yourself or use Appwrite Cloud (Frankfurt)?** Both work with the same code
   (only a different address in `.env`). Recommendation: host it yourself.
2. **Atlantis**: Which export options (file, interface) do you have there? The example conversion
   script depends on this. A made-up example export is enough (no real data!).
3. **Translations in synced mode**: may they also be maintained in rooted (section 7b)?
4. **Starting languages**: German and English – more from the start (e.g. Ukrainian, Arabic)?
   Arabic would also need right-to-left writing.
