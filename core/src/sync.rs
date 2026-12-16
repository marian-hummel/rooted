// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Offline sync: always merge the changes of several devices in the same way.
//!
//! Every device writes its changes into a "queue". Every change carries a
//! [`Timestamp`] from a **hybrid logical clock** ([`Clock`]): wall clock time in
//! milliseconds plus a counter plus the device ID. Such timestamps are fully
//! ordered, even if device clocks are a bit wrong, and they reflect "who has seen
//! what" (an answer is always later than what it answers).
//!
//! [`merge`] sorts all changes by timestamp and applies them through the one
//! write path [`crate::change::apply`] (permissions + tree rules). So:
//! **The same changes always give the same tree – no matter in which order the
//! devices send their queues.**
//!
//! Conflict rules (implementation plan 4.2):
//!
//! | Case | Result |
//! |---|---|
//! | different fields of the same position | both taken over |
//! | the same field (leader or department) | the later one wins, the earlier one: `outdated` |
//! | position deleted, still edited elsewhere | delete wins, the edit: `deleted` |
//! | moving would create a cycle | `rejected` with code `cycle` |
//! | synced mode, structure change | `rejected` with code `locked_by_sync` |
//! | timestamp far in the future | `time_in_future` (otherwise a device with a wrong clock could always win) |

use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};

use crate::change::{apply, Change, Context, Rejection};
use crate::tree::{Position, TreeError};

/// How far a timestamp may be ahead of the server clock (5 minutes).
pub const MAX_AHEAD_MS: u64 = 5 * 60 * 1000;

/// Timestamp of the hybrid logical clock. The order of the fields sets the
/// ordering: first time, then counter, then device (makes changes at the same
/// moment unique).
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Timestamp {
    pub millis: u64,
    pub counter: u32,
    pub device: String,
}

/// The hybrid logical clock of a device.
#[derive(Debug, Clone)]
pub struct Clock {
    device: String,
    millis: u64,
    counter: u32,
}

impl Clock {
    /// A new clock for the device with this ID.
    pub fn new(device: &str) -> Self {
        Clock {
            device: device.to_string(),
            millis: 0,
            counter: 0,
        }
    }

    /// Timestamp for a new change made on this device. `wall_ms` is the device time.
    /// If the wall clock goes back, the counter goes on – timestamps always rise.
    pub fn now(&mut self, wall_ms: u64) -> Timestamp {
        if wall_ms > self.millis {
            self.millis = wall_ms;
            self.counter = 0;
        } else {
            self.counter = self.counter.saturating_add(1);
        }
        self.timestamp()
    }

    /// A change from another device was received: this clock jumps at least behind
    /// it, so that later changes of this device are also sorted in later.
    pub fn receive(&mut self, other: &Timestamp, wall_ms: u64) {
        let new = wall_ms.max(self.millis).max(other.millis);
        self.counter = match (new == self.millis, new == other.millis) {
            (true, true) => self.counter.max(other.counter).saturating_add(1),
            (true, false) => self.counter.saturating_add(1),
            (false, true) => other.counter.saturating_add(1),
            (false, false) => 0,
        };
        self.millis = new;
    }

    fn timestamp(&self) -> Timestamp {
        Timestamp {
            millis: self.millis,
            counter: self.counter,
            device: self.device.clone(),
        }
    }
}

/// One change from the queue of a device.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Entry {
    pub time: Timestamp,
    pub change: Change,
}

/// An entry with the context (who, which mode) in which it is checked.
#[derive(Debug, Clone)]
pub struct Operation<'a> {
    pub entry: Entry,
    pub context: Context<'a>,
}

/// Why an entry was not taken over (for good). In JSON this is a code.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "code", content = "value", rename_all = "snake_case")]
pub enum Conflict {
    /// A later change of the same field won (its timestamp).
    Outdated(Timestamp),
    /// The position was deleted; delete wins.
    Deleted,
    /// The timestamp is too far in the future (wrong device clock or tampering).
    TimeInFuture,
    /// Permissions or tree rules forbid the change.
    Rejected(Rejection),
}

