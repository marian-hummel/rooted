// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Appwrite-Function `aufraeumen` – hält bei **jeder Site und jeder Function** des Projekts nur
//! die neuesten [`logik::BEHALTEN`] Deployments und löscht ältere (Zeitplan: alle 60 Minuten,
//! siehe `appwrite.config.json`).
//!
//! Warum? Jeder Push erzeugt ein Deployment (eine Next.js-Site belegt rund 160 MB). Ohne
//! Aufräumen ist der Speicher des Appwrite-Tarifs schnell voll, und Appwrite sperrt dann den
//! API-Zugang des ganzen Projekts. Appwrite selbst kann nur nach Alter in Tagen aufräumen
//! (`deploymentRetention`), nicht nach Anzahl.
//!
//! Sicherheit: Das aktive Deployment, laufende Bauten und je Zweig `main` und `dev` der neueste
//! fertige Stand bleiben immer erhalten (siehe [`logik::zu_loeschen`]). So zeigen die beiden
//! Test-Adressen immer etwas. Die Function braucht nur die Rechte `sites.read`,
//! `sites.write`, `functions.read` und `functions.write`; Endpunkt, Projekt und Schlüssel setzt
//! Appwrite pro Aufruf selbst (`APPWRITE_FUNCTION_API_ENDPOINT`, `APPWRITE_FUNCTION_PROJECT_ID`,
//! Kopfzeile `x-appwrite-key`). Es sind keine eigenen Zugangsdaten nötig.

pub mod logik;

use appwrite::enums::DeploymentStatus;
use appwrite::models::Deployment;
use appwrite::query::Query;
use appwrite::services::functions::Functions;
use appwrite::services::sites::Sites;
use appwrite::Client;
use logik::{zu_loeschen, Eintrag, BEHALTEN};
use openruntimes::{Context, Response};

/// Seitengröße beim Laden (Appwrite-Höchstwert je Abfrage).
const SEITE: u32 = 100;
/// Sicherung gegen Endlosschleifen: höchstens so viele Seiten je Site bzw. Function.
const MAX_SEITEN: u32 = 50;

/// Einstieg, den die Appwrite-Laufzeit für Rust aufruft.
pub fn main(context: Context) -> Response {
    let laufzeit = match tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
    {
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

/// Wem die Deployments gehören: einer Site oder einer Function.
enum Besitzer<'a> {
    Site(&'a Sites),
    Function(&'a Functions),
}

impl Besitzer<'_> {
    fn art(&self) -> &'static str {
        match self {
            Besitzer::Site(_) => "Site",
            Besitzer::Function(_) => "Function",
        }
    }

    async fn seite(&self, id: &str, nummer: u32) -> Result<Vec<Deployment>, String> {
        let abfrage = Some(vec![
            Query::order_desc("$createdAt").to_string(),
            Query::limit(SEITE).to_string(),
            Query::offset(nummer * SEITE).to_string(),
        ]);
        let liste = match self {
            Besitzer::Site(s) => s.list_deployments(id, abfrage, None, Some(false)).await,
            Besitzer::Function(f) => f.list_deployments(id, abfrage, None, Some(false)).await,
        };
        liste
            .map(|l| l.deployments)
            .map_err(|e| format!("Deployments nicht lesbar: {e}"))
    }

    async fn loesche(&self, id: &str, deployment: &str) -> Result<(), String> {
        let ergebnis = match self {
            Besitzer::Site(s) => s.delete_deployment(id, deployment).await,
            Besitzer::Function(f) => f.delete_deployment(id, deployment).await,
        };
        ergebnis.map_err(|e| format!("Löschen von {deployment} fehlgeschlagen: {e}"))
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
    let client = Client::new()
        .set_endpoint(endpunkt)
        .set_project(projekt)
        .set_key(schluessel);
    let sites = Sites::new(&client);
    let functions = Functions::new(&client);
    let alle = Some(vec![Query::limit(SEITE).to_string()]);

    // (Besitzer, ID, aktives Deployment) für alle Sites und Functions sammeln.
    let mut ziele = Vec::new();
    match sites.list(alle.clone(), None, Some(false)).await {
        Ok(l) => ziele.extend(
            l.sites
                .into_iter()
                .map(|s| (Besitzer::Site(&sites), s.id, s.deployment_id)),
        ),
        Err(e) => context.error(format!("Sites nicht lesbar: {e}")),
    }
    match functions.list(alle, None, Some(false)).await {
        Ok(l) => ziele.extend(
            l.functions
                .into_iter()
                .map(|f| (Besitzer::Function(&functions), f.id, f.deployment_id)),
        ),
        Err(e) => context.error(format!("Functions nicht lesbar: {e}")),
    }
    if ziele.is_empty() {
        return Err("Weder Sites noch Functions lesbar – Scopes prüfen.".into());
    }

    let mut geloescht = 0;
    for (besitzer, id, aktiv) in &ziele {
        // Fehler bei einem Eintrag sollen die anderen nicht aufhalten.
        match raeume_einen_auf(context, besitzer, id, aktiv).await {
            Ok(n) => geloescht += n,
            Err(e) => context.error(format!("{} {id}: {e}", besitzer.art())),
        }
    }
    Ok(geloescht)
}

async fn raeume_einen_auf(
    context: &Context,
    besitzer: &Besitzer<'_>,
    id: &str,
    aktiv: &str,
) -> Result<usize, String> {
    let mut eintraege = Vec::new();
    for nummer in 0..MAX_SEITEN {
        let deployments = besitzer.seite(id, nummer).await?;
        let anzahl = deployments.len();
        eintraege.extend(deployments.into_iter().map(|d| Eintrag {
            id: d.id,
            erstellt: d.created_at,
            abgeschlossen: matches!(
                d.status,
                DeploymentStatus::Ready | DeploymentStatus::Failed | DeploymentStatus::Canceled
            ),
            bereit: matches!(d.status, DeploymentStatus::Ready),
            zweig: d.provider_branch,
        }));
        if anzahl < SEITE as usize {
            break;
        }
    }
    let mut n = 0;
    for deployment in zu_loeschen(&eintraege, aktiv, BEHALTEN) {
        // Laufen zwei Aufrufe gleichzeitig (ein Ereignis je neuem Deployment), kann ein
        // Deployment schon weg sein. Das ist kein Grund, die übrigen stehen zu lassen.
        if let Err(e) = besitzer.loesche(id, &deployment).await {
            context.error(format!("{} {id}: {e}", besitzer.art()));
            continue;
        }
        context.log(format!(
            "{} {id}: Deployment {deployment} gelöscht.",
            besitzer.art()
        ));
        n += 1;
    }
    Ok(n)
}
