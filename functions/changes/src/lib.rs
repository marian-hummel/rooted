// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Appwrite Function `changes` – the **one** write path for the structure.
//!
//! The app sends a list of changes (`POST`, JSON, see [`logic::Request`]).
//! The Function
//! 1. knows the caller from `x-appwrite-user-id` (set by Appwrite itself, cannot be faked),
//! 2. reads the caller's team roles in the organization → `Role::from_team_roles`,
//! 3. loads the data source and the positions of the organization,
//! 4. checks and applies the changes with the Rust core (the same rules as in the browser),
//! 5. writes all changed rows and the log in **one** transaction.
//!
//! Requests at the same time: every transaction also writes the organization row.
//! If a second request changes the same organization in between, Appwrite reports a
//! conflict when committing; then everything is loaded again and checked again
//! (at most [`ATTEMPTS`] times). So even changes at the same time never create
//! cycles in the tree.
//!
//! Configuration only through environment variables (see `.env.example`):
//! `ROOTED_DATABASE_ID` (default `rooted`). Appwrite sets endpoint, project and key itself
//! (`APPWRITE_FUNCTION_API_ENDPOINT`, `APPWRITE_FUNCTION_PROJECT_ID`,
//! header `x-appwrite-key` with the scopes from `appwrite.config.json`).

pub mod logic;
pub mod organization;

use appwrite::error::AppwriteError;
use appwrite::id::ID;
use appwrite::query::Query;
use appwrite::services::tables_db::TablesDB;
use appwrite::services::teams::Teams;
use appwrite::Client;
use logic::{PeopleWrite, PositionWrite, Request};
use openruntimes::{Context, Response};
use rooted_core::access::{row_permissions, Table};
use rooted_core::change::{self, apply_all, RequestError};
use rooted_core::permissions::{Actor, Role};
use rooted_core::tree::Position;
use serde_json::{json, Value};

/// How often to retry after a conflict (a change at the same time).
const ATTEMPTS: usize = 3;
/// Maximum number of operations per transaction in the smallest Appwrite plan.
const MAX_OPERATIONS: usize = 100;
/// Page size when loading positions.
const PAGE_SIZE: u32 = 500;
/// Seconds until Appwrite drops an unfinished transaction by itself.
const TRANSACTION_TTL_SECONDS: i64 = 60;
/// At most this many people and assignments per position are loaded (protection against overload).
const MAX_PEOPLE_PER_POSITION: usize = 10;
/// Database ID if `ROOTED_DATABASE_ID` is not set.
const DEFAULT_DATABASE_ID: &str = "rooted";
/// Extra path for creating an organization (see `organization.rs`).
const CREATE_ORGANIZATION_PATH: &str = "/create-organization";

/// Entry point that the Appwrite runtime for Rust calls.
pub fn main(context: Context) -> Response {
    let runtime = match tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
    {
        Ok(r) => r,
        Err(e) => {
            context.error(format!("Could not start runtime: {e}"));
            return error(&context, RequestError::ServerError);
        }
    };
    // Second path: create an organization (only label "operator", see organization.rs).
    if context.req.path.trim_end_matches('/') == CREATE_ORGANIZATION_PATH {
        return match runtime.block_on(organization::handle(&context)) {
            Ok(answer) => context.res.json(answer, None, None),
            Err(e) => {
                let (body, status) = e.response();
                context.res.json(body, Some(status), None)
            }
        };
    }
    match runtime.block_on(handle(&context)) {
        Ok(answer) => context.res.json(answer, None, None),
        Err(e) => error(&context, e),
    }
}

fn error(context: &Context, e: RequestError) -> Response {
    let (body, status) = logic::error_response(e);
    context.res.json(body, Some(status), None)
}

/// Request header, ignoring upper and lower case.
fn header<'a>(context: &'a Context, name: &str) -> Option<&'a str> {
    context
        .req
        .headers
        .iter()
        .find(|(k, _)| k.eq_ignore_ascii_case(name))
        .map(|(_, v)| v.as_str())
        .filter(|v| !v.is_empty())
}

