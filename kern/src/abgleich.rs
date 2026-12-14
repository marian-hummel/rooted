// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Offline-Abgleich: Änderungen mehrerer Geräte immer gleich zusammenführen.
//!
//! Jedes Gerät schreibt seine Änderungen in einen „Ausgang“. Jede Änderung trägt einen
//! [`Zeitstempel`] aus einer **hybriden logischen Uhr** ([`Uhr`]): Wanduhrzeit in
//! Millisekunden plus Zähler plus Geräte-Kennung. Solche Zeitstempel sind vollständig
//! geordnet, auch wenn Geräte-Uhren etwas falsch gehen, und spiegeln „was hat wer
//! gesehen“ wider (eine Antwort ist immer später als das, worauf sie antwortet).
//!
//! [`fuehre_zusammen`] sortiert alle Änderungen nach Zeitstempel und wendet sie über den
//! einen Schreibweg [`crate::aenderung::wende_an`] an (Rechte + Baum-Regeln). Damit gilt:
//! **Gleiche Änderungen ergeben immer denselben Baum – egal in welcher Reihenfolge die
//! Geräte ihren Ausgang schicken.**
//!
//! Konfliktregeln (Umsetzungsplan 4.2):
//!
//! | Fall | Ergebnis |
//! |---|---|
//! | verschiedene Felder derselben Stelle | beide übernommen |
//! | dasselbe Feld (Leitung bzw. Abteilung) | spätere gewinnt, frühere: `ueberholt` |
//! | Stelle gelöscht, anderswo noch bearbeitet | Löschen gewinnt, Bearbeitung: `geloescht` |
//! | Verschieben würde einen Kreis erzeugen | `abgelehnt` mit Code `kreis` |
//! | synchronisierter Modus, Strukturänderung | `abgelehnt` mit Code `gesperrt_durch_synchronisation` |
//! | Zeitstempel weit in der Zukunft | `zeit_in_der_zukunft` (sonst könnte ein Gerät mit falscher Uhr immer gewinnen) |

use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};

use crate::aenderung::{wende_an, Ablehnung, Aenderung, Kontext};
use crate::baum::{Fehler, Stelle};

/// Wie weit ein Zeitstempel der Server-Uhr vorauseilen darf (5 Minuten).
pub const MAX_VORLAUF_MS: u64 = 5 * 60 * 1000;

/// Zeitstempel der hybriden logischen Uhr. Die Reihenfolge der Felder bestimmt die
/// Ordnung: erst Zeit, dann Zähler, dann Gerät (macht gleichzeitige Änderungen eindeutig).
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Zeitstempel {
    pub millis: u64,
    pub zaehler: u32,
    pub geraet: String,
}

/// Die hybride logische Uhr eines Geräts.
#[derive(Debug, Clone)]
pub struct Uhr {
    geraet: String,
    millis: u64,
    zaehler: u32,
}

impl Uhr {
    pub fn neu(geraet: &str) -> Self {
        Uhr {
            geraet: geraet.to_string(),
            millis: 0,
            zaehler: 0,
        }
    }

    /// Zeitstempel für eine neue, eigene Änderung. `wand_ms` ist die Uhrzeit des Geräts.
    /// Geht die Wanduhr zurück, zählt der Zähler weiter – die Zeitstempel steigen immer.
    pub fn jetzt(&mut self, wand_ms: u64) -> Zeitstempel {
        if wand_ms > self.millis {
            self.millis = wand_ms;
            self.zaehler = 0;
        } else {
            self.zaehler = self.zaehler.saturating_add(1);
        }
        self.stempel()
    }

    /// Eine fremde Änderung wurde empfangen: Die eigene Uhr springt mindestens dahinter,
    /// damit spätere eigene Änderungen auch später einsortiert werden.
    pub fn empfange(&mut self, fremd: &Zeitstempel, wand_ms: u64) {
        let neu = wand_ms.max(self.millis).max(fremd.millis);
        self.zaehler = match (neu == self.millis, neu == fremd.millis) {
            (true, true) => self.zaehler.max(fremd.zaehler).saturating_add(1),
            (true, false) => self.zaehler.saturating_add(1),
            (false, true) => fremd.zaehler.saturating_add(1),
            (false, false) => 0,
        };
        self.millis = neu;
    }

