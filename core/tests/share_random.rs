// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Random tests for public share links: across many random organizations and link
// settings, the result must NEVER contain anything that was not shared.
// Every value carries a unique marker so that we can search for it in the JSON.

use rooted_core::share::*;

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
    fn yes(&mut self) -> bool {
        self.below(2) == 0
    }
}

const DEPARTMENTS: [&str; 3] = ["deptA", "deptB", "deptC"];

fn random_data(r: &mut Random) -> Data {
    let n = 1 + r.below(25);
    let positions = (0..n)
        .map(|i| PositionData {
            id: format!("st{i}"),
            // Random leader, also broken ones (cycles, unknown IDs).
            led_by: match r.below(4) {
                0 => None,
                1 => Some(format!("unknown{i}")),
                _ => Some(format!("st{}", r.below(n))),
            },
            department_id: if r.below(4) == 0 {
                None
            } else {
                Some(DEPARTMENTS[r.below(3)].to_string())
            },
            title_i18n: format!(r#"{{"de":"TITLEDE{i}X","en":"TITLEEN{i}X"}}"#),
            sort_order: r.below(5) as i64,
        })
        .collect();
    let m = r.below(20);
    let people = (0..m)
        .map(|i| PersonData {
            id: format!("pe{i}"),
            first_name: format!("FIRST{i}X"),
            last_name: format!("LAST{i}X"),
            photo_file: r.yes().then(|| format!("PHOTO{i}X")),
            active: r.below(5) != 0,
            public_allowed: r.yes(),
        })
        .collect();
    let assignments = (0..r.below(30))
        .filter(|_| m > 0)
        .map(|_| AssignmentData {
            position_id: format!("st{}", r.below(n)),
            person_id: format!("pe{}", r.below(m)),
        })
        .collect();
    let departments = DEPARTMENTS
        .iter()
        .map(|d| DepartmentData {
            id: d.to_string(),
            name_i18n: format!(r#"{{"de":"NAME{d}X"}}"#),
            color: None,
        })
        .collect();
    Data {
        positions,
        people,
        assignments,
        departments,
    }
}

fn random_share(r: &mut Random) -> Share {
    Share {
        departments: r.yes().then(|| {
            DEPARTMENTS
                .iter()
                .filter(|_| r.yes())
                .map(|d| d.to_string())
                .collect()
        }),
        fields: Fields {
            names: [
                NameDisplay::Full,
                NameDisplay::FirstNameOnly,
                NameDisplay::Hidden,
            ][r.below(3)],
            position_titles: r.yes(),
            photos: r.yes(),
            department_names: r.yes(),
            empty_positions: r.yes(),
        },
        languages: r.yes().then(|| vec!["de".to_string()]),
        expires_at_unix: None,
        revoked: false,
    }
}

#[test]
fn hidden_data_never_leaves_the_server() {
    for seed in 1..=3000u64 {
        let mut r = Random(seed.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1);
        let data = random_data(&mut r);
        let s = random_share(&mut r);
        let view = public_view(&s, &data, 0).expect("link is valid");
        let json = serde_json::to_string(&view).unwrap();
        let case = format!("seed {seed}, share {s:?}");

        for (i, p) in data.people.iter().enumerate() {
            let visible = p.active && p.public_allowed;
            let (first, last, photo) = (
                format!("FIRST{i}X"),
                format!("LAST{i}X"),
                format!("PHOTO{i}X"),
            );
            let first_ok = visible && s.fields.names != NameDisplay::Hidden;
            let last_ok = visible && s.fields.names == NameDisplay::Full;
            let photo_ok = visible && s.fields.photos;
            assert!(
                first_ok || !json.contains(&first),
                "first name {first} slipped through – {case}"
            );
            assert!(
                last_ok || !json.contains(&last),
                "last name {last} slipped through – {case}"
            );
            assert!(
                photo_ok || !json.contains(&photo),
                "photo {photo} slipped through – {case}"
            );
            // Person IDs are never delivered.
            assert!(!json.contains(&format!("\"pe{i}\"")), "{case}");
        }
        if !s.fields.position_titles {
            assert!(
                !json.contains("TITLE"),
                "position titles slipped through – {case}"
            );
        }
        if s.languages.is_some() {
            assert!(
                !json.contains("TITLEEN"),
                "language that was not shared – {case}"
            );
        }
        if !s.fields.department_names {
            assert!(
                !json.contains("NAMEdept"),
                "department names slipped through – {case}"
            );
        }

        let ids: Vec<&str> = view.positions.iter().map(|p| p.id.as_str()).collect();
        for p in &view.positions {
            // Only shared departments.
            if let Some(choice) = &s.departments {
                assert!(
                    p.department_id.as_ref().is_some_and(|d| choice.contains(d)),
                    "{case}"
                );
            }
            // The leader always points to a delivered position (no hints at hidden ones).
            if let Some(l) = &p.led_by {
                assert_ne!(l, &p.id, "position leads itself – {case}");
                assert!(
                    ids.contains(&l.as_str()),
                    "leader {l} points to something hidden – {case}"
                );
            }
            if !s.fields.empty_positions {
                assert!(!p.people.is_empty(), "empty position {} – {case}", p.id);
            }
        }
    }
}
