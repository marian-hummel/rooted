// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Changes to the structure – the **one** way to write.
//!
//! Every edit (online or offline) is described as a [`Change`],
//! for example `{"type":"move_position","id":"rs_stv","new_leader":"gf"}`.
//! [`apply`] first checks the **permissions** ([`crate::permissions`]) and then the
//! **tree rules** ([`crate::tree`]), and changes the tree only if both are fine.
//!
//! The same function runs
//! * in the browser (WebAssembly): quick feedback, even without internet,
//! * in the Appwrite Function `changes`: the binding check on the server.
//!
//! So there are no separate ways for "edit online" and "sync offline" –
//! online is simply a queue that is emptied right away.
//!
//! **Extending:** a new kind of change = a new variant in [`Change`]. The
//! compiler then shows every place that must handle it.

use crate::permissions::{check, Action, Actor, DataSource, Decision, Reason};
use crate::tree::{self, is_valid_id, Position, TreeError};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fmt;

/// A single change to the structure.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case", deny_unknown_fields)]
pub enum Change {
    /// Insert a new position.
    CreatePosition { position: Position },
    /// Put a position under another leader (`None` = directly under Jesus).
    MovePosition {
        id: String,
        #[serde(default)]
        new_leader: Option<String>,
    },
    /// Assign a position to another department (`None` = no department).
    AssignDepartment {
        id: String,
        #[serde(default)]
        department: Option<String>,
    },
    /// Remove a position; the positions below it move up to the next leader.
    RemovePosition { id: String },
    /// Change the content of a position. Only the given fields change. Texts come per
    /// language (for example `{"de":"Hausmeister"}`) and replace the whole field. An
    /// empty `marker` (`""`) removes the marker. The tree stays unchanged.
    PositionContent {
        id: String,
        #[serde(default)]
        title: Option<BTreeMap<String, String>>,
        #[serde(default)]
        tasks: Option<BTreeMap<String, String>>,
        #[serde(default)]
        symbols: Option<Vec<String>>,
        #[serde(default)]
        marker: Option<String>,
    },
    /// Set the person of a position: first and last name replace the current
    /// assignment. If both are empty, the position becomes empty. (Only one person
    /// per position.)
    PositionPerson {
        id: String,
        #[serde(default)]
        first_name: String,
        #[serde(default)]
        last_name: String,
    },
}

/// Limits for the content of a position (matching the columns in `appwrite.config.json`).
pub mod limits {
    pub const TITLE_CHARS: usize = 120;
    pub const TASKS_CHARS: usize = 2000;
    pub const TASKS_LINES: usize = 20;
    pub const SYMBOLS: usize = 12;
    pub const LANGUAGES: usize = 20;
    pub const NAME_CHARS: usize = 80;
}

/// Language codes like `de`, `en`, `pt-br`.
fn is_language_code(s: &str) -> bool {
    (2..=10).contains(&s.len())
        && s.chars().all(|c| c.is_ascii_lowercase() || c == '-')
        && !s.starts_with('-')
}

fn is_text_ok(t: &str, max_chars: usize, max_lines: usize) -> bool {
    t.chars().count() <= max_chars
        && t.lines().count() <= max_lines
        && !t.chars().any(|c| c.is_control() && c != '\n')
}

fn check_texts(
    field: &str,
    texts: &BTreeMap<String, String>,
    max_chars: usize,
    max_lines: usize,
) -> Result<(), TreeError> {
    let bad = texts.len() > limits::LANGUAGES
        || texts
            .iter()
            .any(|(k, v)| !is_language_code(k) || !is_text_ok(v, max_chars, max_lines));
    if bad {
        Err(TreeError::InvalidContent(field.to_string()))
    } else {
        Ok(())
    }
}

/// Checks the title of a position (per language): at most [`limits::TITLE_CHARS`] characters,
/// one line, no control characters, valid language codes. Used for "edit position" and for
/// the titles of new positions, so both follow the same rule (#172).
pub fn check_title(title: &BTreeMap<String, String>) -> Result<(), TreeError> {
    check_texts("title", title, limits::TITLE_CHARS, 1)
}

/// A department must be a valid ID (same rule as for "assign department").
fn check_department(department: &Option<String>) -> Result<(), TreeError> {
    match department {
        Some(d) if !is_valid_id(d) => Err(TreeError::InvalidId(d.clone())),
        _ => Ok(()),
    }
}

