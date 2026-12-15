// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! The upside-down tree.
//!
//! Idea: the **root is always Jesus**. The root is not a data row. It is built in
//! ([`ROOT_ID`]) and can never be deleted or moved.
//! Every [`Position`] says which other position **leads** it (`led_by`).
//! In the picture, the leader is drawn *below* the people they lead. In the data,
//! this is simply the parent link of a normal tree:
//!
//! * `led_by = None` (or `Some("jesus")`) → directly under Jesus,
//! * otherwise → under the named position.

use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fmt;

/// Fixed ID of the root. No real position may have this ID
/// (not even in different upper/lower case).
pub const ROOT_ID: &str = "jesus";

/// Longest allowed ID. Same as Appwrite IDs (at most 36 characters).
pub const MAX_ID_LENGTH: usize = 36;

/// Is the ID allowed? Same rules as Appwrite IDs:
/// 1 to 36 characters, only ASCII letters/digits, dot, hyphen and underscore,
/// and the first character is a letter or a digit.
/// This rules out spaces, control characters, quotes and similar characters
/// that could cause trouble in queries, links or logs.
pub fn is_valid_id(id: &str) -> bool {
    let mut chars = id.chars();
    let first_ok = chars.next().is_some_and(|c| c.is_ascii_alphanumeric());
    first_ok
        && id.len() <= MAX_ID_LENGTH
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
}

/// One card in the org chart (the position, not the person, so that
/// empty positions are possible too).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Position {
    pub id: String,
    /// ID of the position that leads this one. `None` = directly under Jesus.
    #[serde(default)]
    pub led_by: Option<String>,
    /// Department (for example "realschule"); `None` = no department.
    #[serde(default)]
    pub department: Option<String>,
    /// Order among positions on the same level (smaller = further left).
    #[serde(default)]
    pub sort_order: i32,
}

impl Position {
    /// Short constructor, mainly for tests and test data.
    pub fn new(id: &str, led_by: Option<&str>) -> Self {
        Position {
            id: id.to_string(),
            led_by: led_by.map(str::to_string),
            department: None,
            sort_order: 0,
        }
    }

    /// The leader, with "directly under Jesus" always written as `None`,
    /// no matter if `None` or `Some("jesus")` was stored.
    fn leader(&self) -> Option<&str> {
        normalize(self.led_by.as_deref())
    }
}

fn normalize(leader: Option<&str>) -> Option<&str> {
    leader.filter(|l| *l != ROOT_ID)
}

/// Everything that can go wrong when the tree changes. In JSON this is a code
/// (for example `{"code":"cycle","value":"gf"}`) that the app translates.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "code", content = "value", rename_all = "snake_case")]
pub enum TreeError {
    /// A position has no ID (or only an empty one).
    EmptyId,
    /// The ID "jesus" is reserved for the root.
    ReservedId,
    /// The ID has a form that is not allowed (see [`is_valid_id`]).
    InvalidId(String),
    /// Two positions have the same ID.
    DuplicateId(String),
    /// The named position does not exist.
    UnknownPosition(String),
    /// The given leader does not exist.
    UnknownLeader { position: String, leader: String },
    /// A position would lead itself.
    SelfLeader(String),
    /// The change would create a cycle (A leads B leads … leads A).
    Cycle(String),
    /// The root "Jesus" must not be changed.
    RootImmutable,
    /// A text field of a position is not allowed (too long, control characters,
    /// invalid language …). The value names the field, for example `title`.
    InvalidContent(String),
}

