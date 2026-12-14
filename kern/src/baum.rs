// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Der umgekehrte Baum.
//!
//! Gedanke: Die **Wurzel ist immer Jesus**. Sie ist kein Datensatz, sondern fest
//! eingebaut ([`WURZEL_ID`]) und kann weder gelöscht noch verschoben werden.
//! Jede [`Stelle`] sagt, von welcher anderen Stelle sie **geleitet** wird
//! (`geleitet_von`). Leitung steht im Bild *unter* den Geleiteten – fachlich ist
//! das aber einfach die Eltern-Beziehung eines normalen Baums:
//!
//! * `geleitet_von = None` (oder `Some("jesus")`) → direkt unter Jesus,
//! * sonst → unter der genannten Stelle.

use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fmt;

/// Feste Kennung der Wurzel. Keine echte Stelle darf diese Kennung haben
/// (auch nicht in anderer Groß-/Kleinschreibung).
pub const WURZEL_ID: &str = "jesus";

/// Längste erlaubte Kennung. Entspricht den Kennungen von Appwrite (max. 36 Zeichen).
pub const MAX_ID_LAENGE: usize = 36;

/// Ist die Kennung zulässig? Gleiche Regeln wie bei Appwrite-Kennungen:
/// 1 bis 36 Zeichen, nur Buchstaben/Ziffern (ASCII), Punkt, Bindestrich,
/// Unterstrich, und der erste Buchstabe ist ein Buchstabe oder eine Ziffer.
/// Das schließt Leerzeichen, Steuerzeichen, Anführungszeichen und ähnliche
/// Zeichen aus, die in Abfragen, Links oder Protokollen Ärger machen könnten.
pub fn ist_gueltige_id(id: &str) -> bool {
    let mut zeichen = id.chars();
    let erstes_ok = zeichen.next().is_some_and(|c| c.is_ascii_alphanumeric());
    erstes_ok
        && id.len() <= MAX_ID_LAENGE
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
}

/// Eine Karte im Organigramm (die Stelle, nicht die Person: so sind auch
/// unbesetzte Stellen möglich).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Stelle {
    pub id: String,
    /// Kennung der Stelle, die diese Stelle leitet. `None` = direkt Jesus.
    #[serde(default)]
    pub geleitet_von: Option<String>,
    /// Abteilung (z. B. „realschule“); `None` = keiner Abteilung zugeordnet.
    #[serde(default)]
    pub abteilung: Option<String>,
    /// Reihenfolge unter gleichrangigen Stellen (kleiner = weiter links).
    #[serde(default)]
    pub sortierung: i32,
}

impl Stelle {
    /// Bequemer Konstruktor, vor allem für Tests und Testdaten.
    pub fn neu(id: &str, geleitet_von: Option<&str>) -> Self {
        Stelle {
            id: id.to_string(),
            geleitet_von: geleitet_von.map(str::to_string),
            abteilung: None,
            sortierung: 0,
        }
    }

    /// Leitung ohne die Schreibweise „direkt unter Jesus“: `None` heißt immer
    /// Wurzel, egal ob `None` oder `Some("jesus")` gespeichert wurde.
    fn leitung(&self) -> Option<&str> {
        normalisiere(self.geleitet_von.as_deref())
    }
}

fn normalisiere(leitung: Option<&str>) -> Option<&str> {
    leitung.filter(|l| *l != WURZEL_ID)
}

/// Alles, was bei Baum-Änderungen schiefgehen kann. Als JSON ein Code (z. B.
/// `{"code":"kreis","wert":"gf"}`), den die Oberfläche übersetzt.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "code", content = "wert", rename_all = "snake_case")]
pub enum Fehler {
    /// Eine Stelle hat keine (oder nur eine leere) Kennung.
    LeereId,
    /// Die Kennung „jesus“ ist der Wurzel vorbehalten.
    ReservierteId,
    /// Die Kennung hat eine unzulässige Form (siehe [`ist_gueltige_id`]).
    UngueltigeId(String),
    /// Zwei Stellen haben dieselbe Kennung.
    DoppelteId(String),
    /// Die genannte Stelle gibt es nicht.
    UnbekannteStelle(String),
    /// Die angegebene Leitung gibt es nicht.
    UnbekannteLeitung { stelle: String, leitung: String },
    /// Eine Stelle würde sich selbst leiten.
    SelbstLeitung(String),
    /// Die Änderung würde einen Kreis erzeugen (A leitet B leitet … leitet A).
    Kreis(String),
    /// Die Wurzel „Jesus“ darf nicht verändert werden.
    WurzelUnveraenderlich,
    /// Ein Inhaltsfeld ist zu lang oder ungültig (Wert = Name des Felds, z. B. „titel“).
    UngueltigerInhalt(String),
}

