// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Permission check: who may do what?
//!
//! The decision depends on four things:
//! 1. **Actor** – a user with a [`Role`], or the sync interface,
//! 2. **Action** – what should happen,
//! 3. **Data source** – manual or synced (SCIM/import),
//! 4. **Department** – does the action affect a certain department?
//!
//! Principles:
//! * New accounts only get the role "Read" ([`Role::read`]).
//! * In **synced mode** the structure (positions, people, departments) is locked
//!   for users – even for admins. Only the interface may write.
//! * In **manual mode** the interface may not write anything.
//! * Photos, appearance and translations stay editable in both modes
//!   (with the matching permission).
//! * Whoever may not read may not change anything either.
//!
//! **Where do permissions come from?** There is no table of our own for roles. An
//! organization is an Appwrite **team**; the permissions of a member are their
//! **team roles** (membership roles). The role names are exactly the JSON names of
//! [`Permission`] (for example `edit_photos`), plus:
//! * `owner` (Appwrite gives it to the creator automatically) = all permissions,
//! * `dept_<department-id>` = limited to this department (or these departments).
//!
//! So Appwrite can use the same roles directly in its permissions
//! (for example `update("team:<id>/edit_appearance")`, see [`crate::access`]),
//! and Appwrite handles invitations and giving out roles.

use serde::{Deserialize, Serialize};
use std::fmt;

/// Single permissions a role can have (checkboxes in the settings).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Permission {
    Read,
    EditStructure,
    ManageDepartments,
    EditPhotos,
    ManageLinks,
    ManageUsers,
    SwitchDataSource,
    EditAppearance,
    EditTranslations,
}

/// Appwrite team role that gives a member all permissions. Appwrite gives it to
/// the creator of a team; only `owner` may invite members.
pub const OWNER_ROLE: &str = "owner";

/// Prefix of the team roles that limit a member to certain departments.
pub const DEPARTMENT_PREFIX: &str = "dept_";

impl Permission {
    /// All permissions, for example for checkbox lists in the app.
    pub const ALL: [Permission; 9] = [
        Permission::Read,
        Permission::EditStructure,
        Permission::ManageDepartments,
        Permission::EditPhotos,
        Permission::ManageLinks,
        Permission::ManageUsers,
        Permission::SwitchDataSource,
        Permission::EditAppearance,
        Permission::EditTranslations,
    ];

    /// Name of the Appwrite team role for this permission (same as the JSON name).
    pub fn team_role(self) -> &'static str {
        match self {
            Permission::Read => "read",
            Permission::EditStructure => "edit_structure",
            Permission::ManageDepartments => "manage_departments",
            Permission::EditPhotos => "edit_photos",
            Permission::ManageLinks => "manage_links",
            Permission::ManageUsers => "manage_users",
            Permission::SwitchDataSource => "switch_data_source",
            Permission::EditAppearance => "edit_appearance",
            Permission::EditTranslations => "edit_translations",
        }
    }

    /// Reverse of [`Permission::team_role`]; unknown names give `None`.
    pub fn from_team_role(name: &str) -> Option<Permission> {
        Permission::ALL.into_iter().find(|p| p.team_role() == name)
    }
}

/// Where does the data of the organization come from?
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DataSource {
    Manual,
    Synced,
}

/// What should happen?
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Action {
    View,
    CreatePosition,
    EditPosition,
    MovePosition,
    DeletePosition,
    CreatePerson,
    EditPerson,
    DeletePerson,
    ManageDepartment,
    EditPhoto,
    ManageLink,
    ManageUsers,
    SwitchDataSource,
    EditAppearance,
    EditTranslation,
}

impl Action {
    /// All actions (for complete tests and overviews).
    pub const ALL: [Action; 15] = [
        Action::View,
        Action::CreatePosition,
        Action::EditPosition,
        Action::MovePosition,
        Action::DeletePosition,
        Action::CreatePerson,
        Action::EditPerson,
        Action::DeletePerson,
        Action::ManageDepartment,
        Action::EditPhoto,
        Action::ManageLink,
        Action::ManageUsers,
        Action::SwitchDataSource,
        Action::EditAppearance,
        Action::EditTranslation,
    ];

