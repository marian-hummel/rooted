// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Der Rust-Kern als WebAssembly für den Browser.
//!
//! Die App bekommt hier **dieselben** Fachregeln wie der Server (Function `aenderungen`):
//! Änderungen vorab prüfen, Rechte für Knöpfe abfragen, Farben auf Kontrast prüfen, den Baum
//! für die Anzeige bauen (Issue #119). So sieht
//! die Nutzerin sofort – auch ohne Internet –, ob etwas erlaubt ist; verbindlich entscheidet
//! trotzdem immer der Server.
//!
//! Schnittstelle bewusst einfach: Ein- und Ausgabe sind JSON-Texte. Das braucht keine weitere
//! Bibliothek und ist in JavaScript leicht zu benutzen (`JSON.parse`). Fehlerhafte Eingaben
//! ergeben `{"fehler":{"code":"anfrage_ungueltig"}}` statt eines Absturzes.
//!
//! Die eigentliche Arbeit machen die gewöhnlichen Rust-Funktionen unten (mit Tests);
//! `#[wasm_bindgen]` macht sie nur für JavaScript sichtbar.

use rooted_kern::aenderung::{self, Aenderung, Anfragefehler, Kontext};
use rooted_kern::anzeige;
use rooted_kern::baum::Stelle;
use rooted_kern::erscheinungsbild::{self, Farben};
use rooted_kern::rechte::{self, Akteur, Aktion, Datenquelle, Entscheidung, Rolle};
use serde_json::{json, Value};
use wasm_bindgen::prelude::wasm_bindgen;

/// Größte Eingabe je Aufruf (Schutz vor versehentlich riesigen Daten im Browser).
const MAX_EINGABE_BYTES: usize = 2 * 1024 * 1024;
/// Größte Datenmenge für die Anzeige-Funktionen: alle Tabellen einer Einrichtung, auch mit
/// mehr als 1.000 Personen (Issue #69). Auf dem Server kommen die Zeilen mit allen Feldern an.
const MAX_DATEN_BYTES: usize = 16 * 1024 * 1024;

fn ungueltig() -> String {
    json!({ "fehler": Anfragefehler::AnfrageUngueltig }).to_string()
}

fn lies<T: serde::de::DeserializeOwned>(text: &str) -> Option<T> {
    if text.len() > MAX_EINGABE_BYTES {
        return None;
    }
    serde_json::from_str(text).ok()
}

/// Rolle aus den Appwrite-Team-Rollen des angemeldeten Nutzers (JSON-Liste von Texten).
fn rolle(team_rollen_json: &str) -> Option<Rolle> {
    let namen: Vec<String> = lies(team_rollen_json)?;
    Some(Rolle::aus_team_rollen(&namen))
}

fn modus(datenquelle: &str) -> Option<Datenquelle> {
    lies(&format!("\"{}\"", datenquelle.escape_default()))
}

/// Wendet Änderungen auf eine Kopie der Stellen an. Antwort:
/// `{"stellen":[…],"ergebnisse":[{"ok":true},{"ok":false,"grund":{…}}]}`.
#[wasm_bindgen]
pub fn wende_an(
    stellen_json: &str,
    aenderungen_json: &str,
    team_rollen_json: &str,
    datenquelle: &str,
) -> String {
    let (Some(mut stellen), Some(aenderungen), Some(rolle), Some(modus)) = (
        lies::<Vec<Stelle>>(stellen_json),
        lies::<Vec<Aenderung>>(aenderungen_json),
        rolle(team_rollen_json),
        modus(datenquelle),
    ) else {
        return ungueltig();
    };
    let kontext = Kontext {
        akteur: Akteur::Nutzer(&rolle),
        modus,
    };
    let ergebnisse: Vec<Value> = aenderung::wende_alle_an(&mut stellen, &aenderungen, kontext)
        .into_iter()
        .map(|e| match e {
            Ok(()) => json!({ "ok": true }),
            Err(grund) => json!({ "ok": false, "grund": grund }),
        })
        .collect();
    json!({ "stellen": stellen, "ergebnisse": ergebnisse }).to_string()
}

