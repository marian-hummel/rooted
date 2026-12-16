// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Checks that the core and the Appwrite configuration (appwrite.config.json)
// fit together: the same tables and buckets, and Appwrite relies only on row and
// file permissions for access.

use rooted_core::access::{Bucket, Table};
use serde_json::Value;
use std::collections::BTreeSet;

fn config() -> Value {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../appwrite.config.json");
    let text = std::fs::read_to_string(path).expect("appwrite.config.json is missing");
    serde_json::from_str(&text).expect("appwrite.config.json is not valid JSON")
}

fn ids(list: &Value) -> BTreeSet<String> {
    list.as_array()
        .expect("list expected")
        .iter()
        .map(|x| x["$id"].as_str().expect("$id missing").to_string())
        .collect()
}

#[test]
fn tables_in_core_and_appwrite_are_the_same() {
    let c = config();
    // Permissions only go through teams: there is no table of our own for roles.
    let expected: BTreeSet<String> = Table::ALL.iter().map(|t| t.id().to_string()).collect();
    assert_eq!(ids(&c["tables"]), expected);
}

#[test]
fn buckets_in_core_and_appwrite_are_the_same() {
    let c = config();
    let in_core: BTreeSet<String> = Bucket::ALL.iter().map(|b| b.id().to_string()).collect();
    assert_eq!(ids(&c["buckets"]), in_core);
}

#[test]
fn access_only_through_row_and_file_permissions() {
    let c = config();
    for t in c["tables"].as_array().unwrap() {
        assert_eq!(t["rowSecurity"], Value::Bool(true), "{}", t["$id"]);
        assert_eq!(
            t["$permissions"],
            serde_json::json!([]),
            "{}: no table permissions",
            t["$id"]
        );
    }
    for b in c["buckets"].as_array().unwrap() {
        assert_eq!(b["fileSecurity"], Value::Bool(true), "{}", b["$id"]);
        // On bucket level at most "signed-in users may upload".
        assert_eq!(
            b["$permissions"],
            serde_json::json!(["create(\"users\")"]),
            "{}",
            b["$id"]
        );
        assert_eq!(b["antivirus"], Value::Bool(true));
        assert_eq!(b["encryption"], Value::Bool(true));
        let extensions: Vec<&str> = b["allowedFileExtensions"]
            .as_array()
            .unwrap()
            .iter()
            .map(|x| x.as_str().unwrap())
            .collect();
        assert!(
            !extensions.is_empty(),
            "{}: allowed file extensions are missing",
            b["$id"]
        );
        // SVG and HTML can contain scripts.
        for dangerous in ["svg", "html", "htm", "js"] {
            assert!(
                !extensions.contains(&dangerous),
                "{}: {dangerous}",
                b["$id"]
            );
        }
    }
}

#[test]
fn config_always_points_to_the_test_project() {
    let c = config();
    let project = c["projectId"].as_str().unwrap();
    assert!(
        project.ends_with("-test"),
        "projectId {project} must end with -test"
    );
}
