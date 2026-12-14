// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Reine Logik der Function `einrichtung-anlegen` (ohne Netz, mit Unit-Tests).

use rooted_kern::baum::ist_gueltige_id;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

/// Label, das der Betreiber in der Appwrite-Konsole setzt (Entscheidung #15).
pub const BETREIBER_LABEL: &str = "betreiber";
pub const MAX_ANFRAGE_BYTES: usize = 4 * 1024;
/// Spaltengröße von `einrichtungen.name` in `appwrite.config.json`.
pub const MAX_NAME_ZEICHEN: usize = 128;

/// Anfrage: Kennung (wird zugleich Team-Kennung) und Name der neuen Einrichtung.
#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Anfrage {
    pub einrichtung_id: String,
    pub name: String,
}

/// Warum die Anfrage scheitert (als JSON `{"fehler":{"code":…}}`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(tag = "code", rename_all = "snake_case")]
pub enum Fehler {
    NichtAngemeldet,
    /// Angemeldet, aber ohne das Label „betreiber“.
    KeinBetreiber,
    AnfrageUngueltig,
    /// Die Kennung gibt es schon.
    IdVergeben,
    Serverfehler,
}

impl Fehler {
    pub fn status(self) -> u16 {
        match self {
            Fehler::NichtAngemeldet => 401,
            Fehler::KeinBetreiber => 403,
            Fehler::AnfrageUngueltig => 400,
            Fehler::IdVergeben => 409,
            Fehler::Serverfehler => 500,
        }
    }

    pub fn antwort(self) -> (Value, u16) {
        (json!({ "fehler": self }), self.status())
    }
}

/// Darf dieser Nutzer Einrichtungen anlegen?
pub fn ist_betreiber(labels: &[String]) -> bool {
    labels.iter().any(|l| l == BETREIBER_LABEL)
}

/// Liest und prüft die Anfrage (Größe, Form, Kennung, Name).
pub fn lies_anfrage(text: &str) -> Result<Anfrage, Fehler> {
    if text.len() > MAX_ANFRAGE_BYTES {
        return Err(Fehler::AnfrageUngueltig);
    }
    let a: Anfrage = serde_json::from_str(text).map_err(|_| Fehler::AnfrageUngueltig)?;
    let name = a.name.trim();
    let name_ok = !name.is_empty()
        && name.chars().count() <= MAX_NAME_ZEICHEN
        && !name.chars().any(char::is_control);
    if !ist_gueltige_id(&a.einrichtung_id) || !name_ok {
        return Err(Fehler::AnfrageUngueltig);
    }
    Ok(Anfrage {
        einrichtung_id: a.einrichtung_id,
        name: name.to_string(),
    })
}

/// Zeile der Tabelle `einrichtungen` (Standardwerte wie im Schema).
pub fn einrichtung_zeile(name: &str) -> Value {
    json!({ "name": name })
}

/// Zeile der Tabelle `erscheinungsbild` (leer = Standardaussehen).
pub fn erscheinungsbild_zeile(einrichtung_id: &str) -> Value {
    json!({ "einrichtung_id": einrichtung_id })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nur_das_label_betreiber_zaehlt() {
        assert!(ist_betreiber(&["x".into(), "betreiber".into()]));
        assert!(!ist_betreiber(&["Betreiber".into(), "betreiber2".into()]));
        assert!(!ist_betreiber(&[]));
    }

    #[test]
    fn anfrage_wird_geprueft() {
        let ok = lies_anfrage(r#"{"einrichtung_id":"kita-sonne","name":"  Kita Sonne "}"#).unwrap();
        assert_eq!(ok.name, "Kita Sonne");
        for schlecht in [
            r#"{"einrichtung_id":"","name":"x"}"#,
            r#"{"einrichtung_id":"a/b","name":"x"}"#,
            r#"{"einrichtung_id":"a","name":"   "}"#,
            r#"{"einrichtung_id":"a","name":"x\ny"}"#,
            r#"{"einrichtung_id":"a","name":"x","extra":1}"#,
            r#"kein json"#,
        ] {
            assert_eq!(
                lies_anfrage(schlecht),
                Err(Fehler::AnfrageUngueltig),
                "{schlecht}"
            );
        }
        let lang = format!(r#"{{"einrichtung_id":"a","name":"{}"}}"#, "x".repeat(129));
        assert_eq!(lies_anfrage(&lang), Err(Fehler::AnfrageUngueltig));
        let riesig = format!(r#"{{"einrichtung_id":"a","name":"{}"}}"#, "x".repeat(5000));
        assert_eq!(lies_anfrage(&riesig), Err(Fehler::AnfrageUngueltig));
    }

    #[test]
    fn fehler_haben_status_und_code() {
        let (j, s) = Fehler::KeinBetreiber.antwort();
        assert_eq!(
            (j["fehler"]["code"].as_str(), s),
            (Some("kein_betreiber"), 403)
        );
        assert_eq!(Fehler::IdVergeben.status(), 409);
    }
}