    fn stempel(&self) -> Zeitstempel {
        Zeitstempel {
            millis: self.millis,
            zaehler: self.zaehler,
            geraet: self.geraet.clone(),
        }
    }
}

/// Eine Änderung aus dem Ausgang eines Geräts.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Eintrag {
    pub zeit: Zeitstempel,
    pub aenderung: Aenderung,
}

/// Ein Eintrag mit dem Kontext (wer, welcher Modus), in dem er geprüft wird.
#[derive(Debug, Clone)]
pub struct Vorgang<'a> {
    pub eintrag: Eintrag,
    pub kontext: Kontext<'a>,
}

/// Warum ein Eintrag nicht (dauerhaft) übernommen wurde. Als JSON ein Code.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "code", content = "wert", rename_all = "snake_case")]
pub enum Konflikt {
    /// Eine spätere Änderung desselben Felds hat gewonnen (deren Zeitstempel).
    Ueberholt(Zeitstempel),
    /// Die Stelle wurde gelöscht; Löschen gewinnt.
    Geloescht,
    /// Zeitstempel liegt zu weit in der Zukunft (falsche Geräte-Uhr oder Manipulation).
    ZeitInDerZukunft,
    /// Rechte oder Baum-Regeln verbieten die Änderung.
    Abgelehnt(Ablehnung),
}

/// Ergebnis eines Abgleichs: der neue Baum und je Eintrag (nach Zeit sortiert, ohne
/// doppelt gesendete) das Ergebnis. `Ok(())` = übernommen.
#[derive(Debug, Clone, PartialEq)]
pub struct Abgleich {
    pub stellen: Vec<Stelle>,
    pub ergebnisse: Vec<(Zeitstempel, Result<(), Konflikt>)>,
}

/// Welches Feld einer Stelle eine Änderung schreibt (für „dasselbe Feld“).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
enum Feld {
    Leitung,
    Abteilung,
    Titel,
    Aufgaben,
    Symbole,
    Markierung,
}

fn ziel(a: &Aenderung) -> (&str, Option<Feld>) {
    match a {
        Aenderung::StelleAnlegen { stelle } => (&stelle.id, None),
        Aenderung::StelleVerschieben { id, .. } => (id, Some(Feld::Leitung)),
        Aenderung::StelleZuordnen { id, .. } => (id, Some(Feld::Abteilung)),
        Aenderung::StelleEntfernen { id } => (id, None),
        // Ändert eine Inhaltsänderung genau ein Feld, gilt für dieses Feld „später gewinnt“.
        // Mehrere Felder auf einmal werden der Reihe nach angewendet (ohne Überholt-Meldung).
        Aenderung::StelleInhalt {
            id,
            titel,
            aufgaben,
            symbole,
            markierung,
        } => {
            let gesetzt = [
                (titel.is_some(), Feld::Titel),
                (aufgaben.is_some(), Feld::Aufgaben),
                (symbole.is_some(), Feld::Symbole),
                (markierung.is_some(), Feld::Markierung),
            ];
            let mut felder = gesetzt.iter().filter(|(an, _)| *an).map(|(_, f)| *f);
            match (felder.next(), felder.next()) {
                (Some(f), None) => (id, Some(f)),
                _ => (id, None),
            }
        }
    }
}

