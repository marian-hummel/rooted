// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Rechteprüfung: Wer darf was?
//!
//! Die Entscheidung hängt von vier Dingen ab:
//! 1. **Akteur** – ein Nutzer mit [`Rolle`] oder die Synchronisations-Schnittstelle,
//! 2. **Aktion** – was soll geschehen,
//! 3. **Datenquelle** – manuell oder synchronisiert (SCIM/Import),
//! 4. **Abteilung** – betrifft die Aktion eine bestimmte Abteilung?
//!
//! Grundsätze:
//! * Neue Konten bekommen nur die Rolle „Lesen“ ([`Rolle::lesen`]).
//! * Im **synchronisierten Modus** ist die Struktur (Stellen, Personen, Abteilungen)
//!   für Nutzer gesperrt – auch für Admins. Nur die Schnittstelle darf schreiben.
//! * Im **manuellen Modus** darf die Schnittstelle gar nichts schreiben.
//! * Fotos, Erscheinungsbild und Übersetzungen bleiben in beiden Modi bearbeitbar
//!   (mit dem jeweiligen Recht).
//! * Wer nicht lesen darf, darf auch nichts ändern.

use serde::{Deserialize, Serialize};
use std::fmt;

/// Einzelne Rechte, die eine Rolle haben kann (Häkchen in den Einstellungen).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Recht {
    Lesen,
    StrukturBearbeiten,
    AbteilungenVerwalten,
    FotosBearbeiten,
    LinksVerwalten,
    NutzerVerwalten,
    DatenquelleUmschalten,
    ErscheinungsbildBearbeiten,
    UebersetzungenBearbeiten,
}

/// Woher kommen die Daten der Einrichtung?
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Datenquelle {
    Manuell,
    Synchronisiert,
}

/// Was soll geschehen?
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Aktion {
    Ansehen,
    StelleAnlegen,
    StelleAendern,
    StelleVerschieben,
    StelleLoeschen,
    PersonAnlegen,
    PersonAendern,
    PersonLoeschen,
    AbteilungVerwalten,
    FotoAendern,
    LinkVerwalten,
    NutzerVerwalten,
    DatenquelleUmschalten,
    ErscheinungsbildAendern,
    UebersetzungAendern,
}

impl Aktion {
    /// Gehört die Aktion zur „Struktur“ (Stellen, Personen, Abteilungen)?
    /// Genau diese Aktionen sperrt der synchronisierte Modus für Nutzer.
    pub fn ist_struktur(self) -> bool {
        matches!(
            self,
            Aktion::StelleAnlegen
                | Aktion::StelleAendern
                | Aktion::StelleVerschieben
                | Aktion::StelleLoeschen
                | Aktion::PersonAnlegen
                | Aktion::PersonAendern
                | Aktion::PersonLoeschen
                | Aktion::AbteilungVerwalten
        )
    }

    /// Aktionen, die an eine Abteilung gebunden sind. Nur dort greift die
    /// Abteilungs-Einschränkung einer Rolle.
    fn ist_abteilungsgebunden(self) -> bool {
        self.ist_struktur() || self == Aktion::FotoAendern
    }

    /// Was die Schnittstelle (SCIM/Import) schreiben darf: Struktur und Fotos.
    fn darf_schnittstelle(self) -> bool {
        self.ist_struktur() || self == Aktion::FotoAendern
    }

    /// Welches Recht braucht ein Nutzer dafür?
    pub fn benoetigtes_recht(self) -> Recht {
        match self {
            Aktion::Ansehen => Recht::Lesen,
            Aktion::StelleAnlegen
            | Aktion::StelleAendern
            | Aktion::StelleVerschieben
            | Aktion::StelleLoeschen
            | Aktion::PersonAnlegen
            | Aktion::PersonAendern
            | Aktion::PersonLoeschen => Recht::StrukturBearbeiten,
            Aktion::AbteilungVerwalten => Recht::AbteilungenVerwalten,
            Aktion::FotoAendern => Recht::FotosBearbeiten,
            Aktion::LinkVerwalten => Recht::LinksVerwalten,
            Aktion::NutzerVerwalten => Recht::NutzerVerwalten,
            Aktion::DatenquelleUmschalten => Recht::DatenquelleUmschalten,
            Aktion::ErscheinungsbildAendern => Recht::ErscheinungsbildBearbeiten,
            Aktion::UebersetzungAendern => Recht::UebersetzungenBearbeiten,
        }
    }
}

