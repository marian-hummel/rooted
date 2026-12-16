// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Public share links: what may a link show?
//!
//! Privacy principle (implementation plan, "Public sharing"): through a link, **only** data
//! that was shared on purpose leaves the server – nothing is "just hidden".
//! That is why [`public_view`] builds a **new**, small data structure instead of
//! deleting things from the full one. What does not go in here (email, person IDs,
//! external IDs …) cannot slip through by mistake either.
//!
//! Rules:
//! * Blocked (revoked) or expired links return nothing.
//! * **Consent per person:** name and photo only if `public_allowed` is set.
//! * Inactive people do not appear at all; their positions count as empty.
//! * Department choice: if a choice is set, only positions of these departments appear.
//! * Hidden positions are skipped: their visible subordinates hang on the next
//!   visible leader above (or directly under the root).
//! * Texts in several languages contain only the shared languages.
//!
//! A Function for shares (issue #14) loads the data, calls only this function and
//! sends the result out unchanged.

use std::collections::{BTreeMap, HashMap, HashSet};

use serde::{Deserialize, Serialize};

/// How names are shown.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum NameDisplay {
    Full,
    FirstNameOnly,
    Hidden,
}

/// Which fields a link shows. Default (for example missing values in the JSON):
/// as little as possible.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Fields {
    pub names: NameDisplay,
    /// Show the titles of the positions.
    #[serde(default)]
    pub position_titles: bool,
    #[serde(default)]
    pub photos: bool,
    #[serde(default)]
    pub department_names: bool,
    #[serde(default)]
    pub empty_positions: bool,
}

/// A share link, as described in the table `shares`.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct Share {
    /// `None` = all departments, and also positions without a department.
    #[serde(default)]
    pub departments: Option<Vec<String>>,
    pub fields: Fields,
    /// `None` = all languages of the organization.
    #[serde(default)]
    pub languages: Option<Vec<String>>,
    /// Expiry as Unix time in seconds (the Function converts the date).
    #[serde(default)]
    pub expires_at_unix: Option<i64>,
    #[serde(default)]
    pub revoked: bool,
}

/// Input data (from the tables of the organization). Texts in several languages are
/// JSON text as stored in Appwrite, for example `{"de":"Schulleitung","en":"Head of School"}`.
#[derive(Debug, Clone, Default, Deserialize)]
pub struct Data {
    pub positions: Vec<PositionData>,
    pub people: Vec<PersonData>,
    pub assignments: Vec<AssignmentData>,
    pub departments: Vec<DepartmentData>,
}

/// A row of the table `positions` (only the columns needed here).
#[derive(Debug, Clone, Deserialize)]
pub struct PositionData {
    pub id: String,
    #[serde(default)]
    pub led_by: Option<String>,
    #[serde(default)]
    pub department_id: Option<String>,
    #[serde(default)]
    pub title_i18n: String,
    #[serde(default)]
    pub sort_order: i64,
}

/// A row of the table `people` (only the columns needed here).
#[derive(Debug, Clone, Deserialize)]
pub struct PersonData {
    pub id: String,
    pub first_name: String,
    pub last_name: String,
    #[serde(default)]
    pub photo_file: Option<String>,
    /// If the value is missing, the person counts as active.
    #[serde(default = "yes")]
    pub active: bool,
    /// Consent to be shown in public. If it is missing, consent is **not** given.
    #[serde(default)]
    pub public_allowed: bool,
}

fn yes() -> bool {
    true
}

/// A row of the table `assignments` (person ↔ position).
#[derive(Debug, Clone, Deserialize)]
pub struct AssignmentData {
    pub position_id: String,
    pub person_id: String,
}

/// A row of the table `departments` (only the columns needed here).
#[derive(Debug, Clone, Deserialize)]
pub struct DepartmentData {
    pub id: String,
    #[serde(default)]
    pub name_i18n: String,
    #[serde(default)]
    pub color: Option<String>,
}

/// What the link delivers.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct View {
    pub departments: Vec<PublicDepartment>,
    pub positions: Vec<PublicPosition>,
}

/// A department as the link shows it.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct PublicDepartment {
    pub id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<BTreeMap<String, String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
}