impl fmt::Display for Fehler {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Fehler::LeereId => write!(f, "Eine Stelle hat keine Kennung."),
            Fehler::ReservierteId => {
                write!(f, "Die Kennung „{WURZEL_ID}“ ist der Wurzel vorbehalten.")
            }
            Fehler::UngueltigeId(id) => write!(
                f,
                "Die Kennung „{id}“ ist ungültig (erlaubt: Buchstaben, Ziffern, Punkt, \
                 Bindestrich, Unterstrich; höchstens {MAX_ID_LAENGE} Zeichen)."
            ),
            Fehler::DoppelteId(id) => write!(f, "Die Kennung „{id}“ kommt mehrfach vor."),
            Fehler::UnbekannteStelle(id) => write!(f, "Die Stelle „{id}“ gibt es nicht."),
            Fehler::UnbekannteLeitung { stelle, leitung } => write!(
                f,
                "Die Leitung „{leitung}“ der Stelle „{stelle}“ gibt es nicht."
            ),
            Fehler::SelbstLeitung(id) => {
                write!(f, "Die Stelle „{id}“ kann sich nicht selbst leiten.")
            }
            Fehler::Kreis(id) => write!(
                f,
                "Die Änderung würde einen Kreis erzeugen (betrifft „{id}“)."
            ),
            Fehler::WurzelUnveraenderlich => {
                write!(f, "Die Wurzel „Jesus“ kann nicht verändert werden.")
            }
            Fehler::UngueltigerInhalt(feld) => {
                write!(
                    f,
                    "Der Inhalt des Felds „{feld}“ ist zu lang oder ungültig."
                )
            }
        }
    }
}

impl std::error::Error for Fehler {}

/// Stelle → ihre Leitung (None = Wurzel). Hilfsstruktur für schnelle Suche.
fn leitungs_karte(stellen: &[Stelle]) -> HashMap<&str, Option<&str>> {
    stellen
        .iter()
        .map(|s| (s.id.as_str(), s.leitung()))
        .collect()
}

/// Prüft einen kompletten Baum: Kennungen eindeutig und nicht reserviert,
/// jede Leitung existiert, niemand leitet sich selbst, keine Kreise.
/// Danach ist garantiert: Von jeder Stelle führt der Weg nach oben zu Jesus.
pub fn pruefe_baum(stellen: &[Stelle]) -> Result<(), Fehler> {
    let mut gesehen: HashSet<&str> = HashSet::new();
    for s in stellen {
        if s.id.trim().is_empty() {
            return Err(Fehler::LeereId);
        }
        // Auch „Jesus“ oder „JESUS“ sind gesperrt, damit keine Stelle mit der
        // Wurzel verwechselt werden kann.
        if s.id.eq_ignore_ascii_case(WURZEL_ID) {
            return Err(Fehler::ReservierteId);
        }
        if !ist_gueltige_id(&s.id) {
            return Err(Fehler::UngueltigeId(s.id.clone()));
        }
        if !gesehen.insert(s.id.as_str()) {
            return Err(Fehler::DoppelteId(s.id.clone()));
        }
    }
    for s in stellen {
        if let Some(l) = s.leitung() {
            if l == s.id {
                return Err(Fehler::SelbstLeitung(s.id.clone()));
            }
            if !gesehen.contains(l) {
                return Err(Fehler::UnbekannteLeitung {
                    stelle: s.id.clone(),
                    leitung: l.to_string(),
                });
            }
        }
    }
    // Kreise: Von jeder Stelle nach oben laufen und sich merken, welche Stellen
    // schon als „führt sicher zu Jesus“ bekannt sind. Trifft ein Weg auf eine
    // Stelle desselben Weges, ist es ein Kreis. Jede Stelle wird nur einmal
    // besucht – die Laufzeit wächst also nur linear (wichtig gegen Überlastung
    // durch absichtlich riesige oder tief verschachtelte Eingaben).
    let karte = leitungs_karte(stellen);
    let mut sicher: HashSet<&str> = HashSet::with_capacity(stellen.len());
    for s in stellen {
        let mut weg: HashSet<&str> = HashSet::new();
        let mut aktuell = Some(s.id.as_str());
        while let Some(a) = aktuell {
            if sicher.contains(a) {
                break;
            }
            if !weg.insert(a) {
                return Err(Fehler::Kreis(a.to_string()));
            }
            aktuell = karte.get(a).copied().flatten();
        }
        sicher.extend(weg);
    }
    Ok(())
}

