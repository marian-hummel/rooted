# 0006 – Desktop and mobile later (Tauri 2 recommended)

- **Status:** proposed
- **Date:** 14 Dec 2026

## Context
Organizations would like to use the org chart as a program on computers and phones, too. Important
are one code base, safe updates and loading nothing from other servers.

## Options
Tauri 2, Capacitor, React Native, Electron (compared in issue #26).

## Decision (recommendation)
Tauri 2: Rust fits the core, small programs, strict permissions. First the installable web app (PWA,
progressive web app). The decision becomes final only with issue #26.

## Consequences
The user interface must stay exportable as static files (#28); data and sync of the apps live in
Rust (#30).
