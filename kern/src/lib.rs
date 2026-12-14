// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Gemeinsamer Kern von rooted.
//!
//! Alles, was fachlich "richtig" sein muss, steht hier und nirgendwo sonst:
//! * [`baum`]   – der umgekehrte Baum mit der festen Wurzel „Jesus“,
//! * [`rechte`] – wer darf was (abhängig von Rolle, Datenquelle und Abteilung).
//!
//! Dieser Kern wird später zweimal übersetzt: als WebAssembly für den Browser
//! (damit auch offline geprüft wird) und für die Appwrite-Functions (damit der
//! Server verbindlich prüft). So können beide sich nie widersprechen.

pub mod baum;
pub mod rechte;