/// Würde `id` mit der Leitung `neue_leitung` einen Kreis (oder Selbstleitung)
/// erzeugen? Das ist der Fall, wenn `id` selbst auf dem Weg von `neue_leitung`
/// nach oben liegt.
pub fn wuerde_kreis_erzeugen(stellen: &[Stelle], id: &str, neue_leitung: Option<&str>) -> bool {
    let karte = leitungs_karte(stellen);
    let mut aktuell = normalisiere(neue_leitung);
    let mut schritte = 0usize;
    while let Some(a) = aktuell {
        if a == id {
            return true;
        }
        schritte += 1;
        if schritte > stellen.len() {
            // Der bestehende Baum ist bereits kaputt – sicherheitshalber ablehnen.
            return true;
        }
        aktuell = karte.get(a).copied().flatten();
    }
    false
}

/// Hängt die Stelle `id` unter eine neue Leitung (`None` = direkt unter Jesus).
/// Bei einem Fehler bleibt der Baum unverändert.
pub fn verschiebe(
    stellen: &mut [Stelle],
    id: &str,
    neue_leitung: Option<&str>,
) -> Result<(), Fehler> {
    if id == WURZEL_ID {
        return Err(Fehler::WurzelUnveraenderlich);
    }
    let neue_leitung = normalisiere(neue_leitung);
    let pos = stellen
        .iter()
        .position(|s| s.id == id)
        .ok_or_else(|| Fehler::UnbekannteStelle(id.to_string()))?;
    if let Some(l) = neue_leitung {
        if l == id {
            return Err(Fehler::SelbstLeitung(id.to_string()));
        }
        if !stellen.iter().any(|s| s.id == l) {
            return Err(Fehler::UnbekannteLeitung {
                stelle: id.to_string(),
                leitung: l.to_string(),
            });
        }
        if wuerde_kreis_erzeugen(stellen, id, Some(l)) {
            return Err(Fehler::Kreis(id.to_string()));
        }
    }
    stellen[pos].geleitet_von = neue_leitung.map(str::to_string);
    Ok(())
}

/// Fügt eine neue Stelle ein, sofern der Baum danach gültig bleibt.
/// Bei einem Fehler bleibt der Baum unverändert.
pub fn fuege_ein(stellen: &mut Vec<Stelle>, neu: Stelle) -> Result<(), Fehler> {
    stellen.push(neu);
    if let Err(e) = pruefe_baum(stellen) {
        stellen.pop();
        return Err(e);
    }
    Ok(())
}

/// Entfernt eine Stelle. Die direkt unterstellten Stellen rücken nach: Sie werden
/// von der Leitung der entfernten Stelle übernommen. So entstehen nie „Waisen“.
pub fn entferne_stelle(stellen: &mut Vec<Stelle>, id: &str) -> Result<(), Fehler> {
    if id == WURZEL_ID {
        return Err(Fehler::WurzelUnveraenderlich);
    }
    let pos = stellen
        .iter()
        .position(|s| s.id == id)
        .ok_or_else(|| Fehler::UnbekannteStelle(id.to_string()))?;
    let uebernimmt = stellen[pos].leitung().map(str::to_string);
    for s in stellen.iter_mut() {
        if s.leitung() == Some(id) {
            s.geleitet_von = uebernimmt.clone();
        }
    }
    stellen.remove(pos);
    Ok(())
}

