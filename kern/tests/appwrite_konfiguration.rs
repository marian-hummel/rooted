// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft, dass der Kern und die Appwrite-Konfiguration (appwrite.config.json)
// zusammenpassen: dieselben Tabellen und Buckets, und Appwrite verlässt sich
// für den Zugriff ausschließlich auf Zeilen- und Dateirechte.

use rooted_kern::berechtigungen::{Bucket, Tabelle, VERALTETE_TABELLEN};
use serde_json::Value;
use std::collections::BTreeSet;

fn konfiguration() -> Value {
    let pfad = concat!(env!("CARGO_MANIFEST_DIR"), "/../appwrite.config.json");
    let text = std::fs::read_to_string(pfad).expect("appwrite.config.json fehlt");
    serde_json::from_str(&text).expect("appwrite.config.json ist kein gültiges JSON")
}

fn ids(liste: &Value) -> BTreeSet<String> {
    liste
        .as_array()
        .expect("Liste erwartet")
        .iter()
        .map(|x| x["$id"].as_str().expect("$id fehlt").to_string())
        .collect()
}

#[test]
fn tabellen_im_kern_und_in_appwrite_sind_dieselben() {
    let k = konfiguration();
    let mut erwartet: BTreeSet<String> = Tabelle::ALLE.iter().map(|t| t.id().to_string()).collect();
    erwartet.extend(VERALTETE_TABELLEN.iter().map(|t| t.to_string()));
    assert_eq!(ids(&k["tables"]), erwartet);
}

#[test]
fn buckets_im_kern_und_in_appwrite_sind_dieselben() {
    let k = konfiguration();
    let im_kern: BTreeSet<String> = Bucket::ALLE.iter().map(|b| b.id().to_string()).collect();
    assert_eq!(ids(&k["buckets"]), im_kern);
}

#[test]
fn zugriff_nur_ueber_zeilen_und_dateirechte() {
    let k = konfiguration();
    for t in k["tables"].as_array().unwrap() {
        assert_eq!(t["rowSecurity"], Value::Bool(true), "{}", t["$id"]);
        assert_eq!(
            t["$permissions"],
            serde_json::json!([]),
            "{}: keine Tabellenrechte",
            t["$id"]
        );
    }
    for b in k["buckets"].as_array().unwrap() {
        assert_eq!(b["fileSecurity"], Value::Bool(true), "{}", b["$id"]);
        // Auf Bucket-Ebene höchstens „angemeldete Nutzer dürfen hochladen“.
        assert_eq!(
            b["$permissions"],
            serde_json::json!(["create(\"users\")"]),
            "{}",
            b["$id"]
        );
        assert_eq!(b["antivirus"], Value::Bool(true));
        assert_eq!(b["encryption"], Value::Bool(true));
        let endungen: Vec<&str> = b["allowedFileExtensions"]
            .as_array()
            .unwrap()
            .iter()
            .map(|x| x.as_str().unwrap())
            .collect();
        assert!(
            !endungen.is_empty(),
            "{}: erlaubte Dateiendungen fehlen",
            b["$id"]
        );
        // SVG und HTML können Skripte enthalten.
        for gefaehrlich in ["svg", "html", "htm", "js"] {
            assert!(
                !endungen.contains(&gefaehrlich),
                "{}: {gefaehrlich}",
                b["$id"]
            );
        }
    }
}

#[test]
fn konfiguration_zeigt_immer_auf_das_testprojekt() {
    let k = konfiguration();
    let projekt = k["projectId"].as_str().unwrap();
    assert!(
        projekt.ends_with("-test"),
        "projectId {projekt} muss auf -test enden"
    );
}