impl fmt::Display for TreeError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            TreeError::EmptyId => write!(f, "A position has no ID."),
            TreeError::ReservedId => {
                write!(f, "The ID \"{ROOT_ID}\" is reserved for the root.")
            }
            TreeError::InvalidId(id) => write!(
                f,
                "The ID \"{id}\" is not valid (allowed: letters, digits, dot, \
                 hyphen, underscore; at most {MAX_ID_LENGTH} characters)."
            ),
            TreeError::DuplicateId(id) => write!(f, "The ID \"{id}\" is used more than once."),
            TreeError::UnknownPosition(id) => write!(f, "The position \"{id}\" does not exist."),
            TreeError::UnknownLeader { position, leader } => write!(
                f,
                "The leader \"{leader}\" of the position \"{position}\" does not exist."
            ),
            TreeError::SelfLeader(id) => {
                write!(f, "The position \"{id}\" cannot lead itself.")
            }
            TreeError::Cycle(id) => {
                write!(f, "The change would create a cycle (affects \"{id}\").")
            }
            TreeError::RootImmutable => {
                write!(f, "The root \"Jesus\" cannot be changed.")
            }
            TreeError::InvalidContent(field) => {
                write!(f, "The content of the field \"{field}\" is not allowed.")
            }
        }
    }
}

impl std::error::Error for TreeError {}

/// Position → its leader (None = root). Helper map for fast lookups.
fn leader_map(positions: &[Position]) -> HashMap<&str, Option<&str>> {
    positions
        .iter()
        .map(|p| (p.id.as_str(), p.leader()))
        .collect()
}

/// Checks a whole tree: IDs are unique and not reserved, every leader exists,
/// nobody leads themselves, no cycles.
/// After that it is certain: from every position the way up leads to Jesus.
pub fn validate_tree(positions: &[Position]) -> Result<(), TreeError> {
    let mut seen: HashSet<&str> = HashSet::new();
    for p in positions {
        if p.id.trim().is_empty() {
            return Err(TreeError::EmptyId);
        }
        // "Jesus" or "JESUS" are blocked too, so that no position can be
        // mistaken for the root.
        if p.id.eq_ignore_ascii_case(ROOT_ID) {
            return Err(TreeError::ReservedId);
        }
        if !is_valid_id(&p.id) {
            return Err(TreeError::InvalidId(p.id.clone()));
        }
        if !seen.insert(p.id.as_str()) {
            return Err(TreeError::DuplicateId(p.id.clone()));
        }
    }
    for p in positions {
        if let Some(l) = p.leader() {
            if l == p.id {
                return Err(TreeError::SelfLeader(p.id.clone()));
            }
            if !seen.contains(l) {
                return Err(TreeError::UnknownLeader {
                    position: p.id.clone(),
                    leader: l.to_string(),
                });
            }
        }
    }
    // Cycles: walk up from every position and remember which positions are
    // already known to "lead safely to Jesus". If a walk meets a position of the
    // same walk again, it is a cycle. Every position is visited only once, so the
    // run time grows only linearly (important against overload from huge or
    // deeply nested input made on purpose).
    let map = leader_map(positions);
    let mut safe: HashSet<&str> = HashSet::with_capacity(positions.len());
    for p in positions {
        let mut path: HashSet<&str> = HashSet::new();
        let mut current = Some(p.id.as_str());
        while let Some(c) = current {
            if safe.contains(c) {
                break;
            }
            if !path.insert(c) {
                return Err(TreeError::Cycle(c.to_string()));
            }
            current = map.get(c).copied().flatten();
        }
        safe.extend(path);
    }
    Ok(())
}

/// Would `id` with the leader `new_leader` create a cycle (or lead itself)?
/// That is the case if `id` itself lies on the way up from `new_leader`.
pub fn would_create_cycle(positions: &[Position], id: &str, new_leader: Option<&str>) -> bool {
    let map = leader_map(positions);
    let mut current = normalize(new_leader);
    let mut steps = 0usize;
    while let Some(c) = current {
        if c == id {
            return true;
        }
        steps += 1;
        if steps > positions.len() {
            // The existing tree is already broken – reject to be safe.
            return true;
        }
        current = map.get(c).copied().flatten();
    }
    false
}

