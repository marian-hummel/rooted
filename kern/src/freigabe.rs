// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Öffentliche Freigabe-Links: Was darf ein Link zeigen?
//!
//! Datenschutz-Grundsatz (Umsetzungsplan, „Öffentliches Teilen“): Über einen Link verlassen
//! **nur** ausdrücklich freigegebene Daten den Server – nichts wird „nur versteckt“.
//! Deshalb baut [`oeffentliche_ansicht`] eine **neue**, kleine Datenstruktur auf, statt
//! aus der vollständigen etwas herauszulöschen. Was hier nicht hineinkommt (E-Mail,
//! Personen-Kennungen, externe Kennungen …), kann auch nicht versehentlich durchrutschen.
//!
//! Regeln:
//! * Gesperrte (widerrufene) oder abgelaufene Links liefern nichts.
//! * **Einwilligung je Person:** Name und Foto nur, wenn `oeffentlich_erlaubt` gesetzt ist.
//! * Inaktive Personen erscheinen gar nicht; ihre Stellen gelten als unbesetzt.
//! * Abteilungsauswahl: Ist eine Auswahl gesetzt, erscheinen nur Stellen dieser Abteilungen.
//! * Ausgeblendete Stellen werden übersprungen: Ihre sichtbaren Unterstellten hängen an der
//!   nächsten sichtbaren Leitung darüber (oder direkt unter der Wurzel).
//! * Mehrsprachige Texte enthalten nur die freigegebenen Sprachen.
//!
//! Die Function `teilen` (Issue #14) lädt die Daten, ruft nur diese Funktion auf und
//! schickt das Ergebnis unverändert aus.

use std::collections::{BTreeMap, HashMap, HashSet};

use serde::{Deserialize, Serialize};

/// Wie Namen angezeigt werden.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Namen {
    Voll,
    NurVorname,
    Aus,
}

/// Welche Felder ein Link zeigt. Standard (z. B. fehlende Angaben im JSON): so wenig wie möglich.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Felder {
    pub namen: Namen,
    #[serde(default)]
    pub positionen: bool,
    #[serde(default)]
    pub bilder: bool,
    #[serde(default)]
    pub abteilungsnamen: bool,
    #[serde(default)]
    pub unbesetzte_stellen: bool,
}

/// Ein Freigabe-Link, wie er in der Tabelle `freigaben` beschrieben ist.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct Freigabe {
    /// `None` = alle Abteilungen und auch Stellen ohne Abteilung.
    #[serde(default)]
    pub abteilungen: Option<Vec<String>>,
    pub felder: Felder,
    /// `None` = alle Sprachen der Einrichtung.
    #[serde(default)]
    pub sprachen: Option<Vec<String>>,
    /// Ablauf als Unix-Zeit in Sekunden (die Function rechnet das Datum um).
    #[serde(default)]
    pub ablauf_unix: Option<i64>,
    #[serde(default)]
    pub widerrufen: bool,
}

