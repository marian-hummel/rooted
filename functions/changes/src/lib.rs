// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Appwrite-Function `aenderungen` – der **eine** Schreibweg für die Struktur.
//!
//! Die App schickt eine Liste von Änderungen (`POST`, JSON, siehe [`logik::Anfrage`]).
//! Die Function
//! 1. erkennt den Aufrufer an `x-appwrite-user-id` (setzt Appwrite selbst, nicht fälschbar),
//! 2. liest seine Team-Rollen in der Einrichtung → `Rolle::aus_team_rollen`,
//! 3. lädt Datenquelle und Stellen der Einrichtung,
//! 4. prüft und wendet die Änderungen mit dem Rust-Kern an (dieselben Regeln wie im Browser),
//! 5. schreibt alle geänderten Zeilen und das Protokoll in **einer** Transaktion.
//!
//! Gleichzeitige Anfragen: Jede Transaktion schreibt auch die Zeile der Einrichtung.
//! Ändert eine zweite Anfrage dieselbe Einrichtung dazwischen, meldet Appwrite beim
//! Abschluss einen Konflikt; dann wird alles neu geladen und noch einmal geprüft
//! (höchstens [`VERSUCHE`] Mal). So entstehen auch bei gleichzeitigen Änderungen keine
//! Kreise im Baum.
//!
//! Konfiguration nur über Umgebungsvariablen (siehe `.env.example`):
//! `ROOTED_DATENBANK_ID` (Standard `rooted`). Endpunkt, Projekt und Schlüssel setzt
//! Appwrite selbst (`APPWRITE_FUNCTION_API_ENDPOINT`, `APPWRITE_FUNCTION_PROJECT_ID`,
//! Kopfzeile `x-appwrite-key` mit den Rechten aus `appwrite.config.json`).

pub mod einrichtung;
pub mod logik;

use appwrite::error::AppwriteError;
use appwrite::query::Query;
use appwrite::services::tables_db::TablesDB;
use appwrite::services::teams::Teams;
use appwrite::Client;
use logik::{Anfrage, PersonenSchreiben, Schreiben};
use openruntimes::{Context, Response};
use rooted_core::aenderung::{wende_alle_an, Anfragefehler, Kontext};
use rooted_core::baum::Stelle;
use rooted_core::berechtigungen::{zeilenrechte, Tabelle};
use rooted_core::rechte::{Akteur, Rolle};
use serde_json::{json, Value};

/// Wie oft bei einem Konflikt (gleichzeitige Änderung) neu versucht wird.
const VERSUCHE: usize = 3;
/// Höchstzahl der Vorgänge je Transaktion im kleinsten Appwrite-Tarif.
const MAX_VORGAENGE: usize = 100;
/// Seitengröße beim Laden der Stellen.
const SEITE: u32 = 500;

/// Einstieg, den die Appwrite-Laufzeit für Rust aufruft.
pub fn main(context: Context) -> Response {
    let laufzeit = match tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
    {
        Ok(l) => l,
        Err(e) => {
            context.error(format!("Laufzeit nicht gestartet: {e}"));
            return fehler(&context, Anfragefehler::Serverfehler);
        }
    };
    // Zweiter Weg: Einrichtung anlegen (nur Label „betreiber“, siehe einrichtung.rs).
    if context.req.path.trim_end_matches('/') == "/einrichtung-anlegen" {
        return match laufzeit.block_on(einrichtung::bearbeite(&context)) {
            Ok(a) => context.res.json(a, None, None),
            Err(f) => {
                let (koerper, status) = f.antwort();
                context.res.json(koerper, Some(status), None)
            }
        };
    }
    match laufzeit.block_on(bearbeite(&context)) {
        Ok(antwort) => context.res.json(antwort, None, None),
        Err(f) => fehler(&context, f),
    }
}

fn fehler(context: &Context, f: Anfragefehler) -> Response {
    let (koerper, status) = logik::fehlerantwort(f);
    context.res.json(koerper, Some(status), None)
}

/// Kopfzeile ohne Rücksicht auf Groß-/Kleinschreibung.
fn kopf<'a>(context: &'a Context, name: &str) -> Option<&'a str> {
    context
        .req
        .headers
        .iter()
        .find(|(k, _)| k.eq_ignore_ascii_case(name))
        .map(|(_, v)| v.as_str())
        .filter(|v| !v.is_empty())
}

