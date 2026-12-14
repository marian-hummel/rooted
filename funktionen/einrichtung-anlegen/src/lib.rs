// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Appwrite-Function `einrichtung-anlegen`.
//!
//! Nur Nutzer mit dem Label `betreiber` (setzt der Betreiber in der Appwrite-Konsole) dürfen
//! Einrichtungen anlegen. Die Function legt zusammen an:
//! 1. das Team (Kennung = Einrichtungs-Kennung),
//! 2. den Anleger als `owner` im Team,
//! 3. die Zeilen `einrichtungen` und `erscheinungsbild` mit den Zeilenrechten aus dem Kern.
//!
//! Scheitert ein Schritt, wird alles Angelegte wieder entfernt (kein halbfertiger Zustand).
//! Konfiguration nur über Umgebungsvariablen: `ROOTED_DATENBANK_ID` (Standard `rooted`);
//! Endpunkt, Projekt und Schlüssel setzt Appwrite selbst. Scopes: `users.read`, `teams.read`,
//! `teams.write`, `rows.write`.

pub mod logik;

use appwrite::services::tables_db::TablesDB;
use appwrite::services::teams::Teams;
use appwrite::services::users::Users;
use appwrite::Client;
use logik::Fehler;
use openruntimes::{Context, Response};
use rooted_kern::berechtigungen::{zeilenrechte, Tabelle};
use serde_json::{json, Value};

/// Einstieg, den die Appwrite-Laufzeit für Rust aufruft.
pub fn main(context: Context) -> Response {
    let laufzeit = match tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
    {
        Ok(l) => l,
        Err(e) => {
            context.error(format!("Laufzeit nicht gestartet: {e}"));
            return antwort_fehler(&context, Fehler::Serverfehler);
        }
    };
    match laufzeit.block_on(bearbeite(&context)) {
        Ok(a) => context.res.json(a, None, None),
        Err(f) => antwort_fehler(&context, f),
    }
}

fn antwort_fehler(context: &Context, f: Fehler) -> Response {
    let (koerper, status) = f.antwort();
    context.res.json(koerper, Some(status), None)
}

fn kopf<'a>(context: &'a Context, name: &str) -> Option<&'a str> {
    context
        .req
        .headers
        .iter()
        .find(|(k, _)| k.eq_ignore_ascii_case(name))
        .map(|(_, v)| v.as_str())
        .filter(|v| !v.is_empty())
}

async fn bearbeite(context: &Context) -> Result<Value, Fehler> {
    if !context.req.method.eq_ignore_ascii_case("POST") {
        return Err(Fehler::AnfrageUngueltig);
    }
    // Der Nutzer kommt von Appwrite selbst (nicht fälschbar).
    let nutzer = kopf(context, "x-appwrite-user-id").ok_or(Fehler::NichtAngemeldet)?;
    let anfrage = logik::lies_anfrage(&context.req.body_text())?;
    let schluessel = kopf(context, "x-appwrite-key").ok_or_else(|| {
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