/// Logs an Appwrite error (without the content of the request) and only reports
/// "server error" to the app.
fn server<'a>(context: &'a Context, step: &str) -> impl Fn(AppwriteError) -> RequestError + 'a {
    let step = step.to_string();
    move |e| {
        context.error(format!("{step}: {} ({})", e.get_message(), e.status_code()));
        RequestError::ServerError
    }
}

async fn handle(context: &Context) -> Result<Value, RequestError> {
    if !context.req.method.eq_ignore_ascii_case("POST") {
        return Err(RequestError::InvalidRequest);
    }
    let user = header(context, "x-appwrite-user-id").ok_or(RequestError::NotSignedIn)?;
    let request = logic::read_request(&context.req.body_text())?;

    let key = header(context, "x-appwrite-key").ok_or_else(|| {
        context.error("No Function key (x-appwrite-key) – check the scopes.");
        RequestError::ServerError
    })?;
    let env = |name: &str| std::env::var(name).ok().filter(|v| !v.is_empty());
    let (Some(endpoint), Some(project)) = (
        env("APPWRITE_FUNCTION_API_ENDPOINT"),
        env("APPWRITE_FUNCTION_PROJECT_ID"),
    ) else {
        context.error("Endpoint or project is missing in the environment.");
        return Err(RequestError::ServerError);
    };
    let database = env("ROOTED_DATABASE_ID").unwrap_or_else(|| DEFAULT_DATABASE_ID.into());
    let client = Client::new()
        .set_endpoint(endpoint)
        .set_project(project)
        .set_key(key);

    let (role, team_created_at) =
        role_in_team(context, &client, &request.organization_id, user).await?;

    for attempt in 1..=ATTEMPTS {
        let member = Member {
            role: &role,
            user,
            team_created_at: &team_created_at,
        };
        match run_once(context, &client, &database, &request, member).await {
            Err(Attempt::Conflict) if attempt < ATTEMPTS => {
                context.log(format!("Conflict, attempt {attempt} – loading again."));
            }
            Err(Attempt::Conflict) => return Err(RequestError::ServerError),
            Err(Attempt::Failed(e)) => return Err(e),
            Ok(answer) => return Ok(answer),
        }
    }
    Err(RequestError::ServerError)
}

/// The caller: their role, user ID and when the organization's team was created.
#[derive(Clone, Copy)]
struct Member<'a> {
    role: &'a Role,
    user: &'a str,
    team_created_at: &'a str,
}

/// Role of the user from their **confirmed** membership in the organization's team, and the
/// creation time of the team (to check that it is the original team, #170).
async fn role_in_team(
    context: &Context,
    client: &Client,
    team: &str,
    user: &str,
) -> Result<(Role, String), RequestError> {
    let teams = Teams::new(client);
    let team_created_at = teams
        .get(team)
        .await
        .map_err(|e| {
            if e.status_code() == 404 {
                RequestError::UnknownOrganization
            } else {
                server(context, "Read team")(e)
            }
        })?
        .created_at;
    let list = teams
        .list_memberships(
            team,
            Some(vec![Query::equal("userId", user).to_string()]),
            None,
            None,
        )
        .await
        .map_err(|e| {
            if e.status_code() == 404 {
                RequestError::UnknownOrganization
            } else {
                server(context, "Read membership")(e)
            }
        })?;
    let membership = list
        .memberships
        .iter()
        .find(|m| m.user_id == user && m.team_id == team && m.confirm)
        .ok_or(RequestError::NotAMember)?;
    Ok((Role::from_team_roles(&membership.roles), team_created_at))
}

/// Why one attempt did not finish.
enum Attempt {
    /// Someone else changed something at the same time → load again and check again.
    Conflict,
    Failed(RequestError),
}

impl From<RequestError> for Attempt {
    fn from(e: RequestError) -> Self {
        Attempt::Failed(e)
    }
}