/// Puts the position `id` under a new leader (`None` = directly under Jesus).
/// On an error the tree stays unchanged.
pub fn move_position(
    positions: &mut [Position],
    id: &str,
    new_leader: Option<&str>,
) -> Result<(), TreeError> {
    if id == ROOT_ID {
        return Err(TreeError::RootImmutable);
    }
    let new_leader = normalize(new_leader);
    let index = positions
        .iter()
        .position(|p| p.id == id)
        .ok_or_else(|| TreeError::UnknownPosition(id.to_string()))?;
    if let Some(l) = new_leader {
        if l == id {
            return Err(TreeError::SelfLeader(id.to_string()));
        }
        if !positions.iter().any(|p| p.id == l) {
            return Err(TreeError::UnknownLeader {
                position: id.to_string(),
                leader: l.to_string(),
            });
        }
        if would_create_cycle(positions, id, Some(l)) {
            return Err(TreeError::Cycle(id.to_string()));
        }
    }
    positions[index].led_by = new_leader.map(str::to_string);
    Ok(())
}

/// Inserts a new position if the tree stays valid afterwards.
/// On an error the tree stays unchanged.
pub fn insert(positions: &mut Vec<Position>, new: Position) -> Result<(), TreeError> {
    positions.push(new);
    if let Err(e) = validate_tree(positions) {
        positions.pop();
        return Err(e);
    }
    Ok(())
}

/// Removes a position. The positions directly below it move up: the leader of the
/// removed position takes them over. So there are never "orphans".
pub fn remove_position(positions: &mut Vec<Position>, id: &str) -> Result<(), TreeError> {
    if id == ROOT_ID {
        return Err(TreeError::RootImmutable);
    }
    let index = positions
        .iter()
        .position(|p| p.id == id)
        .ok_or_else(|| TreeError::UnknownPosition(id.to_string()))?;
    let takes_over = positions[index].leader().map(str::to_string);
    for p in positions.iter_mut() {
        if p.leader() == Some(id) {
            p.led_by = takes_over.clone();
        }
    }
    positions.remove(index);
    Ok(())
}

/// Positions directly below `leader` (led by it), in display order.
/// `None` returns the positions directly under Jesus.
pub fn children<'a>(positions: &'a [Position], leader: Option<&str>) -> Vec<&'a Position> {
    let leader = normalize(leader);
    let mut list: Vec<&Position> = positions.iter().filter(|p| p.leader() == leader).collect();
    list.sort_by(|a, b| {
        a.sort_order
            .cmp(&b.sort_order)
            .then_with(|| a.id.cmp(&b.id))
    });
    list
}

/// Distance to the root: positions directly under Jesus have depth 1.
/// `None` if the position does not exist or the tree has a cycle.
pub fn depth(positions: &[Position], id: &str) -> Option<usize> {
    let map = leader_map(positions);
    if !map.contains_key(id) {
        return None;
    }
    let mut current = id;
    let mut depth = 1usize;
    while let Some(Some(above)) = map.get(current) {
        depth += 1;
        if depth > positions.len() + 1 {
            return None;
        }
        current = above;
    }
    Some(depth)
}

