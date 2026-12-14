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
//!
//! **Woher kommen die Rechte?** Es gibt keine eigene Rollen-Tabelle. Eine
//! Einrichtung ist ein Appwrite-**Team**; die Rechte eines Mitglieds sind seine
//! **Team-Rollen** (Mitgliedschafts-Rollen). Die Namen der Rollen sind genau die
//! JSON-Namen von [`Recht`] (z. B. `fotos_bearbeiten`), dazu:
//! * `owner` (vergibt Appwrite automatisch an den Ersteller) = alle Rechte,
//! * `abt_<abteilungs-id>` = Einschränkung auf diese Abteilung(en).
//!
//! So kann Appwrite dieselben Rollen direkt in Berechtigungen verwenden
//! (z. B. `update("team:<id>/erscheinungsbild_bearbeiten")`, siehe
//! [`crate::berechtigungen`]), und Einladungen/Rollenvergabe übernimmt Appwrite.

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

/// Team-Rolle in Appwrite, die einem Mitglied alle Rechte gibt. Appwrite vergibt
/// sie an den Ersteller eines Teams; nur `owner` darf Mitglieder einladen.
pub const OWNER_ROLLE: &str = "owner";

/// Vorsilbe der Team-Rollen, die ein Mitglied auf Abteilungen einschränken.
pub const ABTEILUNGS_VORSILBE: &str = "abt_";

impl Recht {
    /// Alle Rechte, z. B. für Häkchen-Listen in der Oberfläche.
    pub const ALLE: [Recht; 9] = [
        Recht::Lesen,
        Recht::StrukturBearbeiten,
        Recht::AbteilungenVerwalten,
        Recht::FotosBearbeiten,
        Recht::LinksVerwalten,
        Recht::NutzerVerwalten,
        Recht::DatenquelleUmschalten,
        Recht::ErscheinungsbildBearbeiten,
        Recht::UebersetzungenBearbeiten,
    ];

    /// Name der Appwrite-Team-Rolle für dieses Recht (gleich dem JSON-Namen).
    pub fn team_rolle(self) -> &'static str {
        match self {
            Recht::Lesen => "lesen",
            Recht::StrukturBearbeiten => "struktur_bearbeiten",
            Recht::AbteilungenVerwalten => "abteilungen_verwalten",
            Recht::FotosBearbeiten => "fotos_bearbeiten",
            Recht::LinksVerwalten => "links_verwalten",
            Recht::NutzerVerwalten => "nutzer_verwalten",
            Recht::DatenquelleUmschalten => "datenquelle_umschalten",
            Recht::ErscheinungsbildBearbeiten => "erscheinungsbild_bearbeiten",
            Recht::UebersetzungenBearbeiten => "uebersetzungen_bearbeiten",
        }
    }

    /// Umkehrung von [`Recht::team_rolle`]; unbekannte Namen ergeben `None`.
    pub fn aus_team_rolle(name: &str) -> Option<Recht> {
        Recht::ALLE.into_iter().find(|r| r.team_rolle() == name)
    }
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
    /// Alle Aktionen (für vollständige Tests und Übersichten).
    pub const ALLE: [Aktion; 15] = [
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

    /// Baut die Rolle eines Mitglieds aus seinen Appwrite-Team-Rollen.
    ///
    /// * Jedes Mitglied darf lesen (die Mitgliedschaft selbst ist das Leserecht).
    /// * `owner` ergibt alle Rechte.
    /// * Unbekannte Rollen werden ignoriert (sicherer Standard: nichts dazu).
    /// * `abt_<id>` schränkt auf diese Abteilungen ein.
    pub fn aus_team_rollen<S: AsRef<str>>(team_rollen: &[S]) -> Self {
        let namen = || team_rollen.iter().map(AsRef::as_ref);
        let mut rolle = if namen().any(|n| n == OWNER_ROLLE) {
            Rolle::admin()
        } else {
            let mut r = Rolle::lesen();
            r.name = "Mitglied".into();
            for recht in namen().filter_map(Recht::aus_team_rolle) {
                if !r.hat(recht) {
                    r.rechte.push(recht);
                }
            }
            r
        };
        let abteilungen: Vec<String> = namen()
            .filter_map(|n| n.strip_prefix(ABTEILUNGS_VORSILBE))
            .map(str::to_string)
            .collect();
        if !abteilungen.is_empty() {
            rolle.abteilungen = Some(abteilungen);
        }
        rolle
    }

    /// Umkehrung von [`Rolle::aus_team_rollen`]: die Team-Rollen, die man in
    /// Appwrite beim Einladen setzt. `lesen` entfällt, das gibt die Mitgliedschaft.
    pub fn team_rollen(&self) -> Vec<String> {
        let mut liste: Vec<String> = self
            .rechte
            .iter()
            .filter(|r| **r != Recht::Lesen)
            .map(|r| r.team_rolle().to_string())
            .collect();
        for a in self.abteilungen.iter().flatten() {
            liste.push(format!("{ABTEILUNGS_VORSILBE}{a}"));
        }
        liste
    }
}

impl fmt::Display for Recht {
    /// Verständlicher deutscher Name (für Protokolle; die Oberfläche übersetzt
    /// selbst anhand von [`Recht::team_rolle`]).
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let text = match self {
            Recht::Lesen => "Lesen",
            Recht::StrukturBearbeiten => "Struktur bearbeiten",
            Recht::AbteilungenVerwalten => "Abteilungen verwalten",
            Recht::FotosBearbeiten => "Fotos bearbeiten",
            Recht::LinksVerwalten => "Öffentliche Links verwalten",
            Recht::NutzerVerwalten => "Nutzer verwalten",
            Recht::DatenquelleUmschalten => "Datenquelle umschalten",
            Recht::ErscheinungsbildBearbeiten => "Erscheinungsbild bearbeiten",
            Recht::UebersetzungenBearbeiten => "Übersetzungen bearbeiten",
        };
        f.write_str(text)
    }
}

