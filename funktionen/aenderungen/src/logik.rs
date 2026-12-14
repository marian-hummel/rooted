// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Reine Logik der Function `aenderungen` – ohne Netz und ohne Datenbank, darum
//! vollständig mit Unit-Tests prüfbar. `lib.rs` holt die Daten aus Appwrite, ruft
//! diese Funktionen auf und schreibt das Ergebnis zurück.
//!
//! Ablauf einer Anfrage:
//! 1. [`lies_anfrage`] – Größe, Form und Kennungen prüfen,
//! 2. Zeilen aus Appwrite → [`stelle_aus_zeile`] → `kern::aenderung::wende_alle_an`,
//! 3. [`plane`] – welche Zeilen müssen angelegt, geändert, gelöscht werden?
//! 4. [`protokoll`] – je übernommener Änderung eine Zeile für die Tabelle `aenderungen`,
//! 5. [`antwort`] – Ergebnis je Änderung in derselben Reihenfolge wie die Anfrage.

use rooted_kern::aenderung::{Ablehnung, Aenderung, Anfragefehler};
use rooted_kern::baum::{ist_gueltige_id, Stelle};
use rooted_kern::rechte::Datenquelle;
use serde::Deserialize;
use serde_json::{json, Map, Value};
use std::collections::{BTreeMap, HashMap, HashSet};

/// Größte erlaubte Anfrage in Bytes (Schutz vor übergroßen Eingaben).
pub const MAX_ANFRAGE_BYTES: usize = 256 * 1024;
/// Höchstens so viele Änderungen pro Anfrage. Grund: Appwrite erlaubt im
/// kleinsten Tarif 100 Vorgänge je Transaktion; jede Änderung braucht bis zu
/// zwei (Zeile + Protokoll), ein Platz bleibt für die Einrichtungszeile.
pub const MAX_AENDERUNGEN: usize = 40;
/// Mehr Stellen lädt die Function nicht (Schutz vor Überlast).
pub const MAX_STELLEN: usize = 5000;
/// Spaltengrößen aus `appwrite.config.json`.
const MAX_TITEL_BYTES: usize = 2000;
const MAX_EINZELHEITEN_BYTES: usize = 4000;

/// Die Anfrage der App. Unbekannte Felder werden abgelehnt.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Anfrage {
    /// Kennung der Einrichtung = Kennung ihres Appwrite-Teams.
    pub einrichtung_id: String,
    pub aenderungen: Vec<Aenderung>,
    /// Bezeichnungen neuer Stellen je Sprache, z. B. `{"neu1":{"de":"Hausmeister"}}`.
    /// Nur für Stellen, die in dieser Anfrage angelegt werden.
    #[serde(default)]
    pub titel: BTreeMap<String, BTreeMap<String, String>>,
}

/// Sprachkürzel wie `de`, `en`, `pt-br`.
fn ist_sprachkuerzel(s: &str) -> bool {
    (2..=10).contains(&s.len())
        && s.chars().all(|c| c.is_ascii_lowercase() || c == '-')
        && !s.starts_with('-')
}

/// Liest und prüft den Text der Anfrage.
pub fn lies_anfrage(text: &str) -> Result<Anfrage, Anfragefehler> {
    if text.len() > MAX_ANFRAGE_BYTES {
        return Err(Anfragefehler::AnfrageZuGross);
    }
    let anfrage: Anfrage =
        serde_json::from_str(text).map_err(|_| Anfragefehler::AnfrageUngueltig)?;
    if !ist_gueltige_id(&anfrage.einrichtung_id) {
        return Err(Anfragefehler::AnfrageUngueltig);
    }
    if anfrage.aenderungen.len() > MAX_AENDERUNGEN {
        return Err(Anfragefehler::AnfrageZuGross);
    }
    for (id, sprachen) in &anfrage.titel {
        let json_laenge = serde_json::to_string(sprachen).map_or(usize::MAX, |s| s.len());
        if !ist_gueltige_id(id)
            || sprachen.keys().any(|k| !ist_sprachkuerzel(k))
            || json_laenge > MAX_TITEL_BYTES
        {
            return Err(Anfragefehler::AnfrageUngueltig);
        }
    }
    Ok(anfrage)
}

