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

use rooted_core::aenderung::{Ablehnung, Aenderung, Anfragefehler};
use rooted_core::baum::{ist_gueltige_id, Stelle};
use rooted_core::rechte::Datenquelle;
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

/// Schreibvorgänge für die Inhalte (Titel, Aufgaben, Symbole, Markierung) der **übernommenen**
/// Änderungen `StelleInhalt`. Nur für Stellen, die nach allen Änderungen noch existieren
/// (wurde die Stelle in derselben Anfrage entfernt, entfällt der Vorgang). Die Texte je Sprache
/// ersetzen das ganze Feld und werden als JSON-Text gespeichert (wie `titel_i18n` bisher).
pub fn plane_inhalt(
    nachher: &[Stelle],
    aenderungen: &[Aenderung],
    ergebnisse: &[Result<(), Ablehnung>],
) -> Vec<Schreiben> {
    let vorhanden: HashSet<&str> = nachher.iter().map(|s| s.id.as_str()).collect();
    let als_text = |m: &BTreeMap<String, String>| {
        if m.is_empty() {
            Value::Null
        } else {
            json!(serde_json::to_string(m).unwrap_or_else(|_| "{}".into()))
        }
    };
    let mut plan = Vec::new();
    for (a, e) in aenderungen.iter().zip(ergebnisse) {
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
        if e.is_err() || !vorhanden.contains(id.as_str()) {
            continue;
        }
        let mut d = Map::new();
        if let Some(t) = titel {
            d.insert("titel_i18n".into(), als_text(t));
        }
        if let Some(t) = aufgaben {
            d.insert("aufgaben_i18n".into(), als_text(t));
        }
        if let Some(sy) = symbole {
            d.insert("symbole".into(), json!(sy));
        }
        if let Some(m) = markierung {
            d.insert(
                "markierung_id".into(),
                if m.is_empty() { Value::Null } else { json!(m) },
            );
        }
        if !d.is_empty() {
            plan.push(Schreiben::Aendern {
                id: id.clone(),
                daten: Value::Object(d),
            });
        }
    }
    plan
}

/// Eine Besetzung (Zeile der Tabelle `besetzungen`), so viel wie wir zum Planen brauchen.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BesetzungsZeile {
    pub id: String,
    pub stelle_id: String,
    pub person_id: String,
}

/// Eine Besetzung aus einer Datenbankzeile.
pub fn besetzung_aus_zeile(id: &str, daten: &HashMap<String, Value>) -> BesetzungsZeile {
    BesetzungsZeile {
        id: id.to_string(),
        stelle_id: text(daten, "stelle_id").unwrap_or_default(),
        person_id: text(daten, "person_id").unwrap_or_default(),
    }
}

/// Was in `personen` bzw. `besetzungen` geschrieben werden muss.
#[derive(Debug, Clone, PartialEq)]
pub enum PersonenSchreiben {
    PersonAnlegen { id: String, daten: Value },
    PersonAendern { id: String, daten: Value },
    PersonLoeschen { id: String },
    BesetzungAnlegen { id: String, daten: Value },
    BesetzungLoeschen { id: String },
}

/// Gibt es etwas zu tun? Dann müssen die Besetzungen geladen werden.
pub fn braucht_besetzungen(
    vorher: &[Stelle],
    nachher: &[Stelle],
    aenderungen: &[Aenderung],
    ergebnisse: &[Result<(), Ablehnung>],
) -> bool {
    let weg = vorher.len()
        > nachher
            .iter()
            .filter(|s| vorher.iter().any(|v| v.id == s.id))
            .count();
    weg || aenderungen
        .iter()
        .zip(ergebnisse)
        .any(|(a, e)| e.is_ok() && matches!(a, Aenderung::StellePerson { .. }))
}

/// Freie Kennung der Form `vorsilbe_stelle` (höchstens 36 Zeichen, nie schon vergeben).
fn freie_kennung(vorsilbe: &str, stelle: &str, belegt: &mut HashSet<String>) -> String {
    let stamm: String = format!("{vorsilbe}_{stelle}").chars().take(30).collect();
    let mut kandidat = stamm.clone();
    let mut n = 2;
    while belegt.contains(&kandidat) {
        kandidat = format!("{stamm}_{n}");
        n += 1;
    }
    belegt.insert(kandidat.clone());
    kandidat
}

