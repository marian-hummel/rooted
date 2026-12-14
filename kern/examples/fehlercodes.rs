// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Gibt alle Codes des Kerns als JSON aus (für die Übersetzungen der App):
//   cargo run -q -p rooted-kern --example fehlercodes > anwendung/src/lib/fehlercodes.json

fn main() {
    let json = serde_json::to_string_pretty(&rooted_kern::codes::alle()).expect("JSON");
    println!("{json}");
}
