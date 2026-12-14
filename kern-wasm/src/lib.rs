// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Der Rust-Kern als WebAssembly für den Browser.
//!
//! Die App bekommt hier **dieselben** Fachregeln wie der Server (Function `aenderungen`):
//! Änderungen vorab prüfen, Rechte für Knöpfe abfragen, Farben auf Kontrast prüfen. So sieht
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
use rooted_kern::baum::Stelle;
use rooted_kern::erscheinungsbild::{self, Farben};
use rooted_kern::rechte::{self, Akteur, Aktion, Datenquelle, Entscheidung, Rolle};
use serde_json::{json, Value};
use wasm_bindgen::prelude::wasm_bindgen;

/// Größte Eingabe je Aufruf (Schutz vor versehentlich riesigen Daten im Browser).
const MAX_EINGABE_BYTES: usize = 2 * 1024 * 1024;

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