/// Eingangsdaten (aus den Tabellen der Einrichtung). Mehrsprachige Texte sind JSON-Text
/// wie in Appwrite gespeichert, z. B. `{"de":"Schulleitung","en":"Head of School"}`.
#[derive(Debug, Clone, Default, Deserialize)]
pub struct Daten {
    pub stellen: Vec<StelleDaten>,
    pub personen: Vec<PersonDaten>,
    pub besetzungen: Vec<BesetzungDaten>,
    pub abteilungen: Vec<AbteilungDaten>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct StelleDaten {
    pub id: String,
    #[serde(default)]
    pub geleitet_von: Option<String>,
    #[serde(default)]
    pub abteilung_id: Option<String>,
    #[serde(default)]
    pub titel_i18n: String,
    #[serde(default)]
    pub sortierung: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PersonDaten {
    pub id: String,
    pub vorname: String,
    pub nachname: String,
    #[serde(default)]
    pub foto_datei: Option<String>,
    /// Fehlt die Angabe, gilt die Person als aktiv.
    #[serde(default = "wahr")]
    pub aktiv: bool,
    /// Einwilligung zur öffentlichen Anzeige. Fehlt sie, ist sie **nicht** erteilt.
    #[serde(default)]
    pub oeffentlich_erlaubt: bool,
}

fn wahr() -> bool {
    true
}

#[derive(Debug, Clone, Deserialize)]
pub struct BesetzungDaten {
    pub stelle_id: String,
    pub person_id: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct AbteilungDaten {
    pub id: String,
    #[serde(default)]
    pub name_i18n: String,
    #[serde(default)]
    pub farbe: Option<String>,
}

/// Was der Link ausliefert.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Ansicht {
    pub abteilungen: Vec<OeffentlicheAbteilung>,
    pub stellen: Vec<OeffentlicheStelle>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct OeffentlicheAbteilung {
    pub id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<BTreeMap<String, String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub farbe: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct OeffentlicheStelle {
    pub id: String,
    pub geleitet_von: Option<String>,
    pub abteilung_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub titel: Option<BTreeMap<String, String>>,
    /// Eine Karte je Besetzung; ohne Einwilligung leer (nur Silhouette).
    pub personen: Vec<OeffentlichePerson>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct OeffentlichePerson {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub foto_datei: Option<String>,
}

/// Warum ein Link nichts liefert.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(tag = "code", rename_all = "snake_case")]
pub enum Gesperrt {
    Widerrufen,
    Abgelaufen,
}

/// Erzeugt die öffentliche Ansicht eines Links. `jetzt_unix` gibt der Aufrufer vor
/// (der Kern liest keine Uhr – so bleibt er überall gleich testbar).
pub fn oeffentliche_ansicht(
    freigabe: &Freigabe,
    daten: &Daten,
    jetzt_unix: i64,
) -> Result<Ansicht, Gesperrt> {
    if freigabe.widerrufen {
        return Err(Gesperrt::Widerrufen);
    }
    if freigabe
        .ablauf_unix
        .is_some_and(|ablauf| jetzt_unix >= ablauf)
    {
        return Err(Gesperrt::Abgelaufen);
    }
    let felder = freigabe.felder;
    let sprachen = freigabe.sprachen.as_deref();
    let erlaubte_abteilung = |abteilung: Option<&str>| match &freigabe.abteilungen {
        None => true,
        Some(auswahl) => abteilung.is_some_and(|a| auswahl.iter().any(|x| x == a)),
    };

    // Personen der Stellen (nur aktive).
    let personen: HashMap<&str, &PersonDaten> = daten
        .personen
        .iter()
        .filter(|p| p.aktiv)
        .map(|p| (p.id.as_str(), p))
        .collect();
    let mut besetzt: HashMap<&str, Vec<&PersonDaten>> = HashMap::new();
    for b in &daten.besetzungen {
        if let Some(p) = personen.get(b.person_id.as_str()) {
            besetzt.entry(b.stelle_id.as_str()).or_default().push(p);
        }
    }

    // Welche Stellen sichtbar sind.
    let sichtbar: HashSet<&str> = daten
        .stellen
        .iter()
        .filter(|s| erlaubte_abteilung(s.abteilung_id.as_deref()))
        .filter(|s| felder.unbesetzte_stellen || besetzt.contains_key(s.id.as_str()))
        .map(|s| s.id.as_str())
        .collect();
    let leitung_von: HashMap<&str, Option<&str>> = daten
        .stellen
        .iter()
        .map(|s| (s.id.as_str(), s.geleitet_von.as_deref()))
        .collect();
    // Nächste sichtbare Leitung darüber. Die Schrittgrenze schützt auch bei fehlerhaften
    // Daten mit Kreis vor einer Endlosschleife.
    let naechste_sichtbare_leitung = |selbst: &str, start: Option<&str>| {
        let mut aktuell = start;
        for _ in 0..=daten.stellen.len() {
            match aktuell {
                // Kreis in fehlerhaften Daten: nie sich selbst als Leitung angeben.
                Some(id) if id == selbst => return None,
                Some(id) if sichtbar.contains(id) => return Some(id.to_string()),
                Some(id) => aktuell = leitung_von.get(id).copied().flatten(),
                None => return None,
            }
        }
        None
    };

    let mut stellen: Vec<(&StelleDaten, OeffentlicheStelle)> = daten
        .stellen
        .iter()
        .filter(|s| sichtbar.contains(s.id.as_str()))
        .map(|s| {
            let personen = besetzt
                .get(s.id.as_str())
                .map(|liste| {
                    liste
                        .iter()
                        .map(|p| oeffentliche_person(p, felder))
                        .collect()
                })
                .unwrap_or_default();
            let o = OeffentlicheStelle {
                id: s.id.clone(),
                geleitet_von: naechste_sichtbare_leitung(&s.id, s.geleitet_von.as_deref()),
                abteilung_id: s.abteilung_id.clone(),
                titel: felder.positionen.then(|| texte(&s.titel_i18n, sprachen)),
                personen,
            };
            (s, o)
        })
        .collect();
    stellen.sort_by(|(a, _), (b, _)| {
        a.sortierung
            .cmp(&b.sortierung)
            .then_with(|| a.id.cmp(&b.id))
    });

    // Nur Abteilungen, die im Link überhaupt vorkommen.
    let genutzt: HashSet<&str> = stellen
        .iter()
        .filter_map(|(s, _)| s.abteilung_id.as_deref())
        .collect();
    let abteilungen = daten
        .abteilungen
        .iter()
        .filter(|a| genutzt.contains(a.id.as_str()))
        .map(|a| OeffentlicheAbteilung {
            id: a.id.clone(),
            name: felder
                .abteilungsnamen
                .then(|| texte(&a.name_i18n, sprachen)),
            farbe: a.farbe.clone(),
        })
        .collect();

    Ok(Ansicht {
        abteilungen,
        stellen: stellen.into_iter().map(|(_, o)| o).collect(),
    })
}

fn oeffentliche_person(p: &PersonDaten, felder: Felder) -> OeffentlichePerson {
    if !p.oeffentlich_erlaubt {
        return OeffentlichePerson {
            name: None,
            foto_datei: None,
        };
    }
    let name = match felder.namen {
        Namen::Voll => Some(format!("{} {}", p.vorname, p.nachname)),
        Namen::NurVorname => Some(p.vorname.clone()),
        Namen::Aus => None,
    };
    let foto_datei = if felder.bilder {
        p.foto_datei.clone()
    } else {
        None
    };
    OeffentlichePerson { name, foto_datei }
}

/// Liest einen mehrsprachigen JSON-Text und behält nur die freigegebenen Sprachen.
/// Unlesbarer Text ergibt eine leere Liste – lieber nichts zeigen als Rohdaten.
fn texte(json: &str, sprachen: Option<&[String]>) -> BTreeMap<String, String> {
    let alle: BTreeMap<String, String> = serde_json::from_str(json).unwrap_or_default();
    alle.into_iter()
        .filter(|(sprache, _)| sprachen.is_none_or(|erlaubt| erlaubt.iter().any(|s| s == sprache)))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn stelle(
        id: &str,
        leitung: Option<&str>,
        abteilung: Option<&str>,
        titel: &str,
    ) -> StelleDaten {
        StelleDaten {
            id: id.into(),
            geleitet_von: leitung.map(Into::into),
            abteilung_id: abteilung.map(Into::into),
            titel_i18n: format!(r#"{{"de":"{titel}","en":"{titel} (en)"}}"#),
            sortierung: 0,
        }
    }

    fn person(id: &str, vorname: &str, nachname: &str, erlaubt: bool) -> PersonDaten {
        PersonDaten {
            id: id.into(),
            vorname: vorname.into(),
            nachname: nachname.into(),
            foto_datei: Some(format!("foto_{id}")),
            aktiv: true,
            oeffentlich_erlaubt: erlaubt,
        }
    }

    fn b(stelle: &str, person: &str) -> BesetzungDaten {
        BesetzungDaten {
            stelle_id: stelle.into(),
            person_id: person.into(),
        }
    }

    /// Erfundene Mini-Schule: Schulleitung → Kita-Leitung → Erzieherin (unbesetzt) …
    fn daten() -> Daten {
        Daten {
            stellen: vec![
                stelle("sl", None, None, "Schulleitung"),
                stelle("kl", Some("sl"), Some("kita"), "Kitaleitung"),
                stelle("er", Some("kl"), Some("kita"), "Erzieherin"),
                stelle("gl", Some("sl"), Some("gs"), "Grundschulleitung"),
                stelle("lk", Some("gl"), Some("gs"), "Lehrkraft"),
            ],
            personen: vec![
                person("p1", "Hanna", "Beispiel", true),
                person("p2", "Jonas", "Muster", false),
                person("p3", "Lea", "Erfunden", true),
                PersonDaten {
                    aktiv: false,
                    ..person("p4", "Paul", "Ehemalig", true)
                },
            ],
            besetzungen: vec![b("sl", "p1"), b("kl", "p2"), b("gl", "p3"), b("lk", "p4")],
            abteilungen: vec![
                AbteilungDaten {
                    id: "kita".into(),
                    name_i18n: r#"{"de":"Kita"}"#.into(),
                    farbe: Some("#2e7d32".into()),
                },
                AbteilungDaten {
                    id: "gs".into(),
                    name_i18n: r#"{"de":"Grundschule"}"#.into(),
                    farbe: None,
                },
            ],
        }
    }

    fn freigabe(felder: Felder) -> Freigabe {
        Freigabe {
            abteilungen: None,
            felder,
            sprachen: None,
            ablauf_unix: None,
            widerrufen: false,
        }
    }

    const ALLES: Felder = Felder {
        namen: Namen::Voll,
        positionen: true,
        bilder: true,
        abteilungsnamen: true,
        unbesetzte_stellen: true,
    };

    #[test]
    fn widerrufen_und_abgelaufen_liefern_nichts() {
        let mut f = freigabe(ALLES);
        f.widerrufen = true;
        assert_eq!(
            oeffentliche_ansicht(&f, &daten(), 0),
            Err(Gesperrt::Widerrufen)
        );
        let mut f = freigabe(ALLES);
        f.ablauf_unix = Some(100);
        assert!(oeffentliche_ansicht(&f, &daten(), 99).is_ok());
        assert_eq!(
            oeffentliche_ansicht(&f, &daten(), 100),
            Err(Gesperrt::Abgelaufen)
        );
    }

    #[test]
    fn ohne_einwilligung_weder_name_noch_foto() {
        let a = oeffentliche_ansicht(&freigabe(ALLES), &daten(), 0).unwrap();
        let kl = a.stellen.iter().find(|s| s.id == "kl").unwrap();
        assert_eq!(
            kl.personen,
            vec![OeffentlichePerson {
                name: None,
                foto_datei: None
            }]
        );
        let sl = a.stellen.iter().find(|s| s.id == "sl").unwrap();
        assert_eq!(sl.personen[0].name.as_deref(), Some("Hanna Beispiel"));
        assert_eq!(sl.personen[0].foto_datei.as_deref(), Some("foto_p1"));
    }

    #[test]
    fn inaktive_personen_erscheinen_nicht() {
        let json =
            serde_json::to_string(&oeffentliche_ansicht(&freigabe(ALLES), &daten(), 0).unwrap())
                .unwrap();
        assert!(!json.contains("Paul") && !json.contains("Ehemalig") && !json.contains("foto_p4"));
        // Ohne unbesetzte Stellen fällt die Stelle der inaktiven Person weg.
        let f = freigabe(Felder {
            unbesetzte_stellen: false,
            ..ALLES
        });
        let a = oeffentliche_ansicht(&f, &daten(), 0).unwrap();
        assert!(a.stellen.iter().all(|s| s.id != "lk" && s.id != "er"));
    }

    #[test]
    fn nur_vorname_und_ohne_bilder() {
        let f = freigabe(Felder {
            namen: Namen::NurVorname,
            bilder: false,
            ..ALLES
        });
        let json = serde_json::to_string(&oeffentliche_ansicht(&f, &daten(), 0).unwrap()).unwrap();
        assert!(json.contains("Hanna"));
        assert!(!json.contains("Beispiel") && !json.contains("foto_"));
    }

    #[test]
    fn abteilungsauswahl_haengt_an_naechste_sichtbare_leitung() {
        let mut f = freigabe(ALLES);
        f.abteilungen = Some(vec!["kita".into()]);
        let a = oeffentliche_ansicht(&f, &daten(), 0).unwrap();
        let ids: Vec<&str> = a.stellen.iter().map(|s| s.id.as_str()).collect();
        assert_eq!(ids, vec!["er", "kl"]); // sortiert nach `sortierung`, dann Kennung
                                           // Die Schulleitung ist nicht freigegeben: die Kitaleitung hängt direkt an der Wurzel.
        assert_eq!(a.stellen[1].geleitet_von, None);
        assert_eq!(a.stellen[0].geleitet_von.as_deref(), Some("kl"));
        assert_eq!(a.abteilungen.len(), 1);
        let json = serde_json::to_string(&a).unwrap();
        assert!(
            !json.contains("Schulleitung")
                && !json.contains("Grundschule")
                && !json.contains("Hanna")
        );
    }

    #[test]
    fn sprachen_und_positionen() {
        let mut f = freigabe(ALLES);
        f.sprachen = Some(vec!["de".into()]);
        let json = serde_json::to_string(&oeffentliche_ansicht(&f, &daten(), 0).unwrap()).unwrap();
        assert!(json.contains("Kitaleitung") && !json.contains("(en)"));
        let f = freigabe(Felder {
            positionen: false,
            abteilungsnamen: false,
            ..ALLES
        });
        let json = serde_json::to_string(&oeffentliche_ansicht(&f, &daten(), 0).unwrap()).unwrap();
        assert!(
            !json.contains("leitung") && !json.contains("Kita\"") && !json.contains("Grundschule")
        );
    }

    #[test]
    fn freigabe_aus_json_mit_sparsamen_standardwerten() {
        let f: Freigabe = serde_json::from_str(r#"{"felder":{"namen":"aus"}}"#).unwrap();
        assert_eq!(
            f.felder,
            Felder {
                namen: Namen::Aus,
                positionen: false,
                bilder: false,
                abteilungsnamen: false,
                unbesetzte_stellen: false
            }
        );
        assert!(
            serde_json::from_str::<Freigabe>(r#"{"felder":{"namen":"aus","email":true}}"#).is_err()
        );
        let p: PersonDaten =
            serde_json::from_str(r#"{"id":"x","vorname":"A","nachname":"B"}"#).unwrap();
        assert!(
            p.aktiv && !p.oeffentlich_erlaubt,
            "ohne Angabe: aktiv, aber keine Einwilligung"
        );
    }

    #[test]
    fn kreis_in_fehlerhaften_daten_fuehrt_nicht_zur_endlosschleife() {
        let mut d = daten();
        d.stellen = vec![
            stelle("a", Some("b"), Some("x"), "A"),
            stelle("b", Some("a"), Some("y"), "B"),
        ];
        let mut f = freigabe(ALLES);
        f.abteilungen = Some(vec!["x".into()]);
        let a = oeffentliche_ansicht(&f, &d, 0).unwrap();
        assert_eq!(a.stellen.len(), 1);
        assert_eq!(a.stellen[0].geleitet_von, None);
    }
}