/// Number of all positions below `id` (directly and indirectly).
/// Useful for the display when a department is collapsed.
pub fn count_below(positions: &[Position], id: &str) -> usize {
    let mut led_by_leader: HashMap<&str, Vec<&str>> = HashMap::new();
    for p in positions {
        if let Some(l) = p.leader() {
            led_by_leader.entry(l).or_default().push(p.id.as_str());
        }
    }
    let mut visited: HashSet<&str> = HashSet::new();
    let mut open = vec![id];
    while let Some(current) = open.pop() {
        for child in led_by_leader.get(current).into_iter().flatten() {
            if visited.insert(child) {
                open.push(child);
            }
        }
    }
    visited.remove(id);
    visited.len()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Sample tree (all made up):
    ///   jesus ← gf ← schulleitung ← lehrer_a, lehrer_b
    ///                ← kitaleitung  ← erzieherin
    fn sample() -> Vec<Position> {
        vec![
            Position::new("gf", None),
            Position::new("schulleitung", Some("gf")),
            Position::new("kitaleitung", Some("gf")),
            Position::new("lehrer_a", Some("schulleitung")),
            Position::new("lehrer_b", Some("schulleitung")),
            Position::new("erzieherin", Some("kitaleitung")),
        ]
    }

    #[test]
    fn sample_tree_is_valid() {
        assert_eq!(validate_tree(&sample()), Ok(()));
    }

    #[test]
    fn empty_tree_is_valid() {
        assert_eq!(validate_tree(&[]), Ok(()));
    }

    #[test]
    fn root_id_is_reserved() {
        let tree = vec![Position::new("jesus", None)];
        assert_eq!(validate_tree(&tree), Err(TreeError::ReservedId));
    }

    #[test]
    fn empty_id_is_rejected() {
        assert_eq!(
            validate_tree(&[Position::new("  ", None)]),
            Err(TreeError::EmptyId)
        );
    }

    #[test]
    fn duplicate_id_is_rejected() {
        let tree = vec![Position::new("a", None), Position::new("a", None)];
        assert_eq!(
            validate_tree(&tree),
            Err(TreeError::DuplicateId("a".into()))
        );
    }

    #[test]
    fn unknown_leader_is_rejected() {
        let tree = vec![Position::new("a", Some("does_not_exist"))];
        assert!(matches!(
            validate_tree(&tree),
            Err(TreeError::UnknownLeader { .. })
        ));
    }

    #[test]
    fn self_leader_is_rejected() {
        assert_eq!(
            validate_tree(&[Position::new("a", Some("a"))]),
            Err(TreeError::SelfLeader("a".into()))
        );
    }

    #[test]
    fn cycle_is_found_when_validating() {
        let tree = vec![
            Position::new("a", Some("b")),
            Position::new("b", Some("c")),
            Position::new("c", Some("a")),
        ];
        assert!(matches!(validate_tree(&tree), Err(TreeError::Cycle(_))));
    }

    #[test]
    fn jesus_as_leader_means_directly_under_root() {
        let tree = vec![Position::new("a", Some("jesus"))];
        assert_eq!(validate_tree(&tree), Ok(()));
        assert_eq!(children(&tree, None).len(), 1);
        assert_eq!(depth(&tree, "a"), Some(1));
    }

    #[test]
    fn moving_works() {
        let mut tree = sample();
        move_position(&mut tree, "lehrer_a", Some("kitaleitung")).unwrap();
        assert_eq!(validate_tree(&tree), Ok(()));
        let under_kita: Vec<_> = children(&tree, Some("kitaleitung"))
            .iter()
            .map(|p| p.id.as_str())
            .collect();
        assert_eq!(under_kita, vec!["erzieherin", "lehrer_a"]);
    }

    #[test]
    fn moving_under_jesus_works() {
        let mut tree = sample();
        move_position(&mut tree, "schulleitung", None).unwrap();
        assert_eq!(depth(&tree, "schulleitung"), Some(1));
        assert_eq!(depth(&tree, "lehrer_a"), Some(2));
    }

    #[test]
    fn moving_under_own_subordinate_is_prevented() {
        // Cycle: putting the managing director under their own teacher.
        let mut tree = sample();
        let before = tree.clone();
        assert_eq!(
            move_position(&mut tree, "gf", Some("lehrer_a")),
            Err(TreeError::Cycle("gf".into()))
        );
        assert_eq!(tree, before, "tree must stay unchanged");
    }

    #[test]
    fn moving_under_itself_is_prevented() {
        let mut tree = sample();
        assert_eq!(
            move_position(&mut tree, "gf", Some("gf")),
            Err(TreeError::SelfLeader("gf".into()))
        );
    }

    #[test]
    fn moving_under_unknown_leader_is_prevented() {
        let mut tree = sample();
        assert!(matches!(
            move_position(&mut tree, "gf", Some("x")),
            Err(TreeError::UnknownLeader { .. })
        ));
    }

    #[test]
    fn unknown_position_cannot_be_moved() {
        let mut tree = sample();
        assert_eq!(
            move_position(&mut tree, "x", None),
            Err(TreeError::UnknownPosition("x".into()))
        );
    }

    #[test]
    fn root_cannot_be_moved_or_deleted() {
        let mut tree = sample();
        assert_eq!(
            move_position(&mut tree, ROOT_ID, Some("gf")),
            Err(TreeError::RootImmutable)
        );
        assert_eq!(
            remove_position(&mut tree, ROOT_ID),
            Err(TreeError::RootImmutable)
        );
    }

    #[test]
    fn insert_checks_the_tree() {
        let mut tree = sample();
        assert_eq!(insert(&mut tree, Position::new("new", Some("gf"))), Ok(()));
        assert_eq!(tree.len(), 7);
        // A failed insert leaves the tree unchanged.
        assert!(insert(&mut tree, Position::new("new", None)).is_err());
        assert!(insert(&mut tree, Position::new("jesus", None)).is_err());
        assert!(insert(&mut tree, Position::new("x", Some("nowhere"))).is_err());
        assert_eq!(tree.len(), 7);
    }

    #[test]
    fn removing_moves_subordinates_up() {
        let mut tree = sample();
        remove_position(&mut tree, "schulleitung").unwrap();
        assert_eq!(validate_tree(&tree), Ok(()));
        // The teachers are now directly under the managing director.
        assert_eq!(depth(&tree, "lehrer_a"), Some(2));
        // Kita leader + both teachers (the educator stays under the kita leader).
        assert_eq!(children(&tree, Some("gf")).len(), 3);
    }

    #[test]
    fn removing_the_top_position_puts_subordinates_under_jesus() {
        let mut tree = sample();
        remove_position(&mut tree, "gf").unwrap();
        assert_eq!(validate_tree(&tree), Ok(()));
        assert_eq!(children(&tree, None).len(), 2);
    }

    #[test]
    fn children_are_ordered_by_sort_order() {
        let mut tree = sample();
        tree.iter_mut()
            .find(|p| p.id == "kitaleitung")
            .unwrap()
            .sort_order = -1;
        let ids: Vec<_> = children(&tree, Some("gf"))
            .iter()
            .map(|p| p.id.clone())
            .collect();
        assert_eq!(ids, vec!["kitaleitung", "schulleitung"]);
    }

    #[test]
    fn depth_is_computed_correctly() {
        let tree = sample();
        assert_eq!(depth(&tree, "gf"), Some(1));
        assert_eq!(depth(&tree, "schulleitung"), Some(2));
        assert_eq!(depth(&tree, "lehrer_b"), Some(3));
        assert_eq!(depth(&tree, "unknown"), None);
    }

    #[test]
    fn depth_with_cycle_is_none_instead_of_endless_loop() {
        let broken = vec![Position::new("a", Some("b")), Position::new("b", Some("a"))];
        assert_eq!(depth(&broken, "a"), None);
    }

    #[test]
    fn count_below_counts_all_levels() {
        let tree = sample();
        assert_eq!(count_below(&tree, "gf"), 5);
        assert_eq!(count_below(&tree, "schulleitung"), 2);
        assert_eq!(count_below(&tree, "lehrer_a"), 0);
    }

    #[test]
    fn count_below_does_not_hang_on_cycle() {
        let broken = vec![Position::new("a", Some("b")), Position::new("b", Some("a"))];
        assert_eq!(count_below(&broken, "a"), 1);
    }

    #[test]
    fn json_round_trip() {
        let p = Position {
            id: "x".into(),
            led_by: Some("gf".into()),
            department: Some("kita".into()),
            sort_order: 3,
        };
        let text = serde_json::to_string(&p).unwrap();
        assert_eq!(serde_json::from_str::<Position>(&text).unwrap(), p);
        // Missing fields are allowed (they come from imports, for example).
        let minimal: Position = serde_json::from_str(r#"{"id":"y"}"#).unwrap();
        assert_eq!(minimal, Position::new("y", None));
    }

    #[test]
    fn error_messages_are_clear() {
        let text = TreeError::Cycle("gf".into()).to_string();
        assert!(text.contains("cycle") && text.contains("gf"));
    }

    #[test]
    fn error_as_json_code() {
        assert_eq!(
            serde_json::to_string(&TreeError::Cycle("gf".into())).unwrap(),
            r#"{"code":"cycle","value":"gf"}"#
        );
        assert_eq!(
            serde_json::to_string(&TreeError::RootImmutable).unwrap(),
            r#"{"code":"root_immutable"}"#
        );
    }
}