/// One attempt: load, check, write in one transaction.
async fn run_once(
    context: &Context,
    client: &Client,
    db: &str,
    request: &Request,
    member: Member<'_>,
) -> Result<Value, Attempt> {
    let Member { role, user, .. } = member;
    let tables = TablesDB::new(client);
    let organization_id = request.organization_id.as_str();
    let organization = tables
        .get_row(db, Table::Organizations.id(), organization_id, None, None)
        .await
        .map_err(|e| {
            if e.status_code() == 404 {
                RequestError::UnknownOrganization
            } else {
                server(context, "Read organization")(e)
            }
        })?;
    // A team with the same ID that was created after the organization is not the original
    // team (it was deleted and made again): its members must not reach the old rows (#170).
    if !logic::team_is_original(member.team_created_at, &organization.created_at) {
        context.error("The team is newer than the organization – refused (team was made again?).");
        return Err(RequestError::NotAMember.into());
    }
    let mode = logic::data_source(&organization.data);
    let before = load_positions(context, &tables, db, organization_id).await?;

    let mut after = before.clone();
    let change_context = change::Context {
        actor: Actor::User(role),
        mode,
    };
    let results = apply_all(&mut after, &request.changes, change_context);
    let mut plan = logic::plan_positions(organization_id, &before, &after, &request.titles);
    plan.extend(logic::plan_content(&after, &request.changes, &results));
    // Load people and assignments only when needed (person set or position removed).
    let people_plan = if logic::needs_assignments(&before, &after, &request.changes, &results) {
        let assignments = load_assignments(context, &tables, db, organization_id).await?;
        logic::plan_people(
            organization_id,
            &before,
            &after,
            &request.changes,
            &results,
            &assignments,
            &mut ID::unique,
        )
    } else {
        Vec::new()
    };
    if plan.is_empty() && people_plan.is_empty() {
        return Ok(logic::response(&results));
    }
    let log_rows: Vec<Value> = request
        .changes
        .iter()
        .zip(&results)
        .filter(|(_, r)| r.is_ok())
        .map(|(c, _)| logic::log_row(organization_id, user, c))
        .collect();
    // +1 for the organization row (protection against changes at the same time).
    if plan.len() + people_plan.len() + log_rows.len() + 1 > MAX_OPERATIONS {
        return Err(RequestError::RequestTooLarge.into());
    }

    let permissions_for =
        |table| row_permissions(table, organization_id).map_err(|_| RequestError::InvalidRequest);
    let position_permissions = permissions_for(Table::Positions)?;
    let person_permissions = permissions_for(Table::People)?;
    let assignment_permissions = permissions_for(Table::Assignments)?;
    let log_permissions = permissions_for(Table::ChangeLog)?;
    let old_data_source = organization
        .data
        .get("data_source")
        .cloned()
        .unwrap_or(json!("manual"));

    let tx = tables
        .create_transaction(Some(TRANSACTION_TTL_SECONDS))
        .await
        .map_err(server(context, "Create transaction"))?;
    let t = Some(tx.id.as_str());
    let positions = Table::Positions.id();
    // Each operation is only staged; it is written on commit – all or nothing.
    let result = async {
        for w in &plan {
            match w {
                PositionWrite::Create { id, data } => {
                    let p = Some(position_permissions.clone());
                    tables
                        .create_row(db, positions, id, data.clone(), p, t)
                        .await?;
                }
                PositionWrite::Update { id, data } => {
                    tables
                        .update_row(db, positions, id, Some(data.clone()), None, t)
                        .await?;
                }
                PositionWrite::Delete { id } => tables.delete_row(db, positions, id, t).await?,
            }
        }
        let (people, assignments) = (Table::People.id(), Table::Assignments.id());
        for w in &people_plan {
            match w {
                PeopleWrite::CreatePerson { id, data } => {
                    let p = Some(person_permissions.clone());
                    tables
                        .create_row(db, people, id, data.clone(), p, t)
                        .await?;
                }
                PeopleWrite::UpdatePerson { id, data } => {
                    tables
                        .update_row(db, people, id, Some(data.clone()), None, t)
                        .await?;
                }
                PeopleWrite::DeletePerson { id } => tables.delete_row(db, people, id, t).await?,
                PeopleWrite::CreateAssignment { id, data } => {
                    let p = Some(assignment_permissions.clone());
                    tables
                        .create_row(db, assignments, id, data.clone(), p, t)
                        .await?;
                }
                PeopleWrite::DeleteAssignment { id } => {
                    tables.delete_row(db, assignments, id, t).await?
                }
            }
        }
        for row in log_rows {
            let p = Some(log_permissions.clone());
            tables
                .create_row(db, Table::ChangeLog.id(), "unique()", row, p, t)
                .await?;
        }
        // "Touch" the organization row with an unchanged value: every structure change
        // then writes the same row, and Appwrite notices changes at the same time.
        let d = Some(json!({ "data_source": old_data_source }));
        tables
            .update_row(db, Table::Organizations.id(), organization_id, d, None, t)
            .await?;
        tables.update_transaction(&tx.id, Some(true), None).await
    }
    .await;
    match result {
        Ok(_) => Ok(logic::response(&results)),
        Err(e) => {
            // Clean up; if that fails, the transaction ends by itself after its time limit.
            let _ = tables.update_transaction(&tx.id, None, Some(true)).await;
            if e.status_code() == 409 && logic::is_id_taken(e.get_type()) {
                // An ID is used by another organization: trying again does not help (#172).
                context.error("Write: an ID is already taken in another organization.");
                Err(RequestError::InvalidRequest.into())
            } else if e.status_code() == 409 {
                Err(Attempt::Conflict)
            } else {
                Err(server(context, "Write")(e).into())
            }
        }
    }
}

