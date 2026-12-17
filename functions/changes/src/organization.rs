// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Create an organization (`POST /create-organization` of the Function `changes`).
//!
//! Only users with the label `operator` (the operator sets it in the Appwrite console) may
//! create organizations. These are created together:
//! 1. the team (ID = organization ID),
//! 2. the creator as `owner` in the team,
//! 3. the rows in `organizations` and `appearance` with the row permissions from the core.
//!
//! If a step fails, everything created so far is removed again (no half-finished state).
//! Why in the same Function as saving changes: the Appwrite plan limits the number of
//! Functions; they can be split later without changing the logic.
//! Extra scopes needed for this: `users.read`, `teams.write`.

use appwrite::services::tables_db::TablesDB;
use appwrite::services::teams::Teams;
use appwrite::services::users::Users;
use appwrite::Client;
use openruntimes::Context;
use rooted_core::access::{row_permissions, Table};
use serde_json::{json, Value};

pub use logic::CreateError;

pub mod logic {
    use rooted_core::tree::is_valid_id;
    use serde::{Deserialize, Serialize};
    use serde_json::{json, Value};

    /// Label that the operator sets in the Appwrite console (decision #15).
    pub const OPERATOR_LABEL: &str = "operator";
    pub const MAX_REQUEST_BYTES: usize = 4 * 1024;
    /// Column size of `organizations.name` in `appwrite.config.json`.
    pub const MAX_NAME_CHARS: usize = 128;

    /// Request: ID (also used as the team ID) and name of the new organization.
    #[derive(Debug, Deserialize, PartialEq, Eq)]
    #[serde(deny_unknown_fields)]
    pub struct Request {
        pub organization_id: String,
        pub name: String,
    }

    /// Why the request fails (as JSON `{"error":{"code":…}}`).
    #[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
    #[serde(tag = "code", rename_all = "snake_case")]
    pub enum CreateError {
        NotSignedIn,
        /// Signed in, but without the label "operator".
        NotAnOperator,
        InvalidRequest,
        /// The ID already exists.
        IdTaken,
        ServerError,
    }

    impl CreateError {
        pub fn status(self) -> u16 {
            match self {
                CreateError::NotSignedIn => 401,
                CreateError::NotAnOperator => 403,
                CreateError::InvalidRequest => 400,
                CreateError::IdTaken => 409,
                CreateError::ServerError => 500,
            }
        }

        pub fn response(self) -> (Value, u16) {
            (json!({ "error": self }), self.status())
        }
    }

    /// May this user create organizations?
    pub fn is_operator(labels: &[String]) -> bool {
        labels.iter().any(|l| l == OPERATOR_LABEL)
    }

    /// Which error to answer when reading the calling user from Appwrite fails.
    /// An unknown user ID (for example a call from the console) is not an operator,
    /// so it gets 403 and not a server error (500).
    pub fn user_lookup_error(status: u16) -> CreateError {
        if status == 404 {
            CreateError::NotAnOperator
        } else {
            CreateError::ServerError
        }
    }

    /// Reads and checks the request (size, shape, ID, name).
    pub fn read_request(text: &str) -> Result<Request, CreateError> {
        if text.len() > MAX_REQUEST_BYTES {
            return Err(CreateError::InvalidRequest);
        }
        let r: Request = serde_json::from_str(text).map_err(|_| CreateError::InvalidRequest)?;
        let name = r.name.trim();
        let name_ok = !name.is_empty()
            && name.chars().count() <= MAX_NAME_CHARS
            && !name.chars().any(char::is_control);
        if !is_valid_id(&r.organization_id) || !name_ok {
            return Err(CreateError::InvalidRequest);
        }
        Ok(Request {
            organization_id: r.organization_id,
            name: name.to_string(),
        })
    }

    /// Row of the table `organizations` (default values as in the schema).
    pub fn organization_row(name: &str) -> Value {
        json!({ "name": name })
    }

