// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Appwrite Function `cleanup` – keeps only the newest [`logic::KEEP`] deployments of **every
//! site and every Function** in the project and deletes older ones (schedule: every 60 minutes,
//! see `appwrite.config.json`).
//!
//! Why? Every push creates a deployment (a Next.js site takes about 160 MB). Without cleanup,
//! the storage of the Appwrite plan fills up quickly, and Appwrite then blocks API access for the
//! whole project. Appwrite itself can only clean up by age in days (`deploymentRetention`), not
//! by count.
//!
//! Safety: the active deployment, running builds and, for the branches `main` and `dev`, the
//! newest ready deployment always stay (see [`logic::to_delete`]). So the two test addresses
//! always show something. The Function only needs the scopes `sites.read`, `sites.write`,
//! `functions.read` and `functions.write`; Appwrite sets endpoint, project and key on every call
//! (`APPWRITE_FUNCTION_API_ENDPOINT`, `APPWRITE_FUNCTION_PROJECT_ID`, header `x-appwrite-key`).
//! No credentials of our own are needed.

pub mod logic;

use appwrite::enums::DeploymentStatus;
use appwrite::models::Deployment;
use appwrite::query::Query;
use appwrite::services::functions::Functions;
use appwrite::services::sites::Sites;
use appwrite::Client;
use logic::{to_delete, Entry, KEEP};
use openruntimes::{Context, Response};

/// Page size when loading (Appwrite's maximum per query).
const PAGE_SIZE: u32 = 100;
/// Guard against endless loops: at most this many pages per site or Function.
const MAX_PAGES: u32 = 50;

/// Entry point that the Appwrite runtime for Rust calls.
pub fn main(context: Context) -> Response {
    let runtime = match tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
    {
        Ok(r) => r,
        Err(e) => {
            context.error(format!("Could not start runtime: {e}"));
            return context.res.text("Error", Some(500), None);
        }
    };
    match runtime.block_on(clean_up(&context)) {
        Ok(count) => {
            context.log(format!("Done: deleted {count} old deployments."));
            context.res.text(format!("{count} deleted"), None, None)
        }
        Err(text) => {
            context.error(text);
            context.res.text("Error", Some(500), None)
        }
    }
}

/// Who owns the deployments: a site or a Function.
enum Owner<'a> {
    Site(&'a Sites),
    Function(&'a Functions),
}

impl Owner<'_> {
    fn kind(&self) -> &'static str {
        match self {
            Owner::Site(_) => "Site",
            Owner::Function(_) => "Function",
        }
    }

    async fn page(&self, id: &str, number: u32) -> Result<Vec<Deployment>, String> {
        let queries = Some(vec![
            Query::order_desc("$createdAt").to_string(),
            Query::limit(PAGE_SIZE).to_string(),
            Query::offset(number * PAGE_SIZE).to_string(),
        ]);
        let list = match self {
            Owner::Site(s) => s.list_deployments(id, queries, None, Some(false)).await,
            Owner::Function(f) => f.list_deployments(id, queries, None, Some(false)).await,
        };
        list.map(|l| l.deployments)
            .map_err(|e| format!("Could not read deployments: {e}"))
    }

    async fn delete(&self, id: &str, deployment: &str) -> Result<(), String> {
        let result = match self {
            Owner::Site(s) => s.delete_deployment(id, deployment).await,
            Owner::Function(f) => f.delete_deployment(id, deployment).await,
        };
        result.map_err(|e| format!("Could not delete {deployment}: {e}"))
    }
}

async fn clean_up(context: &Context) -> Result<usize, String> {
    let key = context
        .req
        .headers
        .iter()
        .find(|(k, _)| k.eq_ignore_ascii_case("x-appwrite-key"))
        .map(|(_, v)| v.clone())
        .filter(|v| !v.is_empty())
        .ok_or("No Function key (x-appwrite-key) – check the scopes.")?;
    let env = |name: &str| std::env::var(name).ok().filter(|v| !v.is_empty());
    let (Some(endpoint), Some(project)) = (
        env("APPWRITE_FUNCTION_API_ENDPOINT"),
        env("APPWRITE_FUNCTION_PROJECT_ID"),
    ) else {
        return Err("Appwrite environment variables are missing.".into());
    };
    let client = Client::new()
        .set_endpoint(endpoint)
        .set_project(project)
        .set_key(key);
    let sites = Sites::new(&client);
    let functions = Functions::new(&client);
    let all = Some(vec![Query::limit(PAGE_SIZE).to_string()]);

    // Collect (owner, ID, active deployment) for all sites and Functions.
    let mut targets = Vec::new();
    match sites.list(all.clone(), None, Some(false)).await {
        Ok(l) => targets.extend(
            l.sites
                .into_iter()
                .map(|s| (Owner::Site(&sites), s.id, s.deployment_id)),
        ),
        Err(e) => context.error(format!("Could not read sites: {e}")),
    }
    match functions.list(all, None, Some(false)).await {
        Ok(l) => targets.extend(
            l.functions
                .into_iter()
                .map(|f| (Owner::Function(&functions), f.id, f.deployment_id)),
        ),
        Err(e) => context.error(format!("Could not read Functions: {e}")),
    }
    if targets.is_empty() {
        return Err("Could read neither sites nor Functions – check the scopes.".into());
    }

    let mut deleted = 0;
    for (owner, id, active) in &targets {
        // An error with one target must not stop the others.
        match clean_up_one(context, owner, id, active).await {
            Ok(n) => deleted += n,
            Err(e) => context.error(format!("{} {id}: {e}", owner.kind())),
        }
    }
    Ok(deleted)
}

async fn clean_up_one(
    context: &Context,
    owner: &Owner<'_>,
    id: &str,
    active: &str,
) -> Result<usize, String> {
    let mut entries = Vec::new();
    for number in 0..MAX_PAGES {
        let deployments = owner.page(id, number).await?;
        let count = deployments.len();
        entries.extend(deployments.into_iter().map(|d| Entry {
            id: d.id,
            created: d.created_at,
            finished: matches!(
                d.status,
                DeploymentStatus::Ready | DeploymentStatus::Failed | DeploymentStatus::Canceled
            ),
            ready: matches!(d.status, DeploymentStatus::Ready),
            branch: d.provider_branch,
        }));
        if count < PAGE_SIZE as usize {
            break;
        }
    }
    let mut n = 0;
    for deployment in to_delete(&entries, active, KEEP) {
        // When two runs happen at the same time (one event per new deployment), a deployment can
        // already be gone. That is no reason to leave the others in place.
        if let Err(e) = owner.delete(id, &deployment).await {
            context.error(format!("{} {id}: {e}", owner.kind()));
            continue;
        }
        context.log(format!(
            "{} {id}: deleted deployment {deployment}.",
            owner.kind()
        ));
        n += 1;
    }
    Ok(n)
}