impl Change {
    /// Which action is this, for the permission check?
    pub fn action(&self) -> Action {
        match self {
            Change::CreatePosition { .. } => Action::CreatePosition,
            Change::MovePosition { .. } => Action::MovePosition,
            Change::AssignDepartment { .. } => Action::EditPosition,
            Change::RemovePosition { .. } => Action::DeletePosition,
            Change::PositionContent { .. } => Action::EditPosition,
            Change::PositionPerson { .. } => Action::EditPerson,
        }
    }

    /// All departments the actor needs permission for. When assigning, these are
    /// the old **and** the new department – otherwise you could "pull over" a
    /// position from a department you have no access to.
    fn affected_departments(&self, positions: &[Position]) -> Vec<Option<String>> {
        let department_of = |id: &str| {
            positions
                .iter()
                .find(|p| p.id == id)
                .and_then(|p| p.department.clone())
        };
        match self {
            Change::CreatePosition { position } => vec![position.department.clone()],
            Change::MovePosition { id, .. }
            | Change::RemovePosition { id }
            | Change::PositionContent { id, .. }
            | Change::PositionPerson { id, .. } => {
                vec![department_of(id)]
            }
            Change::AssignDepartment { id, department } => {
                vec![department_of(id), department.clone()]
            }
        }
    }
}

/// Who makes the change, and which mode is the organization in right now?
#[derive(Debug, Clone, Copy)]
pub struct Context<'a> {
    pub actor: Actor<'a>,
    pub mode: DataSource,
}

/// Why a change was not taken over. In JSON this is the same code as
/// [`Reason`] or [`TreeError`] (the codes are unique).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(untagged)]
pub enum Rejection {
    /// The permissions are not enough.
    Denied(Reason),
    /// The change would make the tree invalid.
    Invalid(TreeError),
}

impl fmt::Display for Rejection {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Rejection::Denied(r) => r.fmt(f),
            Rejection::Invalid(e) => e.fmt(f),
        }
    }
}

impl std::error::Error for Rejection {}

impl From<TreeError> for Rejection {
    fn from(e: TreeError) -> Self {
        Rejection::Invalid(e)
    }
}

/// Why a **whole request** to the Function `changes` fails (unlike
/// [`Rejection`], which is about a single change). In JSON this is a code like
/// `{"code":"not_a_member"}` that the app translates.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(tag = "code", rename_all = "snake_case")]
pub enum RequestError {
    /// Not signed in (no user in the call).
    NotSignedIn,
    /// Signed in, but not a (confirmed) member of the organization's team.
    NotAMember,
    /// The request is not valid JSON in the expected form.
    InvalidRequest,
    /// Too large, or too many changes at once.
    RequestTooLarge,
    /// The organization does not exist.
    UnknownOrganization,
    /// Something went wrong on the server (details only in the log).
    ServerError,
}

/// Checks permissions and rules and applies the change. On a rejection
/// the tree stays **unchanged**.
pub fn apply(
    positions: &mut Vec<Position>,
    change: &Change,
    context: Context<'_>,
) -> Result<(), Rejection> {
    for department in change.affected_departments(positions) {
        let decision = check(
            context.actor,
            change.action(),
            context.mode,
            department.as_deref(),
        );
        if let Decision::Denied(reason) = decision {
            return Err(Rejection::Denied(reason));
        }
    }
    match change {
        Change::CreatePosition { position } => {
            check_department(&position.department)?;
            tree::insert(positions, position.clone())?
        }
        Change::MovePosition { id, new_leader } => {
            tree::move_position(positions, id, new_leader.as_deref())?
        }
        Change::AssignDepartment { id, department } => {
            check_department(department)?;
            let position = positions
                .iter_mut()
                .find(|p| p.id == *id)
                .ok_or_else(|| TreeError::UnknownPosition(id.clone()))?;
            position.department = department.clone();
        }
        Change::RemovePosition { id } => tree::remove_position(positions, id)?,
        Change::PositionContent {
            id,
            title,
            tasks,
            symbols,
            marker,
        } => {
            if !positions.iter().any(|p| p.id == *id) {
                return Err(TreeError::UnknownPosition(id.clone()).into());
            }
            if let Some(t) = title {
                check_title(t)?;
            }
            if let Some(t) = tasks {
                check_texts("tasks", t, limits::TASKS_CHARS, limits::TASKS_LINES)?;
            }
            if let Some(s) = symbols {
                if s.len() > limits::SYMBOLS {
                    return Err(TreeError::InvalidContent("symbols".into()).into());
                }
                if let Some(bad) = s.iter().find(|x| !is_valid_id(x)) {
                    return Err(TreeError::InvalidId(bad.clone()).into());
                }
            }
            if let Some(m) = marker {
                if !m.is_empty() && !is_valid_id(m) {
                    return Err(TreeError::InvalidId(m.clone()).into());
                }
            }
        }
        Change::PositionPerson {
            id,
            first_name,
            last_name,
        } => {
            if !positions.iter().any(|p| p.id == *id) {
                return Err(TreeError::UnknownPosition(id.clone()).into());
            }
            if !is_text_ok(first_name, limits::NAME_CHARS, 1) {
                return Err(TreeError::InvalidContent("first_name".into()).into());
            }
            if !is_text_ok(last_name, limits::NAME_CHARS, 1) {
                return Err(TreeError::InvalidContent("last_name".into()).into());
            }
        }
    }
    Ok(())
}