/// Darf der Nutzer diese Aktion (z. B. `"stelle_anlegen"`)? Für das Ein- und Ausblenden von
/// Knöpfen. `abteilung` leer = keine bestimmte Abteilung. Antwort:
/// `{"erlaubt":true}` oder `{"erlaubt":false,"grund":{…}}`.
#[wasm_bindgen]
pub fn darf(team_rollen_json: &str, aktion: &str, datenquelle: &str, abteilung: &str) -> String {
    let aktion: Option<Aktion> = lies(&format!("\"{}\"", aktion.escape_default()));
    let (Some(rolle), Some(aktion), Some(modus)) =
        (rolle(team_rollen_json), aktion, modus(datenquelle))
    else {
        return ungueltig();
    };
    let abteilung = Some(abteilung).filter(|a| !a.is_empty());
    match rechte::pruefe(Akteur::Nutzer(&rolle), aktion, modus, abteilung) {
        Entscheidung::Erlaubt => json!({ "erlaubt": true }).to_string(),
        Entscheidung::Verweigert(grund) => json!({ "erlaubt": false, "grund": grund }).to_string(),
    }
}

/// Prüft die Farben eines Erscheinungsbilds (WCAG AA). Antwort: Liste der Befunde,
/// leer = alles gut lesbar.
#[wasm_bindgen]
pub fn pruefe_farben(text: &str, hintergrund: &str, akzent: &str) -> String {
    let befunde = erscheinungsbild::pruefe_farben(&Farben {
        text,
        hintergrund,
        akzent,
    });
    serde_json::to_string(&befunde).unwrap_or_else(|_| "[]".into())
}

/// Die Daten einer Einrichtung (JSON-Objekt mit den Tabellen als Listen).
fn lies_daten(text: &str) -> Option<Value> {
    if text.len() > MAX_DATEN_BYTES {
        return None;
    }
    serde_json::from_str::<Value>(text)
        .ok()
        .filter(Value::is_object)
}

/// Datensparsamkeit und Einwilligung (siehe `rooted_kern::anzeige::reduziere`). Antwort: die
/// reduzierten Daten oder `{"fehler":…}`.
#[wasm_bindgen]
pub fn reduziere(daten_json: &str, nur_mit_einwilligung: bool) -> String {
    match lies_daten(daten_json) {
        Some(d) => anzeige::reduziere(&d, nur_mit_einwilligung).to_string(),
        None => ungueltig(),
    }
}

/// Baut den Baum für die Anzeige. Antwort: `{"wurzeln":[…],"abteilungen":[…],…}` oder
/// `{"fehler":…}`.
#[wasm_bindgen]
pub fn baue_baum(daten_json: &str, sprache: &str, standard: &str) -> String {
    match lies_daten(daten_json) {
        Some(d) => serde_json::to_string(&anzeige::baue_baum(&d, sprache, standard))
            .unwrap_or_else(|_| ungueltig()),
        None => ungueltig(),
    }
}

/// Aktive Sprachen einer Einrichtung (Zeile als JSON, auch `null`). Antwort:
/// `{"liste":["de","en"],"standard":"de"}`.
#[wasm_bindgen]
pub fn aktive_sprachen(einrichtung_json: &str) -> String {
    let e = lies::<Value>(einrichtung_json).unwrap_or(Value::Null);
    json!(anzeige::aktive_sprachen(&e)).to_string()
}

/// Sprache der Seite. Leerer Text = keine Angabe. Antwort: der Sprachcode (kein JSON).
#[wasm_bindgen]
pub fn bestimme_sprache(
    wunsch: &str,
    accept_language: &str,
    aktive_json: &str,
    standard: &str,
    gemerkt: &str,
) -> String {
    let aktive: Vec<String> = lies(aktive_json).unwrap_or_default();
    let angabe = |t: &str| Some(t).filter(|t| !t.is_empty()).map(str::to_string);
    anzeige::bestimme_sprache(
        angabe(wunsch).as_deref(),
        angabe(accept_language).as_deref(),
        &aktive,
        standard,
        angabe(gemerkt).as_deref(),
    )
}

