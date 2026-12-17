// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Appwrite permissions for rows and files – set in **one** place.
//!
//! Appwrite checks read and write access itself if every row carries the matching
//! permissions (tables with `rowSecurity: true` and no table permissions, see
//! `appwrite.config.json`). Whoever creates rows (Appwrite Functions, the test
//! data script) gets the permissions from here – so there is no second list
//! that could differ.
//!
//! Basic pattern:
//! * **Read:** all members of the organization's team may read
//!   (`read("team:<id>")`). So SSR, search and Realtime work directly
//!   through Appwrite, without a read interface of our own.
//! * **Write structure** (positions, people, departments …): only the Function
//!   `changes` with its server key – because Appwrite alone cannot check the
//!   cycle protection and the lock in synced mode.
//! * **Simple settings** without tree rules (appearance, photos) are written by
//!   the app **directly**; Appwrite checks the team role.

use crate::permissions::{Permission, OWNER_ROLE};
use crate::tree::is_valid_id;

/// The tables of the database `rooted` (same IDs as in `appwrite.config.json`;
/// a test checks that both match).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Table {
    Organizations,
    Appearance,
    Departments,
    Positions,
    People,
    Assignments,
    Shares,
    ChangeLog,
    /// Symbols each organization can define (for example "Has cloud access").
    Symbols,
    /// Markers each organization can define (for example "new", "wanted").
    Markers,
}

impl Table {
    /// All tables.
    pub const ALL: [Table; 10] = [
        Table::Organizations,
        Table::Appearance,
        Table::Departments,
        Table::Positions,
        Table::People,
        Table::Assignments,
        Table::Shares,
        Table::ChangeLog,
        Table::Symbols,
        Table::Markers,
    ];

    /// ID of the table in Appwrite.
    pub fn id(self) -> &'static str {
        match self {
            Table::Organizations => "organizations",
            Table::Appearance => "appearance",
            Table::Departments => "departments",
            Table::Positions => "positions",
            Table::People => "people",
            Table::Assignments => "assignments",
            Table::Shares => "shares",
            Table::ChangeLog => "change_log",
            Table::Symbols => "symbols",
            Table::Markers => "markers",
        }
    }
}

/// The storage buckets (same IDs as in `appwrite.config.json`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Bucket {
    /// Photos of the people.
    Photos,
    /// Logo and fonts of the organization.
    Appearance,
}

impl Bucket {
    /// All buckets.
    pub const ALL: [Bucket; 2] = [Bucket::Photos, Bucket::Appearance];

    /// ID of the bucket in Appwrite.
    pub fn id(self) -> &'static str {
        match self {
            Bucket::Photos => "photos",
            Bucket::Appearance => "appearance",
        }
    }

    /// Which permission do you need to change files in this bucket?
    fn write_permission(self) -> Permission {
        match self {
            Bucket::Photos => Permission::EditPhotos,
            Bucket::Appearance => Permission::EditAppearance,
        }
    }
}

/// The team ID is not a valid Appwrite ID.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvalidTeam(pub String);

fn team(team_id: &str) -> Result<&str, InvalidTeam> {
    if is_valid_id(team_id) {
        Ok(team_id)
    } else {
        Err(InvalidTeam(team_id.to_string()))
    }
}

fn read(team_id: &str) -> String {
    format!("read(\"team:{team_id}\")")
}

/// `update` and `delete` for `owner` and for the team role of the permission.
fn write(team_id: &str, permission: Permission) -> Vec<String> {
    let mut list = Vec::new();
    for kind in ["update", "delete"] {
        for role in [OWNER_ROLE, permission.team_role()] {
            list.push(format!("{kind}(\"team:{team_id}/{role}\")"));
        }
    }
    list
}

