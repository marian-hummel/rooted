// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks the made-up test data (scripts/test-data/sample-school.json) against the
// core. So we notice at once if the test data script creates an invalid tree.
// Create it again with the test data script in scripts/ (create-test-data.ts).

use rooted_core::tree::{children, count_below, depth, validate_tree, Position};
use serde::Deserialize;
use std::collections::HashSet;

#[derive(Deserialize)]
struct Department {
    id: String,
}
#[derive(Deserialize)]
struct Person {
    id: String,
}
#[derive(Deserialize)]
struct Assignment {
    position: String,
    person: String,
}
#[derive(Deserialize)]
struct TestData {
    departments: Vec<Department>,
    positions: Vec<Position>,
    people: Vec<Person>,
    assignments: Vec<Assignment>,
}

fn load() -> TestData {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../scripts/test-data/sample-school.json"
    );
    let text = std::fs::read_to_string(path)
        .expect("test data missing: run the test data script in scripts/");
    serde_json::from_str(&text).expect("test data cannot be read")
}

#[test]
fn test_tree_is_valid_and_has_a_sensible_shape() {
    let t = load();
    assert_eq!(validate_tree(&t.positions), Ok(()));
    assert!(
        t.positions.len() >= 40,
        "enough positions for realistic tests"
    );
    // Exactly one top position directly under Jesus.
    let top = children(&t.positions, None);
    assert_eq!(top.len(), 1);
    assert_eq!(top[0].id, "gf");
    // Several levels.
    assert_eq!(depth(&t.positions, "rs_lehrkraft_1"), Some(4));
    // The managing director leads all other positions.
    assert_eq!(count_below(&t.positions, "gf"), t.positions.len() - 1);
}

#[test]
fn departments_and_assignments_point_to_existing_rows() {
    let t = load();
    let departments: HashSet<_> = t.departments.iter().map(|d| d.id.as_str()).collect();
    for p in &t.positions {
        if let Some(d) = &p.department {
            assert!(departments.contains(d.as_str()), "department {d} unknown");
        }
    }
    let positions: HashSet<_> = t.positions.iter().map(|p| p.id.as_str()).collect();
    let people: HashSet<_> = t.people.iter().map(|p| p.id.as_str()).collect();
    assert_eq!(people.len(), t.people.len(), "person IDs are unique");
    for a in &t.assignments {
        assert!(positions.contains(a.position.as_str()));
        assert!(people.contains(a.person.as_str()));
    }
}

#[test]
fn test_data_covers_the_special_cases() {
    let t = load();
    // At least one empty position.
    let filled: HashSet<_> = t.assignments.iter().map(|a| a.position.as_str()).collect();
    assert!(t.positions.iter().any(|p| !filled.contains(p.id.as_str())));
    // At least one leader across department borders.
    let department_of = |id: &str| {
        t.positions
            .iter()
            .find(|p| p.id == id)
            .and_then(|p| p.department.clone())
    };
    let across_borders = t.positions.iter().any(|p| {
        p.led_by.as_deref().is_some_and(|l| {
            department_of(l) != p.department && p.department.is_some() && department_of(l).is_some()
        })
    });
    assert!(across_borders);
}
