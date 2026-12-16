// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Appwrite-Berechtigungen für Zeilen und Dateien – an **einer** Stelle festgelegt.
//!
//! Appwrite prüft Lese- und Schreibrechte selbst, wenn jede Zeile die passenden
//! Berechtigungen trägt (Tabellen mit `rowSecurity: true`, ohne Tabellenrechte,
//! siehe `appwrite.config.json`). Wer Zeilen anlegt (Appwrite-Functions,
//! Testdaten-Skript), holt sich die Berechtigungen hier – so gibt es keine
//! zweite, abweichende Liste.
//!
//! Grundmuster:
//! * **Lesen** dürfen alle Mitglieder des Teams der Einrichtung
//!   (`read("team:<id>")`). Damit funktionieren SSR, Suche und Realtime direkt
//!   über Appwrite, ohne eigene Lese-Schnittstelle.
//! * **Struktur schreiben** (Stellen, Personen, Abteilungen …) darf nur die
//!   Function `aenderungen` mit ihrem Server-Schlüssel – denn Kreisschutz und
//!   Sperre im synchronisierten Modus kann Appwrite allein nicht prüfen.
//! * **Einfache Einstellungen** ohne Baum-Regeln (Erscheinungsbild, Fotos)
//!   schreibt die App **direkt**; Appwrite prüft dabei die Team-Rolle.

use crate::baum::ist_gueltige_id;
use crate::rechte::{Recht, OWNER_ROLLE};

/// Die Tabellen der Datenbank `rooted` (gleiche Kennungen wie in
/// `appwrite.config.json`; ein Test prüft, dass beide übereinstimmen).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Tabelle {
    Einrichtungen,
    Erscheinungsbild,
    Abteilungen,
    Stellen,
    Personen,
    Besetzungen,
    Freigaben,
    Aenderungen,
    /// Frei definierbare Symbole je Einrichtung (z. B. „Hat Cloud-Zugang“).
    Symbole,
    /// Frei definierbare Markierungen je Einrichtung (z. B. „neu“, „gesucht“).
    Markierungen,
}

impl Tabelle {
    pub const ALLE: [Tabelle; 10] = [
        Tabelle::Einrichtungen,
        Tabelle::Erscheinungsbild,
        Tabelle::Abteilungen,
        Tabelle::Stellen,
        Tabelle::Personen,
        Tabelle::Besetzungen,
        Tabelle::Freigaben,
        Tabelle::Aenderungen,
        Tabelle::Symbole,
        Tabelle::Markierungen,
    ];

    /// Kennung der Tabelle in Appwrite.
    pub fn id(self) -> &'static str {
        match self {
            Tabelle::Einrichtungen => "einrichtungen",
            Tabelle::Erscheinungsbild => "erscheinungsbild",
            Tabelle::Abteilungen => "abteilungen",
            Tabelle::Stellen => "stellen",
            Tabelle::Personen => "personen",
            Tabelle::Besetzungen => "besetzungen",
            Tabelle::Freigaben => "freigaben",
            Tabelle::Aenderungen => "aenderungen",
            Tabelle::Symbole => "symbole",
            Tabelle::Markierungen => "markierungen",
        }
    }
}

/// Die Speicher-Buckets (gleiche Kennungen wie in `appwrite.config.json`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Bucket {
    /// Fotos der Personen.
    Fotos,
    /// Logo und Schriften der Einrichtung.
    Erscheinungsbild,
}

impl Bucket {
    pub const ALLE: [Bucket; 2] = [Bucket::Fotos, Bucket::Erscheinungsbild];

    pub fn id(self) -> &'static str {
        match self {
            Bucket::Fotos => "fotos",
            Bucket::Erscheinungsbild => "erscheinungsbild",
        }
    }

    /// Welches Recht braucht man, um Dateien in diesem Bucket zu ändern?
    fn schreibrecht(self) -> Recht {
        match self {
            Bucket::Fotos => Recht::FotosBearbeiten,
            Bucket::Erscheinungsbild => Recht::ErscheinungsbildBearbeiten,
        }
    }
}

/// Die Team-Kennung ist keine gültige Appwrite-Kennung.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UngueltigesTeam(pub String);

fn team(team_id: &str) -> Result<&str, UngueltigesTeam> {
    if ist_gueltige_id(team_id) {
        Ok(team_id)
    } else {
        Err(UngueltigesTeam(team_id.to_string()))
    }
}

fn lesen(team_id: &str) -> String {
    format!("read(\"team:{team_id}\")")
}

/// `update` und `delete` für `owner` und die Team-Rolle des Rechts.
fn schreiben(team_id: &str, recht: Recht) -> Vec<String> {
    let mut liste = Vec::new();
    for art in ["update", "delete"] {
        for rolle in [OWNER_ROLLE, recht.team_rolle()] {
            liste.push(format!("{art}(\"team:{team_id}/{rolle}\")"));
        }
    }
    liste
}

