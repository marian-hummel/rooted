// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Einrichtung anlegen (`POST /einrichtung-anlegen` der Function `aenderungen`).
//!
//! Nur Nutzer mit dem Label `betreiber` (setzt der Betreiber in der Appwrite-Konsole) dürfen
//! Einrichtungen anlegen. Angelegt werden zusammen:
//! 1. das Team (Kennung = Einrichtungs-Kennung),
//! 2. der Anleger als `owner` im Team,
//! 3. die Zeilen `einrichtungen` und `erscheinungsbild` mit den Zeilenrechten aus dem Kern.
//!
//! Scheitert ein Schritt, wird alles Angelegte wieder entfernt (kein halbfertiger Zustand).
//! Warum in derselben Function wie das Ändern: Der Appwrite-Tarif begrenzt die Anzahl der
//! Functions; getrennt werden kann später, ohne die Logik zu ändern.
//! Zusätzliche Scopes dafür: `users.read`, `teams.write`.

use appwrite::services::tables_db::TablesDB;
use appwrite::services::teams::Teams;
use appwrite::services::users::Users;
use appwrite::Client;
use openruntimes::Context;
use rooted_kern::berechtigungen::{zeilenrechte, Tabelle};
use serde_json::{json, Value};

pub use logik::Fehler;

pub mod logik {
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
            let ok =
                lies_anfrage(r#"{"einrichtung_id":"kita-sonne","name":"  Kita Sonne "}"#).unwrap();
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
}

pub(crate) async fn bearbeite(context: &Context) -> Result<Value, Fehler> {
    if !context.req.method.eq_ignore_ascii_case("POST") {
        return Err(Fehler::AnfrageUngueltig);
    }
    // Der Nutzer kommt von Appwrite selbst (nicht fälschbar).
    let nutzer = super::kopf(context, "x-appwrite-user-id").ok_or(Fehler::NichtAngemeldet)?;
    let anfrage = logik::lies_anfrage(&context.req.body_text())?;
    let schluessel = super::kopf(context, "x-appwrite-key").ok_or_else(|| {
        context.error("Kein Function-Schlüssel (x-appwrite-key) – Scopes prüfen.");
        Fehler::Serverfehler
    })?;
    let umgebung = |n: &str| std::env::var(n).ok().filter(|v| !v.is_empty());
    let (Some(endpunkt), Some(projekt)) = (
        umgebung("APPWRITE_FUNCTION_API_ENDPOINT"),
        umgebung("APPWRITE_FUNCTION_PROJECT_ID"),
    ) else {
        context.error("Endpunkt oder Projekt fehlt in der Umgebung.");
        return Err(Fehler::Serverfehler);
    };
    let datenbank = umgebung("ROOTED_DATENBANK_ID").unwrap_or_else(|| "rooted".into());
    let client = Client::new()
        .set_endpoint(endpunkt)
        .set_project(projekt)
        .set_key(schluessel);

    let konto = Users::new(&client).get(nutzer).await.map_err(|e| {
        // Unbekannte Kennung (z. B. Aufruf aus der Konsole): kein Betreiber, kein Serverfehler.
        if e.status_code() == 404 {
            return Fehler::KeinBetreiber;
        }
        context.error(format!(
            "Nutzer lesen: {} ({})",
            e.get_message(),
            e.status_code()
        ));
        Fehler::Serverfehler
    })?;
    if !logik::ist_betreiber(konto.labels()) {
        return Err(Fehler::KeinBetreiber);
    }

    let id = anfrage.einrichtung_id.as_str();
    let teams = Teams::new(&client);
    let tabellen = TablesDB::new(&client);
    // 1. Team
    teams
        .create(id, anfrage.name.as_str(), None)
        .await
        .map_err(|e| {
            if e.status_code() == 409 {
                Fehler::IdVergeben
            } else {
                context.error(format!(
                    "Team anlegen: {} ({})",
                    e.get_message(),
                    e.status_code()
                ));
                Fehler::Serverfehler
            }
        })?;

    // 2. und 3.: bei jedem Fehler das Team wieder entfernen (Zeilen werden mit entfernt).
    let ergebnis = async {
        teams
            .create_membership(id, ["owner"], None, Some(nutzer), None, None, None, None)
            .await?;
        let r_einr =
            zeilenrechte(Tabelle::Einrichtungen, id).map_err(|_| Fehler::AnfrageUngueltig)?;
        let r_erscheinung =
            zeilenrechte(Tabelle::Erscheinungsbild, id).map_err(|_| Fehler::AnfrageUngueltig)?;
        tabellen
            .create_row(
                &datenbank,
                Tabelle::Einrichtungen.id(),
                id,
                logik::einrichtung_zeile(&anfrage.name),
                Some(r_einr),
                None,
            )
            .await?;
        tabellen
            .create_row(
                &datenbank,
                Tabelle::Erscheinungsbild.id(),
                "unique()",
                logik::erscheinungsbild_zeile(id),
                Some(r_erscheinung),
                None,
            )
            .await?;
        Ok::<(), AnlegenFehler>(())
    }
    .await;
    match ergebnis {
        Ok(()) => Ok(json!({ "einrichtung_id": id, "name": anfrage.name })),
        Err(f) => {
            aufraeumen(context, &tabellen, &teams, &datenbank, id).await;
            Err(match f {
                AnlegenFehler::Appwrite(m) => {
                    context.error(format!("Anlegen: {m}"));
                    Fehler::Serverfehler
                }
                AnlegenFehler::Fachlich(f) => f,
            })
        }
    }
}

enum AnlegenFehler {
    Appwrite(String),
    Fachlich(Fehler),
}

impl From<appwrite::error::AppwriteError> for AnlegenFehler {
    fn from(e: appwrite::error::AppwriteError) -> Self {
        AnlegenFehler::Appwrite(format!("{} ({})", e.get_message(), e.status_code()))
    }
}

impl From<Fehler> for AnlegenFehler {
    fn from(f: Fehler) -> Self {
        AnlegenFehler::Fachlich(f)
    }
}

/// Entfernt ein halb angelegtes Ergebnis (Fehler dabei werden nur protokolliert).
async fn aufraeumen(context: &Context, tabellen: &TablesDB, teams: &Teams, db: &str, id: &str) {
    if let Err(e) = tabellen
        .delete_row(db, Tabelle::Einrichtungen.id(), id, None)
        .await
    {
        if e.status_code() != 404 {
            context.error(format!("Aufräumen Einrichtung: {}", e.get_message()));
        }
    }
    if let Err(e) = teams.delete(id).await {
        context.error(format!("Aufräumen Team: {}", e.get_message()));
    }
}
