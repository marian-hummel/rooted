// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Pure logic of the Function `changes` – no network and no database, so it can be fully
//! tested with unit tests. `lib.rs` gets the data from Appwrite, calls these functions and
//! writes the result back.
//!
//! Steps of a request:
//! 1. [`read_request`] – check size, shape and IDs,
//! 2. rows from Appwrite → [`position_from_row`] → `rooted_core::change::apply_all`,
//! 3. [`plan_positions`] – which rows must be created, updated, deleted?
//! 4. [`log_row`] – one row in the table `change_log` per applied change,
//! 5. [`response`] – the result of each change, in the same order as the request.

use rooted_core::change::{check_title, Change, Rejection, RequestError};
use rooted_core::permissions::DataSource;
use rooted_core::tree::{is_valid_id, Position};
use serde::Deserialize;
use serde_json::{json, Map, Value};
use std::collections::{BTreeMap, HashMap, HashSet};

/// Largest allowed request in bytes (protection against oversized input).
pub const MAX_REQUEST_BYTES: usize = 256 * 1024;
/// At most this many changes per request. Reason: in the smallest plan, Appwrite allows
/// 100 operations per transaction; each change needs up to two (row + log), and one place
/// is kept for the organization row.
pub const MAX_CHANGES: usize = 40;
/// The Function does not load more positions than this (protection against overload).
pub const MAX_POSITIONS: usize = 5000;
/// Column sizes from `appwrite.config.json`.
const MAX_TITLE_BYTES: usize = 2000;
const MAX_DETAILS_BYTES: usize = 4000;
/// Longest allowed `actor` value in `change_log`.
const MAX_ACTOR_CHARS: usize = 128;

/// The request from the app. Unknown fields are rejected.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    /// ID of the organization = ID of its Appwrite team.
    pub organization_id: String,
    pub changes: Vec<Change>,
    /// Titles of new positions per language, for example `{"new1":{"de":"Hausmeister"}}`.
    /// Only for positions that are created in this request.
    #[serde(default)]
    pub titles: BTreeMap<String, BTreeMap<String, String>>,
}

/// Language codes such as `de`, `en`, `pt-br`.
fn is_language_code(s: &str) -> bool {
    (2..=10).contains(&s.len())
        && s.chars().all(|c| c.is_ascii_lowercase() || c == '-')
        && !s.starts_with('-')
}

/// Reads and checks the text of the request.
pub fn read_request(text: &str) -> Result<Request, RequestError> {
    if text.len() > MAX_REQUEST_BYTES {
        return Err(RequestError::RequestTooLarge);
    }
    let request: Request = serde_json::from_str(text).map_err(|_| RequestError::InvalidRequest)?;
    if !is_valid_id(&request.organization_id) {
        return Err(RequestError::InvalidRequest);
    }
    if request.changes.len() > MAX_CHANGES {
        return Err(RequestError::RequestTooLarge);
    }
    for (id, languages) in &request.titles {
        let json_length = serde_json::to_string(languages).map_or(usize::MAX, |s| s.len());
        // Same title rule as for "edit position" (from the core, #172), plus the column size.
        if !is_valid_id(id)
            || languages.keys().any(|k| !is_language_code(k))
            || check_title(languages).is_err()
            || json_length > MAX_TITLE_BYTES
        {
            return Err(RequestError::InvalidRequest);
        }
    }
    Ok(request)
}