/// A position as the link shows it.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct PublicPosition {
    pub id: String,
    pub led_by: Option<String>,
    pub department_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<BTreeMap<String, String>>,
    /// One card per assignment; empty without consent (only a silhouette).
    pub people: Vec<PublicPerson>,
}

/// A person as the link shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct PublicPerson {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub photo_file: Option<String>,
}

/// Why a link delivers nothing.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(tag = "code", rename_all = "snake_case")]
pub enum Blocked {
    Revoked,
    Expired,
}

/// Builds the public view of a link. The caller passes `now_unix`
/// (the core never reads a clock – so it stays equally testable everywhere).
pub fn public_view(share: &Share, data: &Data, now_unix: i64) -> Result<View, Blocked> {
    if share.revoked {
        return Err(Blocked::Revoked);
    }
    if share
        .expires_at_unix
        .is_some_and(|expiry| now_unix >= expiry)
    {
        return Err(Blocked::Expired);
    }
    let fields = share.fields;
    let languages = share.languages.as_deref();
    let is_allowed_department = |department: Option<&str>| match &share.departments {
        None => true,
        Some(choice) => department.is_some_and(|d| choice.iter().any(|x| x == d)),
    };

    // People of the positions (only active ones).
    let people: HashMap<&str, &PersonData> = data
        .people
        .iter()
        .filter(|p| p.active)
        .map(|p| (p.id.as_str(), p))
        .collect();
    let mut filled: HashMap<&str, Vec<&PersonData>> = HashMap::new();
    for a in &data.assignments {
        if let Some(p) = people.get(a.person_id.as_str()) {
            filled.entry(a.position_id.as_str()).or_default().push(p);
        }
    }

    // Which positions are visible.
    let visible: HashSet<&str> = data
        .positions
        .iter()
        .filter(|p| is_allowed_department(p.department_id.as_deref()))
        .filter(|p| fields.empty_positions || filled.contains_key(p.id.as_str()))
        .map(|p| p.id.as_str())
        .collect();
    let leader_of: HashMap<&str, Option<&str>> = data
        .positions
        .iter()
        .map(|p| (p.id.as_str(), p.led_by.as_deref()))
        .collect();
    // Next visible leader above. The step limit also protects against an endless
    // loop when broken data contains a cycle.
    let next_visible_leader = |own_id: &str, start: Option<&str>| {
        let mut current = start;
        for _ in 0..=data.positions.len() {
            match current {
                // Cycle in broken data: never name the position itself as its leader.
                Some(id) if id == own_id => return None,
                Some(id) if visible.contains(id) => return Some(id.to_string()),
                Some(id) => current = leader_of.get(id).copied().flatten(),
                None => return None,
            }
        }
        None
    };

    let mut positions: Vec<(&PositionData, PublicPosition)> = data
        .positions
        .iter()
        .filter(|p| visible.contains(p.id.as_str()))
        .map(|p| {
            let people = filled
                .get(p.id.as_str())
                .map(|list| list.iter().map(|x| public_person(x, fields)).collect())
                .unwrap_or_default();
            let public = PublicPosition {
                id: p.id.clone(),
                led_by: next_visible_leader(&p.id, p.led_by.as_deref()),
                department_id: p.department_id.clone(),
                title: fields
                    .position_titles
                    .then(|| texts(&p.title_i18n, languages)),
                people,
            };
            (p, public)
        })
        .collect();
    positions.sort_by(|(a, _), (b, _)| {
        a.sort_order
            .cmp(&b.sort_order)
            .then_with(|| a.id.cmp(&b.id))
    });

    // Only departments that appear in the link at all.
    let used: HashSet<&str> = positions
        .iter()
        .filter_map(|(p, _)| p.department_id.as_deref())
        .collect();
    let departments = data
        .departments
        .iter()
        .filter(|d| used.contains(d.id.as_str()))
        .map(|d| PublicDepartment {
            id: d.id.clone(),
            name: fields
                .department_names
                .then(|| texts(&d.name_i18n, languages)),
            color: d.color.clone(),
        })
        .collect();

    Ok(View {
        departments,
        positions: positions.into_iter().map(|(_, p)| p).collect(),
    })
}

