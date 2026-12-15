// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Security tests for the core.
//
// Basic idea: these tests do not check "one example", but a PROMISE that must hold
// for every possible input, for example "No user may change the structure in
// synced mode – no matter which role they have".
// For this, we try all combinations or create thousands of random cases
// (without an extra library, with a fixed seed so that failures can be repeated).

use rooted_core::change::*;
use rooted_core::permissions::*;
use rooted_core::tree::*;
use std::time::{Duration, Instant};

// ---------------------------------------------------------------------------
// Small random number generator (xorshift) with a fixed seed – only for tests.
// ---------------------------------------------------------------------------
struct Random(u64);
impl Random {
    fn next(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        x
    }
    fn below(&mut self, limit: usize) -> usize {
        (self.next() % limit as u64) as usize
    }
}

// ===========================================================================
// 1. Permissions: complete check of all combinations
// ===========================================================================

// The lists come from the core; a test there makes sure that they are
// complete (forgot a new action → the test fails).
const ALL_PERMISSIONS: [Permission; 9] = Permission::ALL;
const ALL_ACTIONS: [Action; 15] = Action::ALL;

const MODES: [DataSource; 2] = [DataSource::Manual, DataSource::Synced];

/// All roles with every possible combination of permissions (2^9 = 512).
fn role_from_mask(mask: u32, departments: Option<Vec<String>>) -> Role {
    Role {
        name: format!("test-{mask}"),
        permissions: ALL_PERMISSIONS
            .iter()
            .enumerate()
            .filter(|(i, _)| mask & (1 << i) != 0)
            .map(|(_, p)| *p)
            .collect(),
        departments,
    }
}

/// The rule "belongs to the structure", written down AGAIN on purpose,
/// independent of the core: the test should check the rule, not copy it.
fn is_structure(a: Action) -> bool {
    use Action::*;
    matches!(
        a,
        CreatePosition
            | EditPosition
            | MovePosition
            | DeletePosition
            | CreatePerson
            | EditPerson
            | DeletePerson
            | ManageDepartment
    )
}

#[test]
fn permission_promises_hold_for_all_combinations() {
    let scopes: [Option<Vec<String>>; 3] = [None, Some(vec!["kita".into()]), Some(vec![])];
    let departments: [Option<&str>; 3] = [None, Some("kita"), Some("realschule")];
    let mut checked = 0u64;

    for scope in &scopes {
        for mask in 0..(1u32 << ALL_PERMISSIONS.len()) {
            let role = role_from_mask(mask, scope.clone());
            for action in ALL_ACTIONS {
                for mode in MODES {
                    for dept in departments {
                        checked += 1;
                        let allowed = check(Actor::User(&role), action, mode, dept).is_allowed();
                        if !allowed {
                            continue;
                        }
                        let ctx = format!("{role:?} {action:?} {mode:?} {dept:?}");
                        // (1) Nothing works without read and without the matching permission.
                        assert!(role.has(Permission::Read), "allowed without read: {ctx}");
                        assert!(
                            role.has(action.required_permission()),
                            "allowed without permission: {ctx}"
                        );
                        // (2) Never change the structure by hand in synced mode.
                        if is_structure(action) {
                            assert_eq!(
                                mode,
                                DataSource::Manual,
                                "structure allowed in synced mode: {ctx}"
                            );
                        }
                        // (3) The department limit is never bypassed.
                        if is_structure(action) || action == Action::EditPhoto {
                            if let Some(list) = &role.departments {
                                assert!(
                                    dept.is_some_and(|d| list.iter().any(|x| x == d)),
                                    "department border bypassed: {ctx}"
                                );
                            }
                        }
                    }
                }
            }
        }
    }
    assert!(checked > 100_000, "really everything was tried");
}

