// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Gibt die Zeilenrechte je Tabelle als JSON aus – mit dem Platzhalter `TEAM__PLATZHALTER` für die
// Team-Kennung. Das Testdaten-Skript setzt die echte Kennung ein; so gibt es keine zweite,
// abweichende Rechte-Liste in JavaScript:
//   cargo run -q -p rooted-kern --example zeilenrechte > scripts/zeilenrechte.json

use std::collections::BTreeMap;

use rooted_core::berechtigungen::{zeilenrechte, Tabelle};

/// Platzhalter für die Team-Kennung (selbst eine gültige Kennung).
const PLATZHALTER: &str = "TEAM__PLATZHALTER";

fn main() {
    let karte: BTreeMap<&str, Vec<String>> = Tabelle::ALLE
        .iter()
        .map(|t| {
            (
                t.id(),
                zeilenrechte(*t, PLATZHALTER).expect("Platzhalter ist gültig"),
            )
        })
        .collect();
    println!("{}", serde_json::to_string_pretty(&karte).expect("JSON"));
}
