# 0003 – One single write path: the list of changes

- **Status:** accepted
- **Date:** 14 Dec 2026

## Context
Editing should work online and offline, with a sync later and without lost work.

## Options
1. Separate write calls for each screen, with offline sync as a special case.
2. Every edit is an entry `Change`; online, this is a queue that is emptied at once.

## Decision
Option 2. The core checks every change (permissions first, then tree rules) and applies it, or
rejects it with a code. The Function writes accepted changes in **one transaction** together with an
entry in the change log.

## Consequences
A new feature = a new variant in `Change` (the compiler shows every place). The sync after offline
work uses the same check. The change log comes as a by-product.