/// Version dieses Moduls (zur Kontrolle in der App).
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

    const STELLEN: &str =
        r#"[{"id":"gf"},{"id":"sl","geleitet_von":"gf"},{"id":"lk","geleitet_von":"sl"}]"#;

    #[test]
    fn aenderung_wird_angewendet_und_kreis_abgelehnt() {
        let a = json(&wende_an(
            STELLEN,
            r#"[{"art":"stelle_verschieben","id":"lk","neue_leitung":"gf"},
                {"art":"stelle_verschieben","id":"gf","neue_leitung":"sl"}]"#,
            r#"["owner"]"#,
            "manuell",
        ));
        assert_eq!(a["ergebnisse"][0]["ok"], true);
        assert_eq!(a["ergebnisse"][1]["grund"]["code"], "kreis");
        let lk = a["stellen"]
            .as_array()
            .unwrap()
            .iter()
            .find(|s| s["id"] == "lk")
            .unwrap();
        assert_eq!(lk["geleitet_von"], "gf");
    }

    #[test]
    fn ohne_recht_abgelehnt() {
        let a = json(&wende_an(
            STELLEN,
            r#"[{"art":"stelle_entfernen","id":"lk"}]"#,
            "[]",
            "manuell",
        ));
        assert_eq!(a["ergebnisse"][0]["grund"]["code"], "recht_fehlt");
        assert_eq!(a["stellen"].as_array().unwrap().len(), 3);
    }

    #[test]
    fn fehlerhafte_eingaben_stuerzen_nicht_ab() {
        for (s, a, r, m) in [
            ("kein json", "[]", "[]", "manuell"),
            (STELLEN, r#"[{"art":"boese"}]"#, "[]", "manuell"),
            (STELLEN, "[]", "{}", "manuell"),
            (STELLEN, "[]", "[]", "irgendwas"),
            (STELLEN, "[]", "[]", "\"manuell"),
        ] {
            assert_eq!(
                json(&wende_an(s, a, r, m))["fehler"]["code"],
                "anfrage_ungueltig"
            );
        }
        assert_eq!(
            json(&darf("[]", "fliegen", "manuell", ""))["fehler"]["code"],
            "anfrage_ungueltig"
        );
    }

    #[test]
    fn rechte_fuer_knoepfe() {
        assert_eq!(
            json(&darf(
                r#"["struktur_bearbeiten"]"#,
                "stelle_anlegen",
                "manuell",
                ""
            ))["erlaubt"],
            true
        );
        let nein = json(&darf(
            r#"["struktur_bearbeiten"]"#,
            "stelle_anlegen",
            "synchronisiert",
            "",
        ));
        assert_eq!(nein["erlaubt"], false);
        assert_eq!(nein["grund"]["code"], "gesperrt_durch_synchronisation");
        let abt = json(&darf(
            r#"["struktur_bearbeiten","abt_kita"]"#,
            "stelle_anlegen",
            "manuell",
            "realschule",
        ));
        assert_eq!(abt["grund"]["code"], "abteilung_nicht_erlaubt");
    }

    #[test]
    fn anzeige_ueber_json() {
        let roh = r#"{"einrichtung":{"$id":"e","sprachen":["de","en"]},
            "stellen":[{"$id":"s","titel_i18n":"{\"de\":\"Leitung\"}"}],
            "personen":[{"$id":"p","vorname":"Max","nachname":"Beispiel","email":"x@y.example"}],
            "besetzungen":[{"$id":"b","stelle_id":"s","person_id":"p"}]}"#;
        let r = reduziere(roh, true);
        assert!(!r.contains("Beispiel") && !r.contains("x@y.example"));
        let b = json(&baue_baum(&r, "de", "de"));
        assert_eq!(b["wurzeln"][0]["titel"], "Leitung");
        assert_eq!(b["wurzeln"][0]["personen"][0]["vorname"], "");
        assert_eq!(b["anzahlStellen"], 1);
        assert_eq!(b["wurzelText"], "Jesus");
        for kaputt in ["kein json", "[]", "5", "null"] {
            assert_eq!(
                json(&reduziere(kaputt, true))["fehler"]["code"],
                "anfrage_ungueltig"
            );
            assert_eq!(
                json(&baue_baum(kaputt, "de", "de"))["fehler"]["code"],
                "anfrage_ungueltig"
            );
        }
        assert_eq!(
            json(&aktive_sprachen(
                r#"{"sprachen":["en"],"standardsprache":"en"}"#
            ))["liste"],
            json!(["en"])
        );
        assert_eq!(json(&aktive_sprachen("kaputt"))["standard"], "de");
        assert_eq!(
            bestimme_sprache("", "en-US,en;q=0.9", r#"["de","en"]"#, "de", ""),
            "en"
        );
        assert_eq!(bestimme_sprache("fr", "", r#"["de","en"]"#, "de", ""), "de");
        assert_eq!(bestimme_sprache("en", "", "kaputt", "de", ""), "de");
    }

    #[test]
    fn farben_werden_geprueft() {
        assert_eq!(pruefe_farben("#1f2937", "#ffffff", "#2563eb"), "[]");
        let b = json(&pruefe_farben("#eeeeee", "#ffffff", "#2563eb"));
        assert_eq!(b[0]["code"], "kontrast_zu_gering");
        assert_eq!(
            json(&pruefe_farben("rot", "#ffffff", "#2563eb"))[0]["code"],
            "ungueltige_farbe"
        );
    }
}
