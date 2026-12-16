# 0005 – Team roles in Appwrite instead of our own role table

- **Status:** accepted
- **Date:** 14 Dec 2026

## Context
Who may do what, per organization, sometimes only for one department.

## Options
1. Our own table with users, roles and permissions.
2. Appwrite teams: an organization is a team, and each permission is a team role.

## Decision
Option 2. The role names (`edit_structure`, `dept_<department-id>` …) are exactly the ones the core
knows; Appwrite uses the same roles directly in the row permissions. `owner` has all permissions.

## Consequences
No second source of truth; permissions are visible in Appwrite. Misspelled roles give no
permissions (there is a test for this). The plan and membership limits of Appwrite apply.
