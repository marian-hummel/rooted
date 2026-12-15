// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! The Rust core as WebAssembly for the browser.
//!
//! Here the app gets the **same** business rules as the server (Function `changes`):
//! check changes in advance, ask for permissions to show or hide buttons, check colors
//! for contrast. So the user sees at once – even without internet – whether something
//! is allowed; the server still makes the binding decision.
//!
//! The interface is simple on purpose: input and output are JSON texts. That needs no
//! extra library and is easy to use in JavaScript (`JSON.parse`). Broken input gives
//! `{"error":{"code":"invalid_request"}}` instead of a crash.
//!
//! The real work is done by the ordinary Rust functions below (with tests);
//! `#[wasm_bindgen]` only makes them visible to JavaScript.

use rooted_core::appearance::{self, Colors};
use rooted_core::change::{self, Change, Context, RequestError};
use rooted_core::permissions::{self, Action, Actor, DataSource, Decision, Role};
use rooted_core::tree::Position;
use serde_json::{json, Value};
use wasm_bindgen::prelude::wasm_bindgen;

/// Largest input per call (protects against huge data in the browser by mistake).
const MAX_INPUT_BYTES: usize = 2 * 1024 * 1024;

fn invalid() -> String {
    json!({ "error": RequestError::InvalidRequest }).to_string()
}

fn read<T: serde::de::DeserializeOwned>(text: &str) -> Option<T> {
    if text.len() > MAX_INPUT_BYTES {
        return None;
    }
    serde_json::from_str(text).ok()
}

/// Role from the Appwrite team roles of the signed-in user (JSON list of texts).
fn role(team_roles_json: &str) -> Option<Role> {
    let names: Vec<String> = read(team_roles_json)?;
    Some(Role::from_team_roles(&names))
}

fn mode(data_source: &str) -> Option<DataSource> {
    read(&format!("\"{}\"", data_source.escape_default()))
}

/// Applies changes to a copy of the positions. Answer:
/// `{"positions":[…],"results":[{"ok":true},{"ok":false,"reason":{…}}]}`.
#[wasm_bindgen]
pub fn apply(
    positions_json: &str,
    changes_json: &str,
    team_roles_json: &str,
    data_source: &str,
) -> String {
    let (Some(mut positions), Some(changes), Some(role), Some(mode)) = (
        read::<Vec<Position>>(positions_json),
        read::<Vec<Change>>(changes_json),
        role(team_roles_json),
        mode(data_source),
    ) else {
        return invalid();
    };
    let context = Context {
        actor: Actor::User(&role),
        mode,
    };
    let results: Vec<Value> = change::apply_all(&mut positions, &changes, context)
        .into_iter()
        .map(|r| match r {
            Ok(()) => json!({ "ok": true }),
            Err(reason) => json!({ "ok": false, "reason": reason }),
        })
        .collect();
    json!({ "positions": positions, "results": results }).to_string()
}

/// May the user do this action (for example `"create_position"`)? Used to show or
/// hide buttons. Empty `department` = no particular department. Answer:
/// `{"allowed":true}` or `{"allowed":false,"reason":{…}}`.
#[wasm_bindgen]
pub fn can(team_roles_json: &str, action: &str, data_source: &str, department: &str) -> String {
    let action: Option<Action> = read(&format!("\"{}\"", action.escape_default()));
    let (Some(role), Some(action), Some(mode)) = (role(team_roles_json), action, mode(data_source))
    else {
        return invalid();
    };
    let department = Some(department).filter(|d| !d.is_empty());
    match permissions::check(Actor::User(&role), action, mode, department) {
        Decision::Allowed => json!({ "allowed": true }).to_string(),
        Decision::Denied(reason) => json!({ "allowed": false, "reason": reason }).to_string(),
    }
}

/// Checks the colors of an appearance (WCAG AA). Answer: list of findings,
/// empty = everything is easy to read.
#[wasm_bindgen]
pub fn check_colors(text: &str, background: &str, accent: &str) -> String {
    let findings = appearance::check_colors(&Colors {
        text,
        background,
        accent,
    });
    serde_json::to_string(&findings).unwrap_or_else(|_| "[]".into())
}

/// Version of this module (to check in the app).
#[wasm_bindgen]
pub fn version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn json(text: &str) -> Value {
        serde_json::from_str(text).unwrap()
    }

    const POSITIONS: &str = r#"[{"id":"gf"},{"id":"sl","led_by":"gf"},{"id":"lk","led_by":"sl"}]"#;

    #[test]
    fn change_is_applied_and_cycle_rejected() {
        let a = json(&apply(
            POSITIONS,
            r#"[{"type":"move_position","id":"lk","new_leader":"gf"},
                {"type":"move_position","id":"gf","new_leader":"sl"}]"#,
            r#"["owner"]"#,
            "manual",
        ));
        assert_eq!(a["results"][0]["ok"], true);
        assert_eq!(a["results"][1]["reason"]["code"], "cycle");
        let lk = a["positions"]
            .as_array()
            .unwrap()
            .iter()
            .find(|p| p["id"] == "lk")
            .unwrap();
        assert_eq!(lk["led_by"], "gf");
    }

    #[test]
    fn rejected_without_permission() {
        let a = json(&apply(
            POSITIONS,
            r#"[{"type":"remove_position","id":"lk"}]"#,
            "[]",
            "manual",
        ));
        assert_eq!(a["results"][0]["reason"]["code"], "permission_missing");
        assert_eq!(a["positions"].as_array().unwrap().len(), 3);
    }

    #[test]
    fn broken_input_does_not_crash() {
        for (p, c, r, m) in [
            ("not json", "[]", "[]", "manual"),
            (POSITIONS, r#"[{"type":"hostile"}]"#, "[]", "manual"),
            (POSITIONS, "[]", "{}", "manual"),
            (POSITIONS, "[]", "[]", "anything"),
            (POSITIONS, "[]", "[]", "\"manual"),
        ] {
            assert_eq!(json(&apply(p, c, r, m))["error"]["code"], "invalid_request");
        }
        assert_eq!(
            json(&can("[]", "fly", "manual", ""))["error"]["code"],
            "invalid_request"
        );
    }

    #[test]
    fn permissions_for_buttons() {
        assert_eq!(
            json(&can(
                r#"["edit_structure"]"#,
                "create_position",
                "manual",
                ""
            ))["allowed"],
            true
        );
        let no = json(&can(
            r#"["edit_structure"]"#,
            "create_position",
            "synced",
            "",
        ));
        assert_eq!(no["allowed"], false);
        assert_eq!(no["reason"]["code"], "locked_by_sync");
        let dept = json(&can(
            r#"["edit_structure","dept_kita"]"#,
            "create_position",
            "manual",
            "realschule",
        ));
        assert_eq!(dept["reason"]["code"], "department_not_allowed");
    }

    #[test]
    fn colors_are_checked() {
        assert_eq!(check_colors("#1f2937", "#ffffff", "#2563eb"), "[]");
        let f = json(&check_colors("#eeeeee", "#ffffff", "#2563eb"));
        assert_eq!(f[0]["code"], "contrast_too_low");
        assert_eq!(
            json(&check_colors("red", "#ffffff", "#2563eb"))[0]["code"],
            "invalid_color"
        );
    }
}