    /// Is the action part of the "structure" (positions, people, departments)?
    /// Exactly these actions are locked for users in synced mode.
    pub fn is_structure(self) -> bool {
        matches!(
            self,
            Action::CreatePosition
                | Action::EditPosition
                | Action::MovePosition
                | Action::DeletePosition
                | Action::CreatePerson
                | Action::EditPerson
                | Action::DeletePerson
                | Action::ManageDepartment
        )
    }

    /// Actions that belong to a department. Only here does the department
    /// limit of a role apply.
    fn is_department_bound(self) -> bool {
        self.is_structure() || self == Action::EditPhoto
    }

    /// What the interface (SCIM/import) may write: structure and photos.
    fn is_allowed_for_interface(self) -> bool {
        self.is_structure() || self == Action::EditPhoto
    }

    /// Which permission does a user need for it?
    pub fn required_permission(self) -> Permission {
        match self {
            Action::View => Permission::Read,
            Action::CreatePosition
            | Action::EditPosition
            | Action::MovePosition
            | Action::DeletePosition
            | Action::CreatePerson
            | Action::EditPerson
            | Action::DeletePerson => Permission::EditStructure,
            Action::ManageDepartment => Permission::ManageDepartments,
            Action::EditPhoto => Permission::EditPhotos,
            Action::ManageLink => Permission::ManageLinks,
            Action::ManageUsers => Permission::ManageUsers,
            Action::SwitchDataSource => Permission::SwitchDataSource,
            Action::EditAppearance => Permission::EditAppearance,
            Action::EditTranslation => Permission::EditTranslations,
        }
    }
}

/// A role: a name, a list of permissions and optionally a limit to certain
/// departments (only for positions, people and photos).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Role {
    pub name: String,
    pub permissions: Vec<Permission>,
    /// `None` = all departments. `Some(list)` = only these departments.
    #[serde(default)]
    pub departments: Option<Vec<String>>,
}

impl Role {
    /// Default role for **every new account**: may only view.
    pub fn read() -> Self {
        Role {
            name: "Read".into(),
            permissions: vec![Permission::Read],
            departments: None,
        }
    }

    /// Works on structure, departments and photos.
    pub fn editor() -> Self {
        Role {
            name: "Editor".into(),
            permissions: vec![
                Permission::Read,
                Permission::EditStructure,
                Permission::ManageDepartments,
                Permission::EditPhotos,
            ],
            departments: None,
        }
    }

    /// All permissions.
    pub fn admin() -> Self {
        Role {
            name: "Admin".into(),
            permissions: vec![
                Permission::Read,
                Permission::EditStructure,
                Permission::ManageDepartments,
                Permission::EditPhotos,
                Permission::ManageLinks,
                Permission::ManageUsers,
                Permission::SwitchDataSource,
                Permission::EditAppearance,
                Permission::EditTranslations,
            ],
            departments: None,
        }
    }

    /// Does the role have this permission?
    pub fn has(&self, permission: Permission) -> bool {
        self.permissions.contains(&permission)
    }

    /// Builds the role of a member from their Appwrite team roles.
    ///
    /// * Every member may read (the membership itself is the read permission).
    /// * `owner` gives all permissions.
    /// * Unknown roles are ignored (safe default: nothing extra).
    /// * `dept_<id>` limits the role to these departments.
    pub fn from_team_roles<S: AsRef<str>>(team_roles: &[S]) -> Self {
        let names = || team_roles.iter().map(AsRef::as_ref);
        let mut role = if names().any(|n| n == OWNER_ROLE) {
            Role::admin()
        } else {
            let mut r = Role::read();
            r.name = "Member".into();
            for permission in names().filter_map(Permission::from_team_role) {
                if !r.has(permission) {
                    r.permissions.push(permission);
                }
            }
            r
        };
        let departments: Vec<String> = names()
            .filter_map(|n| n.strip_prefix(DEPARTMENT_PREFIX))
            .map(str::to_string)
            .collect();
        if !departments.is_empty() {
            role.departments = Some(departments);
        }
        role
    }

    /// Reverse of [`Role::from_team_roles`]: the team roles you set in Appwrite
    /// when you invite someone. `read` is left out; the membership gives it.
    pub fn team_roles(&self) -> Vec<String> {
        let mut list: Vec<String> = self
            .permissions
            .iter()
            .filter(|p| **p != Permission::Read)
            .map(|p| p.team_role().to_string())
            .collect();
        for d in self.departments.iter().flatten() {
            list.push(format!("{DEPARTMENT_PREFIX}{d}"));
        }
        list
    }
}

