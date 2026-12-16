// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Shared core of rooted.
//!
//! Everything that must be "right" in terms of the rules lives here and nowhere else:
//! * [`tree`]        – the upside-down tree with the fixed root "Jesus",
//! * [`display`]     – what is shown: consent, tree for the display, language, colors, symbols,
//! * [`permissions`] – who may do what (role from Appwrite team roles, data source, department),
//! * [`change`]      – the one way to write: check permissions + tree rules, then change,
//! * [`sync`]        – offline sync: hybrid logical clock and conflict rules,
//! * [`access`]      – which Appwrite permissions each row and file gets,
//! * [`appearance`]  – check colors (contrast as in WCAG AA),
//! * [`share`]       – what a public link may show (privacy),
//! * [`codes`]       – list of all codes that the app must translate.
//!
//! This core is compiled twice: as WebAssembly for the browser (offline work,
//! quick feedback) and as part of the Appwrite Functions (binding check on the
//! server). So the app and the server can never disagree. The core itself never
//! talks to the network or the database – thin layers around it do that
//! (see docs/architecture.md).

pub mod access;
pub mod appearance;
pub mod change;
pub mod codes;
pub mod display;
pub mod permissions;
pub mod share;
pub mod sync;
pub mod tree;
