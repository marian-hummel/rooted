# 0008 – Design first, then build

- **Status:** accepted
- **Date:** 16 Dec 2026
- **17 Dec 2026:** tool changed from Penpot to OpenPencil (owner). The rule "design first, the
  owner approves" stays; the Penpot text below is kept as the original reasoning.

## Context
Features were built straight away in code. How something should look and behave only became clear
in the finished code; change requests meant rebuilding. That costs time and AI tokens.

## Options
1. Keep building directly; agree on the result in the running app.
2. Sketches as text or pictures in the issue.
3. Mockups in **Penpot** (open source, MPL-2.0, can be self-hosted), made by the AI through the
   Penpot MCP and approved by the owner.

## Decision
Option 3. Penpot is the design platform (mockup = a drawn draft of the screens). Every feature with
a user interface (new screen, new building block, bigger redesign) first gets a mockup; bugs without
new UI, purely technical work and docs get the label `design: not needed`. The owner approves it (human in the loop); only then
is code written. Penpot fits the project: open source, can be self-hosted, design tokens for the
organization's colours and fonts. How it works: [`../workflow.md`](../workflow.md) ("Design first").

## Consequences
- Easier: fewer rebuilds, a clear target for the code, mockups as documentation for other organizations.
- Harder: a feature waits for the approval; without a connected Penpot plugin there is no mockup.
- Mockups contain only made-up data. If Penpot is not run by the organization itself (for example
  penpot.app), the mockups are stored with that provider.
- Decide again if approvals become a bottleneck or Penpot is no longer maintained.