impl fmt::Display for Permission {
    /// Readable English name (for logs; the app translates on its own
    /// with [`Permission::team_role`]).
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let text = match self {
            Permission::Read => "Read",
            Permission::EditStructure => "Edit structure",
            Permission::ManageDepartments => "Manage departments",
            Permission::EditPhotos => "Edit photos",
            Permission::ManageLinks => "Manage public links",
            Permission::ManageUsers => "Manage users",
            Permission::SwitchDataSource => "Switch data source",
            Permission::EditAppearance => "Edit appearance",
            Permission::EditTranslations => "Edit translations",
        };
        f.write_str(text)
    }
}

/// Who does the action?
#[derive(Debug, Clone, Copy)]
pub enum Actor<'a> {
    User(&'a Role),
    /// The sync interface (SCIM, import) with a valid key.
    Interface,
}

/// Why an action was denied. In JSON this is a code (for example
/// `{"code":"permission_missing","value":"edit_photos"}`) that the app
/// translates into the user's language.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(tag = "code", content = "value", rename_all = "snake_case")]
pub enum Reason {
    PermissionMissing(Permission),
    LockedBySync,
    DepartmentNotAllowed,
    InterfaceOnlyInSyncedMode,
    InterfaceNotAllowed,
}

impl fmt::Display for Reason {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Reason::PermissionMissing(p) => {
                write!(f, "The permission \"{p}\" is missing for this.")
            }
            Reason::LockedBySync => write!(
                f,
                "The data is synced from other software and cannot be \
                 changed by hand here."
            ),
            Reason::DepartmentNotAllowed => {
                write!(f, "There is no permission for this department.")
            }
            Reason::InterfaceOnlyInSyncedMode => write!(
                f,
                "The interface may only write when synced mode is active."
            ),
            Reason::InterfaceNotAllowed => {
                write!(f, "This action is not meant for the interface.")
            }
        }
    }
}

/// Result of a permission check.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Decision {
    Allowed,
    Denied(Reason),
}

impl Decision {
    /// Is the action allowed?
    pub fn is_allowed(self) -> bool {
        self == Decision::Allowed
    }
}

