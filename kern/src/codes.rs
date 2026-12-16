// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Liste aller Codes, die der Kern an die Oberfläche meldet.
//!
//! Die Oberfläche übersetzt jeden Code in die Sprache der Nutzerin. Damit dort kein Code
//! vergessen wird, gibt `cargo run -p rooted-kern --example fehlercodes` diese Liste als
//! JSON aus; sie liegt in `anwendung/src/lib/fehlercodes.json`, und ein Test der App
//! verlangt für jeden Code einen Text in jeder Sprache. Die automatische Prüfung erzeugt
//! die Datei neu und schlägt an, wenn sie nicht mehr stimmt.
//!
//! Kommt im Kern eine neue Fehlerart dazu, meldet der Compiler die Funktion
//! `vollstaendig` unten – dann gehört die neue Art auch in [`alle`].

use serde::Serialize;

use crate::abgleich::{Konflikt, Zeitstempel};
use crate::aenderung::{Ablehnung, Anfragefehler};
use crate::baum::Fehler;
use crate::erscheinungsbild::{Befund, Rolle as Farbrolle};
use crate::freigabe::Gesperrt;
use crate::rechte::{Grund, Recht};

/// Alle Codes mit den Rechten und Farbrollen, die als `wert` vorkommen können.
#[derive(Debug, Serialize)]
pub struct Codes {
    pub codes: Vec<String>,
    pub rechte: Vec<String>,
    pub farbrollen: Vec<String>,
}

fn code<T: Serialize>(wert: &T) -> String {
    let json = serde_json::to_value(wert).expect("Codes lassen sich immer als JSON schreiben");
    json["code"]
        .as_str()
        .expect("jeder Fehler hat einen Code")
        .to_string()
}

fn text<T: Serialize>(wert: &T) -> String {
    serde_json::to_value(wert)
        .expect("als JSON")
        .as_str()
        .expect("einfacher Text")
        .to_string()
}

/// Ein Beispiel je Fehlerart, daraus wird der Code gelesen (kein zweites Verzeichnis
/// von Hand gepflegter Namen).
pub fn alle() -> Codes {
    let s = || "x".to_string();
    let beispiele = [
        code(&Fehler::LeereId),
        code(&Fehler::ReservierteId),
        code(&Fehler::UngueltigeId(s())),
        code(&Fehler::DoppelteId(s())),
        code(&Fehler::UnbekannteStelle(s())),
        code(&Fehler::UnbekannteLeitung {
            stelle: s(),
            leitung: s(),
        }),
        code(&Fehler::SelbstLeitung(s())),
        code(&Fehler::Kreis(s())),
        code(&Fehler::WurzelUnveraenderlich),
        code(&Fehler::UngueltigerInhalt(s())),
        code(&Grund::RechtFehlt(Recht::Lesen)),
        code(&Grund::GesperrtDurchSynchronisation),
        code(&Grund::AbteilungNichtErlaubt),
        code(&Grund::SchnittstelleNurImSynchronisiertenModus),
        code(&Grund::SchnittstelleDarfDasNicht),
        code(&Konflikt::Ueberholt(Zeitstempel {
            millis: 0,
            zaehler: 0,
            geraet: s(),
        })),
        code(&Konflikt::Geloescht),
        code(&Konflikt::ZeitInDerZukunft),
        code(&Konflikt::Abgelehnt(Ablehnung::Ungueltig(Fehler::LeereId))),
        code(&Befund::UngueltigeFarbe(Farbrolle::Text)),
        code(&Befund::KontrastZuGering {
            vordergrund: Farbrolle::Text,
            hintergrund: Farbrolle::Hintergrund,
            verhaeltnis: 1.0,
            mindestens: 1.0,
        }),
        code(&Gesperrt::Widerrufen),
        code(&Gesperrt::Abgelaufen),
        code(&Anfragefehler::NichtAngemeldet),
        code(&Anfragefehler::KeinMitglied),
        code(&Anfragefehler::AnfrageUngueltig),
        code(&Anfragefehler::AnfrageZuGross),
        code(&Anfragefehler::EinrichtungUnbekannt),
        code(&Anfragefehler::Serverfehler),
    ];
    let mut codes: Vec<String> = beispiele.to_vec();
    codes.sort();
    codes.dedup();
    let farbrollen = [
        Farbrolle::Text,
        Farbrolle::Hintergrund,
        Farbrolle::Akzent,
        Farbrolle::KnopfSchrift,
    ]
    .iter()
    .map(text)
    .collect();
    Codes {
        codes,
        rechte: Recht::ALLE
            .iter()
            .map(|r| r.team_rolle().to_string())
            .collect(),
        farbrollen,
    }
}

/// Wächter für den Compiler: Jede Aufzählung wird ohne „sonstige“ abgefragt. Eine neue
/// Variante bricht deshalb hier den Bau, bis sie oben in [`alle`] ergänzt ist.
#[allow(dead_code)]
fn vollstaendig(
    f: &Fehler,
    g: &Grund,
    k: &Konflikt,
    b: &Befund,
    s: &Gesperrt,
    r: &Farbrolle,
    a: &Anfragefehler,
) {
    match f {
        Fehler::LeereId
        | Fehler::ReservierteId
        | Fehler::UngueltigeId(_)
        | Fehler::DoppelteId(_)
        | Fehler::UnbekannteStelle(_)
        | Fehler::UnbekannteLeitung { .. }
        | Fehler::SelbstLeitung(_)
        | Fehler::Kreis(_)
        | Fehler::WurzelUnveraenderlich
        | Fehler::UngueltigerInhalt(_) => {}
    }
    match g {
        Grund::RechtFehlt(_)
        | Grund::GesperrtDurchSynchronisation
        | Grund::AbteilungNichtErlaubt
        | Grund::SchnittstelleNurImSynchronisiertenModus
        | Grund::SchnittstelleDarfDasNicht => {}
    }
    match k {
        Konflikt::Ueberholt(_)
        | Konflikt::Geloescht
        | Konflikt::ZeitInDerZukunft
        | Konflikt::Abgelehnt(_) => {}
    }
    match b {
        Befund::UngueltigeFarbe(_) | Befund::KontrastZuGering { .. } => {}
    }
    match s {
        Gesperrt::Widerrufen | Gesperrt::Abgelaufen => {}
    }
    match r {
        Farbrolle::Text | Farbrolle::Hintergrund | Farbrolle::Akzent | Farbrolle::KnopfSchrift => {}
    }
    match a {
        Anfragefehler::NichtAngemeldet
        | Anfragefehler::KeinMitglied
        | Anfragefehler::AnfrageUngueltig
        | Anfragefehler::AnfrageZuGross
        | Anfragefehler::EinrichtungUnbekannt
        | Anfragefehler::Serverfehler => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codes_sind_eindeutig_und_vollstaendig() {
        let c = alle();
        assert_eq!(
            c.codes.len(),
            29,
            "jede Fehlerart hat einen eigenen Code: {:?}",
            c.codes
        );
        assert!(c.codes.contains(&"kreis".to_string()));
        assert!(c.codes.contains(&"kontrast_zu_gering".to_string()));
        assert_eq!(c.rechte.len(), Recht::ALLE.len());
        assert!(c.farbrollen.contains(&"knopf_schrift".to_string()));
    }
}