/// Protokolliert einen Appwrite-Fehler (ohne Inhalte der Anfrage) und meldet
/// der App nur „Serverfehler“.
fn server<'a>(context: &'a Context, schritt: &str) -> impl Fn(AppwriteError) -> Anfragefehler + 'a {
    let schritt = schritt.to_string();
    move |e| {
        context.error(format!(
            "{schritt}: {} ({})",
            e.get_message(),
            e.status_code()
        ));
        Anfragefehler::Serverfehler
    }
}

async fn bearbeite(context: &Context) -> Result<Value, Anfragefehler> {
    if !context.req.method.eq_ignore_ascii_case("POST") {
        return Err(Anfragefehler::AnfrageUngueltig);
    }
    let nutzer = kopf(context, "x-appwrite-user-id").ok_or(Anfragefehler::NichtAngemeldet)?;
    let anfrage = logik::lies_anfrage(&context.req.body_text())?;

    let schluessel = kopf(context, "x-appwrite-key").ok_or_else(|| {
        context.error("Kein Function-Schlüssel (x-appwrite-key) – Scopes prüfen.");
        Anfragefehler::Serverfehler
    })?;
    let umgebung = |name: &str| std::env::var(name).ok().filter(|v| !v.is_empty());
    let (Some(endpunkt), Some(projekt)) = (
        umgebung("APPWRITE_FUNCTION_API_ENDPOINT"),
        umgebung("APPWRITE_FUNCTION_PROJECT_ID"),
    ) else {
        context.error("Endpunkt oder Projekt fehlt in der Umgebung.");
        return Err(Anfragefehler::Serverfehler);
    };
    let datenbank = umgebung("ROOTED_DATENBANK_ID").unwrap_or_else(|| "rooted".into());
    let client = Client::new()
        .set_endpoint(endpunkt)
        .set_project(projekt)
        .set_key(schluessel);

    let rolle = rolle_im_team(context, &client, &anfrage.einrichtung_id, nutzer).await?;

    for versuch in 1..=VERSUCHE {
        match einmal(context, &client, &datenbank, &anfrage, &rolle, nutzer).await {
            Err(Durchlauf::Konflikt) if versuch < VERSUCHE => {
                context.log(format!("Konflikt, Versuch {versuch} – lade neu."));
            }
            Err(Durchlauf::Konflikt) => return Err(Anfragefehler::Serverfehler),
            Err(Durchlauf::Fehler(f)) => return Err(f),
            Ok(antwort) => return Ok(antwort),
        }
    }
    Err(Anfragefehler::Serverfehler)
}

/// Rolle des Nutzers aus seiner **bestätigten** Mitgliedschaft im Team der Einrichtung.
async fn rolle_im_team(
    context: &Context,
    client: &Client,
    team: &str,
    nutzer: &str,
) -> Result<Rolle, Anfragefehler> {
    let teams = Teams::new(client);
    let liste = teams
        .list_memberships(
            team,
            Some(vec![Query::equal("userId", nutzer).to_string()]),
            None,
            None,
        )
        .await
        .map_err(|e| {
            if e.status_code() == 404 {
                Anfragefehler::EinrichtungUnbekannt
            } else {
                server(context, "Mitgliedschaft lesen")(e)
            }
        })?;
    let mitgliedschaft = liste
        .memberships
        .iter()
        .find(|m| m.user_id == nutzer && m.team_id == team && m.confirm)
        .ok_or(Anfragefehler::KeinMitglied)?;
    Ok(Rolle::aus_team_rollen(&mitgliedschaft.roles))
}

enum Durchlauf {
    /// Jemand anderes hat gleichzeitig geändert → neu laden und erneut prüfen.
    Konflikt,
    Fehler(Anfragefehler),
}

impl From<Anfragefehler> for Durchlauf {
    fn from(f: Anfragefehler) -> Self {
        Durchlauf::Fehler(f)
    }
}