/// Direkt unterstellte Stellen (die von `leitung` geleitet werden), in
/// Anzeigereihenfolge. `None` liefert die Stellen direkt unter Jesus.
pub fn kinder<'a>(stellen: &'a [Stelle], leitung: Option<&str>) -> Vec<&'a Stelle> {
    let leitung = normalisiere(leitung);
    let mut liste: Vec<&Stelle> = stellen.iter().filter(|s| s.leitung() == leitung).collect();
    liste.sort_by(|a, b| {
        a.sortierung
            .cmp(&b.sortierung)
            .then_with(|| a.id.cmp(&b.id))
    });
    liste
}

/// Abstand zur Wurzel: Stellen direkt unter Jesus haben Tiefe 1.
/// `None`, wenn es die Stelle nicht gibt oder der Baum einen Kreis enthält.
pub fn tiefe(stellen: &[Stelle], id: &str) -> Option<usize> {
    let karte = leitungs_karte(stellen);
    if !karte.contains_key(id) {
        return None;
    }
    let mut aktuell = id;
    let mut tiefe = 1usize;
    while let Some(Some(oben)) = karte.get(aktuell) {
        tiefe += 1;
        if tiefe > stellen.len() + 1 {
            return None;
        }
        aktuell = oben;
    }
    Some(tiefe)
}