/// Text of a column; empty or missing = `None`.
fn text(data: &HashMap<String, Value>, column: &str) -> Option<String> {
    data.get(column)
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

/// A row of the table `positions` as a position of the core.
pub fn position_from_row(id: &str, data: &HashMap<String, Value>) -> Position {
    let sort_order = data
        .get("sort_order")
        .and_then(Value::as_i64)
        .unwrap_or(0)
        .clamp(i32::MIN as i64, i32::MAX as i64) as i32;
    Position {
        id: id.to_string(),
        led_by: text(data, "led_by"),
        department: text(data, "department_id"),
        sort_order,
    }
}

/// Mode of the organization from its row. Unknown values count as "synced" – that is the
/// stricter mode (safe default).
pub fn data_source(data: &HashMap<String, Value>) -> DataSource {
    match data.get("data_source").and_then(Value::as_str) {
        None | Some("manual") => DataSource::Manual,
        Some(_) => DataSource::Synced,
    }
}

/// What must be written to the table `positions`.
#[derive(Debug, Clone, PartialEq)]
pub enum PositionWrite {
    /// New row with complete data.
    Create {
        id: String,
        data: Value,
    },
    /// Only the changed columns.
    Update {
        id: String,
        data: Value,
    },
    Delete {
        id: String,
    },
}

/// Compares the positions before and after the changes and plans the writes:
/// first delete, then create, then update (each in the order of `after`).
pub fn plan_positions(
    organization_id: &str,
    before: &[Position],
    after: &[Position],
    titles: &BTreeMap<String, BTreeMap<String, String>>,
) -> Vec<PositionWrite> {
    let old: HashMap<&str, &Position> = before.iter().map(|p| (p.id.as_str(), p)).collect();
    let new_ids: HashSet<&str> = after.iter().map(|p| p.id.as_str()).collect();
    let mut plan: Vec<PositionWrite> = before
        .iter()
        .filter(|p| !new_ids.contains(p.id.as_str()))
        .map(|p| PositionWrite::Delete { id: p.id.clone() })
        .collect();
    let mut updates = Vec::new();
    for p in after {
        match old.get(p.id.as_str()) {
            None => {
                let t = titles.get(&p.id).cloned().unwrap_or_default();
                plan.push(PositionWrite::Create {
                    id: p.id.clone(),
                    data: json!({
                        "organization_id": organization_id,
                        "title_i18n": serde_json::to_string(&t).unwrap_or_else(|_| "{}".into()),
                        "led_by": p.led_by,
                        "department_id": p.department,
                        "sort_order": p.sort_order,
                        "source": "manual",
                    }),
                });
            }
            Some(o) => {
                let mut d = Map::new();
                if o.led_by != p.led_by {
                    d.insert("led_by".into(), json!(p.led_by));
                }
                if o.department != p.department {
                    d.insert("department_id".into(), json!(p.department));
                }
                if o.sort_order != p.sort_order {
                    d.insert("sort_order".into(), json!(p.sort_order));
                }
                if !d.is_empty() {
                    updates.push(PositionWrite::Update {
                        id: p.id.clone(),
                        data: Value::Object(d),
                    });
                }
            }
        }
    }
    plan.extend(updates);
    plan
}

/// Writes for the content (title, tasks, symbols, marker) of the **applied** changes
/// `PositionContent`. Only for positions that still exist after all changes (if the position
/// was removed in the same request, the write is dropped). The texts per language replace the
/// whole field and are stored as JSON text (like `title_i18n`).
pub fn plan_content(
    after: &[Position],
    changes: &[Change],
    results: &[Result<(), Rejection>],
) -> Vec<PositionWrite> {
    let existing: HashSet<&str> = after.iter().map(|p| p.id.as_str()).collect();
    let as_text = |m: &BTreeMap<String, String>| {
        if m.is_empty() {
            Value::Null
        } else {
            json!(serde_json::to_string(m).unwrap_or_else(|_| "{}".into()))
        }
    };
    let mut plan = Vec::new();
    for (c, r) in changes.iter().zip(results) {
        let Change::PositionContent {
            id,
            title,
            tasks,
            symbols,
            marker,
        } = c
        else {
            continue;
        };
        if r.is_err() || !existing.contains(id.as_str()) {
            continue;
        }
        let mut d = Map::new();
        if let Some(t) = title {
            d.insert("title_i18n".into(), as_text(t));
        }
        if let Some(t) = tasks {
            d.insert("tasks_i18n".into(), as_text(t));
        }
        if let Some(s) = symbols {
            d.insert("symbols".into(), json!(s));
        }
        if let Some(m) = marker {
            d.insert(
                "marker_id".into(),
                if m.is_empty() { Value::Null } else { json!(m) },
            );
        }
        if !d.is_empty() {
            plan.push(PositionWrite::Update {
                id: id.clone(),
                data: Value::Object(d),
            });
        }
    }
    plan
}

/// An assignment (row of the table `assignments`), as much as we need for planning.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AssignmentRow {
    pub id: String,
    pub position_id: String,
    pub person_id: String,
}