/// Ein Durchlauf: laden, prüfen, in einer Transaktion schreiben.
async fn einmal(
    context: &Context,
    client: &Client,
    db: &str,
    anfrage: &Anfrage,
    rolle: &Rolle,
    nutzer: &str,
) -> Result<Value, Durchlauf> {
    let tabellen = TablesDB::new(client);
    let einrichtung_id = anfrage.einrichtung_id.as_str();
    let einrichtung = tabellen
        .get_row(db, Tabelle::Einrichtungen.id(), einrichtung_id, None, None)
        .await
        .map_err(|e| {
            if e.status_code() == 404 {
                Anfragefehler::EinrichtungUnbekannt
            } else {
                server(context, "Einrichtung lesen")(e)
            }
        })?;
    let modus = logik::datenquelle(&einrichtung.data);
    let vorher = lade_stellen(context, &tabellen, db, einrichtung_id).await?;

    let mut nachher = vorher.clone();
    let kontext = Kontext {
        akteur: Akteur::Nutzer(rolle),
        modus,
    };
    let ergebnisse = wende_alle_an(&mut nachher, &anfrage.aenderungen, kontext);
    let mut plan = logik::plane(einrichtung_id, &vorher, &nachher, &anfrage.titel);
    plan.extend(logik::plane_inhalt(
        &nachher,
        &anfrage.aenderungen,
        &ergebnisse,
    ));
    // Personen und Besetzungen nur laden, wenn sie gebraucht werden (Person gesetzt oder Stelle entfernt).
    let personen_plan =
        if logik::braucht_besetzungen(&vorher, &nachher, &anfrage.aenderungen, &ergebnisse) {
            let (besetzungen, personen_ids) =
                lade_besetzungen(context, &tabellen, db, einrichtung_id).await?;
            logik::plane_personen(
                einrichtung_id,
                &vorher,
                &nachher,
                &anfrage.aenderungen,
                &ergebnisse,
                &besetzungen,
                &personen_ids,
            )
        } else {
            Vec::new()
        };
    if plan.is_empty() && personen_plan.is_empty() {
        return Ok(logik::antwort(&ergebnisse));
    }
    let protokolle: Vec<Value> = anfrage
        .aenderungen
        .iter()
        .zip(&ergebnisse)
        .filter(|(_, e)| e.is_ok())
        .map(|(a, _)| logik::protokoll(einrichtung_id, nutzer, a))
        .collect();
    // +1 für die Einrichtungszeile (Schutz vor gleichzeitigen Änderungen).
    if plan.len() + personen_plan.len() + protokolle.len() + 1 > MAX_VORGAENGE {
        return Err(Anfragefehler::AnfrageZuGross.into());
    }

    let rechte_stelle = zeilenrechte(Tabelle::Stellen, einrichtung_id)
        .map_err(|_| Anfragefehler::AnfrageUngueltig)?;
    let rechte_person = zeilenrechte(Tabelle::Personen, einrichtung_id)
        .map_err(|_| Anfragefehler::AnfrageUngueltig)?;
    let rechte_besetzung = zeilenrechte(Tabelle::Besetzungen, einrichtung_id)
        .map_err(|_| Anfragefehler::AnfrageUngueltig)?;
    let rechte_protokoll = zeilenrechte(Tabelle::Aenderungen, einrichtung_id)
        .map_err(|_| Anfragefehler::AnfrageUngueltig)?;
    let datenquelle_alt = einrichtung
        .data
        .get("datenquelle")
        .cloned()
        .unwrap_or(json!("manuell"));

    let tx = tabellen
        .create_transaction(Some(60))
        .await
        .map_err(server(context, "Transaktion anlegen"))?;
    let t = Some(tx.id.as_str());
    let stellen = Tabelle::Stellen.id();
    // Jeder Vorgang wird nur vorgemerkt; geschrieben wird erst beim Abschluss – alles oder nichts.
    let ergebnis = async {
        for s in &plan {
            match s {
                Schreiben::Anlegen { id, daten } => {
                    let r = Some(rechte_stelle.clone());
                    tabellen
                        .create_row(db, stellen, id, daten.clone(), r, t)
                        .await?;
                }
                Schreiben::Aendern { id, daten } => {
                    tabellen
                        .update_row(db, stellen, id, Some(daten.clone()), None, t)
                        .await?;
                }
                Schreiben::Loeschen { id } => tabellen.delete_row(db, stellen, id, t).await?,
            }
        }
        let (personen, besetzungen) = (Tabelle::Personen.id(), Tabelle::Besetzungen.id());
        for v in &personen_plan {
            match v {
                PersonenSchreiben::PersonAnlegen { id, daten } => {
                    let r = Some(rechte_person.clone());
                    tabellen
                        .create_row(db, personen, id, daten.clone(), r, t)
                        .await?;
                }
                PersonenSchreiben::PersonAendern { id, daten } => {
                    tabellen
                        .update_row(db, personen, id, Some(daten.clone()), None, t)
                        .await?;
                }
                PersonenSchreiben::PersonLoeschen { id } => {
                    tabellen.delete_row(db, personen, id, t).await?
                }
                PersonenSchreiben::BesetzungAnlegen { id, daten } => {
                    let r = Some(rechte_besetzung.clone());
                    tabellen
                        .create_row(db, besetzungen, id, daten.clone(), r, t)
                        .await?;
                }
                PersonenSchreiben::BesetzungLoeschen { id } => {
                    tabellen.delete_row(db, besetzungen, id, t).await?
                }
            }
        }
        for p in protokolle {
            let r = Some(rechte_protokoll.clone());
            tabellen
                .create_row(db, Tabelle::Aenderungen.id(), "unique()", p, r, t)
                .await?;
        }
        // Die Einrichtungszeile mit unverändertem Wert „berühren“: Jede Strukturänderung
        // betrifft so dieselbe Zeile, und Appwrite erkennt gleichzeitige Änderungen.
        let d = Some(json!({ "datenquelle": datenquelle_alt }));
        tabellen
            .update_row(db, Tabelle::Einrichtungen.id(), einrichtung_id, d, None, t)
            .await?;
        tabellen.update_transaction(&tx.id, Some(true), None).await
    }
    .await;
    match ergebnis {
        Ok(_) => Ok(logik::antwort(&ergebnisse)),
        Err(e) => {
            // Aufräumen; scheitert das, läuft die Transaktion nach 60 s von selbst ab.
            let _ = tabellen.update_transaction(&tx.id, None, Some(true)).await;
            if e.status_code() == 409 {
                Err(Durchlauf::Konflikt)
            } else {
                Err(server(context, "Schreiben")(e).into())
            }
        }
    }
}

