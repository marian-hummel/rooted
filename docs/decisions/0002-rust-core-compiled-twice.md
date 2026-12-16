# 0002 – One Rust core, compiled twice

- **Status:** accepted
- **Date:** 14 Dec 2026

## Context
Permissions and tree rules (no circle, one lead per position, who may do what) must work the same in
the browser (instant feedback, also offline) and on the server (binding).

## Options
1. Write the rules twice (TypeScript and a server language) and compare them with tests.
2. One language for both, in the browser as WebAssembly (a format that lets the browser run
   compiled code).

## Decision
One module `core` in Rust: native in the Appwrite Function, as WebAssembly (`core-wasm`) in the
browser and the Next.js server. Our own backend logic exists **only** in Rust.

## Consequences
App and server can never disagree. A Rust build is needed (the Function build takes about 4 minutes);
the CI checks that the generated files (WASM, error codes, row permissions) are up to date.