/// Permissions for a new row in the table `table` of an organization.
pub fn row_permissions(table: Table, team_id: &str) -> Result<Vec<String>, InvalidTeam> {
    let t = team(team_id)?;
    Ok(match table {
        // Members may only read; writing goes through the Function.
        Table::Organizations
        | Table::Departments
        | Table::Positions
        | Table::People
        | Table::Assignments
        | Table::Symbols
        | Table::Markers => vec![read(t)],
        // No tree rules involved → the app writes directly, Appwrite checks.
        Table::Appearance => {
            let mut v = vec![read(t)];
            v.extend(write(t, Permission::EditAppearance));
            v
        }
        // Only managers (owners and user managers) see the change log: it shows who changed
        // what and when. Only the Function writes it.
        Table::ChangeLog => vec![
            format!("read(\"team:{t}/{OWNER_ROLE}\")"),
            format!("read(\"team:{t}/{}\")", Permission::ManageUsers.team_role()),
        ],
        // Only those who may manage links see shares (not all members).
        Table::Shares => vec![
            format!("read(\"team:{t}/{OWNER_ROLE}\")"),
            format!("read(\"team:{t}/{}\")", Permission::ManageLinks.team_role()),
        ],
    })
}

/// Permissions for an uploaded file. The buckets have no bucket permissions, so only
/// the server key can upload (#171); the file then gets these permissions: the team reads,
/// owners and the matching role may change or delete it.
pub fn file_permissions(bucket: Bucket, team_id: &str) -> Result<Vec<String>, InvalidTeam> {
    let t = team(team_id)?;
    let mut v = vec![read(t)];
    v.extend(write(t, bucket.write_permission()));
    Ok(v)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn members_read_structure_nobody_writes_directly() {
        for t in [Table::Positions, Table::People, Table::Departments] {
            let r = row_permissions(t, "schule1").unwrap();
            assert_eq!(r, vec![r#"read("team:schule1")"#.to_string()]);
        }
    }

    #[test]
    fn appearance_may_be_changed_directly_with_permission() {
        let r = row_permissions(Table::Appearance, "schule1").unwrap();
        assert!(r.contains(&r#"update("team:schule1/edit_appearance")"#.to_string()));
        assert!(r.contains(&r#"update("team:schule1/owner")"#.to_string()));
        assert!(!r.iter().any(|x| x == r#"update("team:schule1")"#));
    }

    #[test]
    fn change_log_is_readable_only_by_managers() {
        let r = row_permissions(Table::ChangeLog, "schule1").unwrap();
        assert!(!r.contains(&r#"read("team:schule1")"#.to_string()));
        assert!(r.contains(&r#"read("team:schule1/owner")"#.to_string()));
        assert!(r.contains(&r#"read("team:schule1/manage_users")"#.to_string()));
    }

    #[test]
    fn shares_are_not_readable_by_all_members() {
        let r = row_permissions(Table::Shares, "schule1").unwrap();
        assert!(!r.contains(&r#"read("team:schule1")"#.to_string()));
    }

    #[test]
    fn photos_only_changeable_with_photo_permission() {
        let r = file_permissions(Bucket::Photos, "schule1").unwrap();
        assert!(r.contains(&r#"delete("team:schule1/edit_photos")"#.to_string()));
    }

    #[test]
    fn never_permissions_for_everyone_or_guests() {
        for t in Table::ALL {
            for r in row_permissions(t, "schule1").unwrap() {
                assert!(
                    !r.contains("any") && !r.contains("guests") && !r.contains("\"users"),
                    "{r}"
                );
            }
        }
    }

    #[test]
    fn hostile_team_id_is_rejected() {
        // Without this check, `x")` could smuggle in foreign permissions.
        for hostile in ["x\")", "", "a/owner", "team:x", "a b"] {
            assert!(
                row_permissions(Table::Positions, hostile).is_err(),
                "{hostile}"
            );
            assert!(
                file_permissions(Bucket::Photos, hostile).is_err(),
                "{hostile}"
            );
        }
    }
}
