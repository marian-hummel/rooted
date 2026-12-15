// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! List of all codes that the core reports to the app.
//!
//! The app translates every code into the user's language. So that no code is
//! forgotten there, `cargo run -p rooted-core --example error_codes` prints this list
//! as JSON; it lives in `app/src/lib/error-codes.json`, and a test of the app
//! requires a text for every code in every language. The automatic check creates
//! the file again and fails if it is out of date.
//!
//! If a new kind of error is added to the core, the compiler points to the function
//! `complete` below – then the new kind also belongs in [`all`].

use serde::Serialize;

use crate::appearance::{ColorRole, Finding};
use crate::change::{Rejection, RequestError};
use crate::permissions::{Permission, Reason};
use crate::share::Blocked;
use crate::sync::{Conflict, Timestamp};
use crate::tree::TreeError;

/// All codes, plus the permissions and color roles that can appear as `value`.
#[derive(Debug, Serialize)]
pub struct Codes {
    pub codes: Vec<String>,
    pub permissions: Vec<String>,
    pub color_roles: Vec<String>,
}

fn code<T: Serialize>(value: &T) -> String {
    let json = serde_json::to_value(value).expect("codes can always be written as JSON");
    json["code"]
        .as_str()
        .expect("every error has a code")
        .to_string()
}

fn text<T: Serialize>(value: &T) -> String {
    serde_json::to_value(value)
        .expect("as JSON")
        .as_str()
        .expect("plain text")
        .to_string()
}

/// One example per kind of error; the code is read from it (no second, hand-kept
/// list of names).
pub fn all() -> Codes {
    let s = || "x".to_string();
    let examples = [
        code(&TreeError::EmptyId),
        code(&TreeError::ReservedId),
        code(&TreeError::InvalidId(s())),
        code(&TreeError::DuplicateId(s())),
        code(&TreeError::UnknownPosition(s())),
        code(&TreeError::UnknownLeader {
            position: s(),
            leader: s(),
        }),
        code(&TreeError::SelfLeader(s())),
        code(&TreeError::Cycle(s())),
        code(&TreeError::RootImmutable),
        code(&TreeError::InvalidContent(s())),
        code(&Reason::PermissionMissing(Permission::Read)),
        code(&Reason::LockedBySync),
        code(&Reason::DepartmentNotAllowed),
        code(&Reason::InterfaceOnlyInSyncedMode),
        code(&Reason::InterfaceNotAllowed),
        code(&Conflict::Outdated(Timestamp {
            millis: 0,
            counter: 0,
            device: s(),
        })),
        code(&Conflict::Deleted),
        code(&Conflict::TimeInFuture),
        code(&Conflict::Rejected(Rejection::Invalid(TreeError::EmptyId))),
        code(&Finding::InvalidColor(ColorRole::Text)),
        code(&Finding::ContrastTooLow {
            foreground: ColorRole::Text,
            background: ColorRole::Background,
            ratio: 1.0,
            minimum: 1.0,
        }),
        code(&Blocked::Revoked),
        code(&Blocked::Expired),
        code(&RequestError::NotSignedIn),
        code(&RequestError::NotAMember),
        code(&RequestError::InvalidRequest),
        code(&RequestError::RequestTooLarge),
        code(&RequestError::UnknownOrganization),
        code(&RequestError::ServerError),
    ];
    let mut codes: Vec<String> = examples.to_vec();
    codes.sort();
    codes.dedup();
    let color_roles = [
        ColorRole::Text,
        ColorRole::Background,
        ColorRole::Accent,
        ColorRole::ButtonText,
    ]
    .iter()
    .map(text)
    .collect();
    Codes {
        codes,
        permissions: Permission::ALL
            .iter()
            .map(|p| p.team_role().to_string())
            .collect(),
        color_roles,
    }
}

/// Guard for the compiler: every enum is matched without a catch-all. A new
/// variant therefore breaks the build here until it is added to [`all`] above.
#[allow(dead_code)]
fn complete(
    t: &TreeError,
    r: &Reason,
    c: &Conflict,
    f: &Finding,
    b: &Blocked,
    role: &ColorRole,
    e: &RequestError,
) {
    match t {
        TreeError::EmptyId
        | TreeError::ReservedId
        | TreeError::InvalidId(_)
        | TreeError::DuplicateId(_)
        | TreeError::UnknownPosition(_)
        | TreeError::UnknownLeader { .. }
        | TreeError::SelfLeader(_)
        | TreeError::Cycle(_)
        | TreeError::RootImmutable
        | TreeError::InvalidContent(_) => {}
    }
    match r {
        Reason::PermissionMissing(_)
        | Reason::LockedBySync
        | Reason::DepartmentNotAllowed
        | Reason::InterfaceOnlyInSyncedMode
        | Reason::InterfaceNotAllowed => {}
    }
    match c {
        Conflict::Outdated(_)
        | Conflict::Deleted
        | Conflict::TimeInFuture
        | Conflict::Rejected(_) => {}
    }
    match f {
        Finding::InvalidColor(_) | Finding::ContrastTooLow { .. } => {}
    }
    match b {
        Blocked::Revoked | Blocked::Expired => {}
    }
    match role {
        ColorRole::Text | ColorRole::Background | ColorRole::Accent | ColorRole::ButtonText => {}
    }
    match e {
        RequestError::NotSignedIn
        | RequestError::NotAMember
        | RequestError::InvalidRequest
        | RequestError::RequestTooLarge
        | RequestError::UnknownOrganization
        | RequestError::ServerError => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codes_are_unique_and_complete() {
        let c = all();
        assert_eq!(
            c.codes.len(),
            29,
            "every kind of error has its own code: {:?}",
            c.codes
        );
        assert!(c.codes.contains(&"cycle".to_string()));
        assert!(c.codes.contains(&"contrast_too_low".to_string()));
        assert_eq!(c.permissions.len(), Permission::ALL.len());
        assert!(c.color_roles.contains(&"button_text".to_string()));
    }
}
