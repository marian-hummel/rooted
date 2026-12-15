# 0004 – Bun and TypeScript instead of Node.js and JavaScript

- **Status:** accepted
- **Date:** 14 Dec 2026

## Context
App, website and helper scripts need a runtime and a language that beginners can also adapt with
help from AI.

## Options
JavaScript or TypeScript; Node.js or Bun.

## Decision
TypeScript everywhere (types catch mistakes early, also in scripts); Bun as the only runtime and
package manager (`bun.lock` with exact versions). No Node.js in the project.

## Consequences
Type check with `cd app && bun run typecheck`. New libraries only after agreement. The CI installs a
fixed version of Bun.
