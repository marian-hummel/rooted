// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Änderungen an der Struktur – der **eine** Weg, auf dem geschrieben wird.
//!
//! Jede Bearbeitung (online oder offline) wird als [`Aenderung`] beschrieben,
//! z. B. `{"art":"stelle_verschieben","id":"rs_stv","neue_leitung":"gf"}`.
//! [`wende_an`] prüft zuerst die **Rechte** ([`crate::rechte`]) und dann die
//! **Baum-Regeln** ([`crate::baum`]) und ändert den Baum nur, wenn beides passt.
//!
//! Dieselbe Funktion läuft
//! * im Browser (WebAssembly): sofortige Rückmeldung, auch ohne Internet,
//! * in der Appwrite-Function `aenderungen`: verbindliche Prüfung auf dem Server.
//!
//! Es gibt also keine getrennten Wege für „online bearbeiten“ und „offline
//! abgleichen“ – online ist einfach eine Warteschlange, die sofort geleert wird.
//!
//! **Erweitern:** Neue Änderungsart = neue Variante in [`Aenderung`]. Der
//! Compiler zeigt dann alle Stellen, die sie behandeln müssen.

use crate::baum::{self, ist_gueltige_id, Fehler, Stelle};
use crate::rechte::{pruefe, Akteur, Aktion, Datenquelle, Entscheidung, Grund};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fmt;

/// Grenzen für Inhaltsfelder (dieselben Werte wie in der App, `anwendung/src/lib/bearbeiten.ts`).
pub const MAX_TITEL: usize = 120;
pub const MAX_AUFGABEN: usize = 2000;
pub const MAX_SYMBOLE: usize = 12;
pub const MAX_SPRACHEN: usize = 8;

/// Eine einzelne Änderung an der Struktur.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "art", rename_all = "snake_case", deny_unknown_fields)]
pub enum Aenderung {
    /// Neue Stelle einfügen.
    StelleAnlegen { stelle: Stelle },
    /// Stelle unter eine andere Leitung hängen (`None` = direkt unter Jesus).
    StelleVerschieben {
        id: String,
        #[serde(default)]
        neue_leitung: Option<String>,
    },
    /// Stelle einer anderen Abteilung zuordnen (`None` = keiner Abteilung).
    StelleZuordnen {
        id: String,
        #[serde(default)]
        abteilung: Option<String>,
    },
    /// Stelle entfernen; Unterstellte rücken zur nächsthöheren Leitung auf.
    StelleEntfernen { id: String },
    /// Inhalte einer Stelle ändern. Nur gesetzte Felder werden geändert; der Baum bleibt
    /// unverändert, der Kern prüft Rechte, Grenzen und Kennungen, die Function schreibt.
    /// Titel und Aufgaben je Sprache (`"de"` → Text); ein leerer Text löscht die Sprache.
    /// `markierung`: Kennung oder leerer Text (= keine Markierung).
    StelleInhalt {
        id: String,
        #[serde(default)]
        titel: Option<BTreeMap<String, String>>,
        #[serde(default)]
        aufgaben: Option<BTreeMap<String, String>>,
        #[serde(default)]
        symbole: Option<Vec<String>>,
        #[serde(default)]
        markierung: Option<String>,
    },
}

impl Aenderung {
    /// Welche Aktion im Sinne der Rechteprüfung ist das?
    pub fn aktion(&self) -> Aktion {
        match self {
            Aenderung::StelleAnlegen { .. } => Aktion::StelleAnlegen,
            Aenderung::StelleVerschieben { .. } => Aktion::StelleVerschieben,
            Aenderung::StelleZuordnen { .. } | Aenderung::StelleInhalt { .. } => {
                Aktion::StelleAendern
            }
            Aenderung::StelleEntfernen { .. } => Aktion::StelleLoeschen,
        }
    }

    /// Alle Abteilungen, für die der Akteur berechtigt sein muss. Beim Zuordnen
    /// sind das die alte **und** die neue Abteilung – sonst könnte man eine Stelle
    /// aus einer fremden Abteilung „herüberholen“.
    fn betroffene_abteilungen(&self, stellen: &[Stelle]) -> Vec<Option<String>> {
        let abteilung_von = |id: &str| {
            stellen
                .iter()
                .find(|s| s.id == id)
                .and_then(|s| s.abteilung.clone())
        };
        match self {
            Aenderung::StelleAnlegen { stelle } => vec![stelle.abteilung.clone()],
            Aenderung::StelleVerschieben { id, .. }
            | Aenderung::StelleEntfernen { id }
            | Aenderung::StelleInhalt { id, .. } => {
                vec![abteilung_von(id)]
            }
            Aenderung::StelleZuordnen { id, abteilung } => {
                vec![abteilung_von(id), abteilung.clone()]
            }
        }
    }
}