/// Führt alle Einträge in den Basis-Baum zusammen. `server_ms` ist die Uhrzeit des Servers.
pub fn fuehre_zusammen(basis: &[Stelle], vorgaenge: &[Vorgang<'_>], server_ms: u64) -> Abgleich {
    // 1. Nach Zeitstempel sortieren. Nur **genau gleiche** Vorgänge (gleicher Zeitstempel,
    //    gleicher Inhalt, gleicher Kontext) gelten als doppelt gesendet und zählen einmal.
    //    Verschiedene Änderungen mit gleichem Zeitstempel (z. B. zwei Browser-Tabs mit
    //    derselben Geräte-Kennung) bleiben beide erhalten; ihre Reihenfolge ergibt sich aus
    //    Inhalt und Kontext – so hängt nichts von der Eingangsreihenfolge ab.
    let mut sortiert: Vec<(&Vorgang, String, String)> = vorgaenge
        .iter()
        .map(|v| (v, json(&v.eintrag.aenderung), format!("{:?}", v.kontext)))
        .collect();
    sortiert.sort_by(|(a, a_inhalt, a_kontext), (b, b_inhalt, b_kontext)| {
        (&a.eintrag.zeit, a_inhalt, a_kontext).cmp(&(&b.eintrag.zeit, b_inhalt, b_kontext))
    });
    sortiert.dedup_by(|b, a| a.0.eintrag.zeit == b.0.eintrag.zeit && a.1 == b.1 && a.2 == b.2);

    let mut stellen = basis.to_vec();
    let mut ergebnisse: Vec<(Zeitstempel, Result<(), Konflikt>)> =
        Vec::with_capacity(sortiert.len());
    let mut geloescht: HashSet<String> = HashSet::new();
    // Letzter übernommener Schreibvorgang je (Stelle, Feld): Index in `ergebnisse`.
    let mut letzter: HashMap<(String, Feld), usize> = HashMap::new();
    // Übernommene Bearbeitungen je Stelle (für „Löschen gewinnt“ rückwirkend).
    let mut bearbeitungen: HashMap<String, Vec<usize>> = HashMap::new();

    for (v, _, _) in sortiert {
        let zeit = v.eintrag.zeit.clone();
        let aenderung = &v.eintrag.aenderung;
        if zeit.millis > server_ms.saturating_add(MAX_VORLAUF_MS) {
            ergebnisse.push((zeit, Err(Konflikt::ZeitInDerZukunft)));
            continue;
        }
        let (id, feld) = ziel(aenderung);
        let ergebnis = match wende_an(&mut stellen, aenderung, v.kontext) {
            Ok(()) => Ok(()),
            // Die Stelle fehlt, weil sie gelöscht wurde: Löschen gewinnt.
            Err(Ablehnung::Ungueltig(Fehler::UnbekannteStelle(x))) if geloescht.contains(&x) => {
                Err(Konflikt::Geloescht)
            }
            Err(a) => Err(Konflikt::Abgelehnt(a)),
        };
        let index = ergebnisse.len();
        if ergebnis.is_ok() {
            match (aenderung, feld) {
                (Aenderung::StelleEntfernen { .. }, _) => {
                    geloescht.insert(id.to_string());
                    // Frühere Bearbeitungen dieser Stelle sind mit dem Löschen hinfällig.
                    for &i in bearbeitungen.get(id).into_iter().flatten() {
                        ergebnisse[i].1 = Err(Konflikt::Geloescht);
                    }
                }
                (_, Some(feld)) => {
                    if let Some(vorher) = letzter.insert((id.to_string(), feld), index) {
                        ergebnisse[vorher].1 = Err(Konflikt::Ueberholt(zeit.clone()));
                    }
                    bearbeitungen.entry(id.to_string()).or_default().push(index);
                }
                _ => {}
            }
        }
        ergebnisse.push((zeit, ergebnis));
    }
    Abgleich {
        stellen,
        ergebnisse,
    }
}

fn json(a: &Aenderung) -> String {
    serde_json::to_string(a).unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rechte::{Akteur, Datenquelle, Rolle};

    fn z(millis: u64, geraet: &str) -> Zeitstempel {
        Zeitstempel {
            millis,
            zaehler: 0,
            geraet: geraet.into(),
        }
    }

    fn basis() -> Vec<Stelle> {
        let mut kl = Stelle::neu("kl", Some("sl"));
        kl.abteilung = Some("kita".into());
        vec![
            Stelle::neu("sl", None),
            kl,
            Stelle::neu("er", Some("kl")),
            Stelle::neu("gl", Some("sl")),
        ]
    }

    fn vorgang<'a>(
        zeit: Zeitstempel,
        aenderung: Aenderung,
        rolle: &'a Rolle,
        modus: Datenquelle,
    ) -> Vorgang<'a> {
        Vorgang {
            eintrag: Eintrag { zeit, aenderung },
            kontext: Kontext {
                akteur: Akteur::Nutzer(rolle),
                modus,
            },
        }
    }

    fn verschiebe(id: &str, nach: &str) -> Aenderung {
        Aenderung::StelleVerschieben {
            id: id.into(),
            neue_leitung: Some(nach.into()),
        }
    }

    #[test]
    fn uhr_steigt_immer_auch_wenn_die_wanduhr_zurueckgeht() {
        let mut uhr = Uhr::neu("a");
        let t1 = uhr.jetzt(1000);
        let t2 = uhr.jetzt(900); // Uhr wurde zurückgestellt
        let t3 = uhr.jetzt(1000);
        assert!(t1 < t2 && t2 < t3);
        assert_eq!((t2.millis, t2.zaehler), (1000, 1));
    }

    #[test]
    fn uhr_springt_hinter_empfangene_zeitstempel() {
        let mut a = Uhr::neu("a");
        let mut b = Uhr::neu("b");
        let von_b = b.jetzt(5000); // b geht vor
        a.empfange(&von_b, 1000);
        let antwort = a.jetzt(1000);
        assert!(
            antwort > von_b,
            "Antwort muss nach dem Gesehenen einsortiert werden"
        );
    }

    #[test]
    fn verschiedene_felder_bleiben_beide() {
        let r = Rolle::admin();
        let v = [
            vorgang(z(1, "a"), verschiebe("er", "sl"), &r, Datenquelle::Manuell),
            vorgang(
                z(2, "b"),
                Aenderung::StelleZuordnen {
                    id: "er".into(),
                    abteilung: Some("kita".into()),
                },
                &r,
                Datenquelle::Manuell,
            ),
        ];
        let e = fuehre_zusammen(&basis(), &v, 10);
        assert!(
            e.ergebnisse.iter().all(|(_, r)| r.is_ok()),
            "{:?}",
            e.ergebnisse
        );
        let er = e.stellen.iter().find(|s| s.id == "er").unwrap();
        assert_eq!(
            (er.geleitet_von.as_deref(), er.abteilung.as_deref()),
            (Some("sl"), Some("kita"))
        );
    }

    #[test]
    fn dasselbe_feld_spaetere_gewinnt() {
        let r = Rolle::admin();
        let v = [
            vorgang(z(2, "b"), verschiebe("er", "gl"), &r, Datenquelle::Manuell),
            vorgang(z(1, "a"), verschiebe("er", "sl"), &r, Datenquelle::Manuell),
        ];
        let e = fuehre_zusammen(&basis(), &v, 10);
        assert_eq!(
            e.ergebnisse[0],
            (z(1, "a"), Err(Konflikt::Ueberholt(z(2, "b"))))
        );
        assert_eq!(e.ergebnisse[1], (z(2, "b"), Ok(())));
        assert_eq!(
            e.stellen
                .iter()
                .find(|s| s.id == "er")
                .unwrap()
                .geleitet_von
                .as_deref(),
            Some("gl")
        );
    }

    #[test]
    fn loeschen_gewinnt_davor_und_danach() {
        let r = Rolle::admin();
        let v = [
            vorgang(z(1, "a"), verschiebe("er", "gl"), &r, Datenquelle::Manuell),
            vorgang(
                z(2, "b"),
                Aenderung::StelleEntfernen { id: "er".into() },
                &r,
                Datenquelle::Manuell,
            ),
            vorgang(
                z(3, "a"),
                Aenderung::StelleZuordnen {
                    id: "er".into(),
                    abteilung: None,
                },
                &r,
                Datenquelle::Manuell,
            ),
        ];
        let e = fuehre_zusammen(&basis(), &v, 10);
        assert_eq!(e.ergebnisse[0].1, Err(Konflikt::Geloescht));
        assert_eq!(e.ergebnisse[1].1, Ok(()));
        assert_eq!(e.ergebnisse[2].1, Err(Konflikt::Geloescht));
        assert!(e.stellen.iter().all(|s| s.id != "er"));
    }

    #[test]
    fn kreis_und_synchronisierter_modus_werden_abgelehnt() {
        let r = Rolle::admin();
        let v = [
            vorgang(z(1, "a"), verschiebe("sl", "er"), &r, Datenquelle::Manuell),
            vorgang(
                z(2, "a"),
                verschiebe("gl", "kl"),
                &r,
                Datenquelle::Synchronisiert,
            ),
        ];
        let e = fuehre_zusammen(&basis(), &v, 10);
        let json = serde_json::to_value(
            e.ergebnisse
                .iter()
                .map(|(_, r)| r.clone().err())
                .collect::<Vec<_>>(),
        )
        .unwrap();
        assert_eq!(json[0]["code"], "abgelehnt");
        assert_eq!(json[0]["wert"]["code"], "kreis");
        assert_eq!(json[1]["wert"]["code"], "gesperrt_durch_synchronisation");
        assert_eq!(e.stellen, basis());
    }

    #[test]
    fn zeitstempel_aus_der_zukunft_gewinnt_nicht() {
        let r = Rolle::admin();
        let v = [
            vorgang(
                z(MAX_VORLAUF_MS + 11, "boese"),
                verschiebe("er", "gl"),
                &r,
                Datenquelle::Manuell,
            ),
            vorgang(z(5, "a"), verschiebe("er", "sl"), &r, Datenquelle::Manuell),
        ];
        let e = fuehre_zusammen(&basis(), &v, 10);
        assert_eq!(e.ergebnisse[1].1, Err(Konflikt::ZeitInDerZukunft));
        assert_eq!(
            e.stellen
                .iter()
                .find(|s| s.id == "er")
                .unwrap()
                .geleitet_von
                .as_deref(),
            Some("sl")
        );
    }

    #[test]
    fn doppelt_gesendetes_zaehlt_einmal() {
        let r = Rolle::admin();
        let neu = Aenderung::StelleAnlegen {
            stelle: Stelle::neu("neu", Some("sl")),
        };
        let v = [
            vorgang(z(1, "a"), neu.clone(), &r, Datenquelle::Manuell),
            vorgang(z(1, "a"), neu, &r, Datenquelle::Manuell),
        ];
        let e = fuehre_zusammen(&basis(), &v, 10);
        assert_eq!(e.ergebnisse, vec![(z(1, "a"), Ok(()))]);
    }

    #[test]
    fn gleiche_zeit_verschiedene_aenderungen_bleiben_beide() {
        // Hinweis aus dem Code-Review: zwei Tabs mit derselben Geräte-Kennung.
        let r = Rolle::admin();
        let a = Aenderung::StelleAnlegen {
            stelle: Stelle::neu("tab1", Some("sl")),
        };
        let b = Aenderung::StelleAnlegen {
            stelle: Stelle::neu("tab2", Some("sl")),
        };
        for v in [
            [
                vorgang(z(1, "a"), a.clone(), &r, Datenquelle::Manuell),
                vorgang(z(1, "a"), b.clone(), &r, Datenquelle::Manuell),
            ],
            [
                vorgang(z(1, "a"), b.clone(), &r, Datenquelle::Manuell),
                vorgang(z(1, "a"), a.clone(), &r, Datenquelle::Manuell),
            ],
        ] {
            let e = fuehre_zusammen(&basis(), &v, 10);
            assert_eq!(e.ergebnisse.len(), 2);
            assert!(
                e.stellen.iter().any(|s| s.id == "tab1")
                    && e.stellen.iter().any(|s| s.id == "tab2")
            );
        }
    }

    #[test]
    fn gleicher_vorgang_mit_anderem_kontext_haengt_nicht_von_der_reihenfolge_ab() {
        let admin = Rolle::admin();
        let leser = Rolle::lesen();
        let x = verschiebe("er", "gl");
        let v1 = [
            vorgang(z(1, "a"), x.clone(), &admin, Datenquelle::Manuell),
            vorgang(z(1, "a"), x.clone(), &leser, Datenquelle::Manuell),
        ];
        let v2 = [v1[1].clone(), v1[0].clone()];
        assert_eq!(
            fuehre_zusammen(&basis(), &v1, 10),
            fuehre_zusammen(&basis(), &v2, 10)
        );
    }

    #[test]
    fn eintrag_als_json() {
        let e: Eintrag = serde_json::from_str(
            r#"{"zeit":{"millis":1,"zaehler":0,"geraet":"tablet"},"aenderung":{"art":"stelle_entfernen","id":"er"}}"#,
        )
        .unwrap();
        assert_eq!(e.zeit, z(1, "tablet"));
        assert!(serde_json::from_str::<Eintrag>(r#"{"zeit":{"millis":1,"zaehler":0,"geraet":"x","sieger":true},"aenderung":{"art":"stelle_entfernen","id":"er"}}"#).is_err());
    }
}