/// Applies several changes one after the other (for example the offline queue of
/// a device). Each one is taken over or rejected on its own; the result has the
/// same order as the input (the "not taken over" list).
pub fn apply_all(
    positions: &mut Vec<Position>,
    changes: &[Change],
    context: Context<'_>,
) -> Vec<Result<(), Rejection>> {
    changes
        .iter()
        .map(|c| apply(positions, c, context))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::permissions::Role;

    fn sample() -> Vec<Position> {
        let mut kita = Position::new("kitaleitung", Some("gf"));
        kita.department = Some("kita".into());
        let mut educator = Position::new("erzieherin", Some("kitaleitung"));
        educator.department = Some("kita".into());
        let mut rs = Position::new("rs_leitung", Some("gf"));
        rs.department = Some("realschule".into());
        vec![Position::new("gf", None), kita, educator, rs]
    }

    fn manual(role: &Role) -> Context<'_> {
        Context {
            actor: Actor::User(role),
            mode: DataSource::Manual,
        }
    }

    #[test]
    fn json_shape_as_planned() {
        let c: Change =
            serde_json::from_str(r#"{"type":"move_position","id":"x","new_leader":"gf"}"#).unwrap();
        assert_eq!(
            c,
            Change::MovePosition {
                id: "x".into(),
                new_leader: Some("gf".into())
            }
        );
        // Unknown types and fields are rejected, not silently ignored.
        assert!(serde_json::from_str::<Change>(r#"{"type":"do_magic"}"#).is_err());
        assert!(serde_json::from_str::<Change>(
            r#"{"type":"remove_position","id":"x","admin":true}"#
        )
        .is_err());
    }

    #[test]
    fn editor_may_move() {
        let role = Role::editor();
        let mut tree = sample();
        let c = Change::MovePosition {
            id: "erzieherin".into(),
            new_leader: Some("rs_leitung".into()),
        };
        assert_eq!(apply(&mut tree, &c, manual(&role)), Ok(()));
        assert_eq!(tree[2].led_by.as_deref(), Some("rs_leitung"));
    }

    #[test]
    fn read_may_do_nothing_and_tree_stays_the_same() {
        let role = Role::read();
        let mut tree = sample();
        let before = tree.clone();
        let c = Change::RemovePosition { id: "gf".into() };
        assert!(matches!(
            apply(&mut tree, &c, manual(&role)),
            Err(Rejection::Denied(Reason::PermissionMissing(_)))
        ));
        assert_eq!(tree, before);
    }

    #[test]
    fn cycle_is_rejected_as_invalid() {
        let role = Role::admin();
        let mut tree = sample();
        let c = Change::MovePosition {
            id: "gf".into(),
            new_leader: Some("erzieherin".into()),
        };
        assert_eq!(
            apply(&mut tree, &c, manual(&role)),
            Err(Rejection::Invalid(TreeError::Cycle("gf".into())))
        );
    }

    #[test]
    fn synced_mode_locks_even_admin() {
        let role = Role::admin();
        let mut tree = sample();
        let context = Context {
            actor: Actor::User(&role),
            mode: DataSource::Synced,
        };
        let c = Change::RemovePosition {
            id: "erzieherin".into(),
        };
        assert_eq!(
            apply(&mut tree, &c, context),
            Err(Rejection::Denied(Reason::LockedBySync))
        );
        // The interface may do it in synced mode.
        let interface = Context {
            actor: Actor::Interface,
            mode: DataSource::Synced,
        };
        assert_eq!(apply(&mut tree, &c, interface), Ok(()));
    }

    #[test]
    fn assigning_needs_permission_for_old_and_new_department() {
        let mut role = Role::editor();
        role.departments = Some(vec!["kita".into()]);
        let mut tree = sample();
        // Move from the kita to the realschule: new department not allowed.
        let out = Change::AssignDepartment {
            id: "erzieherin".into(),
            department: Some("realschule".into()),
        };
        assert_eq!(
            apply(&mut tree, &out, manual(&role)),
            Err(Rejection::Denied(Reason::DepartmentNotAllowed))
        );
        // Pull from the realschule into the kita: old department not allowed.
        let into = Change::AssignDepartment {
            id: "rs_leitung".into(),
            department: Some("kita".into()),
        };
        assert_eq!(
            apply(&mut tree, &into, manual(&role)),
            Err(Rejection::Denied(Reason::DepartmentNotAllowed))
        );
        // Staying inside the kita: allowed.
        let stays = Change::AssignDepartment {
            id: "erzieherin".into(),
            department: Some("kita".into()),
        };
        assert_eq!(apply(&mut tree, &stays, manual(&role)), Ok(()));
    }

    #[test]
    fn assigning_checks_id_and_position() {
        let role = Role::admin();
        let mut tree = sample();
        let hostile = Change::AssignDepartment {
            id: "erzieherin".into(),
            department: Some("<script>".into()),
        };
        assert!(matches!(
            apply(&mut tree, &hostile, manual(&role)),
            Err(Rejection::Invalid(TreeError::InvalidId(_)))
        ));
        let missing = Change::AssignDepartment {
            id: "does_not_exist".into(),
            department: None,
        };
        assert!(matches!(
            apply(&mut tree, &missing, manual(&role)),
            Err(Rejection::Invalid(TreeError::UnknownPosition(_)))
        ));
    }

    #[test]
    fn batch_is_taken_over_or_rejected_one_by_one() {
        let role = Role::admin();
        let mut tree = sample();
        let batch = vec![
            Change::CreatePosition {
                position: Position::new("new", Some("gf")),
            },
            Change::CreatePosition {
                position: Position::new("new", Some("gf")),
            }, // duplicate → rejected
            Change::MovePosition {
                id: "new".into(),
                new_leader: Some("kitaleitung".into()),
            },
        ];
        let result = apply_all(&mut tree, &batch, manual(&role));
        assert!(result[0].is_ok());
        assert_eq!(
            result[1],
            Err(Rejection::Invalid(TreeError::DuplicateId("new".into())))
        );
        assert!(result[2].is_ok());
        assert_eq!(tree::validate_tree(&tree), Ok(()));
    }

    #[test]
    fn rejection_as_json_code() {
        let a = Rejection::Denied(Reason::DepartmentNotAllowed);
        assert_eq!(
            serde_json::to_string(&a).unwrap(),
            r#"{"code":"department_not_allowed"}"#
        );
        let b = Rejection::Invalid(TreeError::Cycle("gf".into()));
        assert_eq!(
            serde_json::to_string(&b).unwrap(),
            r#"{"code":"cycle","value":"gf"}"#
        );
    }

    #[test]
    fn setting_person_needs_permission_position_and_valid_names() {
        let editor = Role::editor();
        let mut positions = sample();
        let good = Change::PositionPerson {
            id: "erzieherin".into(),
            first_name: "Mia".into(),
            last_name: "Muster".into(),
        };
        assert!(apply(&mut positions, &good, manual(&editor)).is_ok());
        let empty = Change::PositionPerson {
            id: "erzieherin".into(),
            first_name: String::new(),
            last_name: String::new(),
        };
        assert!(apply(&mut positions, &empty, manual(&editor)).is_ok());
        let unknown = Change::PositionPerson {
            id: "doesnotexist".into(),
            first_name: "A".into(),
            last_name: "B".into(),
        };
        assert!(apply(&mut positions, &unknown, manual(&editor)).is_err());
        let long = Change::PositionPerson {
            id: "erzieherin".into(),
            first_name: "x".repeat(81),
            last_name: "B".into(),
        };
        assert!(apply(&mut positions, &long, manual(&editor)).is_err());
        let control = Change::PositionPerson {
            id: "erzieherin".into(),
            first_name: "A\u{7}".into(),
            last_name: "B".into(),
        };
        assert!(apply(&mut positions, &control, manual(&editor)).is_err());
    }

    #[test]
    fn changing_content_needs_permission_position_and_valid_fields() {
        let role = Role::editor();
        let mut tree = sample();
        let good = Change::PositionContent {
            id: "erzieherin".into(),
            title: Some(BTreeMap::from([("de".into(), "Erzieherin".into())])),
            tasks: Some(BTreeMap::from([("de".into(), "a\nb".into())])),
            symbols: Some(vec!["cloud".into()]),
            marker: Some(String::new()),
        };
        assert_eq!(apply(&mut tree, &good, manual(&role)), Ok(()));
        let unknown = Change::PositionContent {
            id: "doesnotexist".into(),
            title: None,
            tasks: None,
            symbols: None,
            marker: None,
        };
        assert_eq!(
            apply(&mut tree, &unknown, manual(&role)),
            Err(Rejection::Invalid(TreeError::UnknownPosition(
                "doesnotexist".into()
            )))
        );
        let long = Change::PositionContent {
            id: "erzieherin".into(),
            title: Some(BTreeMap::from([("de".into(), "x".repeat(121))])),
            tasks: None,
            symbols: None,
            marker: None,
        };
        assert_eq!(
            apply(&mut tree, &long, manual(&role)),
            Err(Rejection::Invalid(TreeError::InvalidContent(
                "title".into()
            )))
        );
        let language = Change::PositionContent {
            id: "erzieherin".into(),
            title: Some(BTreeMap::from([("DE!".into(), "x".into())])),
            tasks: None,
            symbols: None,
            marker: None,
        };
        assert!(apply(&mut tree, &language, manual(&role)).is_err());
        let lines = Change::PositionContent {
            id: "erzieherin".into(),
            title: None,
            tasks: Some(BTreeMap::from([("de".into(), "x\n".repeat(21))])),
            symbols: None,
            marker: None,
        };
        assert!(apply(&mut tree, &lines, manual(&role)).is_err());
        let hostile_symbols = Change::PositionContent {
            id: "erzieherin".into(),
            title: None,
            tasks: None,
            symbols: Some(vec!["a/b".into()]),
            marker: None,
        };
        assert!(apply(&mut tree, &hostile_symbols, manual(&role)).is_err());
        // Without permission: rejected, also in read mode.
        assert!(matches!(
            apply(&mut tree, &good, manual(&Role::read())),
            Err(Rejection::Denied(_))
        ));
    }

    #[test]
    fn create_position_rejects_invalid_department() {
        // Same rule as for "assign department" (#172).
        let role = Role::admin();
        for bad in ["a b", "", "x/y", "kita\")"] {
            let mut tree = sample();
            let mut position = Position::new("neu", Some("gf"));
            position.department = Some(bad.into());
            let c = Change::CreatePosition { position };
            assert_eq!(
                apply(&mut tree, &c, manual(&role)),
                Err(Rejection::Invalid(TreeError::InvalidId(bad.into()))),
                "{bad:?}"
            );
            assert_eq!(tree, sample(), "tree stays unchanged");
        }
        let mut tree = sample();
        let mut position = Position::new("neu", Some("gf"));
        position.department = Some("kita".into());
        let c = Change::CreatePosition { position };
        assert_eq!(apply(&mut tree, &c, manual(&role)), Ok(()));
    }

    #[test]
    fn title_rule_is_the_same_for_new_and_edited_positions() {
        let title = |t: &str| BTreeMap::from([("de".to_string(), t.to_string())]);
        assert_eq!(check_title(&title("Hausmeister")), Ok(()));
        assert_eq!(
            check_title(&title(&"x".repeat(limits::TITLE_CHARS))),
            Ok(())
        );
        let invalid = Err(TreeError::InvalidContent("title".into()));
        assert_eq!(
            check_title(&title(&"x".repeat(limits::TITLE_CHARS + 1))),
            invalid
        );
        assert_eq!(check_title(&title("two\nlines")), invalid);
        assert_eq!(check_title(&title("bell\u{7}")), invalid);
        let wrong_language = BTreeMap::from([("DE!".to_string(), "x".to_string())]);
        assert_eq!(check_title(&wrong_language), invalid);
    }
}