/// Wer ändert, und in welchem Modus ist die Einrichtung gerade?
#[derive(Debug, Clone, Copy)]
pub struct Kontext<'a> {
    pub akteur: Akteur<'a>,
    pub modus: Datenquelle,
}

/// Warum eine Änderung nicht übernommen wurde. Als JSON derselbe Code wie
/// [`Grund`] bzw. [`Fehler`] (die Codes sind eindeutig).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(untagged)]
pub enum Ablehnung {
    /// Die Rechte reichen nicht.
    Verweigert(Grund),
    /// Die Änderung würde den Baum ungültig machen.
    Ungueltig(Fehler),
}

impl fmt::Display for Ablehnung {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Ablehnung::Verweigert(g) => g.fmt(f),
            Ablehnung::Ungueltig(e) => e.fmt(f),
        }
    }
}

impl std::error::Error for Ablehnung {}

impl From<Fehler> for Ablehnung {
    fn from(e: Fehler) -> Self {
        Ablehnung::Ungueltig(e)
    }
}

/// Warum eine **ganze Anfrage** an die Function `aenderungen` scheitert (im
/// Unterschied zu [`Ablehnung`], die eine einzelne Änderung betrifft). Als JSON
/// ein Code wie `{"code":"kein_mitglied"}`, den die Oberfläche übersetzt.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(tag = "code", rename_all = "snake_case")]
pub enum Anfragefehler {
    /// Ohne Anmeldung (kein Nutzer im Aufruf).
    NichtAngemeldet,
    /// Angemeldet, aber nicht (bestätigtes) Mitglied im Team der Einrichtung.
    KeinMitglied,
    /// Die Anfrage ist kein gültiges JSON in der erwarteten Form.
    AnfrageUngueltig,
    /// Zu groß oder zu viele Änderungen auf einmal.
    AnfrageZuGross,
    /// Die Einrichtung gibt es nicht.
    EinrichtungUnbekannt,
    /// Auf dem Server ist etwas schiefgegangen (Einzelheiten nur im Protokoll).
    Serverfehler,
}

/// Prüft Rechte und Regeln und wendet die Änderung an. Bei einer Ablehnung
/// bleibt der Baum **unverändert**.
pub fn wende_an(
    stellen: &mut Vec<Stelle>,
    aenderung: &Aenderung,
    kontext: Kontext<'_>,
) -> Result<(), Ablehnung> {
    for abteilung in aenderung.betroffene_abteilungen(stellen) {
        let entscheidung = pruefe(
            kontext.akteur,
            aenderung.aktion(),
            kontext.modus,
            abteilung.as_deref(),
        );
        if let Entscheidung::Verweigert(grund) = entscheidung {
            return Err(Ablehnung::Verweigert(grund));
        }
    }
    match aenderung {
        Aenderung::StelleAnlegen { stelle } => baum::fuege_ein(stellen, stelle.clone())?,
        Aenderung::StelleVerschieben { id, neue_leitung } => {
            baum::verschiebe(stellen, id, neue_leitung.as_deref())?
        }
        Aenderung::StelleZuordnen { id, abteilung } => {
            if let Some(a) = abteilung {
                if !ist_gueltige_id(a) {
                    return Err(Fehler::UngueltigeId(a.clone()).into());
                }
            }
            let stelle = stellen
                .iter_mut()
                .find(|s| s.id == *id)
                .ok_or_else(|| Fehler::UnbekannteStelle(id.clone()))?;
            stelle.abteilung = abteilung.clone();
        }
        Aenderung::StelleEntfernen { id } => baum::entferne_stelle(stellen, id)?,
        Aenderung::StelleInhalt {
            id,
            titel,
            aufgaben,
            symbole,
            markierung,
        } => {
            if id == baum::WURZEL_ID {
                return Err(Fehler::WurzelUnveraenderlich.into());
            }
            if !stellen.iter().any(|s| s.id == *id) {
                return Err(Fehler::UnbekannteStelle(id.clone()).into());
            }
            pruefe_texte("titel", titel.as_ref(), MAX_TITEL)?;
            pruefe_texte("aufgaben", aufgaben.as_ref(), MAX_AUFGABEN)?;
            if let Some(liste) = symbole {
                if liste.len() > MAX_SYMBOLE || !liste.iter().all(|k| ist_gueltige_id(k)) {
                    return Err(Fehler::UngueltigerInhalt("symbole".into()).into());
                }
            }
            if let Some(m) = markierung {
                if !m.is_empty() && !ist_gueltige_id(m) {
                    return Err(Fehler::UngueltigerInhalt("markierung".into()).into());
                }
            }
        }
    }
    Ok(())
}