#[test]
fn more_permissions_never_take_anything_away() {
    // Monotony: whoever may do something may also do it with extra permissions.
    // (A permission that forbids something would be a design error.)
    for action in ALL_ACTIONS {
        for mode in MODES {
            for dept in [None, Some("kita")] {
                let allowed: Vec<bool> = (0..(1u32 << ALL_PERMISSIONS.len()))
                    .map(|m| {
                        let r = role_from_mask(m, None);
                        check(Actor::User(&r), action, mode, dept).is_allowed()
                    })
                    .collect();
                for mask in 0..allowed.len() {
                    if allowed[mask] {
                        for bit in 0..ALL_PERMISSIONS.len() {
                            assert!(
                                allowed[mask | (1 << bit)],
                                "{action:?}/{mode:?}: permission {bit} takes away an allowance"
                            );
                        }
                    }
                }
            }
        }
    }
}

#[test]
fn interface_is_strictly_limited() {
    for action in ALL_ACTIONS {
        for mode in MODES {
            for dept in [None, Some("kita")] {
                let allowed = check(Actor::Interface, action, mode, dept).is_allowed();
                let expected = mode == DataSource::Synced
                    && (is_structure(action) || action == Action::EditPhoto);
                assert_eq!(allowed, expected, "{action:?} {mode:?}");
            }
        }
    }
}

#[test]
fn new_account_with_default_role_really_only_has_read() {
    let new = Role::read();
    assert_eq!(new.permissions, vec![Permission::Read]);
    assert_eq!(new.departments, None);
    for action in ALL_ACTIONS {
        for mode in MODES {
            let allowed = check(Actor::User(&new), action, mode, None).is_allowed();
            assert_eq!(allowed, action == Action::View);
        }
    }
}

#[test]
fn role_from_foreign_json_cannot_sneak_in_permissions() {
    // Unknown or misspelled permissions must not count "somehow" in silence;
    // they must be rejected.
    for hostile in [
        r#"{"name":"x","permissions":["Read"]}"#,  // wrong spelling
        r#"{"name":"x","permissions":["admin"]}"#, // unknown permission
        r#"{"name":"x","permissions":["read","*"]}"#, // wildcard
        r#"{"name":"x","permissions":"read"}"#,    // wrong type
        r#"{"name":"x","permissions":[null]}"#,    // null
        r#"{"permissions":["read"]}"#,             // name missing
    ] {
        assert!(
            serde_json::from_str::<Role>(hostile).is_err(),
            "should have been rejected: {hostile}"
        );
    }
}

// ===========================================================================
// 2. Tree: hostile IDs
// ===========================================================================

#[test]
fn hostile_ids_are_rejected() {
    let hostile = [
        "Jesus",
        "JESUS",
        "jEsUs",
        " a",
        "a ",
        "a b",
        "a\nb",
        "a\0b",
        "a\tb",
        "../etc/passwd",
        "a/b",
        "a\"b",
        "a'b",
        "a;DROP TABLE positions",
        "<script>alert(1)</script>",
        "a%20b",
        "ä",
        "😀",
        "-starts-with-hyphen",
        ".dot",
        "_underscore",
        "a\u{202e}b", // reverses the writing direction (deception in displays)
        "a\u{200b}b", // invisible character
        "ａ",         // full-width letter (looks like a)
        "this-is-a-much-too-long-id-far-over-36-characters",
        "",
        "   ",
    ];
    for id in hostile {
        let tree = vec![Position::new(id, None)];
        assert!(
            validate_tree(&tree).is_err(),
            "ID {id:?} should have been rejected"
        );
        let mut empty: Vec<Position> = Vec::new();
        assert!(insert(&mut empty, Position::new(id, None)).is_err());
        assert!(empty.is_empty());
    }
}

#[test]
fn valid_ids_are_accepted() {
    for id in [
        "a",
        "A1",
        "gf",
        "rs_lehrkraft_1",
        "scim-123.abc",
        "0",
        &"x".repeat(36),
        "6571d2a3f0e1b9c8d7a6", // typical Appwrite ID
    ] {
        assert!(is_valid_id(id), "{id:?}");
        assert_eq!(validate_tree(&[Position::new(id, None)]), Ok(()), "{id:?}");
    }
    assert!(!is_valid_id(&"x".repeat(37)));
}