/// An assignment from a database row.
pub fn assignment_from_row(id: &str, data: &HashMap<String, Value>) -> AssignmentRow {
    AssignmentRow {
        id: id.to_string(),
        position_id: text(data, "position_id").unwrap_or_default(),
        person_id: text(data, "person_id").unwrap_or_default(),
    }
}

/// What must be written to `people` or `assignments`.
#[derive(Debug, Clone, PartialEq)]
pub enum PeopleWrite {
    CreatePerson { id: String, data: Value },
    UpdatePerson { id: String, data: Value },
    DeletePerson { id: String },
    CreateAssignment { id: String, data: Value },
    DeleteAssignment { id: String },
}

/// Is there anything to do? Then the assignments must be loaded.
pub fn needs_assignments(
    before: &[Position],
    after: &[Position],
    changes: &[Change],
    results: &[Result<(), Rejection>],
) -> bool {
    let removed = before.len()
        > after
            .iter()
            .filter(|p| before.iter().any(|b| b.id == p.id))
            .count();
    removed
        || changes
            .iter()
            .zip(results)
            .any(|(c, r)| r.is_ok() && matches!(c, Change::PositionPerson { .. }))
}

/// Plans the changes to people and assignments:
/// * removed positions lose their assignment (and people without another assignment),
/// * `PositionPerson` sets or changes the person of a position; both names empty = empty position.
///
/// `new_id` makes the IDs of new people and assignments. In the Function it is Appwrite's
/// random `ID::unique()`: IDs are unique in the whole table (all organizations), so they must
/// not be guessable from the position ID – otherwise another organization could take them
/// first and block the assignment for good (#172).
pub fn plan_people(
    organization_id: &str,
    before: &[Position],
    after: &[Position],
    changes: &[Change],
    results: &[Result<(), Rejection>],
    assignments: &[AssignmentRow],
    new_id: &mut dyn FnMut() -> String,
) -> Vec<PeopleWrite> {
    let existing: HashSet<&str> = after.iter().map(|p| p.id.as_str()).collect();
    let mut current: Vec<AssignmentRow> = assignments.to_vec();
    let mut plan: Vec<PeopleWrite> = Vec::new();
    // People who lost their assignment; a list (not a set) keeps the order of the writes.
    let mut orphaned: Vec<String> = Vec::new();

    // Remove the assignments of a position and remember the people who become free.
    let clear = |position: &str,
                 current: &mut Vec<AssignmentRow>,
                 plan: &mut Vec<PeopleWrite>,
                 orphaned: &mut Vec<String>| {
        let (gone, stay): (Vec<_>, Vec<_>) =
            current.drain(..).partition(|a| a.position_id == position);
        *current = stay;
        for a in gone {
            plan.push(PeopleWrite::DeleteAssignment { id: a.id });
            if !orphaned.contains(&a.person_id) {
                orphaned.push(a.person_id);
            }
        }
    };

    for b in before {
        if !existing.contains(b.id.as_str()) {
            clear(&b.id, &mut current, &mut plan, &mut orphaned);
        }
    }
    for (c, r) in changes.iter().zip(results) {
        let Change::PositionPerson {
            id,
            first_name,
            last_name,
        } = c
        else {
            continue;
        };
        if r.is_err() || !existing.contains(id.as_str()) {
            continue;
        }
        let (first, last) = (first_name.trim().to_string(), last_name.trim().to_string());
        if first.is_empty() && last.is_empty() {
            clear(id, &mut current, &mut plan, &mut orphaned);
            continue;
        }
        let names = json!({ "first_name": first, "last_name": last });
        if let Some(a) = current.iter().find(|a| a.position_id == *id) {
            // Existing assignment: only change the name of the person.
            plan.push(PeopleWrite::UpdatePerson {
                id: a.person_id.clone(),
                data: names,
            });
        } else {
            let person_id = new_id();
            let assignment_id = new_id();
            plan.push(PeopleWrite::CreatePerson {
                id: person_id.clone(),
                data: json!({
                    "organization_id": organization_id,
                    "first_name": first,
                    "last_name": last,
                    "active": true,
                    "public_allowed": false,
                }),
            });
            plan.push(PeopleWrite::CreateAssignment {
                id: assignment_id.clone(),
                data: json!({
                    "organization_id": organization_id,
                    "position_id": id,
                    "person_id": person_id,
                    "percentage": 100,
                }),
            });
            current.push(AssignmentRow {
                id: assignment_id,
                position_id: id.clone(),
                person_id,
            });
        }
    }
    // Delete people without an assignment (only those we have just freed).
    for person_id in orphaned {
        if !current.iter().any(|a| a.person_id == person_id) {
            plan.push(PeopleWrite::DeletePerson { id: person_id });
        }
    }
    plan
}

