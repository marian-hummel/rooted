// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Appwrite-Function `aufraeumen` – hält bei **jeder Site** des Projekts nur die neuesten
//! [`logik::BEHALTEN`] Deployments und löscht ältere (Zeitplan: stündlich, siehe
//! `appwrite.config.json`).
//!
//! Warum eine Function? Appwrite kann Deployments nur nach Alter in Tagen
//! (`deploymentRetention`) aufräumen, nicht nach Anzahl.
//!
//! Sicherheit: Das aktive Deployment und laufende Bauten bleiben immer erhalten
//! (siehe [`logik::zu_loeschen`]). Die Function braucht nur die Rechte `sites.read` und
//! `sites.write`; Endpunkt, Projekt und Schlüssel setzt Appwrite pro Aufruf selbst
//! (`APPWRITE_FUNCTION_API_ENDPOINT`, `APPWRITE_FUNCTION_PROJECT_ID`, Kopfzeile
//! `x-appwrite-key`). Es sind keine eigenen Zugangsdaten nötig.

pub mod logik;

use appwrite::enums::DeploymentStatus;
use appwrite::query::Query;
use appwrite::services::sites::Sites;
use appwrite::Client;
use logik::{zu_loeschen, Eintrag, BEHALTEN};
use openruntimes::{Context, Response};

/// Seitengröße beim Laden (Appwrite-Höchstwert je Abfrage).
const SEITE: u32 = 100;
/// Sicherung gegen Endlosschleifen: höchstens so viele Seiten je Site.
const MAX_SEITEN: u32 = 50;

/// Einstieg, den die Appwrite-Laufzeit für Rust aufruft.
pub fn main(context: Context) -> Response {
    let laufzeit = match tokio::runtime::Builder::new_current_thread().enable_all().build() {
        Ok(l) => l,
        Err(e) => {
            context.error(format!("Laufzeit nicht gestartet: {e}"));
            return context.res.text("Fehler", Some(500), None);
        }
    };
    match laufzeit.block_on(raeume_auf(&context)) {
        Ok(anzahl) => {
            context.log(format!("Fertig: {anzahl} alte Deployments gelöscht."));
            context.res.text(format!("{anzahl} gelöscht"), None, None)
        }
        Err(text) => {
            context.error(text);
            context.res.text("Fehler", Some(500), None)
        }
    }
}

async fn raeume_auf(context: &Context) -> Result<usize, String> {
    let schluessel = context
        .req
        .headers
        .iter()
        .find(|(k, _)| k.eq_ignore_ascii_case("x-appwrite-key"))
        .map(|(_, v)| v.clone())
        .filter(|v| !v.is_empty())
        .ok_or("Kein Function-Schlüssel (x-appwrite-key) – Scopes prüfen.")?;
    let umgebung = |name: &str| std::env::var(name).ok().filter(|v| !v.is_empty());
    let (Some(endpunkt), Some(projekt)) = (
        umgebung("APPWRITE_FUNCTION_API_ENDPOINT"),
        umgebung("APPWRITE_FUNCTION_PROJECT_ID"),
    ) else {
        return Err("Appwrite-Umgebungsvariablen fehlen.".into());
    };
    let client = Client::new().set_endpoint(endpunkt).set_project(projekt).set_key(schluessel);
    let sites = Sites::new(&client);

    let mut geloescht = 0;
    let liste = sites.list(Some(vec![Query::limit(SEITE).to_string()]), None, Some(false)).await
        .map_err(|e| format!("Sites nicht lesbar: {e}"))?;
    for site in liste.sites {
        // Fehler bei einer Site sollen die anderen nicht aufhalten.
        match raeume_site_auf(context, &sites, &site.id, &site.deployment_id).await {
            Ok(n) => geloescht += n,
            Err(e) => context.error(format!("Site {}: {e}", site.id)),
        }
    }
    Ok(geloescht)
}

async fn raeume_site_auf(
    context: &Context,
    sites: &Sites,
    site_id: &str,
    aktiv: &str,
) -> Result<usize, String> {
    let mut eintraege = Vec::new();
    for seite in 0..MAX_SEITEN {
        let antwort = sites
            .list_deployments(
                site_id,
                Some(vec![
                    Query::order_desc("$createdAt").to_string(),
                    Query::limit(SEITE).to_string(),
                    Query::offset(seite * SEITE).to_string(),
                ]),
                None,
                Some(false),
            )
            .await
            .map_err(|e| format!("Deployments nicht lesbar: {e}"))?;
        let anzahl = antwort.deployments.len();
        eintraege.extend(antwort.deployments.into_iter().map(|d| Eintrag {
            id: d.id,
            erstellt: d.created_at,
            abgeschlossen: matches!(
                d.status,
                DeploymentStatus::Ready | DeploymentStatus::Failed | DeploymentStatus::Canceled
            ),
        }));
        if anzahl < SEITE as usize {
            break;
        }
    }
    let mut n = 0;
    for id in zu_loeschen(&eintraege, aktiv, BEHALTEN) {
        sites
            .delete_deployment(site_id, &id)
            .await
            .map_err(|e| format!("Löschen von {id} fehlgeschlagen: {e}"))?;
        context.log(format!("Site {site_id}: Deployment {id} gelöscht."));
        n += 1;
    }
    Ok(n)
}
