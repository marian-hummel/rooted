// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft die erfundenen Testdaten (scripts/testdaten/musterschule.json) gegen den
// Kern. So fällt sofort auf, wenn das Testdaten-Skript einen ungültigen Baum erzeugt.
// Neu erzeugen mit: node scripts/testdaten_erzeugen.mjs

use rooted_kern::baum::{anzahl_unterstellte, kinder, pruefe_baum, tiefe, Stelle};
use serde::Deserialize;
use std::collections::HashSet;

#[derive(Deserialize)]
struct Abteilung {
    id: String,
}
#[derive(Deserialize)]
struct Person {
    id: String,
}
#[derive(Deserialize)]
struct Besetzung {
    stelle: String,
    person: String,
}
#[derive(Deserialize)]
struct Testdaten {
    abteilungen: Vec<Abteilung>,
    stellen: Vec<Stelle>,
    personen: Vec<Person>,
    besetzungen: Vec<Besetzung>,
}

fn lade() -> Testdaten {
    let pfad = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../scripts/testdaten/musterschule.json"
    );
    let text = std::fs::read_to_string(pfad)
        .expect("Testdaten fehlen: node scripts/testdaten_erzeugen.mjs");
    serde_json::from_str(&text).expect("Testdaten nicht lesbar")
}

#[test]
fn testbaum_ist_gueltig_und_hat_eine_sinnvolle_form() {
    let t = lade();
    assert_eq!(pruefe_baum(&t.stellen), Ok(()));
    assert!(
        t.stellen.len() >= 40,
        "genug Stellen für realistische Tests"
    );
    // Genau eine oberste Stelle direkt unter Jesus.
    let oben = kinder(&t.stellen, None);
    assert_eq!(oben.len(), 1);
    assert_eq!(oben[0].id, "gf");
    // Mehrere Ebenen.
    assert_eq!(tiefe(&t.stellen, "rs_lehrkraft_1"), Some(4));
    // Die Geschäftsführung leitet alle anderen Stellen.
    assert_eq!(anzahl_unterstellte(&t.stellen, "gf"), t.stellen.len() - 1);
}

#[test]
fn abteilungen_und_besetzungen_verweisen_auf_vorhandenes() {
    let t = lade();
    let abteilungen: HashSet<_> = t.abteilungen.iter().map(|a| a.id.as_str()).collect();
    for s in &t.stellen {
        if let Some(a) = &s.abteilung {
            assert!(abteilungen.contains(a.as_str()), "Abteilung {a} unbekannt");
        }
    }
    let stellen: HashSet<_> = t.stellen.iter().map(|s| s.id.as_str()).collect();
    let personen: HashSet<_> = t.personen.iter().map(|p| p.id.as_str()).collect();
    assert_eq!(
        personen.len(),
        t.personen.len(),
        "Personenkennungen eindeutig"
    );
    for b in &t.besetzungen {
        assert!(stellen.contains(b.stelle.as_str()));
        assert!(personen.contains(b.person.as_str()));
    }
}

#[test]
fn testdaten_decken_die_sonderfaelle_ab() {
    let t = lade();
    // Mindestens eine unbesetzte Stelle.
    let besetzt: HashSet<_> = t.besetzungen.iter().map(|b| b.stelle.as_str()).collect();
    assert!(t.stellen.iter().any(|s| !besetzt.contains(s.id.as_str())));
    // Mindestens eine Leitung über Abteilungsgrenzen hinweg.
    let abteilung_von = |id: &str| {
        t.stellen
            .iter()
            .find(|s| s.id == id)
            .and_then(|s| s.abteilung.clone())
    };
    let ueber_grenzen = t.stellen.iter().any(|s| {
        s.geleitet_von.as_deref().is_some_and(|l| {
            abteilung_von(l) != s.abteilung && s.abteilung.is_some() && abteilung_von(l).is_some()
        })
    });
    assert!(ueber_grenzen);
}