    /// Row of the table `appearance` (empty = default look).
    pub fn appearance_row(organization_id: &str) -> Value {
        json!({ "organization_id": organization_id })
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn only_the_operator_label_counts() {
            assert!(is_operator(&["x".into(), "operator".into()]));
            assert!(!is_operator(&["Operator".into(), "operator2".into()]));
            assert!(!is_operator(&[]));
        }

        #[test]
        fn unknown_user_is_not_an_operator_not_a_server_error() {
            assert_eq!(user_lookup_error(404), CreateError::NotAnOperator);
            assert_eq!(user_lookup_error(404).status(), 403);
            assert_eq!(user_lookup_error(500), CreateError::ServerError);
            assert_eq!(user_lookup_error(401), CreateError::ServerError);
        }

        #[test]
        fn request_is_checked() {
            let ok =
                read_request(r#"{"organization_id":"kita-sonne","name":"  Kita Sonne "}"#).unwrap();
            assert_eq!(ok.name, "Kita Sonne");
            for bad in [
                r#"{"organization_id":"","name":"x"}"#,
                r#"{"organization_id":"a/b","name":"x"}"#,
                r#"{"organization_id":"a","name":"   "}"#,
                r#"{"organization_id":"a","name":"x\ny"}"#,
                r#"{"organization_id":"a","name":"x","extra":1}"#,
                r#"not json"#,
            ] {
                assert_eq!(read_request(bad), Err(CreateError::InvalidRequest), "{bad}");
            }
            let long = format!(r#"{{"organization_id":"a","name":"{}"}}"#, "x".repeat(129));
            assert_eq!(read_request(&long), Err(CreateError::InvalidRequest));
            let huge = format!(r#"{{"organization_id":"a","name":"{}"}}"#, "x".repeat(5000));
            assert_eq!(read_request(&huge), Err(CreateError::InvalidRequest));
        }

        #[test]
        fn errors_have_status_and_code() {
            let (j, s) = CreateError::NotAnOperator.response();
            assert_eq!(
                (j["error"]["code"].as_str(), s),
                (Some("not_an_operator"), 403)
            );
            assert_eq!(CreateError::IdTaken.status(), 409);
        }
    }
}

pub(crate) async fn handle(context: &Context) -> Result<Value, CreateError> {
    if !context.req.method.eq_ignore_ascii_case("POST") {
        return Err(CreateError::InvalidRequest);
    }
    // The user comes from Appwrite itself (cannot be faked).
    let user = super::header(context, "x-appwrite-user-id").ok_or(CreateError::NotSignedIn)?;
    let request = logic::read_request(&context.req.body_text())?;
    let key = super::header(context, "x-appwrite-key").ok_or_else(|| {
        context.error("No Function key (x-appwrite-key) – check the scopes.");
        CreateError::ServerError
    })?;
    let env = |n: &str| std::env::var(n).ok().filter(|v| !v.is_empty());
    let (Some(endpoint), Some(project)) = (
        env("APPWRITE_FUNCTION_API_ENDPOINT"),
        env("APPWRITE_FUNCTION_PROJECT_ID"),
    ) else {
        context.error("Endpoint or project is missing in the environment.");
        return Err(CreateError::ServerError);
    };
    let database = env("ROOTED_DATABASE_ID").unwrap_or_else(|| super::DEFAULT_DATABASE_ID.into());
    let client = Client::new()
        .set_endpoint(endpoint)
        .set_project(project)
        .set_key(key);

    let account = Users::new(&client).get(user).await.map_err(|e| {
        let error = logic::user_lookup_error(e.status_code());
        if error == CreateError::ServerError {
            context.error(format!(
                "Read user: {} ({})",
                e.get_message(),
                e.status_code()
            ));
        }
        error
    })?;
    if !logic::is_operator(account.labels()) {
        return Err(CreateError::NotAnOperator);
    }

    let id = request.organization_id.as_str();
    let teams = Teams::new(&client);
    let tables = TablesDB::new(&client);
    // 1. Team
    teams
        .create(id, request.name.as_str(), None)
        .await
        .map_err(|e| {
            if e.status_code() == 409 {
                CreateError::IdTaken
            } else {
                context.error(format!(
                    "Create team: {} ({})",
                    e.get_message(),
                    e.status_code()
                ));
                CreateError::ServerError
            }
        })?;

    // 2. and 3.: on any error, remove what was made (see `clean_up`). Appwrite does NOT delete
    // the rows of a deleted team; the Function `changes` therefore refuses a team that is newer
    // than its organization row (#170).
    let result = async {
        teams
            .create_membership(id, ["owner"], None, Some(user), None, None, None, None)
            .await?;
        let organization_permissions =
            row_permissions(Table::Organizations, id).map_err(|_| CreateError::InvalidRequest)?;
        let appearance_permissions =
            row_permissions(Table::Appearance, id).map_err(|_| CreateError::InvalidRequest)?;
        tables
            .create_row(
                &database,
                Table::Organizations.id(),
                id,
                logic::organization_row(&request.name),
                Some(organization_permissions),
                None,
            )
            .await?;
        tables
            .create_row(
                &database,
                Table::Appearance.id(),
                "unique()",
                logic::appearance_row(id),
                Some(appearance_permissions),
                None,
            )
            .await?;
        Ok::<(), StepError>(())
    }
    .await;
    match result {
        Ok(()) => Ok(json!({ "organization_id": id, "name": request.name })),
        Err(e) => {
            clean_up(context, &tables, &teams, &database, id).await;
            Err(match e {
                StepError::Appwrite(m) => {
                    context.error(format!("Create: {m}"));
                    CreateError::ServerError
                }
                StepError::Domain(e) => e,
            })
        }
    }
}

/// Why a step of creating failed: Appwrite (logged, shown as `server_error`) or our own rules.
enum StepError {
    Appwrite(String),
    Domain(CreateError),
}

impl From<appwrite::error::AppwriteError> for StepError {
    fn from(e: appwrite::error::AppwriteError) -> Self {
        StepError::Appwrite(format!("{} ({})", e.get_message(), e.status_code()))
    }
}

impl From<CreateError> for StepError {
    fn from(e: CreateError) -> Self {
        StepError::Domain(e)
    }
}

/// Removes a half-created result (errors here are only logged).
async fn clean_up(context: &Context, tables: &TablesDB, teams: &Teams, db: &str, id: &str) {
    if let Err(e) = tables
        .delete_row(db, Table::Organizations.id(), id, None)
        .await
    {
        if e.status_code() != 404 {
            context.error(format!("Clean up organization: {}", e.get_message()));
        }
    }
    if let Err(e) = teams.delete(id).await {
        context.error(format!("Clean up team: {}", e.get_message()));
    }
}