/// Prüft Texte je Sprache: höchstens [`MAX_SPRACHEN`] Sprachen mit kurzen Kennungen
/// (`de`, `en`, `pt-BR` …), Länge in Zeichen begrenzt, keine Steuerzeichen (außer Zeilenumbruch).
fn pruefe_texte(
    feld: &str,
    texte: Option<&BTreeMap<String, String>>,
    max: usize,
) -> Result<(), Ablehnung> {
    let Some(texte) = texte else { return Ok(()) };
    let sprache_ok = |s: &str| {
        (2..=8).contains(&s.len()) && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
    };
    let text_ok =
        |t: &str| t.chars().count() <= max && !t.chars().any(|c| c.is_control() && c != '\n');
    if texte.len() > MAX_SPRACHEN || !texte.iter().all(|(s, t)| sprache_ok(s) && text_ok(t)) {
        return Err(Fehler::UngueltigerInhalt(feld.into()).into());
    }
    Ok(())
}

/// Wendet mehrere Änderungen nacheinander an (z. B. den Offline-Ausgang eines
/// Geräts). Jede wird einzeln übernommen oder abgelehnt; das Ergebnis hat
/// dieselbe Reihenfolge wie die Eingabe („Nicht übernommen“-Liste).
pub fn wende_alle_an(
    stellen: &mut Vec<Stelle>,
    aenderungen: &[Aenderung],
    kontext: Kontext<'_>,
) -> Vec<Result<(), Ablehnung>> {
    aenderungen
        .iter()
        .map(|a| wende_an(stellen, a, kontext))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rechte::Rolle;

    fn beispiel() -> Vec<Stelle> {
        let mut kita = Stelle::neu("kitaleitung", Some("gf"));
        kita.abteilung = Some("kita".into());
        let mut erz = Stelle::neu("erzieherin", Some("kitaleitung"));
        erz.abteilung = Some("kita".into());
        let mut rs = Stelle::neu("rs_leitung", Some("gf"));
        rs.abteilung = Some("realschule".into());
        vec![Stelle::neu("gf", None), kita, erz, rs]
    }

    fn manuell(rolle: &Rolle) -> Kontext<'_> {
        Kontext {
            akteur: Akteur::Nutzer(rolle),
            modus: Datenquelle::Manuell,
        }
    }

    #[test]
    fn json_form_wie_im_plan() {
        let a: Aenderung =
            serde_json::from_str(r#"{"art":"stelle_verschieben","id":"x","neue_leitung":"gf"}"#)
                .unwrap();
        assert_eq!(
            a,
            Aenderung::StelleVerschieben {
                id: "x".into(),
                neue_leitung: Some("gf".into())
            }
        );
        // Unbekannte Arten und Felder werden abgelehnt, nicht stillschweigend ignoriert.
        assert!(serde_json::from_str::<Aenderung>(r#"{"art":"zaubern"}"#).is_err());
        assert!(serde_json::from_str::<Aenderung>(
            r#"{"art":"stelle_entfernen","id":"x","admin":true}"#
        )
        .is_err());
    }

    #[test]
    fn bearbeitung_darf_verschieben() {
        let rolle = Rolle::bearbeitung();
        let mut baum = beispiel();
        let a = Aenderung::StelleVerschieben {
            id: "erzieherin".into(),
            neue_leitung: Some("rs_leitung".into()),
        };
        assert_eq!(wende_an(&mut baum, &a, manuell(&rolle)), Ok(()));
        assert_eq!(baum[2].geleitet_von.as_deref(), Some("rs_leitung"));
    }

    #[test]
    fn lesen_darf_nichts_und_baum_bleibt_gleich() {
        let rolle = Rolle::lesen();
        let mut baum = beispiel();
        let vorher = baum.clone();
        let a = Aenderung::StelleEntfernen { id: "gf".into() };
        assert!(matches!(
            wende_an(&mut baum, &a, manuell(&rolle)),
            Err(Ablehnung::Verweigert(Grund::RechtFehlt(_)))
        ));
        assert_eq!(baum, vorher);
    }

    #[test]
    fn kreis_wird_als_ungueltig_abgelehnt() {
        let rolle = Rolle::admin();
        let mut baum = beispiel();
        let a = Aenderung::StelleVerschieben {
            id: "gf".into(),
            neue_leitung: Some("erzieherin".into()),
        };
        assert_eq!(
            wende_an(&mut baum, &a, manuell(&rolle)),
            Err(Ablehnung::Ungueltig(Fehler::Kreis("gf".into())))
        );
    }

    #[test]
    fn synchronisierter_modus_sperrt_auch_admin() {
        let rolle = Rolle::admin();
        let mut baum = beispiel();
        let k = Kontext {
            akteur: Akteur::Nutzer(&rolle),
            modus: Datenquelle::Synchronisiert,
        };
        let a = Aenderung::StelleEntfernen {
            id: "erzieherin".into(),
        };
        assert_eq!(
            wende_an(&mut baum, &a, k),
            Err(Ablehnung::Verweigert(Grund::GesperrtDurchSynchronisation))
        );
        // Die Schnittstelle darf es im synchronisierten Modus.
        let s = Kontext {
            akteur: Akteur::Schnittstelle,
            modus: Datenquelle::Synchronisiert,
        };
        assert_eq!(wende_an(&mut baum, &a, s), Ok(()));
    }

    fn inhalt(id: &str) -> Aenderung {
        Aenderung::StelleInhalt {
            id: id.into(),
            titel: Some(BTreeMap::from([(
                "de".to_string(),
                "Neuer Titel".to_string(),
            )])),
            aufgaben: None,
            symbole: Some(vec!["kreuz".into()]),
            markierung: Some(String::new()),
        }
    }

    #[test]
    fn inhalt_aendern_laesst_baum_gleich_und_braucht_recht() {
        let mut baum = beispiel();
        let vorher = baum.clone();
        assert_eq!(
            wende_an(
                &mut baum,
                &inhalt("erzieherin"),
                manuell(&Rolle::bearbeitung())
            ),
            Ok(())
        );
        assert_eq!(baum, vorher);
        assert!(matches!(
            wende_an(&mut baum, &inhalt("erzieherin"), manuell(&Rolle::lesen())),
            Err(Ablehnung::Verweigert(Grund::RechtFehlt(_)))
        ));
        // Abteilungsrecht gilt auch für Inhalte.
        let mut kita = Rolle::bearbeitung();
        kita.abteilungen = Some(vec!["kita".into()]);
        assert_eq!(
            wende_an(&mut baum, &inhalt("rs_leitung"), manuell(&kita)),
            Err(Ablehnung::Verweigert(Grund::AbteilungNichtErlaubt))
        );
    }

    #[test]
    fn inhalt_wird_geprueft() {
        let rolle = Rolle::admin();
        let mut baum = beispiel();
        let k = manuell(&rolle);
        assert_eq!(
            wende_an(&mut baum, &inhalt("gibtsnicht"), k),
            Err(Ablehnung::Ungueltig(Fehler::UnbekannteStelle(
                "gibtsnicht".into()
            )))
        );
        assert_eq!(
            wende_an(&mut baum, &inhalt("jesus"), k),
            Err(Ablehnung::Ungueltig(Fehler::WurzelUnveraenderlich))
        );
        let zu_lang = |feld: &str| match feld {
            "titel" => Aenderung::StelleInhalt {
                id: "gf".into(),
                titel: Some(BTreeMap::from([("de".into(), "x".repeat(MAX_TITEL + 1))])),
                aufgaben: None,
                symbole: None,
                markierung: None,
            },
            "aufgaben" => Aenderung::StelleInhalt {
                id: "gf".into(),
                titel: None,
                aufgaben: Some(BTreeMap::from([("de ".into(), "x".into())])),
                symbole: None,
                markierung: None,
            },
            "symbole" => Aenderung::StelleInhalt {
                id: "gf".into(),
                titel: None,
                aufgaben: None,
                symbole: Some(vec!["böse id".into()]),
                markierung: None,
            },
            _ => Aenderung::StelleInhalt {
                id: "gf".into(),
                titel: None,
                aufgaben: None,
                symbole: None,
                markierung: Some("a b".into()),
            },
        };
        for feld in ["titel", "aufgaben", "symbole", "markierung"] {
            assert_eq!(
                wende_an(&mut baum, &zu_lang(feld), k),
                Err(Ablehnung::Ungueltig(Fehler::UngueltigerInhalt(feld.into()))),
                "{feld}"
            );
        }
        // Steuerzeichen sind verboten, Zeilenumbruch erlaubt.
        let mit_steuerzeichen = Aenderung::StelleInhalt {
            id: "gf".into(),
            titel: None,
            aufgaben: Some(BTreeMap::from([("de".into(), "a\u{0}b".into())])),
            symbole: None,
            markierung: None,
        };
        assert!(wende_an(&mut baum, &mit_steuerzeichen, k).is_err());
        let mit_umbruch = Aenderung::StelleInhalt {
            id: "gf".into(),
            titel: None,
            aufgaben: Some(BTreeMap::from([("de".into(), "a\nb".into())])),
            symbole: None,
            markierung: None,
        };
        assert_eq!(wende_an(&mut baum, &mit_umbruch, k), Ok(()));
    }

    #[test]
    fn zuordnen_braucht_recht_fuer_alte_und_neue_abteilung() {
        let mut rolle = Rolle::bearbeitung();
        rolle.abteilungen = Some(vec!["kita".into()]);
        let mut baum = beispiel();
        // Aus der Kita in die Realschule schieben: neue Abteilung nicht erlaubt.
        let raus = Aenderung::StelleZuordnen {
            id: "erzieherin".into(),
            abteilung: Some("realschule".into()),
        };
        assert_eq!(
            wende_an(&mut baum, &raus, manuell(&rolle)),
            Err(Ablehnung::Verweigert(Grund::AbteilungNichtErlaubt))
        );
        // Aus der Realschule in die Kita holen: alte Abteilung nicht erlaubt.
        let rein = Aenderung::StelleZuordnen {
            id: "rs_leitung".into(),
            abteilung: Some("kita".into()),
        };
        assert_eq!(
            wende_an(&mut baum, &rein, manuell(&rolle)),
            Err(Ablehnung::Verweigert(Grund::AbteilungNichtErlaubt))
        );
        // Innerhalb der Kita bleiben: erlaubt.
        let bleibt = Aenderung::StelleZuordnen {
            id: "erzieherin".into(),
            abteilung: Some("kita".into()),
        };
        assert_eq!(wende_an(&mut baum, &bleibt, manuell(&rolle)), Ok(()));
    }

    #[test]
    fn zuordnen_prueft_kennung_und_stelle() {
        let rolle = Rolle::admin();
        let mut baum = beispiel();
        let boese = Aenderung::StelleZuordnen {
            id: "erzieherin".into(),
            abteilung: Some("<script>".into()),
        };
        assert!(matches!(
            wende_an(&mut baum, &boese, manuell(&rolle)),
            Err(Ablehnung::Ungueltig(Fehler::UngueltigeId(_)))
        ));
        let fehlt = Aenderung::StelleZuordnen {
            id: "gibt_es_nicht".into(),
            abteilung: None,
        };
        assert!(matches!(
            wende_an(&mut baum, &fehlt, manuell(&rolle)),
            Err(Ablehnung::Ungueltig(Fehler::UnbekannteStelle(_)))
        ));
    }

    #[test]
    fn stapel_wird_einzeln_uebernommen_oder_abgelehnt() {
        let rolle = Rolle::admin();
        let mut baum = beispiel();
        let stapel = vec![
            Aenderung::StelleAnlegen {
                stelle: Stelle::neu("neu", Some("gf")),
            },
            Aenderung::StelleAnlegen {
                stelle: Stelle::neu("neu", Some("gf")),
            }, // doppelt → abgelehnt
            Aenderung::StelleVerschieben {
                id: "neu".into(),
                neue_leitung: Some("kitaleitung".into()),
            },
        ];
        let ergebnis = wende_alle_an(&mut baum, &stapel, manuell(&rolle));
        assert!(ergebnis[0].is_ok());
        assert_eq!(
            ergebnis[1],
            Err(Ablehnung::Ungueltig(Fehler::DoppelteId("neu".into())))
        );
        assert!(ergebnis[2].is_ok());
        assert_eq!(baum::pruefe_baum(&baum), Ok(()));
    }

    #[test]
    fn ablehnung_als_json_code() {
        let a = Ablehnung::Verweigert(Grund::AbteilungNichtErlaubt);
        assert_eq!(
            serde_json::to_string(&a).unwrap(),
            r#"{"code":"abteilung_nicht_erlaubt"}"#
        );
        let b = Ablehnung::Ungueltig(Fehler::Kreis("gf".into()));
        assert_eq!(
            serde_json::to_string(&b).unwrap(),
            r#"{"code":"kreis","wert":"gf"}"#
        );
    }
}