/// Result of a sync: the new tree and, for each entry (sorted by time, without
/// entries sent twice), the result. `Ok(())` = taken over.
#[derive(Debug, Clone, PartialEq)]
pub struct Sync {
    pub positions: Vec<Position>,
    pub results: Vec<(Timestamp, Result<(), Conflict>)>,
}

/// Which field of a position a change writes (for "the same field").
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
enum Field {
    Leader,
    Department,
    /// Title, tasks, symbols and marker together (the later edit wins).
    Content,
    /// The person of a position (the later edit wins).
    Person,
}

fn target(c: &Change) -> (&str, Option<Field>) {
    match c {
        Change::CreatePosition { position } => (&position.id, None),
        Change::MovePosition { id, .. } => (id, Some(Field::Leader)),
        Change::AssignDepartment { id, .. } => (id, Some(Field::Department)),
        Change::RemovePosition { id } => (id, None),
        Change::PositionContent { id, .. } => (id, Some(Field::Content)),
        Change::PositionPerson { id, .. } => (id, Some(Field::Person)),
    }
}

/// Merges all entries into the base tree. `server_ms` is the time of the server.
pub fn merge(base: &[Position], operations: &[Operation<'_>], server_ms: u64) -> Sync {
    // 1. Sort by timestamp. Only **exactly equal** operations (same timestamp,
    //    same content, same context) count as sent twice and count once.
    //    Different changes with the same timestamp (for example two browser tabs
    //    with the same device ID) both stay; their order comes from content and
    //    context – so nothing depends on the order in which they arrived.
    let mut sorted: Vec<(&Operation, String, String)> = operations
        .iter()
        .map(|o| (o, json(&o.entry.change), format!("{:?}", o.context)))
        .collect();
    sorted.sort_by(|(a, a_content, a_context), (b, b_content, b_context)| {
        (&a.entry.time, a_content, a_context).cmp(&(&b.entry.time, b_content, b_context))
    });
    sorted.dedup_by(|b, a| a.0.entry.time == b.0.entry.time && a.1 == b.1 && a.2 == b.2);

    let mut positions = base.to_vec();
    let mut results: Vec<(Timestamp, Result<(), Conflict>)> = Vec::with_capacity(sorted.len());
    let mut deleted: HashSet<String> = HashSet::new();
    // Last write taken over per (position, field): index in `results`.
    let mut last: HashMap<(String, Field), usize> = HashMap::new();
    // Edits taken over per position (for "delete wins" after the fact).
    let mut edits: HashMap<String, Vec<usize>> = HashMap::new();

    for (o, _, _) in sorted {
        let time = o.entry.time.clone();
        let change = &o.entry.change;
        if time.millis > server_ms.saturating_add(MAX_AHEAD_MS) {
            results.push((time, Err(Conflict::TimeInFuture)));
            continue;
        }
        let (id, field) = target(change);
        let result = match apply(&mut positions, change, o.context) {
            Ok(()) => Ok(()),
            // The position is missing because it was deleted: delete wins.
            Err(Rejection::Invalid(TreeError::UnknownPosition(x))) if deleted.contains(&x) => {
                Err(Conflict::Deleted)
            }
            Err(r) => Err(Conflict::Rejected(r)),
        };
        let index = results.len();
        if result.is_ok() {
            match (change, field) {
                (Change::RemovePosition { .. }, _) => {
                    deleted.insert(id.to_string());
                    // Earlier edits of this position no longer count once it is deleted.
                    for &i in edits.get(id).into_iter().flatten() {
                        results[i].1 = Err(Conflict::Deleted);
                    }
                }
                (_, Some(field)) => {
                    if let Some(before) = last.insert((id.to_string(), field), index) {
                        results[before].1 = Err(Conflict::Outdated(time.clone()));
                    }
                    edits.entry(id.to_string()).or_default().push(index);
                }
                _ => {}
            }
        }
        results.push((time, result));
    }
    Sync { positions, results }
}

fn json(c: &Change) -> String {
    serde_json::to_string(c).unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::permissions::{Actor, DataSource, Role};

    fn t(millis: u64, device: &str) -> Timestamp {
        Timestamp {
            millis,
            counter: 0,
            device: device.into(),
        }
    }

    fn base() -> Vec<Position> {
        let mut kl = Position::new("kl", Some("sl"));
        kl.department = Some("kita".into());
        vec![
            Position::new("sl", None),
            kl,
            Position::new("er", Some("kl")),
            Position::new("gl", Some("sl")),
        ]
    }

    fn operation<'a>(
        time: Timestamp,
        change: Change,
        role: &'a Role,
        mode: DataSource,
    ) -> Operation<'a> {
        Operation {
            entry: Entry { time, change },
            context: Context {
                actor: Actor::User(role),
                mode,
            },
        }
    }

    fn move_to(id: &str, to: &str) -> Change {
        Change::MovePosition {
            id: id.into(),
            new_leader: Some(to.into()),
        }
    }

    #[test]
    fn clock_always_rises_even_if_wall_clock_goes_back() {
        let mut clock = Clock::new("a");
        let t1 = clock.now(1000);
        let t2 = clock.now(900); // the clock was set back
        let t3 = clock.now(1000);
        assert!(t1 < t2 && t2 < t3);
        assert_eq!((t2.millis, t2.counter), (1000, 1));
    }

    #[test]
    fn clock_jumps_behind_received_timestamps() {
        let mut a = Clock::new("a");
        let mut b = Clock::new("b");
        let from_b = b.now(5000); // b is ahead
        a.receive(&from_b, 1000);
        let answer = a.now(1000);
        assert!(
            answer > from_b,
            "the answer must be sorted in after what was seen"
        );
    }

    #[test]
    fn different_fields_both_stay() {
        let r = Role::admin();
        let ops = [
            operation(t(1, "a"), move_to("er", "sl"), &r, DataSource::Manual),
            operation(
                t(2, "b"),
                Change::AssignDepartment {
                    id: "er".into(),
                    department: Some("kita".into()),
                },
                &r,
                DataSource::Manual,
            ),
        ];
        let s = merge(&base(), &ops, 10);
        assert!(s.results.iter().all(|(_, r)| r.is_ok()), "{:?}", s.results);
        let er = s.positions.iter().find(|p| p.id == "er").unwrap();
        assert_eq!(
            (er.led_by.as_deref(), er.department.as_deref()),
            (Some("sl"), Some("kita"))
        );
    }

    #[test]
    fn same_field_later_one_wins() {
        let r = Role::admin();
        let ops = [
            operation(t(2, "b"), move_to("er", "gl"), &r, DataSource::Manual),
            operation(t(1, "a"), move_to("er", "sl"), &r, DataSource::Manual),
        ];
        let s = merge(&base(), &ops, 10);
        assert_eq!(
            s.results[0],
            (t(1, "a"), Err(Conflict::Outdated(t(2, "b"))))
        );
        assert_eq!(s.results[1], (t(2, "b"), Ok(())));
        assert_eq!(
            s.positions
                .iter()
                .find(|p| p.id == "er")
                .unwrap()
                .led_by
                .as_deref(),
            Some("gl")
        );
    }

    #[test]
    fn delete_wins_before_and_after() {
        let r = Role::admin();
        let ops = [
            operation(t(1, "a"), move_to("er", "gl"), &r, DataSource::Manual),
            operation(
                t(2, "b"),
                Change::RemovePosition { id: "er".into() },
                &r,
                DataSource::Manual,
            ),
            operation(
                t(3, "a"),
                Change::AssignDepartment {
                    id: "er".into(),
                    department: None,
                },
                &r,
                DataSource::Manual,
            ),
        ];
        let s = merge(&base(), &ops, 10);
        assert_eq!(s.results[0].1, Err(Conflict::Deleted));
        assert_eq!(s.results[1].1, Ok(()));
        assert_eq!(s.results[2].1, Err(Conflict::Deleted));
        assert!(s.positions.iter().all(|p| p.id != "er"));
    }

    #[test]
    fn cycle_and_synced_mode_are_rejected() {
        let r = Role::admin();
        let ops = [
            operation(t(1, "a"), move_to("sl", "er"), &r, DataSource::Manual),
            operation(t(2, "a"), move_to("gl", "kl"), &r, DataSource::Synced),
        ];
        let s = merge(&base(), &ops, 10);
        let json = serde_json::to_value(
            s.results
                .iter()
                .map(|(_, r)| r.clone().err())
                .collect::<Vec<_>>(),
        )
        .unwrap();
        assert_eq!(json[0]["code"], "rejected");
        assert_eq!(json[0]["value"]["code"], "cycle");
        assert_eq!(json[1]["value"]["code"], "locked_by_sync");
        assert_eq!(s.positions, base());
    }

    #[test]
    fn timestamp_from_the_future_does_not_win() {
        let r = Role::admin();
        let ops = [
            operation(
                t(MAX_AHEAD_MS + 11, "hostile"),
                move_to("er", "gl"),
                &r,
                DataSource::Manual,
            ),
            operation(t(5, "a"), move_to("er", "sl"), &r, DataSource::Manual),
        ];
        let s = merge(&base(), &ops, 10);
        assert_eq!(s.results[1].1, Err(Conflict::TimeInFuture));
        assert_eq!(
            s.positions
                .iter()
                .find(|p| p.id == "er")
                .unwrap()
                .led_by
                .as_deref(),
            Some("sl")
        );
    }

    #[test]
    fn sent_twice_counts_once() {
        let r = Role::admin();
        let new = Change::CreatePosition {
            position: Position::new("new", Some("sl")),
        };
        let ops = [
            operation(t(1, "a"), new.clone(), &r, DataSource::Manual),
            operation(t(1, "a"), new, &r, DataSource::Manual),
        ];
        let s = merge(&base(), &ops, 10);
        assert_eq!(s.results, vec![(t(1, "a"), Ok(()))]);
    }

    #[test]
    fn same_time_different_changes_both_stay() {
        // Note from the code review: two tabs with the same device ID.
        let r = Role::admin();
        let a = Change::CreatePosition {
            position: Position::new("tab1", Some("sl")),
        };
        let b = Change::CreatePosition {
            position: Position::new("tab2", Some("sl")),
        };
        for ops in [
            [
                operation(t(1, "a"), a.clone(), &r, DataSource::Manual),
                operation(t(1, "a"), b.clone(), &r, DataSource::Manual),
            ],
            [
                operation(t(1, "a"), b.clone(), &r, DataSource::Manual),
                operation(t(1, "a"), a.clone(), &r, DataSource::Manual),
            ],
        ] {
            let s = merge(&base(), &ops, 10);
            assert_eq!(s.results.len(), 2);
            assert!(
                s.positions.iter().any(|p| p.id == "tab1")
                    && s.positions.iter().any(|p| p.id == "tab2")
            );
        }
    }

    #[test]
    fn same_operation_with_other_context_does_not_depend_on_order() {
        let admin = Role::admin();
        let reader = Role::read();
        let x = move_to("er", "gl");
        let ops1 = [
            operation(t(1, "a"), x.clone(), &admin, DataSource::Manual),
            operation(t(1, "a"), x.clone(), &reader, DataSource::Manual),
        ];
        let ops2 = [ops1[1].clone(), ops1[0].clone()];
        assert_eq!(merge(&base(), &ops1, 10), merge(&base(), &ops2, 10));
    }

    #[test]
    fn entry_as_json() {
        let e: Entry = serde_json::from_str(
            r#"{"time":{"millis":1,"counter":0,"device":"tablet"},"change":{"type":"remove_position","id":"er"}}"#,
        )
        .unwrap();
        assert_eq!(e.time, t(1, "tablet"));
        assert!(serde_json::from_str::<Entry>(r#"{"time":{"millis":1,"counter":0,"device":"x","winner":true},"change":{"type":"remove_position","id":"er"}}"#).is_err());
    }
}
