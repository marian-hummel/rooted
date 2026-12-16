// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Gemeinsamer Kern von rooted.
//!
//! Alles, was fachlich "richtig" sein muss, steht hier und nirgendwo sonst:
//! * [`anzeige`]        – was angezeigt wird: Einwilligung, Baum für die Anzeige, Sprache,
//! * [`baum`]           – der umgekehrte Baum mit der festen Wurzel „Jesus“,
//! * [`rechte`]         – wer darf was (Rolle aus Appwrite-Team-Rollen, Datenquelle, Abteilung),
//! * [`aenderung`]      – der eine Weg zum Schreiben: Rechte + Baum-Regeln prüfen, dann ändern,
//! * [`abgleich`]       – Offline-Abgleich: hybride logische Uhr und Konfliktregeln,
//! * [`berechtigungen`] – welche Appwrite-Berechtigungen jede Zeile und Datei bekommt,
//! * [`erscheinungsbild`] – Farben prüfen (Kontrast nach WCAG AA),
//! * [`freigabe`]       – was ein öffentlicher Link zeigen darf (Datenschutz),
//! * [`codes`]          – Liste aller Codes, die die Oberfläche übersetzen muss.
//!
//! Dieser Kern wird zweimal übersetzt: als WebAssembly für den Browser
//! (Offline-Arbeiten, sofortige Rückmeldung) und als Teil der Appwrite-Functions
//! (verbindliche Prüfung auf dem Server). So können sich App und Server nie
//! widersprechen. Der Kern selbst spricht nie mit dem Netz oder der Datenbank –
//! das erledigen dünne Anschluss-Schichten außen herum (siehe docs/architektur.md).

pub mod abgleich;
pub mod aenderung;
pub mod anzeige;
pub mod baum;
pub mod berechtigungen;
pub mod codes;
pub mod erscheinungsbild;
pub mod freigabe;
pub mod rechte;
