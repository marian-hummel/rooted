# 0011 – Interface texts with inlang and Paraglide JS

- **Status:** accepted
- **Date:** 17 Dec 2026

## Context
The owner wants rooted in many languages in the end (issue #214). Until now all interface texts
were in two TypeScript files (`app/src/lib/texts.ts`, `app/src/lib/error-texts.ts`). Translators
cannot edit TypeScript, and there was no translation workflow. When the owner opened the repository
in the inlang editor "Fink", it said: "No unpacked project.inlang/settings.json found".

## Options
1. Keep the TypeScript files and add one block per language.
2. **inlang** (open standard for translation files) with its compiler **Paraglide JS**.
3. A runtime library such as i18next (loads translation files while the app runs).

## Decision
Option 2. One inlang project at the repository root (`project.inlang/settings.json`, so Fink finds
it), German as base language, English as second. The texts are in `app/messages/<locale>.json`
(inlang message format: flat JSON, keys in `snake_case`, placeholders like `{count}`).
Paraglide JS turns them into one small typed function per text (`m.reports_count({ count: 3 },
{ locale })`); a missing text or placeholder is a type error.

How it is used:
- Every call gets the locale explicitly. The server renders many requests at once, so a shared
  "current locale" could mix them up (`app/src/lib/i18n.ts`).
- Language choice: `?language=` → languages chosen in the settings → browser language → German.
  The Rust core chooses (`choose_language`); content languages without interface texts show the
  interface in German. `<html lang>` and `dir` (right-to-left for Arabic, Hebrew, Persian, Urdu …)
  follow the language.
- The compiled output `app/src/paraglide/` is **not committed** (`.gitignore`). `dev`, `build`,
  `typecheck` and `test` in `app/package.json` compile it first (`bun run messages`,
  `scripts/compile-messages.ts`). So a translation pull request from Fink changes only
  `app/messages/*.json` and needs nobody to run a command. The CI and the Appwrite build compile
  with network, like Fink.
- `app/public/offline.html` stays the one exception (it cannot load the app).

Library check (17 Dec 2026, `docs/workflow.md` "Checking a new library"):
- **Name and origin:** `@inlang/paraglide-js` from registry.npmjs.org, published by GitHub Actions
  with npm "trusted publishing" (signed origin), no install scripts. The inlang file-format plugin
  `@inlang/plugin-message-format` is not an npm dependency: the inlang tools load it by URL (see
  below).
- **Version:** 3.2.2 (10 Nov 2026), the newest one at least 14 days old; installed with
  `--minimum-release-age` so that the indirect packages are at least 14 days old too. Plugin 4.6.3
  (3 Dec 2026).
- **Licence:** MIT; all indirect packages MIT, Apache-2.0 (also "WITH LLVM-exception") or
  BSD-2-Clause – compatible with the EUPL 1.2.
- **Maintenance:** very active (many releases in 2026), widely used (SvelteKit's official i18n).
  Note: on about 10 Nov 2026 maintenance moved from inlang (opral) to the company General
  Translation (repository `generaltranslation/paraglide-js`, one npm maintainer). The README says so
  openly and releases still come from GitHub Actions. We stay on an exact version and watch this.
- **Size:** development only (`devDependencies`); about 45 indirect packages, some with native
  binaries for the compiler. In the browser only the compiled texts and a small runtime arrive,
  no library code.
- **Security:** `bun audit`: no known holes.
- **Privacy, offline:** the app loads nothing from other servers; the texts are part of the app
  and work offline.
- **Accessibility:** correct `lang` and `dir` on the page help screen readers.

## Consequences
- A new language: add the code to `locales` in `project.inlang/settings.json`, add
  `app/messages/<code>.json`. No code change (README "How to add a language").
- A test fails if a text is missing in a switched-on language, if placeholders differ, or if a text
  is unused (`app/tests/messages.test.ts`).
- The inlang project loads its plugin from `cdn.jsdelivr.net` (exact version). Only the
  translation tools (Fink, the compiler on a developer computer and in the CI) do this, never the
  app. Without network the compiler only warns, so `scripts/compile-messages.ts` checks the result
  and stops the build with a clear message. The app therefore cannot be built offline.
- Decide again if Paraglide stops being maintained or its new maintainer changes the licence:
  the message files are an open format, so another compiler can take them over.