/// Wer führt die Aktion aus?
#[derive(Debug, Clone, Copy)]
pub enum Akteur<'a> {
    Nutzer(&'a Rolle),
    /// Die Synchronisations-Schnittstelle (SCIM, Import) mit gültigem Schlüssel.
    Schnittstelle,
}

/// Warum eine Aktion abgelehnt wurde. Als JSON ein Code (z. B.
/// `{"code":"recht_fehlt","wert":"fotos_bearbeiten"}`), den die Oberfläche in
/// die Sprache des Nutzers übersetzt.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(tag = "code", content = "wert", rename_all = "snake_case")]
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
            Grund::RechtFehlt(r) => write!(f, "Dafür fehlt das Recht „{r}“."),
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

    const ALLE_AKTIONEN: [Aktion; 15] = Aktion::ALLE;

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

    #[test]
    fn listen_alle_und_alle_aktionen_sind_vollstaendig() {
        // Kommt eine neue Aktion/ein neues Recht dazu, kompiliert dieses `match`
        // nicht mehr, bis die Variante ergänzt ist – und dann muss sie auch in
        // `ALLE` stehen, sonst schlägt der Test fehl.
        fn nummer_aktion(a: Aktion) -> usize {
            use Aktion::*;
            match a {
                Ansehen => 0,
                StelleAnlegen => 1,
                StelleAendern => 2,
                StelleVerschieben => 3,
                StelleLoeschen => 4,
                PersonAnlegen => 5,
                PersonAendern => 6,
                PersonLoeschen => 7,
                AbteilungVerwalten => 8,
                FotoAendern => 9,
                LinkVerwalten => 10,
                NutzerVerwalten => 11,
                DatenquelleUmschalten => 12,
                ErscheinungsbildAendern => 13,
                UebersetzungAendern => 14,
            }
        }
        fn nummer_recht(r: Recht) -> usize {
            use Recht::*;
            match r {
                Lesen => 0,
                StrukturBearbeiten => 1,
                AbteilungenVerwalten => 2,
                FotosBearbeiten => 3,
                LinksVerwalten => 4,
                NutzerVerwalten => 5,
                DatenquelleUmschalten => 6,
                ErscheinungsbildBearbeiten => 7,
                UebersetzungenBearbeiten => 8,
            }
        }
        for (i, a) in Aktion::ALLE.into_iter().enumerate() {
            assert_eq!(nummer_aktion(a), i, "{a:?}");
        }
        for (i, r) in Recht::ALLE.into_iter().enumerate() {
            assert_eq!(nummer_recht(r), i, "{r:?}");
        }
    }

    #[test]
    fn team_rolle_ist_gleich_dem_json_namen() {
        for r in Recht::ALLE {
            let json = serde_json::to_string(&r).unwrap();
            assert_eq!(json, format!("\"{}\"", r.team_rolle()));
            assert_eq!(Recht::aus_team_rolle(r.team_rolle()), Some(r));
            // Appwrite-Rollen: kurz und nur einfache Zeichen.
            assert!(r.team_rolle().len() <= 32);
            assert!(r
                .team_rolle()
                .chars()
                .all(|c| c.is_ascii_lowercase() || c == '_'));
        }
    }

    #[test]
    fn mitglied_ohne_team_rollen_darf_nur_lesen() {
        let r = Rolle::aus_team_rollen::<&str>(&[]);
        assert_eq!(r.rechte, vec![Recht::Lesen]);
        assert_eq!(r.abteilungen, None);
    }

    #[test]
    fn owner_bekommt_alle_rechte() {
        let r = Rolle::aus_team_rollen(&["owner"]);
        for recht in Recht::ALLE {
            assert!(r.hat(recht));
        }
    }

    #[test]
    fn team_rollen_werden_uebernommen_unbekannte_ignoriert() {
        let r = Rolle::aus_team_rollen(&[
            "fotos_bearbeiten",
            "zaubern",
            "abt_kita",
            "fotos_bearbeiten",
        ]);
        assert_eq!(r.rechte, vec![Recht::Lesen, Recht::FotosBearbeiten]);
        assert_eq!(r.abteilungen, Some(vec!["kita".to_string()]));
    }

    #[test]
    fn team_rollen_hin_und_zurueck() {
        let mut r = Rolle::bearbeitung();
        r.abteilungen = Some(vec!["kita".into(), "realschule".into()]);
        let zurueck = Rolle::aus_team_rollen(&r.team_rollen());
        assert_eq!(zurueck.rechte, r.rechte);
        assert_eq!(zurueck.abteilungen, r.abteilungen);
    }

    #[test]
    fn grund_als_json_code() {
        let g = Grund::RechtFehlt(Recht::FotosBearbeiten);
        assert_eq!(
            serde_json::to_string(&g).unwrap(),
            r#"{"code":"recht_fehlt","wert":"fotos_bearbeiten"}"#
        );
        assert_eq!(
            serde_json::to_string(&Grund::GesperrtDurchSynchronisation).unwrap(),
            r#"{"code":"gesperrt_durch_synchronisation"}"#
        );
        assert!(g.to_string().contains("Fotos bearbeiten"));
    }
}