#[test]
fn hostile_leader_is_rejected() {
    // A position must not point to an "almost root" as its leader.
    for leader in [
        "Jesus", "JESUS", " jesus", "jesus ", "", "*", "null", "../x",
    ] {
        let tree = vec![Position::new("a", Some(leader))];
        assert!(validate_tree(&tree).is_err(), "leader {leader:?}");
        let mut tree = vec![Position::new("a", None)];
        assert!(
            move_position(&mut tree, "a", Some(leader)).is_err(),
            "{leader:?}"
        );
    }
}

// ===========================================================================
// 3. Tree: overload (DoS) – huge input on purpose
// ===========================================================================

fn within(limit: Duration, f: impl FnOnce()) {
    let start = Instant::now();
    f();
    let duration = start.elapsed();
    assert!(duration < limit, "too slow: {duration:?} (limit {limit:?})");
}

#[test]
fn very_long_chain_is_checked_quickly() {
    // 50,000 positions, each one leads the next: the worst case for naive
    // checks (quadratic effort).
    let n = 50_000;
    let mut tree: Vec<Position> = Vec::with_capacity(n);
    tree.push(Position::new("s0", None));
    for i in 1..n {
        tree.push(Position::new(
            &format!("s{i}"),
            Some(&format!("s{}", i - 1)),
        ));
    }
    within(Duration::from_secs(5), || {
        assert_eq!(validate_tree(&tree), Ok(()));
    });
    assert_eq!(depth(&tree, &format!("s{}", n - 1)), Some(n));
}

#[test]
fn cycle_at_the_end_of_a_long_chain_is_found_quickly() {
    let n = 50_000;
    let mut tree: Vec<Position> = Vec::with_capacity(n);
    // s0 points to the last position → one single big cycle.
    tree.push(Position::new("s0", Some(&format!("s{}", n - 1))));
    for i in 1..n {
        tree.push(Position::new(
            &format!("s{i}"),
            Some(&format!("s{}", i - 1)),
        ));
    }
    within(Duration::from_secs(5), || {
        assert!(matches!(validate_tree(&tree), Err(TreeError::Cycle(_))));
    });
}

#[test]
fn very_wide_tree_is_checked_quickly() {
    let mut tree = vec![Position::new("boss", None)];
    for i in 0..50_000 {
        tree.push(Position::new(&format!("m{i}"), Some("boss")));
    }
    within(Duration::from_secs(5), || {
        assert_eq!(validate_tree(&tree), Ok(()));
        assert_eq!(count_below(&tree, "boss"), 50_000);
        assert_eq!(children(&tree, Some("boss")).len(), 50_000);
    });
}

