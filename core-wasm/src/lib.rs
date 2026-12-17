// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! The Rust core as WebAssembly for the browser.
//!
//! Here the app gets the **same** business rules as the server (Function `changes`):
//! check changes in advance, ask for permissions to show or hide buttons, check colors
//! for contrast, build the tree for the display (Issue #119). So the user sees at once – even without internet – whether something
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
use rooted_core::display;
use rooted_core::permissions::{self, Action, Actor, DataSource, Decision, Role};
use rooted_core::tree::Position;
use serde_json::{json, Value};
use wasm_bindgen::prelude::wasm_bindgen;

/// Largest input per call (protects against huge data in the browser by mistake).
const MAX_INPUT_BYTES: usize = 2 * 1024 * 1024;
/// Largest data for the display functions: all tables of an organization, also with more
/// than 1,000 people (Issue #69). The server loads only the needed columns (`loaded_columns`,
/// issue #146), so unneeded fields do not count towards this limit.
const MAX_DATA_BYTES: usize = 16 * 1024 * 1024;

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

/// The data of an organization (JSON object with the tables as lists).
/// `Err` holds the finished error answer (`invalid_request` or `request_too_large`).
fn read_data(text: &str) -> Result<Value, String> {
    let too_large = || json!({ "error": RequestError::RequestTooLarge }).to_string();
    if text.len() > MAX_DATA_BYTES {
        return Err(too_large());
    }
    let data = serde_json::from_str::<Value>(text)
        .ok()
        .filter(Value::is_object)
        .ok_or_else(invalid)?;
    if display::exceeds_limits(&data) {
        return Err(too_large());
    }
    Ok(data)
}

/// Data minimization and consent (see `rooted_core::display::reduce_for_browser`). Answer:
/// the reduced data or `{"error":…}`.
#[wasm_bindgen]
pub fn reduce_for_browser(data_json: &str, only_with_consent: bool) -> String {
    match read_data(data_json) {
        Ok(data) => display::reduce_for_browser(&data, only_with_consent).to_string(),
        Err(answer) => answer,
    }
}

/// Builds the tree for the display. Answer: `{"roots":[…],"departments":[…],…}` or
/// `{"error":…}`.
#[wasm_bindgen]
pub fn build_tree(data_json: &str, language: &str, default_language: &str) -> String {
    match read_data(data_json) {
        Ok(data) => serde_json::to_string(&display::build_tree(&data, language, default_language))
            .unwrap_or_else(|_| invalid()),
        Err(answer) => answer,
    }
}

/// Active languages of an organization (row as JSON, also `null`). Answer:
/// `{"languages":["de","en"],"default_language":"de"}`.
#[wasm_bindgen]
pub fn active_languages(organization_json: &str) -> String {
    let organization = read::<Value>(organization_json).unwrap_or(Value::Null);
    json!(display::active_languages(&organization)).to_string()
}

/// Language of the page. Empty text = not given. Answer: the language code (not JSON).
#[wasm_bindgen]
pub fn choose_language(
    requested: &str,
    accept_language: &str,
    active_json: &str,
    default_language: &str,
    remembered: &str,
) -> String {
    let active: Vec<String> = read(active_json).unwrap_or_default();
    let given = |t: &str| Some(t).filter(|t| !t.is_empty()).map(str::to_string);
    display::choose_language(
        given(requested).as_deref(),
        given(accept_language).as_deref(),
        &active,
        default_language,
        given(remembered).as_deref(),
    )
}

/// The columns the server loads per table for the display (see
/// `rooted_core::display::loaded_columns`). Answer: `{"people":["$id",…],…}`.
#[wasm_bindgen]
pub fn loaded_columns() -> String {
    Value::Object(display::loaded_columns()).to_string()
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
    fn display_through_json() {
        let raw = r#"{"organization":{"$id":"e","languages":["de","en"]},
            "positions":[{"$id":"s","title_i18n":"{\"de\":\"Leitung\"}"}],
            "people":[{"$id":"p","first_name":"Max","last_name":"Beispiel","email":"x@y.example"}],
            "assignments":[{"$id":"b","position_id":"s","person_id":"p"}]}"#;
        let reduced = reduce_for_browser(raw, true);
        assert!(!reduced.contains("Beispiel") && !reduced.contains("x@y.example"));
        let tree = json(&build_tree(&reduced, "de", "de"));
        assert_eq!(tree["roots"][0]["title"], "Leitung");
        assert_eq!(tree["roots"][0]["people"][0]["first_name"], "");
        assert_eq!(tree["position_count"], 1);
        assert_eq!(tree["root_label"], "Jesus");
        for broken in ["not json", "[]", "5", "null"] {
            assert_eq!(
                json(&reduce_for_browser(broken, true))["error"]["code"],
                "invalid_request"
            );
            assert_eq!(
                json(&build_tree(broken, "de", "de"))["error"]["code"],
                "invalid_request"
            );
        }
        assert_eq!(
            json(&active_languages(
                r#"{"languages":["en"],"default_language":"en"}"#
            ))["languages"],
            json!(["en"])
        );
        assert_eq!(json(&active_languages("broken"))["default_language"], "de");
        assert_eq!(
            choose_language("", "en-US,en;q=0.9", r#"["de","en"]"#, "de", ""),
            "en"
        );
        assert_eq!(choose_language("fr", "", r#"["de","en"]"#, "de", ""), "de");
        assert_eq!(choose_language("en", "", "broken", "de", ""), "de");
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

    #[test]
    fn too_many_positions_are_refused_with_a_clear_code() {
        let positions: Vec<Value> = (0..=display::MAX_POSITIONS)
            .map(|i| json!({ "$id": format!("s{i}") }))
            .collect();
        let data = json!({ "positions": positions }).to_string();
        assert_eq!(
            json(&build_tree(&data, "de", "de"))["error"]["code"],
            "request_too_large"
        );
        assert_eq!(
            json(&reduce_for_browser(&data, true))["error"]["code"],
            "request_too_large"
        );
    }
}