/// All positions of the organization, page by page (stable order by `$id`).
async fn load_positions(
    context: &Context,
    tables: &TablesDB,
    db: &str,
    organization_id: &str,
) -> Result<Vec<Position>, RequestError> {
    let mut positions = Vec::new();
    let mut after_id: Option<String> = None;
    loop {
        let mut queries = vec![
            Query::equal("organization_id", organization_id).to_string(),
            Query::order_asc("$id").to_string(),
            Query::limit(PAGE_SIZE).to_string(),
        ];
        if let Some(id) = &after_id {
            queries.push(Query::cursor_after(id.clone()).to_string());
        }
        let page = tables
            .list_rows(
                db,
                Table::Positions.id(),
                Some(queries),
                None,
                Some(false),
                None,
            )
            .await
            .map_err(server(context, "Read positions"))?;
        let count = page.rows.len();
        for r in &page.rows {
            positions.push(logic::position_from_row(&r.id, &r.data));
        }
        if positions.len() > logic::MAX_POSITIONS {
            context.error("Too many positions in the organization.");
            return Err(RequestError::ServerError);
        }
        if count < PAGE_SIZE as usize {
            return Ok(positions);
        }
        after_id = page.rows.last().map(|r| r.id.clone());
    }
}

/// All assignments of the organization and the IDs of its people (read page by page).
async fn load_assignments(
    context: &Context,
    tables: &TablesDB,
    db: &str,
    organization_id: &str,
) -> Result<Vec<logic::AssignmentRow>, RequestError> {
    let limit = logic::MAX_POSITIONS * MAX_PEOPLE_PER_POSITION;
    let mut assignments = Vec::new();
    let mut after_id: Option<String> = None;
    loop {
        let mut queries = vec![
            Query::equal("organization_id", organization_id).to_string(),
            Query::order_asc("$id").to_string(),
            Query::limit(PAGE_SIZE).to_string(),
        ];
        if let Some(id) = &after_id {
            queries.push(Query::cursor_after(id.clone()).to_string());
        }
        let page = tables
            .list_rows(
                db,
                Table::Assignments.id(),
                Some(queries),
                None,
                Some(false),
                None,
            )
            .await
            .map_err(server(context, "Read assignments"))?;
        let count = page.rows.len();
        for r in &page.rows {
            assignments.push(logic::assignment_from_row(&r.id, &r.data));
        }
        if assignments.len() > limit {
            context.error("Too many assignments in the organization.");
            return Err(RequestError::ServerError);
        }
        if count < PAGE_SIZE as usize {
            break;
        }
        after_id = page.rows.last().map(|r| r.id.clone());
    }
    Ok(assignments)
}