#[test]
fn deeply_nested_json_does_not_crash() {
    // serde_json limits the nesting; an error must come instead of a
    // stack overflow.
    let deep = format!("{}{}", "[".repeat(100_000), "]".repeat(100_000));
    assert!(serde_json::from_str::<Vec<Position>>(&deep).is_err());
    let deep_object = format!("{}1{}", r#"{"id":"#.repeat(10_000), "}".repeat(10_000));
    assert!(serde_json::from_str::<Position>(&deep_object).is_err());
}

#[test]
fn json_with_wrong_types_is_rejected() {
    for hostile in [
        r#"{"id":1}"#,
        r#"{"id":null}"#,
        r#"{"id":"a","sort_order":"two"}"#,
        r#"{"id":"a","led_by":5}"#,
        r#"{"id":"a","sort_order":99999999999999}"#, // larger than i32
        r#"[]"#,
        r#""text""#,
    ] {
        assert!(
            serde_json::from_str::<Position>(hostile).is_err(),
            "should have been rejected: {hostile}"
        );
    }
}

// ===========================================================================
// 4. Tree: random check ("property test")
// ===========================================================================

#[test]
fn random_operations_can_never_break_the_tree() {
    // Many seeds, each with thousands of random changes – also nonsense on
    // purpose (unknown positions, root, leading itself, cycles).
    for seed in 1..=20u64 {
        let mut r = Random(seed.wrapping_mul(0x9E37_79B9_7F4A_7C15));
        let mut tree: Vec<Position> = Vec::new();
        let mut counter = 0usize;

        for _ in 0..1500 {
            let before = tree.clone();
            // Random ID: mostly an existing one, sometimes a strange one.
            let pick = |r: &mut Random, tree: &[Position]| -> String {
                match r.below(10) {
                    0 => ROOT_ID.to_string(),
                    1 => "does_not_exist".to_string(),
                    _ if tree.is_empty() => "does_not_exist".to_string(),
                    _ => tree[r.below(tree.len())].id.clone(),
                }
            };

            match r.below(4) {
                0 => {
                    // Insert
                    counter += 1;
                    let leader = if r.below(5) == 0 {
                        None
                    } else {
                        Some(pick(&mut r, &tree))
                    };
                    let new_id = if r.below(20) == 0 {
                        pick(&mut r, &tree)
                    } else {
                        format!("n{counter}")
                    };
                    let result = insert(&mut tree, Position::new(&new_id, leader.as_deref()));
                    if result.is_err() {
                        assert_eq!(tree, before, "an error must not change anything");
                    }
                }
                1 | 2 => {
                    // Move
                    let id = pick(&mut r, &tree);
                    let leader = if r.below(5) == 0 {
                        None
                    } else {
                        Some(pick(&mut r, &tree))
                    };
                    match move_position(&mut tree, &id, leader.as_deref()) {
                        Ok(()) => {
                            let wanted = leader.filter(|l| l != ROOT_ID);
                            let actual = tree.iter().find(|p| p.id == id).unwrap();
                            assert_eq!(actual.led_by, wanted);
                        }
                        Err(_) => assert_eq!(tree, before, "an error must not change anything"),
                    }
                }
                _ => {
                    // Remove
                    let id = pick(&mut r, &tree);
                    let count = tree.len();
                    match remove_position(&mut tree, &id) {
                        Ok(()) => assert_eq!(tree.len(), count - 1),
                        Err(_) => assert_eq!(tree, before),
                    }
                }
            }

            // The tree must be valid after EVERY operation.
            assert_eq!(validate_tree(&tree), Ok(()), "seed {seed}");
            // The root never shows up as a position.
            assert!(tree.iter().all(|p| !p.id.eq_ignore_ascii_case(ROOT_ID)));
        }
    }
}

#[test]
fn moving_never_creates_a_cycle_in_random_trees() {
    for seed in 100..=130u64 {
        let mut r = Random(seed.wrapping_mul(0xD1B5_4A32_D192_ED03));
        // Random valid tree: every position hangs on an earlier one or on Jesus.
        let n = 40;
        let mut tree: Vec<Position> = Vec::new();
        for i in 0..n {
            let leader = if i == 0 || r.below(6) == 0 {
                None
            } else {
                Some(format!("s{}", r.below(i)))
            };
            tree.push(Position::new(&format!("s{i}"), leader.as_deref()));
        }
        assert_eq!(validate_tree(&tree), Ok(()));

        for _ in 0..500 {
            let id = format!("s{}", r.below(n));
            let leader = format!("s{}", r.below(n));
            let says_cycle = would_create_cycle(&tree, &id, Some(&leader));
            let mut copy = tree.clone();
            let result = move_position(&mut copy, &id, Some(&leader));
            // The question in advance and the real operation must agree …
            assert_eq!(says_cycle, result.is_err());
            // … and the result is always a valid tree.
            assert_eq!(validate_tree(&copy), Ok(()));
            if result.is_ok() {
                tree = copy;
            }
        }
    }
}

// ===========================================================================
// 5. Appwrite team roles and the central change path
// ===========================================================================

#[test]
fn misspelled_team_roles_give_no_permissions() {
    // Only exactly "owner" or exact permission names count. Everything else gives
    // at most the read permission that every member has anyway.
    for hostile in [
        "Owner",
        "OWNER",
        " owner",
        "owner ",
        "admin",
        "*",
        "",
        "read*",
        "Edit_Photos",
        "edit-photos",
        "edit_structure ",
    ] {
        let r = Role::from_team_roles(&[hostile]);
        assert_eq!(r.permissions, vec![Permission::Read], "{hostile:?}");
    }
}

#[test]
fn department_role_only_limits_and_never_gives_more() {
    // A department role alone gives no write permission – and together with
    // owner it limits the admin to the department.
    let only_dept = Role::from_team_roles(&["dept_kita"]);
    assert_eq!(only_dept.permissions, vec![Permission::Read]);
    let admin_kita = Role::from_team_roles(&["owner", "dept_kita"]);
    assert!(!check(
        Actor::User(&admin_kita),
        Action::DeletePosition,
        DataSource::Manual,
        Some("realschule")
    )
    .is_allowed());
}

#[test]
fn random_changes_keep_permissions_and_tree_rules() {
    // Thousands of random changes from random roles in both modes:
    // if one is taken over, the permission check MUST allow it; afterwards the
    // tree is always valid. If it is rejected, the tree stays the same.
    let departments = [None, Some("kita"), Some("realschule")];
    for seed in 1..=10u64 {
        let mut r = Random(seed.wrapping_mul(0x2545_F491_4F6C_DD1D));
        let mut tree: Vec<Position> = vec![Position::new("gf", None)];
        let mut counter = 0usize;
        for _ in 0..2000 {
            let mask = r.below(1 << ALL_PERMISSIONS.len()) as u32;
            let scope = match r.below(3) {
                0 => None,
                1 => Some(vec!["kita".to_string()]),
                _ => Some(vec!["realschule".to_string()]),
            };
            let role = role_from_mask(mask, scope);
            let mode = MODES[r.below(2)];
            let actor = if r.below(10) == 0 {
                Actor::Interface
            } else {
                Actor::User(&role)
            };
            let context = Context { actor, mode };
            let any = |r: &mut Random, tree: &[Position]| -> String {
                if r.below(8) == 0 {
                    "does_not_exist".into()
                } else {
                    tree[r.below(tree.len())].id.clone()
                }
            };
            let dept = departments[r.below(3)].map(str::to_string);
            let change = match r.below(4) {
                0 => {
                    counter += 1;
                    let mut p = Position::new(&format!("n{counter}"), Some(&any(&mut r, &tree)));
                    p.department = dept;
                    Change::CreatePosition { position: p }
                }
                1 => Change::MovePosition {
                    id: any(&mut r, &tree),
                    new_leader: Some(any(&mut r, &tree)),
                },
                2 => Change::AssignDepartment {
                    id: any(&mut r, &tree),
                    department: dept,
                },
                _ => Change::RemovePosition {
                    id: any(&mut r, &tree),
                },
            };
            let before = tree.clone();
            match apply(&mut tree, &change, context) {
                Ok(()) => {
                    // Taken over → the permission check must have allowed it.
                    let dept_before = |id: &str| {
                        before
                            .iter()
                            .find(|p| p.id == id)
                            .and_then(|p| p.department.clone())
                    };
                    let checked = match &change {
                        Change::CreatePosition { position } => vec![position.department.clone()],
                        Change::MovePosition { id, .. }
                        | Change::PositionContent { id, .. }
                        | Change::PositionPerson { id, .. }
                        | Change::RemovePosition { id } => vec![dept_before(id)],
                        Change::AssignDepartment { id, department } => {
                            vec![dept_before(id), department.clone()]
                        }
                    };
                    for d in checked {
                        assert!(
                            check(actor, change.action(), mode, d.as_deref()).is_allowed(),
                            "taken over without permission: {change:?}"
                        );
                    }
                }
                Err(_) => assert_eq!(tree, before, "a rejection must not change anything"),
            }
            assert_eq!(validate_tree(&tree), Ok(()));
            if tree.is_empty() {
                tree.push(Position::new("gf", None));
            }
        }
    }
}