/// Plant die Änderungen an Personen und Besetzungen:
/// * entfernte Stellen verlieren ihre Besetzung (und Personen ohne weitere Besetzung),
/// * `StellePerson` setzt bzw. ändert die Person einer Stelle; beide Namen leer = unbesetzt.
///
/// `personen_ids`: alle schon vergebenen Personen-Kennungen der Einrichtung (gegen Doppelte).
pub fn plane_personen(
    einrichtung_id: &str,
    vorher: &[Stelle],
    nachher: &[Stelle],
    aenderungen: &[Aenderung],
    ergebnisse: &[Result<(), Ablehnung>],
    besetzungen: &[BesetzungsZeile],
    personen_ids: &HashSet<String>,
) -> Vec<PersonenSchreiben> {
    let bestehend: HashSet<&str> = nachher.iter().map(|s| s.id.as_str()).collect();
    let mut aktuell: Vec<BesetzungsZeile> = besetzungen.to_vec();
    let mut belegte_personen = personen_ids.clone();
    let mut belegte_besetzungen: HashSet<String> =
        besetzungen.iter().map(|b| b.id.clone()).collect();
    let mut plan: Vec<PersonenSchreiben> = Vec::new();
    // Personen, die gelöscht oder neu angelegt wurden: die Reihenfolge der Vorgänge bleibt erhalten.
    let mut verwaist: Vec<String> = Vec::new();

    // Besetzungen einer Stelle entfernen und die Personen merken, die dadurch frei werden.
    let leere = |stelle: &str,
                 aktuell: &mut Vec<BesetzungsZeile>,
                 plan: &mut Vec<PersonenSchreiben>,
                 verwaist: &mut Vec<String>| {
        let (weg, bleibt): (Vec<_>, Vec<_>) =
            aktuell.drain(..).partition(|b| b.stelle_id == stelle);
        *aktuell = bleibt;
        for b in weg {
            plan.push(PersonenSchreiben::BesetzungLoeschen { id: b.id });
            if !verwaist.contains(&b.person_id) {
                verwaist.push(b.person_id);
            }
        }
    };

    for v in vorher {
        if !bestehend.contains(v.id.as_str()) {
            leere(&v.id, &mut aktuell, &mut plan, &mut verwaist);
        }
    }
    for (a, e) in aenderungen.iter().zip(ergebnisse) {
        let Aenderung::StellePerson {
            id,
            vorname,
            nachname,
        } = a
        else {
            continue;
        };
        if e.is_err() || !bestehend.contains(id.as_str()) {
            continue;
        }
        let (v, n) = (vorname.trim().to_string(), nachname.trim().to_string());
        if v.is_empty() && n.is_empty() {
            leere(id, &mut aktuell, &mut plan, &mut verwaist);
            continue;
        }
        let namen = json!({ "vorname": v, "nachname": n });
        if let Some(b) = aktuell.iter().find(|b| b.stelle_id == *id) {
            // Bestehende Besetzung: nur den Namen der Person ändern.
            plan.push(PersonenSchreiben::PersonAendern {
                id: b.person_id.clone(),
                daten: namen,
            });
        } else {
            let pid = freie_kennung("p", id, &mut belegte_personen);
            let bid = freie_kennung("b", id, &mut belegte_besetzungen);
            plan.push(PersonenSchreiben::PersonAnlegen {
                id: pid.clone(),
                daten: json!({
                    "einrichtung_id": einrichtung_id,
                    "vorname": v,
                    "nachname": n,
                    "aktiv": true,
                    "oeffentlich_erlaubt": false,
                }),
            });
            plan.push(PersonenSchreiben::BesetzungAnlegen {
                id: bid.clone(),
                daten: json!({
                    "einrichtung_id": einrichtung_id,
                    "stelle_id": id,
                    "person_id": pid,
                    "anteil_prozent": 100,
                }),
            });
            aktuell.push(BesetzungsZeile {
                id: bid,
                stelle_id: id.clone(),
                person_id: pid,
            });
        }
    }
    // Personen ohne Besetzung löschen (nur solche, die wir gerade freigegeben haben).
    for pid in verwaist {
        if !aktuell.iter().any(|b| b.person_id == pid) {
            plan.push(PersonenSchreiben::PersonLoeschen { id: pid });
        }
    }
    plan
}