/// Berechtigungen für eine neue Zeile der Tabelle `tabelle` einer Einrichtung.
pub fn zeilenrechte(tabelle: Tabelle, team_id: &str) -> Result<Vec<String>, UngueltigesTeam> {
    let t = team(team_id)?;
    Ok(match tabelle {
        // Nur Lesen für Mitglieder; geschrieben wird über die Function.
        Tabelle::Einrichtungen
        | Tabelle::Abteilungen
        | Tabelle::Stellen
        | Tabelle::Personen
        | Tabelle::Besetzungen
        | Tabelle::Symbole
        | Tabelle::Markierungen => vec![lesen(t)],
        // Keine Baum-Regeln betroffen → die App schreibt direkt, Appwrite prüft.
        Tabelle::Erscheinungsbild => {
            let mut v = vec![lesen(t)];
            v.extend(schreiben(t, Recht::ErscheinungsbildBearbeiten));
            v
        }
        // Das Änderungsprotokoll sehen nur Verwalter (Eigentümer und Nutzer-Verwalter): Es nennt,
        // wer wann was geändert hat. Geschrieben wird nur von der Function.
        Tabelle::Aenderungen => vec![
            format!("read(\"team:{t}/{OWNER_ROLLE}\")"),
            format!("read(\"team:{t}/{}\")", Recht::NutzerVerwalten.team_rolle()),
        ],
        // Freigaben sehen nur, die Links verwalten dürfen (nicht alle Mitglieder).
        Tabelle::Freigaben => vec![
            format!("read(\"team:{t}/{OWNER_ROLLE}\")"),
            format!("read(\"team:{t}/{}\")", Recht::LinksVerwalten.team_rolle()),
        ],
    })
}

/// Berechtigungen für eine hochgeladene Datei. Hochladen dürfen nur, die das
/// passende Recht haben (Bucket-Recht `create` für angemeldete Nutzer, danach
/// verknüpft erst die Function die Datei mit einer Person).
pub fn dateirechte(bucket: Bucket, team_id: &str) -> Result<Vec<String>, UngueltigesTeam> {
    let t = team(team_id)?;
    let mut v = vec![lesen(t)];
    v.extend(schreiben(t, bucket.schreibrecht()));
    Ok(v)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mitglieder_lesen_struktur_schreibt_niemand_direkt() {
        for t in [Tabelle::Stellen, Tabelle::Personen, Tabelle::Abteilungen] {
            let r = zeilenrechte(t, "schule1").unwrap();
            assert_eq!(r, vec![r#"read("team:schule1")"#.to_string()]);
        }
    }

    #[test]
    fn erscheinungsbild_darf_mit_recht_direkt_geaendert_werden() {
        let r = zeilenrechte(Tabelle::Erscheinungsbild, "schule1").unwrap();
        assert!(r.contains(&r#"update("team:schule1/erscheinungsbild_bearbeiten")"#.to_string()));
        assert!(r.contains(&r#"update("team:schule1/owner")"#.to_string()));
        assert!(!r.iter().any(|x| x == r#"update("team:schule1")"#));
    }

    #[test]
    fn protokoll_nur_fuer_verwalter_lesbar() {
        let r = zeilenrechte(Tabelle::Aenderungen, "schule1").unwrap();
        assert!(!r.contains(&r#"read("team:schule1")"#.to_string()));
        assert!(r.contains(&r#"read("team:schule1/owner")"#.to_string()));
        assert!(r.contains(&r#"read("team:schule1/nutzer_verwalten")"#.to_string()));
    }

    #[test]
    fn freigaben_sind_nicht_fuer_alle_mitglieder_lesbar() {
        let r = zeilenrechte(Tabelle::Freigaben, "schule1").unwrap();
        assert!(!r.contains(&r#"read("team:schule1")"#.to_string()));
    }

    #[test]
    fn fotos_nur_mit_fotorecht_aenderbar() {
        let r = dateirechte(Bucket::Fotos, "schule1").unwrap();
        assert!(r.contains(&r#"delete("team:schule1/fotos_bearbeiten")"#.to_string()));
    }

    #[test]
    fn nie_rechte_fuer_alle_oder_gaeste() {
        for t in Tabelle::ALLE {
            for r in zeilenrechte(t, "schule1").unwrap() {
                assert!(
                    !r.contains("any") && !r.contains("guests") && !r.contains("\"users"),
                    "{r}"
                );
            }
        }
    }

    #[test]
    fn feindliche_team_kennung_wird_abgelehnt() {
        // Ohne diese Prüfung könnte man mit `x")` fremde Rechte einschleusen.
        for boese in ["x\")", "", "a/owner", "team:x", "a b"] {
            assert!(zeilenrechte(Tabelle::Stellen, boese).is_err(), "{boese}");
            assert!(dateirechte(Bucket::Fotos, boese).is_err(), "{boese}");
        }
    }
}