/// Eine Rolle: ein Name, eine Liste von Rechten und optional eine Beschränkung
/// auf bestimmte Abteilungen (nur für Stellen, Personen und Fotos).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rolle {
    pub name: String,
    pub rechte: Vec<Recht>,
    /// `None` = alle Abteilungen. `Some(liste)` = nur diese Abteilungen.
    #[serde(default)]
    pub abteilungen: Option<Vec<String>>,
}

impl Rolle {
    /// Standardrolle für **jedes neue Konto**: darf nur ansehen.
    pub fn lesen() -> Self {
        Rolle {
            name: "Lesen".into(),
            rechte: vec![Recht::Lesen],
            abteilungen: None,
        }
    }

    /// Mitarbeit an Struktur, Abteilungen und Fotos.
    pub fn bearbeitung() -> Self {
        Rolle {
            name: "Bearbeitung".into(),
            rechte: vec![
                Recht::Lesen,
                Recht::StrukturBearbeiten,
                Recht::AbteilungenVerwalten,
                Recht::FotosBearbeiten,
            ],
            abteilungen: None,
        }
    }

    /// Alle Rechte.
    pub fn admin() -> Self {
        Rolle {
            name: "Admin".into(),
            rechte: vec![
                Recht::Lesen,
                Recht::StrukturBearbeiten,
                Recht::AbteilungenVerwalten,
                Recht::FotosBearbeiten,
                Recht::LinksVerwalten,
                Recht::NutzerVerwalten,
                Recht::DatenquelleUmschalten,
                Recht::ErscheinungsbildBearbeiten,
                Recht::UebersetzungenBearbeiten,
            ],
            abteilungen: None,
        }
    }

    pub fn hat(&self, recht: Recht) -> bool {
        self.rechte.contains(&recht)
    }
}

/// Wer führt die Aktion aus?
#[derive(Debug, Clone, Copy)]
pub enum Akteur<'a> {
    Nutzer(&'a Rolle),
    /// Die Synchronisations-Schnittstelle (SCIM, Import) mit gültigem Schlüssel.
    Schnittstelle,
}

/// Warum eine Aktion abgelehnt wurde (für verständliche Hinweise).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Grund {
    RechtFehlt(Recht),
    GesperrtDurchSynchronisation,
    AbteilungNichtErlaubt,
    SchnittstelleNurImSynchronisiertenModus,
    SchnittstelleDarfDasNicht,
}

impl fmt::Display for Grund {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Grund::RechtFehlt(r) => write!(f, "Dafür fehlt das Recht „{r:?}“."),
            Grund::GesperrtDurchSynchronisation => write!(
                f,
                "Die Daten werden aus einer anderen Software synchronisiert und \
                 können hier nicht von Hand geändert werden."
            ),
            Grund::AbteilungNichtErlaubt => {
                write!(f, "Für diese Abteilung besteht keine Berechtigung.")
            }
            Grund::SchnittstelleNurImSynchronisiertenModus => write!(
                f,
                "Die Schnittstelle darf nur schreiben, wenn der synchronisierte Modus aktiv ist."
            ),
            Grund::SchnittstelleDarfDasNicht => {
                write!(
                    f,
                    "Diese Aktion ist für die Schnittstelle nicht vorgesehen."
                )
            }
        }
    }
}

/// Ergebnis einer Rechteprüfung.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Entscheidung {
    Erlaubt,
    Verweigert(Grund),
}

impl Entscheidung {
    pub fn ist_erlaubt(self) -> bool {
        self == Entscheidung::Erlaubt
    }
}