/// The central check. **Must run on the server for every request**;
/// the app uses the same function only to hide buttons.
///
/// `department` is the department the action affects (if known).
pub fn check(
    actor: Actor<'_>,
    action: Action,
    mode: DataSource,
    department: Option<&str>,
) -> Decision {
    match actor {
        Actor::Interface => {
            if mode != DataSource::Synced {
                return Decision::Denied(Reason::InterfaceOnlyInSyncedMode);
            }
            if !action.is_allowed_for_interface() {
                return Decision::Denied(Reason::InterfaceNotAllowed);
            }
            Decision::Allowed
        }
        Actor::User(role) => {
            // Whoever may not read may not change anything either.
            if !role.has(Permission::Read) {
                return Decision::Denied(Reason::PermissionMissing(Permission::Read));
            }
            let needed = action.required_permission();
            if !role.has(needed) {
                return Decision::Denied(Reason::PermissionMissing(needed));
            }
            if action.is_structure() && mode == DataSource::Synced {
                return Decision::Denied(Reason::LockedBySync);
            }
            if action.is_department_bound() {
                if let Some(allowed) = &role.departments {
                    let ok = department.is_some_and(|d| allowed.iter().any(|a| a == d));
                    if !ok {
                        return Decision::Denied(Reason::DepartmentNotAllowed);
                    }
                }
            }
            Decision::Allowed
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const ALL_ACTIONS: [Action; 15] = Action::ALL;

    fn allowed(r: &Role, a: Action, m: DataSource, dept: Option<&str>) -> bool {
        check(Actor::User(r), a, m, dept).is_allowed()
    }

    #[test]
    fn default_role_may_only_read() {
        let read = Role::read();
        for mode in [DataSource::Manual, DataSource::Synced] {
            for action in ALL_ACTIONS {
                let expected = action == Action::View;
                assert_eq!(
                    allowed(&read, action, mode, None),
                    expected,
                    "{action:?} in mode {mode:?}"
                );
            }
        }
    }

    #[test]
    fn editor_may_change_structure_only_in_manual_mode() {
        let r = Role::editor();
        assert!(allowed(&r, Action::MovePosition, DataSource::Manual, None));
        assert!(allowed(&r, Action::CreatePerson, DataSource::Manual, None));
        assert_eq!(
            check(
                Actor::User(&r),
                Action::MovePosition,
                DataSource::Synced,
                None
            ),
            Decision::Denied(Reason::LockedBySync)
        );
    }

    #[test]
    fn even_admin_cannot_change_structure_in_synced_mode() {
        let admin = Role::admin();
        for action in ALL_ACTIONS.into_iter().filter(|a| a.is_structure()) {
            assert!(
                !allowed(&admin, action, DataSource::Synced, None),
                "{action:?} must be locked"
            );
            assert!(allowed(&admin, action, DataSource::Manual, None));
        }
    }

    #[test]
    fn photos_appearance_translations_stay_editable_in_synced_mode() {
        let admin = Role::admin();
        for action in [
            Action::EditPhoto,
            Action::EditAppearance,
            Action::EditTranslation,
            Action::ManageLink,
            Action::ManageUsers,
            Action::SwitchDataSource,
        ] {
            assert!(allowed(&admin, action, DataSource::Synced, None));
        }
    }

    #[test]
    fn photo_permission_can_be_set_alone() {
        // A read role gets only the photo permission on top.
        let mut r = Role::read();
        r.permissions.push(Permission::EditPhotos);
        assert!(allowed(&r, Action::EditPhoto, DataSource::Synced, None));
        assert!(allowed(&r, Action::EditPhoto, DataSource::Manual, None));
        assert!(!allowed(&r, Action::EditPerson, DataSource::Manual, None));
    }

    #[test]
    fn missing_permission_is_named() {
        let r = Role::read();
        assert_eq!(
            check(
                Actor::User(&r),
                Action::ManageUsers,
                DataSource::Manual,
                None
            ),
            Decision::Denied(Reason::PermissionMissing(Permission::ManageUsers))
        );
    }

    #[test]
    fn without_read_nothing_works() {
        let r = Role {
            name: "Broken".into(),
            permissions: vec![Permission::EditStructure],
            departments: None,
        };
        for action in ALL_ACTIONS {
            assert!(!allowed(&r, action, DataSource::Manual, None));
        }
    }

    #[test]
    fn department_limit_applies_to_structure_and_photos() {
        let mut r = Role::editor();
        r.departments = Some(vec!["kita".into()]);
        assert!(allowed(
            &r,
            Action::EditPerson,
            DataSource::Manual,
            Some("kita")
        ));
        assert!(allowed(
            &r,
            Action::EditPhoto,
            DataSource::Manual,
            Some("kita")
        ));
        for other in [Some("realschule"), None] {
            assert_eq!(
                check(
                    Actor::User(&r),
                    Action::EditPerson,
                    DataSource::Manual,
                    other
                ),
                Decision::Denied(Reason::DepartmentNotAllowed)
            );
            assert!(!allowed(&r, Action::EditPhoto, DataSource::Manual, other));
        }
    }

    #[test]
    fn department_limit_does_not_affect_viewing() {
        let mut r = Role::editor();
        r.departments = Some(vec!["kita".into()]);
        assert!(allowed(
            &r,
            Action::View,
            DataSource::Manual,
            Some("realschule")
        ));
    }

    #[test]
    fn interface_writes_only_in_synced_mode() {
        for action in ALL_ACTIONS {
            assert!(
                !check(Actor::Interface, action, DataSource::Manual, None).is_allowed(),
                "the interface may not do {action:?} in manual mode"
            );
        }
        assert!(check(
            Actor::Interface,
            Action::CreatePerson,
            DataSource::Synced,
            None
        )
        .is_allowed());
        assert!(check(
            Actor::Interface,
            Action::EditPhoto,
            DataSource::Synced,
            None
        )
        .is_allowed());
    }

    #[test]
    fn interface_may_not_do_administration() {
        for action in [
            Action::ManageUsers,
            Action::SwitchDataSource,
            Action::ManageLink,
            Action::EditAppearance,
            Action::EditTranslation,
        ] {
            assert_eq!(
                check(Actor::Interface, action, DataSource::Synced, None),
                Decision::Denied(Reason::InterfaceNotAllowed)
            );
        }
    }

    #[test]
    fn roles_as_json() {
        let text = serde_json::to_string(&Role::read()).unwrap();
        assert_eq!(
            text,
            r#"{"name":"Read","permissions":["read"],"departments":null}"#
        );
        let back: Role = serde_json::from_str(&text).unwrap();
        assert_eq!(back, Role::read());
        // Unknown permissions are rejected instead of silently ignored.
        assert!(
            serde_json::from_str::<Role>(r#"{"name":"x","permissions":["do_magic"]}"#).is_err()
        );
    }

    #[test]
    fn every_action_has_a_permission() {
        // Make sure that nothing is possible "without a permission".
        for action in ALL_ACTIONS {
            let r = Role::admin();
            assert!(r.has(action.required_permission()), "{action:?}");
        }
    }

    #[test]
    fn lists_all_permissions_and_all_actions_are_complete() {
        // If a new action or permission is added, this `match` stops compiling
        // until the variant is added – and then it must also be in `ALL`,
        // or the test fails.
        fn action_number(a: Action) -> usize {
            use Action::*;
            match a {
                View => 0,
                CreatePosition => 1,
                EditPosition => 2,
                MovePosition => 3,
                DeletePosition => 4,
                CreatePerson => 5,
                EditPerson => 6,
                DeletePerson => 7,
                ManageDepartment => 8,
                EditPhoto => 9,
                ManageLink => 10,
                ManageUsers => 11,
                SwitchDataSource => 12,
                EditAppearance => 13,
                EditTranslation => 14,
            }
        }
        fn permission_number(p: Permission) -> usize {
            use Permission::*;
            match p {
                Read => 0,
                EditStructure => 1,
                ManageDepartments => 2,
                EditPhotos => 3,
                ManageLinks => 4,
                ManageUsers => 5,
                SwitchDataSource => 6,
                EditAppearance => 7,
                EditTranslations => 8,
            }
        }
        for (i, a) in Action::ALL.into_iter().enumerate() {
            assert_eq!(action_number(a), i, "{a:?}");
        }
        for (i, p) in Permission::ALL.into_iter().enumerate() {
            assert_eq!(permission_number(p), i, "{p:?}");
        }
    }

    #[test]
    fn team_role_equals_json_name() {
        for p in Permission::ALL {
            let json = serde_json::to_string(&p).unwrap();
            assert_eq!(json, format!("\"{}\"", p.team_role()));
            assert_eq!(Permission::from_team_role(p.team_role()), Some(p));
            // Appwrite roles: short and only simple characters.
            assert!(p.team_role().len() <= 32);
            assert!(p
                .team_role()
                .chars()
                .all(|c| c.is_ascii_lowercase() || c == '_'));
        }
    }

    #[test]
    fn member_without_team_roles_may_only_read() {
        let r = Role::from_team_roles::<&str>(&[]);
        assert_eq!(r.permissions, vec![Permission::Read]);
        assert_eq!(r.departments, None);
    }

    #[test]
    fn owner_gets_all_permissions() {
        let r = Role::from_team_roles(&["owner"]);
        for permission in Permission::ALL {
            assert!(r.has(permission));
        }
    }

    #[test]
    fn team_roles_are_taken_over_unknown_ones_ignored() {
        let r = Role::from_team_roles(&["edit_photos", "do_magic", "dept_kita", "edit_photos"]);
        assert_eq!(
            r.permissions,
            vec![Permission::Read, Permission::EditPhotos]
        );
        assert_eq!(r.departments, Some(vec!["kita".to_string()]));
    }

    #[test]
    fn team_roles_round_trip() {
        let mut r = Role::editor();
        r.departments = Some(vec!["kita".into(), "realschule".into()]);
        let back = Role::from_team_roles(&r.team_roles());
        assert_eq!(back.permissions, r.permissions);
        assert_eq!(back.departments, r.departments);
    }

    #[test]
    fn reason_as_json_code() {
        let reason = Reason::PermissionMissing(Permission::EditPhotos);
        assert_eq!(
            serde_json::to_string(&reason).unwrap(),
            r#"{"code":"permission_missing","value":"edit_photos"}"#
        );
        assert_eq!(
            serde_json::to_string(&Reason::LockedBySync).unwrap(),
            r#"{"code":"locked_by_sync"}"#
        );
        assert!(reason.to_string().contains("Edit photos"));
    }
}