/// ID of the object that a change is about.
fn object_id(c: &Change) -> &str {
    match c {
        Change::CreatePosition { position } => &position.id,
        Change::MovePosition { id, .. }
        | Change::AssignDepartment { id, .. }
        | Change::PositionContent { id, .. }
        | Change::PositionPerson { id, .. }
        | Change::RemovePosition { id } => id,
    }
}

/// Row for the table `change_log` (who changed what and when).
/// Only the user ID is stored, no name and no email.
/// Only applied changes are logged (`result`, target schema #11).
pub fn log_row(organization_id: &str, user_id: &str, change: &Change) -> Value {
    let value = serde_json::to_value(change).unwrap_or(Value::Null);
    let change_type = value["type"].as_str().unwrap_or("unknown").to_string();
    let mut details = serde_json::to_string(&value).unwrap_or_default();
    if details.len() > MAX_DETAILS_BYTES {
        // Shortened instead of rejected: the log must never stop a change.
        details = "{\"truncated\":true}".into();
    }
    let actor: String = format!("user:{user_id}")
        .chars()
        .take(MAX_ACTOR_CHARS)
        .collect();
    json!({
        "organization_id": organization_id,
        "type": change_type,
        "object_id": object_id(change),
        "actor": actor,
        "source": "manual",
        "result": "applied",
        "details": details,
    })
}

/// Is the team the one that was made together with the organization? Creating an organization
/// makes the team first and the organization row after it, so the original team is never newer
/// than the row. A newer team with the same ID was made again after a deletion; its members must
/// not get the old data (#170). Appwrite gives both times as UTC text of the same form
/// (`2026-12-15T14:27:51.922+00:00`), so comparing the text compares the times. Empty or
/// different forms count as "not original" (fail closed).
pub fn team_is_original(team_created_at: &str, organization_created_at: &str) -> bool {
    let same_form = |a: &str, b: &str| {
        a.len() == b.len() && a.len() >= 20 && a.ends_with("+00:00") && b.ends_with("+00:00")
    };
    same_form(team_created_at, organization_created_at)
        && team_created_at <= organization_created_at
}

/// Does an Appwrite 409 mean "this ID already exists" (and not "changed at the same time")?
/// IDs are unique in the whole table, so the row may belong to another organization. A retry
/// cannot help then (#172). Appwrite names the error type: `row_already_exists` (TablesDB) or
/// `document_already_exists` (older name).
pub fn is_id_taken(error_type: Option<&str>) -> bool {
    matches!(
        error_type,
        Some("row_already_exists" | "document_already_exists")
    )
}

/// Answer to the app: for each change `{"ok":true}` or `{"ok":false,"reason":{…}}`.
pub fn response(results: &[Result<(), Rejection>]) -> Value {
    let list: Vec<Value> = results
        .iter()
        .map(|r| match r {
            Ok(()) => json!({ "ok": true }),
            Err(reason) => json!({ "ok": false, "reason": reason }),
        })
        .collect();
    json!({ "results": list })
}

/// Answer when the whole request fails, with the matching HTTP status.
pub fn error_response(error: RequestError) -> (Value, u16) {
    let status = match error {
        RequestError::NotSignedIn => 401,
        RequestError::NotAMember => 403,
        RequestError::InvalidRequest => 400,
        RequestError::RequestTooLarge => 413,
        RequestError::UnknownOrganization => 404,
        RequestError::ServerError => 500,
    };
    (json!({ "error": error }), status)
}