/// Anzahl aller Stellen unterhalb von `id` (direkt und indirekt unterstellt).
/// Nützlich für die Anzeige beim Einklappen einer Abteilung.
pub fn anzahl_unterstellte(stellen: &[Stelle], id: &str) -> usize {
    let mut unter_leitung: HashMap<&str, Vec<&str>> = HashMap::new();
    for s in stellen {
        if let Some(l) = s.leitung() {
            unter_leitung.entry(l).or_default().push(s.id.as_str());
        }
    }
    let mut besucht: HashSet<&str> = HashSet::new();
    let mut offen = vec![id];
    while let Some(aktuell) = offen.pop() {
        for k in unter_leitung.get(aktuell).into_iter().flatten() {
            if besucht.insert(k) {
                offen.push(k);
            }
        }
    }
    besucht.remove(id);
    besucht.len()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Beispielbaum (alles erfunden):
    ///   jesus ← gf ← schulleitung ← lehrer_a, lehrer_b
    ///                ← kitaleitung  ← erzieherin
    fn beispiel() -> Vec<Stelle> {
        vec![
            Stelle::neu("gf", None),
            Stelle::neu("schulleitung", Some("gf")),
            Stelle::neu("kitaleitung", Some("gf")),
            Stelle::neu("lehrer_a", Some("schulleitung")),
            Stelle::neu("lehrer_b", Some("schulleitung")),
            Stelle::neu("erzieherin", Some("kitaleitung")),
        ]
    }

    #[test]
    fn beispielbaum_ist_gueltig() {
        assert_eq!(pruefe_baum(&beispiel()), Ok(()));
    }

    #[test]
    fn leerer_baum_ist_gueltig() {
        assert_eq!(pruefe_baum(&[]), Ok(()));
    }

    #[test]
    fn wurzel_id_ist_reserviert() {
        let baum = vec![Stelle::neu("jesus", None)];
        assert_eq!(pruefe_baum(&baum), Err(Fehler::ReservierteId));
    }

    #[test]
    fn leere_id_wird_abgelehnt() {
        assert_eq!(
            pruefe_baum(&[Stelle::neu("  ", None)]),
            Err(Fehler::LeereId)
        );
    }

    #[test]
    fn doppelte_id_wird_abgelehnt() {
        let baum = vec![Stelle::neu("a", None), Stelle::neu("a", None)];
        assert_eq!(pruefe_baum(&baum), Err(Fehler::DoppelteId("a".into())));
    }

    #[test]
    fn unbekannte_leitung_wird_abgelehnt() {
        let baum = vec![Stelle::neu("a", Some("gibt_es_nicht"))];
        assert!(matches!(
            pruefe_baum(&baum),
            Err(Fehler::UnbekannteLeitung { .. })
        ));
    }

    #[test]
    fn selbstleitung_wird_abgelehnt() {
        assert_eq!(
            pruefe_baum(&[Stelle::neu("a", Some("a"))]),
            Err(Fehler::SelbstLeitung("a".into()))
        );
    }

    #[test]
    fn kreis_wird_beim_pruefen_erkannt() {
        let baum = vec![
            Stelle::neu("a", Some("b")),
            Stelle::neu("b", Some("c")),
            Stelle::neu("c", Some("a")),
        ];
        assert!(matches!(pruefe_baum(&baum), Err(Fehler::Kreis(_))));
    }

    #[test]
    fn jesus_als_leitung_gilt_als_direkt_unter_wurzel() {
        let baum = vec![Stelle::neu("a", Some("jesus"))];
        assert_eq!(pruefe_baum(&baum), Ok(()));
        assert_eq!(kinder(&baum, None).len(), 1);
        assert_eq!(tiefe(&baum, "a"), Some(1));
    }

    #[test]
    fn verschieben_funktioniert() {
        let mut baum = beispiel();
        verschiebe(&mut baum, "lehrer_a", Some("kitaleitung")).unwrap();
        assert_eq!(pruefe_baum(&baum), Ok(()));
        let unter_kita: Vec<_> = kinder(&baum, Some("kitaleitung"))
            .iter()
            .map(|s| s.id.as_str())
            .collect();
        assert_eq!(unter_kita, vec!["erzieherin", "lehrer_a"]);
    }

    #[test]
    fn verschieben_unter_jesus_funktioniert() {
        let mut baum = beispiel();
        verschiebe(&mut baum, "schulleitung", None).unwrap();
        assert_eq!(tiefe(&baum, "schulleitung"), Some(1));
        assert_eq!(tiefe(&baum, "lehrer_a"), Some(2));
    }

    #[test]
    fn verschieben_unter_eigene_unterstellte_wird_verhindert() {
        // Kreis: Die Geschäftsführung unter die eigene Lehrkraft zu hängen.
        let mut baum = beispiel();
        let vorher = baum.clone();
        assert_eq!(
            verschiebe(&mut baum, "gf", Some("lehrer_a")),
            Err(Fehler::Kreis("gf".into()))
        );
        assert_eq!(baum, vorher, "Baum muss unverändert bleiben");
    }

    #[test]
    fn verschieben_unter_sich_selbst_wird_verhindert() {
        let mut baum = beispiel();
        assert_eq!(
            verschiebe(&mut baum, "gf", Some("gf")),
            Err(Fehler::SelbstLeitung("gf".into()))
        );
    }

    #[test]
    fn verschieben_unter_unbekannte_leitung_wird_verhindert() {
        let mut baum = beispiel();
        assert!(matches!(
            verschiebe(&mut baum, "gf", Some("x")),
            Err(Fehler::UnbekannteLeitung { .. })
        ));
    }

    #[test]
    fn unbekannte_stelle_kann_nicht_verschoben_werden() {
        let mut baum = beispiel();
        assert_eq!(
            verschiebe(&mut baum, "x", None),
            Err(Fehler::UnbekannteStelle("x".into()))
        );
    }

    #[test]
    fn wurzel_kann_nicht_verschoben_oder_geloescht_werden() {
        let mut baum = beispiel();
        assert_eq!(
            verschiebe(&mut baum, WURZEL_ID, Some("gf")),
            Err(Fehler::WurzelUnveraenderlich)
        );
        assert_eq!(
            entferne_stelle(&mut baum, WURZEL_ID),
            Err(Fehler::WurzelUnveraenderlich)
        );
    }

    #[test]
    fn einfuegen_prueft_den_baum() {
        let mut baum = beispiel();
        assert_eq!(fuege_ein(&mut baum, Stelle::neu("neu", Some("gf"))), Ok(()));
        assert_eq!(baum.len(), 7);
        // Fehlerhaftes Einfügen lässt den Baum unverändert.
        assert!(fuege_ein(&mut baum, Stelle::neu("neu", None)).is_err());
        assert!(fuege_ein(&mut baum, Stelle::neu("jesus", None)).is_err());
        assert!(fuege_ein(&mut baum, Stelle::neu("x", Some("nirgends"))).is_err());
        assert_eq!(baum.len(), 7);
    }

    #[test]
    fn entfernen_laesst_unterstellte_nachruecken() {
        let mut baum = beispiel();
        entferne_stelle(&mut baum, "schulleitung").unwrap();
        assert_eq!(pruefe_baum(&baum), Ok(()));
        // Die Lehrkräfte hängen nun direkt unter der Geschäftsführung.
        assert_eq!(tiefe(&baum, "lehrer_a"), Some(2));
        // Kitaleitung + beide Lehrkräfte (die Erzieherin bleibt unter der Kitaleitung).
        assert_eq!(kinder(&baum, Some("gf")).len(), 3);
    }

    #[test]
    fn entfernen_der_obersten_stelle_haengt_unterstellte_unter_jesus() {
        let mut baum = beispiel();
        entferne_stelle(&mut baum, "gf").unwrap();
        assert_eq!(pruefe_baum(&baum), Ok(()));
        assert_eq!(kinder(&baum, None).len(), 2);
    }

    #[test]
    fn kinder_sind_nach_sortierung_geordnet() {
        let mut baum = beispiel();
        baum.iter_mut()
            .find(|s| s.id == "kitaleitung")
            .unwrap()
            .sortierung = -1;
        let ids: Vec<_> = kinder(&baum, Some("gf"))
            .iter()
            .map(|s| s.id.clone())
            .collect();
        assert_eq!(ids, vec!["kitaleitung", "schulleitung"]);
    }

    #[test]
    fn tiefe_wird_richtig_berechnet() {
        let baum = beispiel();
        assert_eq!(tiefe(&baum, "gf"), Some(1));
        assert_eq!(tiefe(&baum, "schulleitung"), Some(2));
        assert_eq!(tiefe(&baum, "lehrer_b"), Some(3));
        assert_eq!(tiefe(&baum, "unbekannt"), None);
    }

    #[test]
    fn tiefe_bei_kreis_ist_none_statt_endlosschleife() {
        let kaputt = vec![Stelle::neu("a", Some("b")), Stelle::neu("b", Some("a"))];
        assert_eq!(tiefe(&kaputt, "a"), None);
    }

    #[test]
    fn anzahl_unterstellte_zaehlt_alle_ebenen() {
        let baum = beispiel();
        assert_eq!(anzahl_unterstellte(&baum, "gf"), 5);
        assert_eq!(anzahl_unterstellte(&baum, "schulleitung"), 2);
        assert_eq!(anzahl_unterstellte(&baum, "lehrer_a"), 0);
    }

    #[test]
    fn anzahl_unterstellte_haengt_bei_kreis_nicht() {
        let kaputt = vec![Stelle::neu("a", Some("b")), Stelle::neu("b", Some("a"))];
        assert_eq!(anzahl_unterstellte(&kaputt, "a"), 1);
    }

    #[test]
    fn json_hin_und_zurueck() {
        let s = Stelle {
            id: "x".into(),
            geleitet_von: Some("gf".into()),
            abteilung: Some("kita".into()),
            sortierung: 3,
        };
        let text = serde_json::to_string(&s).unwrap();
        assert_eq!(serde_json::from_str::<Stelle>(&text).unwrap(), s);
        // Fehlende Felder sind erlaubt (kommen z. B. aus Importen).
        let minimal: Stelle = serde_json::from_str(r#"{"id":"y"}"#).unwrap();
        assert_eq!(minimal, Stelle::neu("y", None));
    }

    #[test]
    fn fehlermeldungen_sind_deutsch_und_verstaendlich() {
        let text = Fehler::Kreis("gf".into()).to_string();
        assert!(text.contains("Kreis") && text.contains("gf"));
    }

    #[test]
    fn fehler_als_json_code() {
        assert_eq!(
            serde_json::to_string(&Fehler::Kreis("gf".into())).unwrap(),
            r#"{"code":"kreis","wert":"gf"}"#
        );
        assert_eq!(
            serde_json::to_string(&Fehler::WurzelUnveraenderlich).unwrap(),
            r#"{"code":"wurzel_unveraenderlich"}"#
        );
    }
}
