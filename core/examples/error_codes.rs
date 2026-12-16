// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Prints all codes of the core as JSON (for the translations in the app):
//   cargo run -q -p rooted-core --example error_codes > app/src/lib/error-codes.json

fn main() {
    let json = serde_json::to_string_pretty(&rooted_core::codes::all()).expect("JSON");
    println!("{json}");
}