#[cfg(test)]
mod tests {
    use super::*;
    use rooted_core::change::{apply_all, Context};
    use rooted_core::permissions::{Actor, Role};
    use rooted_core::tree::TreeError;

    fn row(pairs: &[(&str, Value)]) -> HashMap<String, Value> {
        pairs
            .iter()
            .map(|(k, v)| (k.to_string(), v.clone()))
            .collect()
    }

    #[test]
    fn request_is_read() {
        let r = read_request(
            r#"{"organization_id":"sample_school","changes":[
                {"type":"move_position","id":"a","new_leader":"b"}],
                "titles":{"new":{"de":"Hausmeister"}}}"#,
        )
        .unwrap();
        assert_eq!(r.organization_id, "sample_school");
        assert_eq!(r.changes.len(), 1);
    }

    #[test]
    fn broken_requests_are_rejected() {
        let cases = [
            "not json",
            r#"{"organization_id":"x","changes":[],"evil":1}"#,
            r#"{"organization_id":"a b","changes":[]}"#,
            r#"{"organization_id":"x","changes":[{"type":"delete_everything"}]}"#,
            r#"{"organization_id":"x","changes":[],"titles":{"new":{"DE!":"x"}}}"#,
            r#"{"organization_id":"x","changes":[],"titles":{"a/b":{"de":"x"}}}"#,
        ];
        for c in cases {
            assert_eq!(
                read_request(c).unwrap_err(),
                RequestError::InvalidRequest,
                "{c}"
            );
        }
    }

    #[test]
    fn too_large_requests_are_rejected() {
        let one = r#"{"type":"remove_position","id":"a"}"#;
        let many = vec![one; MAX_CHANGES + 1].join(",");
        let text = format!(r#"{{"organization_id":"x","changes":[{many}]}}"#);
        assert_eq!(
            read_request(&text).unwrap_err(),
            RequestError::RequestTooLarge
        );
        let huge = "x".repeat(MAX_REQUEST_BYTES + 1);
        assert_eq!(
            read_request(&huge).unwrap_err(),
            RequestError::RequestTooLarge
        );
        let long_title = "y".repeat(MAX_TITLE_BYTES);
        let text = format!(
            r#"{{"organization_id":"x","changes":[],"titles":{{"n":{{"de":"{long_title}"}}}}}}"#
        );
        assert_eq!(
            read_request(&text).unwrap_err(),
            RequestError::InvalidRequest
        );
    }

    #[test]
    fn rows_become_positions() {
        let p = position_from_row(
            "lk",
            &row(&[
                ("led_by", json!("sl")),
                ("department_id", json!("")),
                ("sort_order", json!(3)),
                ("title_i18n", json!("{}")),
            ]),
        );
        assert_eq!(p.led_by.as_deref(), Some("sl"));
        assert_eq!(p.department, None);
        assert_eq!(p.sort_order, 3);
        let empty = position_from_row("x", &row(&[("led_by", Value::Null)]));
        assert_eq!(empty.led_by, None);
    }

    #[test]
    fn unknown_data_source_is_strict() {
        assert_eq!(data_source(&row(&[])), DataSource::Manual);
        assert_eq!(
            data_source(&row(&[("data_source", json!("manual"))])),
            DataSource::Manual
        );
        assert_eq!(
            data_source(&row(&[("data_source", json!("something"))])),
            DataSource::Synced
        );
    }

    #[test]
    fn plan_only_writes_what_changes() {
        let before = vec![
            Position::new("gf", None),
            Position::new("sl", Some("gf")),
            Position::new("lk", Some("sl")),
            Position::new("hm", Some("gf")),
        ];
        let mut after = before.clone();
        let role = Role::admin();
        let context = Context {
            actor: Actor::User(&role),
            mode: DataSource::Manual,
        };
        let changes: Vec<Change> = serde_json::from_str(
            r#"[{"type":"remove_position","id":"hm"},
                {"type":"create_position","position":{"id":"new","led_by":"sl"}},
                {"type":"move_position","id":"lk","new_leader":"gf"}]"#,
        )
        .unwrap();
        let results = apply_all(&mut after, &changes, context);
        assert!(results.iter().all(Result::is_ok));

        let mut titles = BTreeMap::new();
        titles.insert(
            "new".to_string(),
            BTreeMap::from([("de".to_string(), "Hausmeister".to_string())]),
        );
        let plan = plan_positions("school", &before, &after, &titles);
        assert_eq!(plan.len(), 3, "{plan:?}");
        assert_eq!(plan[0], PositionWrite::Delete { id: "hm".into() });
        match &plan[1] {
            PositionWrite::Create { id, data } => {
                assert_eq!(id, "new");
                assert_eq!(data["organization_id"], "school");
                assert_eq!(data["title_i18n"], r#"{"de":"Hausmeister"}"#);
                assert_eq!(data["led_by"], "sl");
            }
            other => panic!("expected Create: {other:?}"),
        }
        assert_eq!(
            plan[2],
            PositionWrite::Update {
                id: "lk".into(),
                data: json!({"led_by": "gf"})
            }
        );
        // Without a change, nothing is written.
        assert!(plan_positions("school", &before, &before, &BTreeMap::new()).is_empty());
    }

    #[test]
    fn log_contains_no_names() {
        let c: Change = serde_json::from_str(r#"{"type":"remove_position","id":"hm"}"#).unwrap();
        let l = log_row("school", "user123", &c);
        assert_eq!(l["type"], "remove_position");
        assert_eq!(l["object_id"], "hm");
        assert_eq!(l["actor"], "user:user123");
        assert_eq!(l["source"], "manual");
        assert_eq!(l["result"], "applied");
        assert!(!l.to_string().contains('@'));
    }

    #[test]
    fn only_the_original_team_reaches_the_organization() {
        let organization = "2026-12-15T14:27:51.922+00:00";
        assert!(team_is_original(
            "2026-12-14T17:01:54.026+00:00",
            organization
        ));
        assert!(team_is_original(organization, organization));
        // Team made again after the organization: refused.
        assert!(!team_is_original(
            "2026-12-16T09:00:00.000+00:00",
            organization
        ));
        // Anything unexpected: refused (fail closed).
        assert!(!team_is_original("", organization));
        assert!(!team_is_original("2026-12-14T17:01:54+00:00", organization));
        assert!(!team_is_original(
            "2026-12-14T17:01:54.026+01:00",
            organization
        ));
    }

    #[test]
    fn id_clash_is_told_apart_from_a_change_at_the_same_time() {
        assert!(is_id_taken(Some("row_already_exists")));
        assert!(is_id_taken(Some("document_already_exists")));
        assert!(!is_id_taken(Some("transaction_conflict")));
        assert!(!is_id_taken(Some("row_update_conflict")));
        assert!(!is_id_taken(None));
    }

    #[test]
    fn titles_of_new_positions_follow_the_core_rule() {
        let request = |title: &str| {
            read_request(&format!(
                r#"{{"organization_id":"x","changes":[],"titles":{{"n":{{"de":"{title}"}}}}}}"#
            ))
        };
        assert!(request("Hausmeister").is_ok());
        assert!(request(&"x".repeat(120)).is_ok());
        assert_eq!(
            request(&"x".repeat(121)).unwrap_err(),
            RequestError::InvalidRequest
        );
        assert_eq!(
            request("two\\nlines").unwrap_err(),
            RequestError::InvalidRequest
        );
        assert_eq!(
            request("tab\\there").unwrap_err(),
            RequestError::InvalidRequest
        );
    }

    #[test]
    fn response_names_every_reason() {
        let r = response(&[
            Ok(()),
            Err(Rejection::Invalid(TreeError::Cycle("x".into()))),
        ]);
        assert_eq!(r["results"][0]["ok"], true);
        assert_eq!(r["results"][1]["reason"]["code"], "cycle");
        let (e, status) = error_response(RequestError::NotAMember);
        assert_eq!(status, 403);
        assert_eq!(e["error"]["code"], "not_a_member");
    }

    #[test]
    fn people_are_set_changed_and_cleaned_up() {
        let positions = vec![Position::new("a", None), Position::new("b", Some("a"))];
        let person = |id: &str, first: &str, last: &str| Change::PositionPerson {
            id: id.into(),
            first_name: first.into(),
            last_name: last.into(),
        };
        let ok = |n: usize| vec![Ok(()); n];
        let assignments = vec![AssignmentRow {
            id: "b1".into(),
            position_id: "b".into(),
            person_id: "p1".into(),
        }];
        // Predictable IDs in the test; the Function uses random ones.
        let mut n = 0;
        let mut ids = || {
            n += 1;
            format!("new{n}")
        };
        // New person at "a", change the names at "b".
        let changes = vec![person("a", " Mia ", "Muster"), person("b", "Neu", "Name")];
        let plan = plan_people(
            "e",
            &positions,
            &positions,
            &changes,
            &ok(2),
            &assignments,
            &mut ids,
        );
        assert_eq!(plan.len(), 3);
        assert!(matches!(&plan[0], PeopleWrite::CreatePerson { id, data }
            if id == "new1" && data["first_name"] == "Mia"));
        assert!(
            matches!(&plan[1], PeopleWrite::CreateAssignment { id, data }
            if id == "new2" && data["person_id"] == "new1")
        );
        assert!(matches!(&plan[2], PeopleWrite::UpdatePerson { id, .. } if id == "p1"));
        // Both names empty: the assignment and the orphaned person are deleted.
        let plan = plan_people(
            "e",
            &positions,
            &positions,
            &[person("b", "", " ")],
            &ok(1),
            &assignments,
            &mut ids,
        );
        assert_eq!(
            plan,
            vec![
                PeopleWrite::DeleteAssignment { id: "b1".into() },
                PeopleWrite::DeletePerson { id: "p1".into() }
            ]
        );
        // Position removed: the assignment and the person go with it.
        let after = vec![Position::new("a", None)];
        let plan = plan_people("e", &positions, &after, &[], &[], &assignments, &mut ids);
        assert_eq!(plan.len(), 2);
        // Rejected change or removed position: nothing.
        let rejected = vec![Err(Rejection::Invalid(TreeError::UnknownPosition(
            "a".into(),
        )))];
        assert!(plan_people(
            "e",
            &positions,
            &positions,
            &[person("a", "x", "y")],
            &rejected,
            &[],
            &mut ids
        )
        .is_empty());
        assert!(plan_people(
            "e",
            &positions,
            &after,
            &[person("b", "x", "y")],
            &ok(1),
            &[],
            &mut ids
        )
        .is_empty());
    }

    #[test]
    fn content_becomes_writes() {
        let after = vec![Position::new("a", None)];
        let changes = vec![
            Change::PositionContent {
                id: "a".into(),
                title: Some(BTreeMap::from([("de".into(), "Neu".into())])),
                tasks: Some(BTreeMap::new()),
                symbols: Some(vec!["s1".into()]),
                marker: Some(String::new()),
            },
            Change::PositionContent {
                id: "gone".into(),
                title: Some(BTreeMap::new()),
                tasks: None,
                symbols: None,
                marker: None,
            },
            Change::PositionContent {
                id: "a".into(),
                title: None,
                tasks: None,
                symbols: None,
                marker: Some("m".into()),
            },
        ];
        let results = vec![Ok(()), Ok(()), Err(Rejection::Invalid(TreeError::EmptyId))];
        let plan = plan_content(&after, &changes, &results);
        assert_eq!(plan.len(), 1, "unknown and rejected ones are dropped");
        match &plan[0] {
            PositionWrite::Update { id, data } => {
                assert_eq!(id, "a");
                assert_eq!(data["title_i18n"], r#"{"de":"Neu"}"#);
                assert!(data["tasks_i18n"].is_null());
                assert_eq!(data["symbols"], json!(["s1"]));
                assert!(data["marker_id"].is_null());
            }
            other => panic!("unexpected: {other:?}"),
        }
    }
}