/// Text einer Spalte; leer oder fehlend = `None`.
fn text(daten: &HashMap<String, Value>, spalte: &str) -> Option<String> {
    daten
        .get(spalte)
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

/// Eine Zeile der Tabelle `stellen` als Stelle des Kerns.
pub fn stelle_aus_zeile(id: &str, daten: &HashMap<String, Value>) -> Stelle {
    let sortierung = daten
        .get("sortierung")
        .and_then(Value::as_i64)
        .unwrap_or(0)
        .clamp(i32::MIN as i64, i32::MAX as i64) as i32;
    Stelle {
        id: id.to_string(),
        geleitet_von: text(daten, "geleitet_von"),
        abteilung: text(daten, "abteilung_id"),
        sortierung,
    }
}

/// Modus der Einrichtung aus ihrer Zeile. Unbekannte Werte gelten als
/// „synchronisiert“ – das ist der strengere Modus (sicherer Standard).
pub fn datenquelle(daten: &HashMap<String, Value>) -> Datenquelle {
    match daten.get("datenquelle").and_then(Value::as_str) {
        None | Some("manuell") => Datenquelle::Manuell,
        Some(_) => Datenquelle::Synchronisiert,
    }
}

/// Was in die Tabelle `stellen` geschrieben werden muss.
#[derive(Debug, Clone, PartialEq)]
pub enum Schreiben {
    /// Neue Zeile mit vollständigen Daten.
    Anlegen {
        id: String,
        daten: Value,
    },
    /// Nur die geänderten Spalten.
    Aendern {
        id: String,
        daten: Value,
    },
    Loeschen {
        id: String,
    },
}

/// Vergleicht die Stellen vor und nach den Änderungen und plant die Schreibvorgänge:
/// zuerst Löschen, dann Anlegen, dann Ändern (jeweils in der Reihenfolge von `nachher`).
pub fn plane(
    einrichtung_id: &str,
    vorher: &[Stelle],
    nachher: &[Stelle],
    titel: &BTreeMap<String, BTreeMap<String, String>>,
) -> Vec<Schreiben> {
    let alt: HashMap<&str, &Stelle> = vorher.iter().map(|s| (s.id.as_str(), s)).collect();
    let neu_ids: HashSet<&str> = nachher.iter().map(|s| s.id.as_str()).collect();
    let mut plan: Vec<Schreiben> = vorher
        .iter()
        .filter(|s| !neu_ids.contains(s.id.as_str()))
        .map(|s| Schreiben::Loeschen { id: s.id.clone() })
        .collect();
    let mut aendern = Vec::new();
    for s in nachher {
        match alt.get(s.id.as_str()) {
            None => {
                let t = titel.get(&s.id).cloned().unwrap_or_default();
                plan.push(Schreiben::Anlegen {
                    id: s.id.clone(),
                    daten: json!({
                        "einrichtung_id": einrichtung_id,
                        "titel_i18n": serde_json::to_string(&t).unwrap_or_else(|_| "{}".into()),
                        "geleitet_von": s.geleitet_von,
                        "abteilung_id": s.abteilung,
                        "sortierung": s.sortierung,
                        "quelle": "manuell",
                    }),
                });
            }
            Some(a) => {
                let mut d = Map::new();
                if a.geleitet_von != s.geleitet_von {
                    d.insert("geleitet_von".into(), json!(s.geleitet_von));
                }
                if a.abteilung != s.abteilung {
                    d.insert("abteilung_id".into(), json!(s.abteilung));
                }
                if a.sortierung != s.sortierung {
                    d.insert("sortierung".into(), json!(s.sortierung));
                }
                if !d.is_empty() {
                    aendern.push(Schreiben::Aendern {
                        id: s.id.clone(),
                        daten: Value::Object(d),
                    });
                }
            }
        }
    }
    plan.extend(aendern);
    plan
}

/// Bisherige Texte einer Stelle (Spalten `titel_i18n` und `aufgaben_i18n`, je als JSON-Text).
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Texte {
    pub titel: String,
    pub aufgaben: String,
}

/// Liest die Texte aus einer Zeile der Tabelle `stellen`.
pub fn texte_aus_zeile(daten: &HashMap<String, Value>) -> Texte {
    Texte {
        titel: text(daten, "titel_i18n").unwrap_or_default(),
        aufgaben: text(daten, "aufgaben_i18n").unwrap_or_default(),
    }
}

/// Größen der Spalten (Bytes des JSON-Texts), siehe `appwrite.config.json`.
const MAX_TITEL_SPALTE: usize = 2000;
const MAX_AUFGABEN_SPALTE: usize = 4000;

/// Legt Texte je Sprache über den bisherigen JSON-Text: leerer Text löscht die Sprache,
/// andere Sprachen bleiben. `None`, wenn das Ergebnis nicht in die Spalte passt.
fn mische_sprachen(alt: &str, neu: &BTreeMap<String, String>, max_bytes: usize) -> Option<String> {
    let mut t: BTreeMap<String, String> = serde_json::from_str(alt).unwrap_or_default();
    for (sprache, wert) in neu {
        if wert.is_empty() {
            t.remove(sprache);
        } else {
            t.insert(sprache.clone(), wert.clone());
        }
    }
    let json = serde_json::to_string(&t).ok()?;
    (json.len() <= max_bytes).then_some(json)
}

/// Fügt die übernommenen Inhaltsänderungen (`StelleInhalt`) in den Schreibplan ein.
/// Stellen, die in derselben Anfrage angelegt werden, bekommen die Werte direkt in ihre
/// neue Zeile; für bestehende Stellen entsteht eine Änderung. `None`, wenn Texte nicht in
/// die Spalten passen (die Anfrage wird dann als ungültig abgelehnt).
pub fn fuege_inhalte_ein(
    plan: &mut Vec<Schreiben>,
    bisher: &HashMap<String, Texte>,
    uebernommen: &[&Aenderung],
) -> Option<()> {
    // Stand je Stelle: Texte (bisher oder aus dem Plan) und gesammelte Felder.
    let mut felder: BTreeMap<String, Map<String, Value>> = BTreeMap::new();
    let mut stand: HashMap<String, Texte> = HashMap::new();
    for a in uebernommen {
        let Aenderung::StelleInhalt {
            id,
            titel,
            aufgaben,
            symbole,
            markierung,
        } = a
        else {
            continue;
        };
        let aktuell = stand.entry(id.clone()).or_insert_with(|| {
            // Neu angelegt in dieser Anfrage: Titel steht schon im Plan.
            let aus_plan = plan.iter().find_map(|s| match s {
                Schreiben::Anlegen { id: i, daten } if i == id => Some(Texte {
                    titel: daten["titel_i18n"].as_str().unwrap_or("").to_string(),
                    aufgaben: String::new(),
                }),
                _ => None,
            });
            aus_plan.unwrap_or_else(|| bisher.get(id).cloned().unwrap_or_default())
        });
        let f = felder.entry(id.clone()).or_default();
        if let Some(t) = titel {
            let neu = mische_sprachen(&aktuell.titel, t, MAX_TITEL_SPALTE)?;
            aktuell.titel = neu.clone();
            f.insert("titel_i18n".into(), json!(neu));
        }
        if let Some(t) = aufgaben {
            let neu = mische_sprachen(&aktuell.aufgaben, t, MAX_AUFGABEN_SPALTE)?;
            aktuell.aufgaben = neu.clone();
            // Keine Aufgaben mehr: Spalte leeren statt „{}“ zu speichern.
            f.insert(
                "aufgaben_i18n".into(),
                if neu == "{}" { Value::Null } else { json!(neu) },
            );
        }
        if let Some(s) = symbole {
            f.insert("symbole".into(), json!(s));
        }
        if let Some(m) = markierung {
            f.insert(
                "markierung_id".into(),
                if m.is_empty() { Value::Null } else { json!(m) },
            );
        }
    }
    for (id, f) in felder {
        let neue_zeile = plan
            .iter_mut()
            .find(|s| matches!(s, Schreiben::Anlegen { id: i, .. } if *i == id));
        if let Some(Schreiben::Anlegen { daten, .. }) = neue_zeile {
            let o = daten.as_object_mut()?;
            o.extend(f);
            continue;
        }
        let bestehende = plan
            .iter_mut()
            .find(|s| matches!(s, Schreiben::Aendern { id: i, .. } if *i == id));
        if let Some(Schreiben::Aendern { daten, .. }) = bestehende {
            daten.as_object_mut()?.extend(f);
        } else {
            plan.push(Schreiben::Aendern {
                id,
                daten: Value::Object(f),
            });
        }
    }
    Some(())
}

/// Kennung des Objekts, das eine Änderung betrifft.
fn objekt_id(a: &Aenderung) -> &str {
    match a {
        Aenderung::StelleAnlegen { stelle } => &stelle.id,
        Aenderung::StelleVerschieben { id, .. }
        | Aenderung::StelleZuordnen { id, .. }
        | Aenderung::StelleEntfernen { id }
        | Aenderung::StelleInhalt { id, .. } => id,
    }
}

/// Zeile für die Tabelle `aenderungen` (Protokoll: wer hat wann was geändert).
/// Es wird nur die Nutzer-Kennung gespeichert, kein Name und keine E-Mail.
/// Protokolliert werden nur übernommene Änderungen (`ergebnis`, Zielschema #11).
pub fn protokoll(einrichtung_id: &str, nutzer_id: &str, aenderung: &Aenderung) -> Value {
    let wert = serde_json::to_value(aenderung).unwrap_or(Value::Null);
    let art = wert["art"].as_str().unwrap_or("unbekannt").to_string();
    let mut einzelheiten = serde_json::to_string(&wert).unwrap_or_default();
    if einzelheiten.len() > MAX_EINZELHEITEN_BYTES {
        // Gekürzt statt abgelehnt: das Protokoll darf eine Änderung nie verhindern.
        einzelheiten = "{\"gekuerzt\":true}".into();
    }
    let akteur: String = format!("user:{nutzer_id}").chars().take(128).collect();
    json!({
        "einrichtung_id": einrichtung_id,
        "art": art,
        "objekt_id": objekt_id(aenderung),
        "akteur": akteur,
        "quelle": "manuell",
        "ergebnis": "uebernommen",
        "einzelheiten": einzelheiten,
    })
}

/// Antwort an die App: je Änderung `{"ok":true}` oder `{"ok":false,"grund":{…}}`.
pub fn antwort(ergebnisse: &[Result<(), Ablehnung>]) -> Value {
    let liste: Vec<Value> = ergebnisse
        .iter()
        .map(|e| match e {
            Ok(()) => json!({ "ok": true }),
            Err(grund) => json!({ "ok": false, "grund": grund }),
        })
        .collect();
    json!({ "ergebnisse": liste })
}

/// Antwort, wenn die ganze Anfrage scheitert, mit passendem HTTP-Status.
pub fn fehlerantwort(fehler: Anfragefehler) -> (Value, u16) {
    let status = match fehler {
        Anfragefehler::NichtAngemeldet => 401,
        Anfragefehler::KeinMitglied => 403,
        Anfragefehler::AnfrageUngueltig => 400,
        Anfragefehler::AnfrageZuGross => 413,
        Anfragefehler::EinrichtungUnbekannt => 404,
        Anfragefehler::Serverfehler => 500,
    };
    (json!({ "fehler": fehler }), status)
}

#[cfg(test)]
mod tests {
    use super::*;
    use rooted_kern::aenderung::{wende_alle_an, Kontext};
    use rooted_kern::rechte::{Akteur, Rolle};

    fn zeile(paare: &[(&str, Value)]) -> HashMap<String, Value> {
        paare
            .iter()
            .map(|(k, v)| (k.to_string(), v.clone()))
            .collect()
    }

    fn inhalt(id: &str, titel: Option<(&str, &str)>, markierung: Option<&str>) -> Aenderung {
        Aenderung::StelleInhalt {
            id: id.into(),
            titel: titel.map(|(s, t)| BTreeMap::from([(s.to_string(), t.to_string())])),
            aufgaben: None,
            symbole: None,
            markierung: markierung.map(str::to_string),
        }
    }

    #[test]
    fn inhalt_aendert_bestehende_stelle_und_behaelt_andere_sprachen() {
        let bisher = HashMap::from([(
            "a".to_string(),
            Texte {
                titel: r#"{"de":"Alt","en":"Old"}"#.into(),
                aufgaben: String::new(),
            },
        )]);
        let mut plan = Vec::new();
        let a = inhalt("a", Some(("de", "Neu")), Some(""));
        fuege_inhalte_ein(&mut plan, &bisher, &[&a]).unwrap();
        assert_eq!(
            plan,
            vec![Schreiben::Aendern {
                id: "a".into(),
                daten: json!({"titel_i18n": r#"{"de":"Neu","en":"Old"}"#, "markierung_id": null}),
            }]
        );
        // Leerer Text löscht nur diese Sprache.
        let weg = inhalt("a", Some(("en", "")), None);
        let mut plan = Vec::new();
        fuege_inhalte_ein(&mut plan, &bisher, &[&weg]).unwrap();
        assert_eq!(
            plan,
            vec![Schreiben::Aendern {
                id: "a".into(),
                daten: json!({"titel_i18n": r#"{"de":"Alt"}"#})
            }]
        );
    }

    #[test]
    fn inhalt_fuer_neue_stelle_geht_in_die_neue_zeile() {
        let mut plan = vec![Schreiben::Anlegen {
            id: "n".into(),
            daten: json!({"titel_i18n": r#"{"de":"Neu"}"#, "sortierung": 0}),
        }];
        let a = inhalt("n", Some(("en", "New")), Some("m1"));
        fuege_inhalte_ein(&mut plan, &HashMap::new(), &[&a]).unwrap();
        assert_eq!(plan.len(), 1);
        let Schreiben::Anlegen { daten, .. } = &plan[0] else {
            panic!()
        };
        assert_eq!(daten["titel_i18n"], r#"{"de":"Neu","en":"New"}"#);
        assert_eq!(daten["markierung_id"], "m1");
    }

    #[test]
    fn inhalt_wird_mit_strukturaenderung_zu_einer_zeile() {
        let mut plan = vec![Schreiben::Aendern {
            id: "a".into(),
            daten: json!({"abteilung_id": "kita"}),
        }];
        let a = inhalt("a", None, Some("m"));
        fuege_inhalte_ein(&mut plan, &HashMap::new(), &[&a]).unwrap();
        assert_eq!(
            plan,
            vec![Schreiben::Aendern {
                id: "a".into(),
                daten: json!({"abteilung_id": "kita", "markierung_id": "m"})
            }]
        );
    }

    #[test]
    fn inhalt_der_nicht_in_die_spalte_passt_wird_abgelehnt() {
        let lang = "x".repeat(1990);
        let bisher = HashMap::from([(
            "a".to_string(),
            Texte {
                titel: format!(r#"{{"de":"{lang}"}}"#),
                aufgaben: String::new(),
            },
        )]);
        let a = inhalt("a", Some(("en", "ein weiterer Text")), None);
        assert!(fuege_inhalte_ein(&mut Vec::new(), &bisher, &[&a]).is_none());
    }

    #[test]
    fn anfrage_wird_gelesen() {
        let a = lies_anfrage(
            r#"{"einrichtung_id":"musterschule","aenderungen":[
                {"art":"stelle_verschieben","id":"a","neue_leitung":"b"}],
                "titel":{"neu":{"de":"Hausmeister"}}}"#,
        )
        .unwrap();
        assert_eq!(a.einrichtung_id, "musterschule");
        assert_eq!(a.aenderungen.len(), 1);
    }

    #[test]
    fn fehlerhafte_anfragen_werden_abgelehnt() {
        let faelle = [
            "kein json",
            r#"{"einrichtung_id":"x","aenderungen":[],"boese":1}"#,
            r#"{"einrichtung_id":"a b","aenderungen":[]}"#,
            r#"{"einrichtung_id":"x","aenderungen":[{"art":"alles_loeschen"}]}"#,
            r#"{"einrichtung_id":"x","aenderungen":[],"titel":{"neu":{"DE!":"x"}}}"#,
            r#"{"einrichtung_id":"x","aenderungen":[],"titel":{"a/b":{"de":"x"}}}"#,
        ];
        for f in faelle {
            assert_eq!(
                lies_anfrage(f).unwrap_err(),
                Anfragefehler::AnfrageUngueltig,
                "{f}"
            );
        }
    }

    #[test]
    fn zu_grosse_anfragen_werden_abgelehnt() {
        let eine = r#"{"art":"stelle_entfernen","id":"a"}"#;
        let viele = vec![eine; MAX_AENDERUNGEN + 1].join(",");
        let text = format!(r#"{{"einrichtung_id":"x","aenderungen":[{viele}]}}"#);
        assert_eq!(
            lies_anfrage(&text).unwrap_err(),
            Anfragefehler::AnfrageZuGross
        );
        let riesig = "x".repeat(MAX_ANFRAGE_BYTES + 1);
        assert_eq!(
            lies_anfrage(&riesig).unwrap_err(),
            Anfragefehler::AnfrageZuGross
        );
        let langer_titel = "y".repeat(MAX_TITEL_BYTES);
        let text = format!(
            r#"{{"einrichtung_id":"x","aenderungen":[],"titel":{{"n":{{"de":"{langer_titel}"}}}}}}"#
        );
        assert_eq!(
            lies_anfrage(&text).unwrap_err(),
            Anfragefehler::AnfrageUngueltig
        );
    }

    #[test]
    fn zeilen_werden_zu_stellen() {
        let s = stelle_aus_zeile(
            "lk",
            &zeile(&[
                ("geleitet_von", json!("sl")),
                ("abteilung_id", json!("")),
                ("sortierung", json!(3)),
                ("titel_i18n", json!("{}")),
            ]),
        );
        assert_eq!(s.geleitet_von.as_deref(), Some("sl"));
        assert_eq!(s.abteilung, None);
        assert_eq!(s.sortierung, 3);
        let leer = stelle_aus_zeile("x", &zeile(&[("geleitet_von", Value::Null)]));
        assert_eq!(leer.geleitet_von, None);
    }

    #[test]
    fn unbekannte_datenquelle_ist_streng() {
        assert_eq!(datenquelle(&zeile(&[])), Datenquelle::Manuell);
        assert_eq!(
            datenquelle(&zeile(&[("datenquelle", json!("manuell"))])),
            Datenquelle::Manuell
        );
        assert_eq!(
            datenquelle(&zeile(&[("datenquelle", json!("irgendwas"))])),
            Datenquelle::Synchronisiert
        );
    }

    #[test]
    fn plan_schreibt_nur_was_sich_aendert() {
        let vorher = vec![
            Stelle::neu("gf", None),
            Stelle::neu("sl", Some("gf")),
            Stelle::neu("lk", Some("sl")),
            Stelle::neu("hm", Some("gf")),
        ];
        let mut nachher = vorher.clone();
        let rolle = Rolle::admin();
        let kontext = Kontext {
            akteur: Akteur::Nutzer(&rolle),
            modus: Datenquelle::Manuell,
        };
        let aenderungen: Vec<Aenderung> = serde_json::from_str(
            r#"[{"art":"stelle_entfernen","id":"hm"},
                {"art":"stelle_anlegen","stelle":{"id":"neu","geleitet_von":"sl"}},
                {"art":"stelle_verschieben","id":"lk","neue_leitung":"gf"}]"#,
        )
        .unwrap();
        let ergebnisse = wende_alle_an(&mut nachher, &aenderungen, kontext);
        assert!(ergebnisse.iter().all(Result::is_ok));

        let mut titel = BTreeMap::new();
        titel.insert(
            "neu".to_string(),
            BTreeMap::from([("de".to_string(), "Hausmeister".to_string())]),
        );
        let plan = plane("schule", &vorher, &nachher, &titel);
        assert_eq!(plan.len(), 3, "{plan:?}");
        assert_eq!(plan[0], Schreiben::Loeschen { id: "hm".into() });
        match &plan[1] {
            Schreiben::Anlegen { id, daten } => {
                assert_eq!(id, "neu");
                assert_eq!(daten["einrichtung_id"], "schule");
                assert_eq!(daten["titel_i18n"], r#"{"de":"Hausmeister"}"#);
                assert_eq!(daten["geleitet_von"], "sl");
            }
            anders => panic!("Anlegen erwartet: {anders:?}"),
        }
        assert_eq!(
            plan[2],
            Schreiben::Aendern {
                id: "lk".into(),
                daten: json!({"geleitet_von": "gf"})
            }
        );
        // Ohne Änderung wird nichts geschrieben.
        assert!(plane("schule", &vorher, &vorher, &BTreeMap::new()).is_empty());
    }

    #[test]
    fn protokoll_enthaelt_keine_namen() {
        let a: Aenderung = serde_json::from_str(r#"{"art":"stelle_entfernen","id":"hm"}"#).unwrap();
        let p = protokoll("schule", "nutzer123", &a);
        assert_eq!(p["art"], "stelle_entfernen");
        assert_eq!(p["objekt_id"], "hm");
        assert_eq!(p["akteur"], "user:nutzer123");
        assert_eq!(p["quelle"], "manuell");
        assert_eq!(p["ergebnis"], "uebernommen");
        assert!(!p.to_string().contains('@'));
    }

    #[test]
    fn antwort_nennt_jeden_grund() {
        let a = antwort(&[
            Ok(()),
            Err(Ablehnung::Ungueltig(rooted_kern::baum::Fehler::Kreis(
                "x".into(),
            ))),
        ]);
        assert_eq!(a["ergebnisse"][0]["ok"], true);
        assert_eq!(a["ergebnisse"][1]["grund"]["code"], "kreis");
        let (f, status) = fehlerantwort(Anfragefehler::KeinMitglied);
        assert_eq!(status, 403);
        assert_eq!(f["fehler"]["code"], "kein_mitglied");
    }
}
