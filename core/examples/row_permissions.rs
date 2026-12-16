// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Prints the row permissions per table as JSON – with the placeholder
// `TEAM__PLACEHOLDER` for the team ID. The test data script puts in the real ID;
// so there is no second permission list in TypeScript that could differ:
//   cargo run -q -p rooted-core --example row_permissions > scripts/row-permissions.json

use std::collections::BTreeMap;

use rooted_core::access::{row_permissions, Table};

/// Placeholder for the team ID (itself a valid ID).
const PLACEHOLDER: &str = "TEAM__PLACEHOLDER";

fn main() {
    let map: BTreeMap<&str, Vec<String>> = Table::ALL
        .iter()
        .map(|t| {
            (
                t.id(),
                row_permissions(*t, PLACEHOLDER).expect("placeholder is valid"),
            )
        })
        .collect();
    println!("{}", serde_json::to_string_pretty(&map).expect("JSON"));
}