fn public_person(p: &PersonData, fields: Fields) -> PublicPerson {
    if !p.public_allowed {
        return PublicPerson {
            name: None,
            photo_file: None,
        };
    }
    let name = match fields.names {
        NameDisplay::Full => Some(format!("{} {}", p.first_name, p.last_name)),
        NameDisplay::FirstNameOnly => Some(p.first_name.clone()),
        NameDisplay::Hidden => None,
    };
    let photo_file = if fields.photos {
        p.photo_file.clone()
    } else {
        None
    };
    PublicPerson { name, photo_file }
}

/// Reads a JSON text in several languages and keeps only the shared languages.
/// Text that cannot be read gives an empty list – better show nothing than raw data.
fn texts(json: &str, languages: Option<&[String]>) -> BTreeMap<String, String> {
    let all: BTreeMap<String, String> = serde_json::from_str(json).unwrap_or_default();
    all.into_iter()
        .filter(|(language, _)| {
            languages.is_none_or(|allowed| allowed.iter().any(|l| l == language))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn position(
        id: &str,
        leader: Option<&str>,
        department: Option<&str>,
        title: &str,
    ) -> PositionData {
        PositionData {
            id: id.into(),
            led_by: leader.map(Into::into),
            department_id: department.map(Into::into),
            title_i18n: format!(r#"{{"de":"{title}","en":"{title} (en)"}}"#),
            sort_order: 0,
        }
    }

    fn person(id: &str, first_name: &str, last_name: &str, allowed: bool) -> PersonData {
        PersonData {
            id: id.into(),
            first_name: first_name.into(),
            last_name: last_name.into(),
            photo_file: Some(format!("foto_{id}")),
            active: true,
            public_allowed: allowed,
        }
    }

    fn a(position: &str, person: &str) -> AssignmentData {
        AssignmentData {
            position_id: position.into(),
            person_id: person.into(),
        }
    }

    /// Made-up mini school: school leader → kita leader → educator (empty) …
    fn data() -> Data {
        Data {
            positions: vec![
                position("sl", None, None, "Schulleitung"),
                position("kl", Some("sl"), Some("kita"), "Kitaleitung"),
                position("er", Some("kl"), Some("kita"), "Erzieherin"),
                position("gl", Some("sl"), Some("gs"), "Grundschulleitung"),
                position("lk", Some("gl"), Some("gs"), "Lehrkraft"),
            ],
            people: vec![
                person("p1", "Hanna", "Beispiel", true),
                person("p2", "Jonas", "Muster", false),
                person("p3", "Lea", "Erfunden", true),
                PersonData {
                    active: false,
                    ..person("p4", "Paul", "Ehemalig", true)
                },
            ],
            assignments: vec![a("sl", "p1"), a("kl", "p2"), a("gl", "p3"), a("lk", "p4")],
            departments: vec![
                DepartmentData {
                    id: "kita".into(),
                    name_i18n: r#"{"de":"Kita"}"#.into(),
                    color: Some("#2e7d32".into()),
                },
                DepartmentData {
                    id: "gs".into(),
                    name_i18n: r#"{"de":"Grundschule"}"#.into(),
                    color: None,
                },
            ],
        }
    }

    fn share(fields: Fields) -> Share {
        Share {
            departments: None,
            fields,
            languages: None,
            expires_at_unix: None,
            revoked: false,
        }
    }

    const EVERYTHING: Fields = Fields {
        names: NameDisplay::Full,
        position_titles: true,
        photos: true,
        department_names: true,
        empty_positions: true,
    };

    #[test]
    fn revoked_and_expired_deliver_nothing() {
        let mut s = share(EVERYTHING);
        s.revoked = true;
        assert_eq!(public_view(&s, &data(), 0), Err(Blocked::Revoked));
        let mut s = share(EVERYTHING);
        s.expires_at_unix = Some(100);
        assert!(public_view(&s, &data(), 99).is_ok());
        assert_eq!(public_view(&s, &data(), 100), Err(Blocked::Expired));
    }

    #[test]
    fn without_consent_neither_name_nor_photo() {
        let v = public_view(&share(EVERYTHING), &data(), 0).unwrap();
        let kl = v.positions.iter().find(|p| p.id == "kl").unwrap();
        assert_eq!(
            kl.people,
            vec![PublicPerson {
                name: None,
                photo_file: None
            }]
        );
        let sl = v.positions.iter().find(|p| p.id == "sl").unwrap();
        assert_eq!(sl.people[0].name.as_deref(), Some("Hanna Beispiel"));
        assert_eq!(sl.people[0].photo_file.as_deref(), Some("foto_p1"));
    }

    #[test]
    fn inactive_people_do_not_appear() {
        let json =
            serde_json::to_string(&public_view(&share(EVERYTHING), &data(), 0).unwrap()).unwrap();
        assert!(!json.contains("Paul") && !json.contains("Ehemalig") && !json.contains("foto_p4"));
        // Without empty positions, the position of the inactive person disappears.
        let s = share(Fields {
            empty_positions: false,
            ..EVERYTHING
        });
        let v = public_view(&s, &data(), 0).unwrap();
        assert!(v.positions.iter().all(|p| p.id != "lk" && p.id != "er"));
    }

    #[test]
    fn first_name_only_and_without_photos() {
        let s = share(Fields {
            names: NameDisplay::FirstNameOnly,
            photos: false,
            ..EVERYTHING
        });
        let json = serde_json::to_string(&public_view(&s, &data(), 0).unwrap()).unwrap();
        assert!(json.contains("Hanna"));
        assert!(!json.contains("Beispiel") && !json.contains("foto_"));
    }

    #[test]
    fn department_choice_hangs_on_next_visible_leader() {
        let mut s = share(EVERYTHING);
        s.departments = Some(vec!["kita".into()]);
        let v = public_view(&s, &data(), 0).unwrap();
        let ids: Vec<&str> = v.positions.iter().map(|p| p.id.as_str()).collect();
        // Sorted by `sort_order`, then by ID.
        assert_eq!(ids, vec!["er", "kl"]);
        // The school leader is not shared: the kita leader hangs directly on the root.
        assert_eq!(v.positions[1].led_by, None);
        assert_eq!(v.positions[0].led_by.as_deref(), Some("kl"));
        assert_eq!(v.departments.len(), 1);
        let json = serde_json::to_string(&v).unwrap();
        assert!(
            !json.contains("Schulleitung")
                && !json.contains("Grundschule")
                && !json.contains("Hanna")
        );
    }

    #[test]
    fn languages_and_position_titles() {
        let mut s = share(EVERYTHING);
        s.languages = Some(vec!["de".into()]);
        let json = serde_json::to_string(&public_view(&s, &data(), 0).unwrap()).unwrap();
        assert!(json.contains("Kitaleitung") && !json.contains("(en)"));
        let s = share(Fields {
            position_titles: false,
            department_names: false,
            ..EVERYTHING
        });
        let json = serde_json::to_string(&public_view(&s, &data(), 0).unwrap()).unwrap();
        assert!(
            !json.contains("leitung") && !json.contains("Kita\"") && !json.contains("Grundschule")
        );
    }

    #[test]
    fn share_from_json_with_sparing_defaults() {
        let s: Share = serde_json::from_str(r#"{"fields":{"names":"hidden"}}"#).unwrap();
        assert_eq!(
            s.fields,
            Fields {
                names: NameDisplay::Hidden,
                position_titles: false,
                photos: false,
                department_names: false,
                empty_positions: false
            }
        );
        assert!(
            serde_json::from_str::<Share>(r#"{"fields":{"names":"hidden","email":true}}"#).is_err()
        );
        let p: PersonData =
            serde_json::from_str(r#"{"id":"x","first_name":"A","last_name":"B"}"#).unwrap();
        assert!(
            p.active && !p.public_allowed,
            "without a value: active, but no consent"
        );
    }

    #[test]
    fn cycle_in_broken_data_does_not_cause_endless_loop() {
        let mut d = data();
        d.positions = vec![
            position("a", Some("b"), Some("x"), "A"),
            position("b", Some("a"), Some("y"), "B"),
        ];
        let mut s = share(EVERYTHING);
        s.departments = Some(vec!["x".into()]);
        let v = public_view(&s, &d, 0).unwrap();
        assert_eq!(v.positions.len(), 1);
        assert_eq!(v.positions[0].led_by, None);
    }
}