/// Die zentrale Prüfung. **Muss bei jedem Aufruf auf dem Server stattfinden**;
/// die Oberfläche nutzt dieselbe Funktion nur, um Knöpfe auszublenden.
///
/// `abteilung` ist die Abteilung, die von der Aktion betroffen ist (falls bekannt).
pub fn pruefe(
    akteur: Akteur<'_>,
    aktion: Aktion,
    modus: Datenquelle,
    abteilung: Option<&str>,
) -> Entscheidung {
    match akteur {
        Akteur::Schnittstelle => {
            if modus != Datenquelle::Synchronisiert {
                return Entscheidung::Verweigert(Grund::SchnittstelleNurImSynchronisiertenModus);
            }
            if !aktion.darf_schnittstelle() {
                return Entscheidung::Verweigert(Grund::SchnittstelleDarfDasNicht);
            }
            Entscheidung::Erlaubt
        }
        Akteur::Nutzer(rolle) => {
            // Wer nicht lesen darf, darf auch nichts ändern.
            if !rolle.hat(Recht::Lesen) {
                return Entscheidung::Verweigert(Grund::RechtFehlt(Recht::Lesen));
            }
            let noetig = aktion.benoetigtes_recht();
            if !rolle.hat(noetig) {
                return Entscheidung::Verweigert(Grund::RechtFehlt(noetig));
            }
            if aktion.ist_struktur() && modus == Datenquelle::Synchronisiert {
                return Entscheidung::Verweigert(Grund::GesperrtDurchSynchronisation);
            }
            if aktion.ist_abteilungsgebunden() {
                if let Some(erlaubt) = &rolle.abteilungen {
                    let ok = abteilung.is_some_and(|a| erlaubt.iter().any(|e| e == a));
                    if !ok {
                        return Entscheidung::Verweigert(Grund::AbteilungNichtErlaubt);
                    }
                }
            }
            Entscheidung::Erlaubt
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const ALLE_AKTIONEN: [Aktion; 15] = [
        Aktion::Ansehen,
        Aktion::StelleAnlegen,
        Aktion::StelleAendern,
        Aktion::StelleVerschieben,
        Aktion::StelleLoeschen,
        Aktion::PersonAnlegen,
        Aktion::PersonAendern,
        Aktion::PersonLoeschen,
        Aktion::AbteilungVerwalten,
        Aktion::FotoAendern,
        Aktion::LinkVerwalten,
        Aktion::NutzerVerwalten,
        Aktion::DatenquelleUmschalten,
        Aktion::ErscheinungsbildAendern,
        Aktion::UebersetzungAendern,
    ];

    fn erlaubt(r: &Rolle, a: Aktion, m: Datenquelle, abt: Option<&str>) -> bool {
        pruefe(Akteur::Nutzer(r), a, m, abt).ist_erlaubt()
    }

    #[test]
    fn standardrolle_darf_nur_lesen() {
        let lesen = Rolle::lesen();
        for modus in [Datenquelle::Manuell, Datenquelle::Synchronisiert] {
            for aktion in ALLE_AKTIONEN {
                let soll = aktion == Aktion::Ansehen;
                assert_eq!(
                    erlaubt(&lesen, aktion, modus, None),
                    soll,
                    "{aktion:?} im Modus {modus:?}"
                );
            }
        }
    }

    #[test]
    fn bearbeitung_darf_struktur_nur_im_manuellen_modus() {
        let r = Rolle::bearbeitung();
        assert!(erlaubt(
            &r,
            Aktion::StelleVerschieben,
            Datenquelle::Manuell,
            None
        ));
        assert!(erlaubt(
            &r,
            Aktion::PersonAnlegen,
            Datenquelle::Manuell,
            None
        ));
        assert_eq!(
            pruefe(
                Akteur::Nutzer(&r),
                Aktion::StelleVerschieben,
                Datenquelle::Synchronisiert,
                None
            ),
            Entscheidung::Verweigert(Grund::GesperrtDurchSynchronisation)
        );
    }

    #[test]
    fn auch_admin_kann_struktur_im_synchronisierten_modus_nicht_aendern() {
        let admin = Rolle::admin();
        for aktion in ALLE_AKTIONEN.into_iter().filter(|a| a.ist_struktur()) {
            assert!(
                !erlaubt(&admin, aktion, Datenquelle::Synchronisiert, None),
                "{aktion:?} muss gesperrt sein"
            );
            assert!(erlaubt(&admin, aktion, Datenquelle::Manuell, None));
        }
    }

    #[test]
    fn fotos_erscheinungsbild_uebersetzungen_bleiben_im_sync_modus_bearbeitbar() {
        let admin = Rolle::admin();
        for aktion in [
            Aktion::FotoAendern,
            Aktion::ErscheinungsbildAendern,
            Aktion::UebersetzungAendern,
            Aktion::LinkVerwalten,
            Aktion::NutzerVerwalten,
            Aktion::DatenquelleUmschalten,
        ] {
            assert!(erlaubt(&admin, aktion, Datenquelle::Synchronisiert, None));
        }
    }

    #[test]
    fn foto_recht_ist_einzeln_einstellbar() {
        // Eine Lesen-Rolle bekommt zusätzlich nur das Foto-Recht.
        let mut r = Rolle::lesen();
        r.rechte.push(Recht::FotosBearbeiten);
        assert!(erlaubt(
            &r,
            Aktion::FotoAendern,
            Datenquelle::Synchronisiert,
            None
        ));
        assert!(erlaubt(&r, Aktion::FotoAendern, Datenquelle::Manuell, None));
        assert!(!erlaubt(
            &r,
            Aktion::PersonAendern,
            Datenquelle::Manuell,
            None
        ));
    }

    #[test]
    fn fehlendes_recht_wird_benannt() {
        let r = Rolle::lesen();
        assert_eq!(
            pruefe(
                Akteur::Nutzer(&r),
                Aktion::NutzerVerwalten,
                Datenquelle::Manuell,
                None
            ),
            Entscheidung::Verweigert(Grund::RechtFehlt(Recht::NutzerVerwalten))
        );
    }

    #[test]
    fn ohne_lesen_geht_gar_nichts() {
        let r = Rolle {
            name: "Kaputt".into(),
            rechte: vec![Recht::StrukturBearbeiten],
            abteilungen: None,
        };
        for aktion in ALLE_AKTIONEN {
            assert!(!erlaubt(&r, aktion, Datenquelle::Manuell, None));
        }
    }

    #[test]
    fn abteilungsbeschraenkung_gilt_fuer_struktur_und_fotos() {
        let mut r = Rolle::bearbeitung();
        r.abteilungen = Some(vec!["kita".into()]);
        assert!(erlaubt(
            &r,
            Aktion::PersonAendern,
            Datenquelle::Manuell,
            Some("kita")
        ));
        assert!(erlaubt(
            &r,
            Aktion::FotoAendern,
            Datenquelle::Manuell,
            Some("kita")
        ));
        for fremd in [Some("realschule"), None] {
            assert_eq!(
                pruefe(
                    Akteur::Nutzer(&r),
                    Aktion::PersonAendern,
                    Datenquelle::Manuell,
                    fremd
                ),
                Entscheidung::Verweigert(Grund::AbteilungNichtErlaubt)
            );
            assert!(!erlaubt(
                &r,
                Aktion::FotoAendern,
                Datenquelle::Manuell,
                fremd
            ));
        }
    }

    #[test]
    fn abteilungsbeschraenkung_betrifft_nicht_das_ansehen() {
        let mut r = Rolle::bearbeitung();
        r.abteilungen = Some(vec!["kita".into()]);
        assert!(erlaubt(
            &r,
            Aktion::Ansehen,
            Datenquelle::Manuell,
            Some("realschule")
        ));
    }

    #[test]
    fn schnittstelle_schreibt_nur_im_synchronisierten_modus() {
        for aktion in ALLE_AKTIONEN {
            assert!(
                !pruefe(Akteur::Schnittstelle, aktion, Datenquelle::Manuell, None).ist_erlaubt(),
                "{aktion:?} darf die Schnittstelle im manuellen Modus nicht"
            );
        }
        assert!(pruefe(
            Akteur::Schnittstelle,
            Aktion::PersonAnlegen,
            Datenquelle::Synchronisiert,
            None
        )
        .ist_erlaubt());
        assert!(pruefe(
            Akteur::Schnittstelle,
            Aktion::FotoAendern,
            Datenquelle::Synchronisiert,
            None
        )
        .ist_erlaubt());
    }

    #[test]
    fn schnittstelle_darf_keine_verwaltung_machen() {
        for aktion in [
            Aktion::NutzerVerwalten,
            Aktion::DatenquelleUmschalten,
            Aktion::LinkVerwalten,
            Aktion::ErscheinungsbildAendern,
            Aktion::UebersetzungAendern,
        ] {
            assert_eq!(
                pruefe(
                    Akteur::Schnittstelle,
                    aktion,
                    Datenquelle::Synchronisiert,
                    None
                ),
                Entscheidung::Verweigert(Grund::SchnittstelleDarfDasNicht)
            );
        }
    }

    #[test]
    fn rollen_als_json() {
        let text = serde_json::to_string(&Rolle::lesen()).unwrap();
        assert_eq!(
            text,
            r#"{"name":"Lesen","rechte":["lesen"],"abteilungen":null}"#
        );
        let zurueck: Rolle = serde_json::from_str(&text).unwrap();
        assert_eq!(zurueck, Rolle::lesen());
        // Unbekannte Rechte werden abgelehnt statt stillschweigend ignoriert.
        assert!(serde_json::from_str::<Rolle>(r#"{"name":"x","rechte":["zaubern"]}"#).is_err());
    }

    #[test]
    fn jede_aktion_hat_ein_recht() {
        // Sicherstellen, dass nichts "ohne Recht" möglich ist.
        for aktion in ALLE_AKTIONEN {
            let r = Rolle::admin();
            assert!(r.hat(aktion.benoetigtes_recht()), "{aktion:?}");
        }
    }
}
