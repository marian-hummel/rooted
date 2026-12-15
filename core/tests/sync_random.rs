// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Random tests for the offline sync: no matter in which order the devices send
// their queues, the result is always the same tree with the same results – and the
// tree always stays valid (root, no cycles).

use rooted_core::change::{Change, Context};
use rooted_core::permissions::{Actor, DataSource, Role};
use rooted_core::sync::*;
use rooted_core::tree::{validate_tree, Position};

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
}

fn base() -> Vec<Position> {
    let mut p = vec![Position::new("s0", None)];
    for i in 1..8 {
        p.push(Position::new(
            &format!("s{i}"),
            Some(&format!("s{}", (i - 1) / 2)),
        ));
    }
    p
}

fn random_change(r: &mut Random, new: usize) -> Change {
    let id = |r: &mut Random| format!("s{}", r.below(10));
    match r.below(5) {
        0 => Change::CreatePosition {
            position: Position::new(&format!("n{new}"), Some(&id(r))),
        },
        1 | 2 => Change::MovePosition {
            id: id(r),
            new_leader: (r.below(4) != 0).then(|| id(r)),
        },
        3 => Change::AssignDepartment {
            id: id(r),
            department: Some(["kita", "gs"][r.below(2)].into()),
        },
        _ => Change::RemovePosition { id: id(r) },
    }
}

#[test]
fn order_of_devices_does_not_matter() {
    let role = Role::admin();
    let context = Context {
        actor: Actor::User(&role),
        mode: DataSource::Manual,
    };
    for seed in 1..=1500u64 {
        let mut r = Random(seed.wrapping_mul(0x2545_F491_4F6C_DD1D) | 1);
        // Three devices with their own, slightly shifted clocks.
        let mut clocks: Vec<Clock> = ["phone", "tablet", "laptop"]
            .iter()
            .map(|d| Clock::new(d))
            .collect();
        let mut operations = Vec::new();
        for n in 0..r.below(15) {
            let d = r.below(3);
            let wall = 1_000 + (n as u64) * 10 + r.below(30) as u64;
            let time = clocks[d].now(wall);
            operations.push(Operation {
                entry: Entry {
                    time,
                    change: random_change(&mut r, n),
                },
                context,
            });
        }
        // Sometimes something is sent twice (the connection broke).
        if !operations.is_empty() && r.below(3) == 0 {
            let twice = operations[r.below(operations.len())].clone();
            operations.push(twice);
        }
        let expected = merge(&base(), &operations, 2_000);
        assert!(
            validate_tree(&expected.positions).is_ok(),
            "seed {seed}: tree invalid"
        );

        // The same entries in random order.
        for _ in 0..3 {
            let mut shuffled = operations.clone();
            for i in (1..shuffled.len()).rev() {
                shuffled.swap(i, r.below(i + 1));
            }
            let result = merge(&base(), &shuffled, 2_000);
            assert_eq!(
                result, expected,
                "seed {seed}: the order changes the result"
            );
        }
    }
}