/// Alle Stellen der Einrichtung, seitenweise (stabile Reihenfolge über `$id`).
async fn lade_stellen(
    context: &Context,
    tabellen: &TablesDB,
    db: &str,
    einrichtung_id: &str,
) -> Result<Vec<Stelle>, Anfragefehler> {
    let mut stellen = Vec::new();
    let mut nach: Option<String> = None;
    loop {
        let mut abfragen = vec![
            Query::equal("einrichtung_id", einrichtung_id).to_string(),
            Query::order_asc("$id").to_string(),
            Query::limit(SEITE).to_string(),
        ];
        if let Some(id) = &nach {
            abfragen.push(Query::cursor_after(id.clone()).to_string());
        }
        let seite = tabellen
            .list_rows(
                db,
                Tabelle::Stellen.id(),
                Some(abfragen),
                None,
                Some(false),
                None,
            )
            .await
            .map_err(server(context, "Stellen lesen"))?;
        let anzahl = seite.rows.len();
        for z in &seite.rows {
            stellen.push(logik::stelle_aus_zeile(&z.id, &z.data));
        }
        if stellen.len() > logik::MAX_STELLEN {
            context.error("Zu viele Stellen in der Einrichtung.");
            return Err(Anfragefehler::Serverfehler);
        }
        if anzahl < SEITE as usize {
            return Ok(stellen);
        }
        nach = seite.rows.last().map(|z| z.id.clone());
    }
}

/// Alle Besetzungen der Einrichtung und die Kennungen ihrer Personen (seitenweise gelesen).
async fn lade_besetzungen(
    context: &Context,
    tabellen: &TablesDB,
    db: &str,
    einrichtung_id: &str,
) -> Result<
    (
        Vec<logik::BesetzungsZeile>,
        std::collections::HashSet<String>,
    ),
    Anfragefehler,
> {
    let mut besetzungen = Vec::new();
    let mut personen = std::collections::HashSet::new();
    let mut nach: Option<String> = None;
    // Personen: nur die Kennungen (für neue, freie Kennungen), Besetzungen: vollständig.
    for tabelle in [Tabelle::Besetzungen, Tabelle::Personen] {
        nach.take();
        loop {
            let mut abfragen = vec![
                Query::equal("einrichtung_id", einrichtung_id).to_string(),
                Query::order_asc("$id").to_string(),
                Query::limit(SEITE).to_string(),
            ];
            if let Some(id) = &nach {
                abfragen.push(Query::cursor_after(id.clone()).to_string());
            }
            let seite = tabellen
                .list_rows(db, tabelle.id(), Some(abfragen), None, Some(false), None)
                .await
                .map_err(server(context, "Besetzungen lesen"))?;
            let anzahl = seite.rows.len();
            for z in &seite.rows {
                if tabelle == Tabelle::Besetzungen {
                    besetzungen.push(logik::besetzung_aus_zeile(&z.id, &z.data));
                } else {
                    personen.insert(z.id.clone());
                }
            }
            if besetzungen.len() > logik::MAX_STELLEN * 10
                || personen.len() > logik::MAX_STELLEN * 10
            {
                context.error("Zu viele Personen in der Einrichtung.");
                return Err(Anfragefehler::Serverfehler);
            }
            if anzahl < SEITE as usize {
                break;
            }
            nach = seite.rows.last().map(|z| z.id.clone());
        }
    }
    Ok((besetzungen, personen))
}