/// Kennung des Objekts, das eine Änderung betrifft.
fn objekt_id(a: &Aenderung) -> &str {
    match a {
        Aenderung::StelleAnlegen { stelle } => &stelle.id,
        Aenderung::StelleVerschieben { id, .. }
        | Aenderung::StelleZuordnen { id, .. }
        | Aenderung::StelleInhalt { id, .. }
        | Aenderung::StellePerson { id, .. }
        | Aenderung::StelleEntfernen { id } => id,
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
    use rooted_core::aenderung::{wende_alle_an, Kontext};
    use rooted_core::rechte::{Akteur, Rolle};

    fn zeile(paare: &[(&str, Value)]) -> HashMap<String, Value> {
        paare
            .iter()
            .map(|(k, v)| (k.to_string(), v.clone()))
            .collect()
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
            Err(Ablehnung::Ungueltig(rooted_core::baum::Fehler::Kreis(
                "x".into(),
            ))),
        ]);
        assert_eq!(a["ergebnisse"][0]["ok"], true);
        assert_eq!(a["ergebnisse"][1]["grund"]["code"], "kreis");
        let (f, status) = fehlerantwort(Anfragefehler::KeinMitglied);
        assert_eq!(status, 403);
        assert_eq!(f["fehler"]["code"], "kein_mitglied");
    }

    #[test]
    fn personen_werden_gesetzt_geaendert_und_aufgeraeumt() {
        let stellen = vec![Stelle::neu("a", None), Stelle::neu("b", Some("a"))];
        let person = |id: &str, v: &str, n: &str| Aenderung::StellePerson {
            id: id.into(),
            vorname: v.into(),
            nachname: n.into(),
        };
        let ok = |n: usize| vec![Ok(()); n];
        let bes = vec![BesetzungsZeile {
            id: "b1".into(),
            stelle_id: "b".into(),
            person_id: "p1".into(),
        }];
        let ids: HashSet<String> = ["p1".to_string()].into();
        // Neue Person an „a“, Namen an „b“ ändern.
        let aend = vec![person("a", " Mia ", "Muster"), person("b", "Neu", "Name")];
        let plan = plane_personen("e", &stellen, &stellen, &aend, &ok(2), &bes, &ids);
        assert_eq!(plan.len(), 3);
        assert!(
            matches!(&plan[0], PersonenSchreiben::PersonAnlegen { id, daten }
            if id == "p_a" && daten["vorname"] == "Mia")
        );
        assert!(
            matches!(&plan[1], PersonenSchreiben::BesetzungAnlegen { id, daten }
            if id == "b_a" && daten["person_id"] == "p_a")
        );
        assert!(matches!(&plan[2], PersonenSchreiben::PersonAendern { id, .. } if id == "p1"));
        // Beide Namen leer: Besetzung und verwaiste Person werden gelöscht.
        let plan = plane_personen(
            "e",
            &stellen,
            &stellen,
            &[person("b", "", " ")],
            &ok(1),
            &bes,
            &ids,
        );
        assert_eq!(
            plan,
            vec![
                PersonenSchreiben::BesetzungLoeschen { id: "b1".into() },
                PersonenSchreiben::PersonLoeschen { id: "p1".into() }
            ]
        );
        // Stelle entfernt: Besetzung und Person verschwinden mit.
        let nachher = vec![Stelle::neu("a", None)];
        let plan = plane_personen("e", &stellen, &nachher, &[], &[], &bes, &ids);
        assert_eq!(plan.len(), 2);
        // Abgelehnte Änderung oder entfernte Stelle: nichts.
        let abgelehnt = vec![Err(Ablehnung::Ungueltig(
            rooted_core::baum::Fehler::UnbekannteStelle("a".into()),
        ))];
        assert!(plane_personen(
            "e",
            &stellen,
            &stellen,
            &[person("a", "x", "y")],
            &abgelehnt,
            &[],
            &ids
        )
        .is_empty());
        assert!(plane_personen(
            "e",
            &stellen,
            &nachher,
            &[person("b", "x", "y")],
            &ok(1),
            &[],
            &ids
        )
        .is_empty());
    }

    #[test]
    fn inhalt_wird_zu_schreibvorgaengen() {
        let nachher = vec![Stelle::neu("a", None)];
        let aend = vec![
            Aenderung::StelleInhalt {
                id: "a".into(),
                titel: Some(BTreeMap::from([("de".into(), "Neu".into())])),
                aufgaben: Some(BTreeMap::new()),
                symbole: Some(vec!["s1".into()]),
                markierung: Some(String::new()),
            },
            Aenderung::StelleInhalt {
                id: "weg".into(),
                titel: Some(BTreeMap::new()),
                aufgaben: None,
                symbole: None,
                markierung: None,
            },
            Aenderung::StelleInhalt {
                id: "a".into(),
                titel: None,
                aufgaben: None,
                symbole: None,
                markierung: Some("m".into()),
            },
        ];
        let ergebnisse = vec![
            Ok(()),
            Ok(()),
            Err(Ablehnung::Ungueltig(rooted_core::baum::Fehler::LeereId)),
        ];
        let plan = plane_inhalt(&nachher, &aend, &ergebnisse);
        assert_eq!(plan.len(), 1, "unbekannte und abgelehnte entfallen");
        match &plan[0] {
            Schreiben::Aendern { id, daten } => {
                assert_eq!(id, "a");
                assert_eq!(daten["titel_i18n"], r#"{"de":"Neu"}"#);
                assert!(daten["aufgaben_i18n"].is_null());
                assert_eq!(daten["symbole"], json!(["s1"]));
                assert!(daten["markierung_id"].is_null());
            }
            anderes => panic!("unerwartet: {anderes:?}"),
        }
    }
}
