// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Aufbereitung der Daten für die Anzeige (Issue #119).
//!
//! Hier steht, **was** angezeigt wird. **Wie** es aussieht, entscheidet die App (Next.js):
//! * [`reduziere`] – Datensparsamkeit und Einwilligung: Nur angezeigte Felder verlassen den
//!   Server, Namen nur mit „Öffentliche Anzeige erlaubt“ (`oeffentlich_erlaubt`).
//! * [`baue_baum`] – baut aus den Tabellenzeilen den Baum mit Texten in der gewählten Sprache,
//!   geprüften Farben und Symbolen, Zählern und Schutz vor fehlerhaften Daten (Kreise, Tiefe).
//! * [`aktive_sprachen`], [`bestimme_sprache`] – welche Sprache die Seite zeigt.
//!
//! Die Daten kommen als JSON-Zeilen aus Appwrite. Sie werden **nachsichtig** gelesen: Fehlt ein
//! Feld oder hat es eine unerwartete Form, gilt ein sicherer Ersatzwert – die Anzeige soll nie
//! abstürzen oder hängen, auch nicht bei kaputten Daten. Die verbindlichen Regeln beim
//! Schreiben (Kreisschutz, Rechte) stehen in [`crate::baum`] und [`crate::aenderung`].

use serde::Serialize;
use serde_json::{json, Map, Value};
use std::cmp::Ordering;
use std::collections::{HashMap, HashSet};

/// Kennung der festen Wurzel. Stellen mit dieser (oder ohne) Leitung stehen ganz oben.
pub const WURZEL_ID: &str = "jesus";
/// Beschriftung der Wurzel, wenn die Einrichtung keine eigene festgelegt hat.
pub const WURZEL_TEXT: &str = "Jesus";
/// Schutz gegen absurd tiefe Bäume in fehlerhaften Daten.
pub const MAX_TIEFE: usize = 60;
/// Höchstens so viele Aufgaben-Zeilen je Stelle.
pub const MAX_AUFGABEN: usize = 20;
/// Höchstens so viele Symbole je Stelle.
pub const MAX_SYMBOLE_JE_STELLE: usize = 12;
/// Höchstlänge eigener SVG-Pfaddaten (Zeichen).
pub const MAX_PFAD: usize = 1000;
/// Ersatzfarbe für Abteilungen und Stellen ohne gültige Farbe (Grau).
pub const ERSATZ_FARBE: &str = "#6b7280";
/// Ersatzfarbe für Symbole und Markierungen (dunkleres Grau).
pub const ERSATZ_FARBE_ZEICHEN: &str = "#4b5563";

/// Eingebaute Symbol-Formen (selbst gezeichnet, 24×24-Raster, nur Linien). Eine Einrichtung
/// wählt eine davon oder gibt eigene Pfaddaten an. Die erste Form ist der Ersatz.
pub const EINGEBAUTE_FORMEN: &[(&str, &str)] = &[
    ("person", "M12 4a3 3 0 1 0 .01 0z M5 20c0-3.5 3-6 7-6s7 2.5 7 6z"),
    ("cloud", "M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z"),
    ("mail", "M4 6h16v12H4z M4 7l8 6 8-6"),
    (
        "schild",
        "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z M9.5 11h5v4h-5z M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11",
    ),
    ("schluessel", "M8 8a3.5 3.5 0 1 0 .01 0z M10.5 10.5L20 20 M16 16l3-3"),
    ("laptop", "M5 6h14v9H5z M3 19h18"),
    ("telefon", "M8 3h8v18H8z M11 18h2"),
    (
        "gruppe",
        "M9 7a3 3 0 1 0 .01 0z M3 19c0-3 2.5-5 6-5s6 2 6 5 M16 5a3 3 0 0 1 0 6 M18 14c2 .6 3 2 3 5",
    ),
    ("erste_hilfe", "M4 8h16v11H4z M9 8V5h6v3 M12 11v5 M9.5 13.5h5"),
    (
        "auge",
        "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9.5a2.5 2.5 0 1 0 .01 0z",
    ),
    ("geld", "M3 7h18v10H3z M12 9.5a2.5 2.5 0 1 0 .01 0z"),
    (
        "herz",
        "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
    ),
    ("buch", "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h10"),
];

// ---------------------------------------------------------------------------------------------
// Ergebnis für die Anzeige (Feldnamen wie in der App: anwendung/src/lib/typen.ts)
// ---------------------------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AbteilungAnzeige {
    pub id: String,
    pub name: String,
    pub farbe: String,
    pub reihenfolge: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SymbolAnzeige {
    pub id: String,
    pub text: String,
    /// SVG-Pfaddaten: eigene (streng geprüft) oder die der eingebauten Form.
    pub pfad: String,
    pub farbe: String,
    pub reihenfolge: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MarkierungAnzeige {
    pub id: String,
    pub text: String,
    pub farbe: String,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PersonAnzeige {
    pub id: String,
    pub vorname: String,
    pub nachname: String,
}

/// Eine Stelle im Baum mit ihren Unterstellten (`kinder`).
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Knoten {
    pub id: String,
    pub titel: String,
    pub abteilung_id: Option<String>,
    pub abteilung_name: String,
    pub farbe: String,
    pub sortierung: f64,
    pub aufgaben: Vec<String>,
    pub symbole: Vec<SymbolAnzeige>,
    pub markierung: Option<MarkierungAnzeige>,
    pub personen: Vec<PersonAnzeige>,
    pub kinder: Vec<Knoten>,
    /// Anzahl aller Unterstellten (auch indirekt).
    pub anzahl_unterstellte: usize,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Baumergebnis {
    /// Stellen direkt unter der Wurzel.
    pub wurzeln: Vec<Knoten>,
    /// Beschriftung der Wurzel in der gewählten Sprache (Standard: „Jesus“).
    pub wurzel_text: String,
    pub abteilungen: Vec<AbteilungAnzeige>,
    pub markierungen: Vec<MarkierungAnzeige>,
    /// Alle Symbole der Einrichtung, nach `reihenfolge` (für Legende und Filter).
    pub symbole: Vec<SymbolAnzeige>,
    pub anzahl_stellen: usize,
    pub anzahl_personen: usize,
    pub anzahl_unbesetzt: usize,
    /// Stellen, die wegen fehlerhafter Daten (Kreis, zu tief) nicht im Baum hängen.
    pub nicht_erreichbar: usize,
}

/// Aktive Sprachen einer Einrichtung.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Sprachen {
    pub liste: Vec<String>,
    pub standard: String,
}

// ---------------------------------------------------------------------------------------------
// Kleine Leser für Werte aus der Datenbank
// ---------------------------------------------------------------------------------------------

/// Liest einen mehrsprachigen Text: JSON-Text wie `{"de":"…","en":"…"}` oder schon ein Objekt.
/// Kein JSON-Objekt: der ganze Text gilt als Deutsch. Alles andere: leer.
pub fn lese_i18n(wert: &Value) -> Map<String, Value> {
    match wert {
        Value::Object(m) => m.clone(),
        Value::String(s) if s.trim().is_empty() => Map::new(),
        Value::String(s) => match serde_json::from_str::<Value>(s) {
            Ok(Value::Object(m)) => m,
            _ => {
                let mut m = Map::new();
                m.insert("de".into(), Value::String(s.clone()));
                m
            }
        },
        _ => Map::new(),
    }
}

fn nicht_leer(v: Option<&Value>) -> Option<&str> {
    v.and_then(Value::as_str).filter(|s| !s.trim().is_empty())
}

/// Wählt den Text in der gewünschten Sprache; fehlt er, die Standardsprache, sonst den ersten
/// vorhandenen (alphabetisch nach Sprachcode). Ganz ohne Text: leer.
pub fn waehle_text(wert: &Value, sprache: &str, standard: &str) -> String {
    let t = lese_i18n(wert);
    nicht_leer(t.get(sprache))
        .or_else(|| nicht_leer(t.get(standard)))
        .or_else(|| t.values().find_map(|v| nicht_leer(Some(v))))
        .unwrap_or("")
        .to_string()
}

/// Farbe nur, wenn sie wirklich eine Hex-Farbe `#rrggbb` ist (kommt aus der Datenbank!).
pub fn sichere_farbe(farbe: &Value, ersatz: &str) -> String {
    match farbe.as_str() {
        Some(f)
            if f.len() == 7
                && f.starts_with('#')
                && f[1..].chars().all(|c| c.is_ascii_hexdigit()) =>
        {
            f.to_string()
        }
        _ => ersatz.to_string(),
    }
}

/// Eigene SVG-Pfaddaten sind nur erlaubt, wenn sie ausschließlich aus Zeichen bestehen, die in
/// Pfaddaten vorkommen (kein „<“, kein Anführungszeichen …). So kann daraus nie HTML werden.
fn pfad_erlaubt(p: &str) -> bool {
    let n = p.chars().count();
    (1..=MAX_PFAD).contains(&n)
        && p.chars().all(|c| {
            "MmLlHhVvCcSsQqTtAaZzeE.,-".contains(c) || c.is_ascii_digit() || c.is_whitespace()
        })
}

/// Pfaddaten eines Symbols: eigene nur, wenn sie streng gültig sind; sonst die eingebaute
/// Form; unbekannte Form: das Ersatzsymbol (Person).
pub fn symbol_pfad(pfad: &Value, form: &Value) -> String {
    if let Some(p) = pfad.as_str().filter(|p| pfad_erlaubt(p)) {
        return p.to_string();
    }
    let form = form.as_str().unwrap_or("");
    EINGEBAUTE_FORMEN
        .iter()
        .find(|(name, _)| *name == form)
        .unwrap_or(&EINGEBAUTE_FORMEN[0])
        .1
        .to_string()
}

/// Liste der Symbol-Schlüssel einer Stelle (Liste oder JSON-Text wie `["cloud","mail"]`).
pub fn lese_schluessel(wert: &Value) -> Vec<String> {
    let liste = match wert {
        Value::Array(a) => a.clone(),
        Value::String(s) => match serde_json::from_str::<Value>(s) {
            Ok(Value::Array(a)) => a,
            _ => Vec::new(),
        },
        _ => Vec::new(),
    };
    liste
        .iter()
        .filter_map(|v| v.as_str().map(str::to_string))
        .take(MAX_SYMBOLE_JE_STELLE)
        .collect()
}

fn zahl(v: &Value) -> f64 {
    v.as_f64().filter(|n| n.is_finite()).unwrap_or(0.0)
}

fn text(v: &Value) -> String {
    v.as_str().unwrap_or("").to_string()
}

/// Vergleich von Namen und Kennungen für die Sortierung: ohne Rücksicht auf Groß- und
/// Kleinschreibung und Umlaute („Ärzte“ steht bei „A“), bei Gleichstand nach dem genauen Text.
pub fn vergleiche_text(a: &str, b: &str) -> Ordering {
    fn schluessel(s: &str) -> String {
        s.chars()
            .flat_map(char::to_lowercase)
            .flat_map(|c| match c {
                'ä' | 'à' | 'á' | 'â' => vec!['a'],
                'ö' | 'ò' | 'ó' | 'ô' => vec!['o'],
                'ü' | 'ù' | 'ú' | 'û' => vec!['u'],
                'é' | 'è' | 'ê' => vec!['e'],
                'ß' => vec!['s', 's'],
                c => vec![c],
            })
            .collect()
    }
    schluessel(a).cmp(&schluessel(b)).then_with(|| a.cmp(b))
}

/// Die Zeilen einer Tabelle (fehlt sie oder ist sie keine Liste: keine Zeilen).
fn zeilen<'a>(daten: &'a Value, tabelle: &str) -> impl Iterator<Item = &'a Map<String, Value>> {
    daten
        .get(tabelle)
        .and_then(Value::as_array)
        .map(|a| a.as_slice())
        .unwrap_or(&[])
        .iter()
        .filter_map(Value::as_object)
}

fn feld<'a>(zeile: &'a Map<String, Value>, name: &str) -> &'a Value {
    zeile.get(name).unwrap_or(&Value::Null)
}

fn kennung(zeile: &Map<String, Value>) -> Option<&str> {
    zeile.get("$id").and_then(Value::as_str)
}

// ---------------------------------------------------------------------------------------------
// Datensparsamkeit und Einwilligung
// ---------------------------------------------------------------------------------------------

/// Die Felder, die je Tabelle an den Browser gehen dürfen (außer `$id`). Alles andere –
/// E-Mail-Adressen, Zeitstempel, Rechte, externe Kennungen – verlässt den Server nicht.
const ANGEZEIGTE_FELDER: &[(&str, &[&str])] = &[
    ("abteilungen", &["name_i18n", "farbe", "reihenfolge"]),
    (
        "stellen",
        &[
            "titel_i18n",
            "geleitet_von",
            "abteilung_id",
            "sortierung",
            "aufgaben_i18n",
            "symbole",
            "markierung_id",
        ],
    ),
    ("besetzungen", &["stelle_id", "person_id"]),
    (
        "symbole",
        &["bezeichnung_i18n", "form", "pfad", "farbe", "reihenfolge"],
    ),
    (
        "markierungen",
        &["bezeichnung_i18n", "farbe", "reihenfolge"],
    ),
];
const EINRICHTUNG_FELDER: &[&str] = &[
    "name",
    "sprachen",
    "standardsprache",
    "wurzel_beschriftung_i18n",
];
const PERSON_FELDER: &[&str] = &["vorname", "nachname", "aktiv"];

/// Kopiert nur `$id` und die genannten Felder einer Zeile.
fn nur(zeile: &Map<String, Value>, felder: &[&str]) -> Map<String, Value> {
    std::iter::once("$id")
        .chain(felder.iter().copied())
        .filter_map(|f| zeile.get(f).map(|v| (f.to_string(), v.clone())))
        .collect()
}

/// Reduziert die Datenbankzeilen auf das, was die Anzeige braucht, bevor sie an den Browser
/// gehen (Datensparsamkeit).
///
/// Einwilligung: Mit `nur_mit_einwilligung` (Standard überall außer in der Testumgebung mit
/// erfundenen Daten) gehen Namen nur an den Browser, wenn bei der Person
/// `oeffentlich_erlaubt` genau `true` ist; sonst bleibt die Karte ohne Namen (nur Position).
pub fn reduziere(daten: &Value, nur_mit_einwilligung: bool) -> Value {
    let leer = Map::new();
    let einrichtung = daten
        .get("einrichtung")
        .and_then(Value::as_object)
        .unwrap_or(&leer);
    let mut einrichtung = nur(einrichtung, EINRICHTUNG_FELDER);
    einrichtung
        .entry("$id")
        .or_insert_with(|| Value::String(String::new()));

    let personen: Vec<Value> = zeilen(daten, "personen")
        .map(|p| {
            let mut z = nur(p, PERSON_FELDER);
            if nur_mit_einwilligung && p.get("oeffentlich_erlaubt") != Some(&Value::Bool(true)) {
                z.insert("vorname".into(), Value::String(String::new()));
                z.insert("nachname".into(), Value::String(String::new()));
            }
            Value::Object(z)
        })
        .collect();

    let mut ergebnis = Map::new();
    ergebnis.insert("einrichtung".into(), Value::Object(einrichtung));
    for (tabelle, felder) in ANGEZEIGTE_FELDER {
        let liste: Vec<Value> = zeilen(daten, tabelle)
            .map(|z| Value::Object(nur(z, felder)))
            .collect();
        ergebnis.insert((*tabelle).into(), Value::Array(liste));
    }
    ergebnis.insert("personen".into(), Value::Array(personen));
    Value::Object(ergebnis)
}

// ---------------------------------------------------------------------------------------------
// Sprache
// ---------------------------------------------------------------------------------------------

/// Aktive Sprachen der Einrichtung (Listenspalte `sprachen`); die Standardsprache
/// (`standardsprache`, sonst Deutsch) ist immer dabei.
pub fn aktive_sprachen(einrichtung: &Value) -> Sprachen {
    let mut liste: Vec<String> = einrichtung
        .get("sprachen")
        .and_then(Value::as_array)
        .map(|a| {
            a.iter()
                .filter_map(|s| s.as_str().map(str::to_string))
                .collect()
        })
        .unwrap_or_default();
    let standard = einrichtung
        .get("standardsprache")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .unwrap_or("de")
        .to_string();
    if !liste.contains(&standard) {
        liste.insert(0, standard.clone());
    }
    Sprachen { liste, standard }
}

/// Bestimmt die Sprache der Seite. Reihenfolge: ausdrücklicher Wunsch (`?sprache=`), zuletzt
/// gemerkte Wahl, Sprachen des Browsers (Kopf `Accept-Language`). Es gilt die erste, die die
/// Einrichtung aktiviert hat; sonst die Standardsprache.
pub fn bestimme_sprache(
    wunsch: Option<&str>,
    accept_language: Option<&str>,
    aktive: &[String],
    standard: &str,
    gemerkt: Option<&str>,
) -> String {
    let mut kandidaten: Vec<String> = Vec::new();
    kandidaten.extend(wunsch.map(str::to_lowercase));
    kandidaten.extend(gemerkt.map(str::to_lowercase));
    for teil in accept_language.unwrap_or("").split(',') {
        let code = teil.split(';').next().unwrap_or("").trim().to_lowercase();
        if !code.is_empty() {
            let haupt = code.split('-').next().unwrap_or(&code).to_string();
            kandidaten.push(code);
            kandidaten.push(haupt);
        }
    }
    kandidaten
        .into_iter()
        .find(|k| aktive.contains(k))
        .unwrap_or_else(|| standard.to_string())
}

// ---------------------------------------------------------------------------------------------
// Der Baum
// ---------------------------------------------------------------------------------------------

/// Eine Stelle während des Aufbaus (Kinder als Nummern, damit Kreise nichts kaputt machen).
struct Entwurf {
    knoten: Knoten,
    leitung: Option<String>,
    kinder: Vec<usize>,
}

/// Zählt alle Unterstellten – mit Schutz gegen Kreise und absurde Tiefe.
fn zaehle(i: usize, alle: &[Entwurf], besucht: &mut HashSet<usize>, tiefe: usize) -> usize {
    if tiefe > MAX_TIEFE || !besucht.insert(i) {
        return 0;
    }
    alle[i]
        .kinder
        .iter()
        .map(|&k| 1 + zaehle(k, alle, besucht, tiefe + 1))
        .sum()
}

/// Setzt den fertigen Knoten mit seinen Kindern zusammen (nur bis zur größten Tiefe).
fn fertig(i: usize, alle: &mut [Option<Entwurf>], kinder: &[Vec<usize>], tiefe: usize) -> Knoten {
    let mut k = alle[i]
        .take()
        .map(|e| e.knoten)
        .expect("jede Stelle genau einmal");
    if tiefe < MAX_TIEFE {
        for &c in &kinder[i] {
            if alle[c].is_some() {
                let kind = fertig(c, alle, kinder, tiefe + 1);
                k.kinder.push(kind);
            }
        }
    }
    k
}

/// Baut den Baum für die Anzeige in der gewünschten Sprache (`sprache`, Rückfall `standard`).
///
/// Wer keine Leitung, die Wurzel oder eine unbekannte Leitung hat, steht direkt unter der
/// Wurzel – so wird niemand unsichtbar. Stellen in einem Kreis oder unterhalb der größten
/// Tiefe erscheinen nicht und werden in `nicht_erreichbar` gezählt (der Kern verhindert solche
/// Daten beim Schreiben ohnehin).
pub fn baue_baum(daten: &Value, sprache: &str, standard: &str) -> Baumergebnis {
    // Symbole und Markierungen der Einrichtung, schon in der passenden Sprache.
    let mut symbole: Vec<SymbolAnzeige> = Vec::new();
    let mut symbol_nr: HashMap<String, usize> = HashMap::new();
    for y in zeilen(daten, "symbole") {
        let Some(id) = kennung(y) else { continue };
        let s = SymbolAnzeige {
            id: id.into(),
            text: waehle_text(feld(y, "bezeichnung_i18n"), sprache, standard),
            pfad: symbol_pfad(feld(y, "pfad"), feld(y, "form")),
            farbe: sichere_farbe(feld(y, "farbe"), ERSATZ_FARBE_ZEICHEN),
            reihenfolge: zahl(feld(y, "reihenfolge")),
        };
        match symbol_nr.get(id) {
            Some(&n) => symbole[n] = s,
            None => {
                symbol_nr.insert(id.into(), symbole.len());
                symbole.push(s);
            }
        }
    }
    let mut markierungen: Vec<MarkierungAnzeige> = Vec::new();
    let mut markierung_nr: HashMap<String, usize> = HashMap::new();
    for m in zeilen(daten, "markierungen") {
        let Some(id) = kennung(m) else { continue };
        let a = MarkierungAnzeige {
            id: id.into(),
            text: waehle_text(feld(m, "bezeichnung_i18n"), sprache, standard),
            farbe: sichere_farbe(feld(m, "farbe"), ERSATZ_FARBE_ZEICHEN),
        };
        match markierung_nr.get(id) {
            Some(&n) => markierungen[n] = a,
            None => {
                markierung_nr.insert(id.into(), markierungen.len());
                markierungen.push(a);
            }
        }
    }
    let mut abteilungen: HashMap<String, AbteilungAnzeige> = HashMap::new();
    for a in zeilen(daten, "abteilungen") {
        let Some(id) = kennung(a) else { continue };
        abteilungen.insert(
            id.into(),
            AbteilungAnzeige {
                id: id.into(),
                name: waehle_text(feld(a, "name_i18n"), sprache, standard),
                farbe: sichere_farbe(feld(a, "farbe"), ERSATZ_FARBE),
                reihenfolge: zahl(feld(a, "reihenfolge")),
            },
        );
    }

    // Personen (nur aktive) und ihre Stellen.
    let personen: HashMap<&str, &Map<String, Value>> = zeilen(daten, "personen")
        .filter(|p| p.get("aktiv") != Some(&Value::Bool(false)))
        .filter_map(|p| kennung(p).map(|id| (id, p)))
        .collect();
    let mut personen_je_stelle: HashMap<&str, Vec<PersonAnzeige>> = HashMap::new();
    for b in zeilen(daten, "besetzungen") {
        let (Some(stelle), Some(p)) = (
            feld(b, "stelle_id").as_str(),
            feld(b, "person_id")
                .as_str()
                .and_then(|id| personen.get(id)),
        ) else {
            continue;
        };
        personen_je_stelle
            .entry(stelle)
            .or_default()
            .push(PersonAnzeige {
                id: kennung(p).unwrap_or("").into(),
                vorname: text(feld(p, "vorname")),
                nachname: text(feld(p, "nachname")),
            });
    }

    // Stellen (jede Kennung einmal; doppelte Zeilen werden übergangen).
    let mut entwuerfe: Vec<Entwurf> = Vec::new();
    let mut nr: HashMap<String, usize> = HashMap::new();
    for s in zeilen(daten, "stellen") {
        let Some(id) = kennung(s) else { continue };
        if nr.contains_key(id) {
            continue;
        }
        let abt = feld(s, "abteilung_id")
            .as_str()
            .and_then(|a| abteilungen.get(a));
        let symbole_der_stelle = lese_schluessel(feld(s, "symbole"))
            .iter()
            .filter_map(|k| symbol_nr.get(k).map(|&n| symbole[n].clone()))
            .collect();
        let markierung = feld(s, "markierung_id")
            .as_str()
            .and_then(|m| markierung_nr.get(m))
            .map(|&n| markierungen[n].clone());
        let aufgaben = waehle_text(feld(s, "aufgaben_i18n"), sprache, standard)
            .split('\n')
            .map(str::trim)
            .filter(|z| !z.is_empty())
            .take(MAX_AUFGABEN)
            .map(str::to_string)
            .collect();
        nr.insert(id.into(), entwuerfe.len());
        entwuerfe.push(Entwurf {
            knoten: Knoten {
                id: id.into(),
                titel: waehle_text(feld(s, "titel_i18n"), sprache, standard),
                abteilung_id: abt.map(|a| a.id.clone()),
                abteilung_name: abt.map(|a| a.name.clone()).unwrap_or_default(),
                farbe: abt
                    .map(|a| a.farbe.clone())
                    .unwrap_or_else(|| ERSATZ_FARBE.into()),
                sortierung: zahl(feld(s, "sortierung")),
                aufgaben,
                symbole: symbole_der_stelle,
                markierung,
                personen: personen_je_stelle.remove(id).unwrap_or_default(),
                kinder: Vec::new(),
                anzahl_unterstellte: 0,
            },
            leitung: feld(s, "geleitet_von").as_str().map(str::to_string),
            kinder: Vec::new(),
        });
    }

    // Einhängen. Eigene Stelle als Leitung, Wurzel oder Unbekanntes: direkt unter der Wurzel.
    let mut wurzeln: Vec<usize> = Vec::new();
    for i in 0..entwuerfe.len() {
        let leitung = entwuerfe[i]
            .leitung
            .as_deref()
            .filter(|l| *l != WURZEL_ID)
            .and_then(|l| nr.get(l).copied())
            .filter(|&l| l != i);
        match leitung {
            Some(l) => entwuerfe[l].kinder.push(i),
            None => wurzeln.push(i),
        }
    }
    let ordnung = |a: &usize, b: &usize, e: &[Entwurf]| {
        let (ka, kb) = (&e[*a].knoten, &e[*b].knoten);
        ka.sortierung
            .partial_cmp(&kb.sortierung)
            .unwrap_or(Ordering::Equal)
            .then_with(|| vergleiche_text(&ka.id, &kb.id))
    };
    wurzeln.sort_by(|a, b| ordnung(a, b, &entwuerfe));
    for i in 0..entwuerfe.len() {
        let mut kinder = std::mem::take(&mut entwuerfe[i].kinder);
        kinder.sort_by(|a, b| ordnung(a, b, &entwuerfe));
        entwuerfe[i].kinder = kinder;
    }

    // Anzahl aller Unterstellten (für die Zahl am Ein-/Ausklapp-Knopf).
    for i in 0..entwuerfe.len() {
        let n = zaehle(i, &entwuerfe, &mut HashSet::new(), 0);
        entwuerfe[i].knoten.anzahl_unterstellte = n;
    }

    // Erreichbarkeit von der Wurzel aus (schützt vor Kreisen in fehlerhaften Daten).
    let mut gesehen: HashSet<usize> = HashSet::new();
    let mut stapel: Vec<(usize, usize)> = wurzeln.iter().map(|&w| (w, 1)).collect();
    while let Some((i, tiefe)) = stapel.pop() {
        if tiefe > MAX_TIEFE || !gesehen.insert(i) {
            continue;
        }
        stapel.extend(entwuerfe[i].kinder.iter().map(|&k| (k, tiefe + 1)));
    }

    let anzahl_stellen = entwuerfe.len();
    let anzahl_personen = entwuerfe.iter().map(|e| e.knoten.personen.len()).sum();
    let anzahl_unbesetzt = entwuerfe
        .iter()
        .filter(|e| e.knoten.personen.is_empty())
        .count();
    let kinder: Vec<Vec<usize>> = entwuerfe.iter().map(|e| e.kinder.clone()).collect();
    let mut alle: Vec<Option<Entwurf>> = entwuerfe.into_iter().map(Some).collect();
    let wurzel_knoten = wurzeln
        .iter()
        .map(|&w| fertig(w, &mut alle, &kinder, 1))
        .collect();

    let mut abteilungen: Vec<AbteilungAnzeige> = abteilungen.into_values().collect();
    abteilungen.sort_by(|a, b| {
        a.reihenfolge
            .partial_cmp(&b.reihenfolge)
            .unwrap_or(Ordering::Equal)
            .then_with(|| vergleiche_text(&a.name, &b.name))
            .then_with(|| a.id.cmp(&b.id))
    });
    // Stabile Sortierung: gleiche Reihenfolge behält die Reihenfolge der Datenbank.
    symbole.sort_by(|a, b| {
        a.reihenfolge
            .partial_cmp(&b.reihenfolge)
            .unwrap_or(Ordering::Equal)
    });
    let einrichtung = daten.get("einrichtung").unwrap_or(&Value::Null);
    let wurzel_text = match waehle_text(
        einrichtung
            .get("wurzel_beschriftung_i18n")
            .unwrap_or(&Value::Null),
        sprache,
        standard,
    ) {
        t if t.is_empty() => WURZEL_TEXT.to_string(),
        t => t,
    };

    Baumergebnis {
        wurzeln: wurzel_knoten,
        wurzel_text,
        abteilungen,
        markierungen,
        symbole,
        anzahl_stellen,
        anzahl_personen,
        anzahl_unbesetzt,
        nicht_erreichbar: anzahl_stellen - gesehen.len(),
    }
}

/// Leere Daten (für Tests und als sicherer Ausgangspunkt).
pub fn leere_daten() -> Value {
    json!({ "einrichtung": { "$id": "" } })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn stelle(id: &str, leitung: Option<&str>) -> Value {
        json!({ "$id": id, "titel_i18n": format!("{{\"de\":\"{id}\"}}"), "geleitet_von": leitung })
    }

    fn alle_ids(k: &[Knoten]) -> Vec<String> {
        k.iter()
            .flat_map(|k| std::iter::once(k.id.clone()).chain(alle_ids(&k.kinder)))
            .collect()
    }

    // ---- Einwilligung und Datensparsamkeit ----

    #[test]
    fn ohne_einwilligung_verlassen_namen_den_server_nicht() {
        let roh = json!({ "personen": [
            { "$id": "p1", "vorname": "Erika", "nachname": "Muster", "aktiv": true, "oeffentlich_erlaubt": true },
            { "$id": "p2", "vorname": "Max", "nachname": "Beispiel", "aktiv": true, "oeffentlich_erlaubt": false },
            { "$id": "p3", "vorname": "Lea", "nachname": "Probe", "aktiv": true },
            { "$id": "p4", "vorname": "Tom", "nachname": "Text", "oeffentlich_erlaubt": "true" }
        ]});
        let r = reduziere(&roh, true);
        let p = r["personen"].as_array().unwrap();
        assert_eq!(p[0]["vorname"], "Erika");
        for (i, person) in p.iter().enumerate().skip(1) {
            assert_eq!(person["vorname"], "", "Person {i}");
            assert_eq!(person["nachname"], "", "Person {i}");
        }
        let text = r.to_string();
        for name in ["Beispiel", "Probe", "Lea", "Tom", "oeffentlich_erlaubt"] {
            assert!(!text.contains(name), "{name} darf nicht hinaus");
        }
        // Testumgebung mit erfundenen Daten: alle Namen.
        assert_eq!(reduziere(&roh, false)["personen"][1]["vorname"], "Max");
    }

    #[test]
    fn nur_angezeigte_felder_verlassen_den_server() {
        let roh = json!({
            "einrichtung": { "$id": "e", "name": "N", "sprachen": [], "$permissions": ["x"], "geheim": 1 },
            "personen": [{ "$id": "p", "vorname": "A", "nachname": "B", "aktiv": true,
                           "email": "a@b.example", "externe_id": "123", "$createdAt": "x", "oeffentlich_erlaubt": true }],
            "stellen": [{ "$id": "s", "titel_i18n": "{}", "einrichtung_id": "e", "$permissions": [] }],
            "abteilungen": "keine Liste"
        });
        let r = reduziere(&roh, true);
        let mut felder: Vec<&String> = r["personen"][0].as_object().unwrap().keys().collect();
        felder.sort();
        assert_eq!(felder, ["$id", "aktiv", "nachname", "vorname"]);
        assert!(r["stellen"][0].get("einrichtung_id").is_none());
        assert!(r["einrichtung"].get("geheim").is_none());
        assert!(!r.to_string().contains("a@b.example"));
        assert_eq!(r["symbole"], json!([]));
        assert_eq!(r["abteilungen"], json!([]));
        // Ohne Einrichtung: leere Kennung statt Absturz.
        assert_eq!(reduziere(&json!({}), true)["einrichtung"]["$id"], "");
    }

    // ---- Texte, Farben, Symbole ----

    #[test]
    fn mehrsprachige_texte() {
        let t = json!(r#"{"de":"Leitung","en":"Head"}"#);
        assert_eq!(waehle_text(&t, "en", "de"), "Head");
        assert_eq!(waehle_text(&t, "fr", "de"), "Leitung");
        assert_eq!(
            waehle_text(&json!(r#"{"en":"Only English"}"#), "de", "de"),
            "Only English"
        );
        assert_eq!(
            waehle_text(&json!(r#"{"de":"  ","en":"B"}"#), "de", "de"),
            "B"
        );
        assert_eq!(waehle_text(&Value::Null, "de", "de"), "");
        assert_eq!(
            waehle_text(&json!("Reiner Text"), "en", "de"),
            "Reiner Text"
        );
        for x in [
            json!(null),
            json!(5),
            json!(""),
            json!("   "),
            json!("[1,2]"),
            json!("null"),
            json!("{kaputt"),
            json!({}),
            json!([]),
        ] {
            let _ = lese_i18n(&x); // nie ein Absturz
        }
    }

    #[test]
    fn farben_nur_als_hex() {
        assert_eq!(sichere_farbe(&json!("#2e7d32"), ERSATZ_FARBE), "#2e7d32");
        for boese in [
            json!("red"),
            json!("#12345"),
            json!("#GGGGGG"),
            json!("javascript:alert(1)"),
            json!("#123456; background:url(x)"),
            json!(null),
            json!(5),
            json!("#ääää"),
        ] {
            assert_eq!(sichere_farbe(&boese, ERSATZ_FARBE), ERSATZ_FARBE, "{boese}");
        }
    }

    #[test]
    fn eigene_symbolpfade_nur_in_strenger_form() {
        let cloud = EINGEBAUTE_FORMEN.iter().find(|f| f.0 == "cloud").unwrap().1;
        assert_eq!(symbol_pfad(&json!("M1 1L5 5z"), &Value::Null), "M1 1L5 5z");
        let lang = "M".to_string() + &"1 ".repeat(600);
        for boes in [
            "M1 1\"><script>alert(1)</script>",
            "M1 1 <x>",
            "M1\" onload=\"x",
            "javascript:alert(1)",
            "",
            &lang,
        ] {
            assert_eq!(symbol_pfad(&json!(boes), &json!("cloud")), cloud, "{boes}");
        }
        for form in [
            json!("__proto__"),
            json!("constructor"),
            json!("gibt-es-nicht"),
            Value::Null,
            json!(5),
        ] {
            assert_eq!(symbol_pfad(&Value::Null, &form), EINGEBAUTE_FORMEN[0].1);
        }
    }

    #[test]
    fn symbol_schluessel_werden_nachsichtig_gelesen() {
        assert_eq!(lese_schluessel(&json!(r#"["a","b"]"#)), ["a", "b"]);
        assert_eq!(lese_schluessel(&json!(["a", 5, null])), ["a"]);
        assert!(lese_schluessel(&json!("kaputt")).is_empty());
        assert!(lese_schluessel(&json!(r#"{"a":1}"#)).is_empty());
        let viele: Vec<String> = (0..100).map(|i| format!("s{i}")).collect();
        assert_eq!(lese_schluessel(&json!(viele)).len(), MAX_SYMBOLE_JE_STELLE);
    }

    #[test]
    fn sortierung_ohne_ruecksicht_auf_umlaute() {
        let mut namen = vec!["Verwaltung", "Ärzte", "apfel", "Zoo", "Berg"];
        namen.sort_by(|a, b| vergleiche_text(a, b));
        assert_eq!(namen, ["apfel", "Ärzte", "Berg", "Verwaltung", "Zoo"]);
    }

    // ---- Sprache ----

    #[test]
    fn sprachwahl() {
        let aktiv = vec!["de".to_string(), "en".to_string()];
        assert_eq!(
            bestimme_sprache(Some("en"), Some("de-DE,de;q=0.9"), &aktiv, "de", None),
            "en"
        );
        assert_eq!(
            bestimme_sprache(None, Some("en-US,en;q=0.9,de;q=0.8"), &aktiv, "de", None),
            "en"
        );
        assert_eq!(
            bestimme_sprache(None, Some("fr-FR,fr;q=0.9"), &aktiv, "de", None),
            "de"
        );
        assert_eq!(bestimme_sprache(Some("xx"), None, &aktiv, "de", None), "de");
        assert_eq!(
            bestimme_sprache(Some("<script>"), Some(""), &aktiv, "de", None),
            "de"
        );
        assert_eq!(
            bestimme_sprache(None, Some("de"), &aktiv, "de", Some("en")),
            "en"
        );
        assert_eq!(
            bestimme_sprache(Some("fr"), Some("fr"), &aktiv, "de", Some("xx")),
            "de"
        );
    }

    #[test]
    fn aktive_sprachen_mit_standard() {
        let s = aktive_sprachen(&json!({ "sprachen": ["de", "en"], "standardsprache": "de" }));
        assert_eq!(
            (s.liste, s.standard),
            (vec!["de".to_string(), "en".into()], "de".to_string())
        );
        let s = aktive_sprachen(&json!({ "sprachen": "kaputt", "standardsprache": "en" }));
        assert_eq!(s.liste, ["en"]);
        let s = aktive_sprachen(&Value::Null);
        assert_eq!(
            (s.liste, s.standard),
            (vec!["de".to_string()], "de".to_string())
        );
        assert_eq!(
            aktive_sprachen(&json!({ "sprachen": [1, "en", null] })).liste,
            ["de", "en"]
        );
    }

    // ---- Baum ----

    #[test]
    fn baum_mit_personen_symbolen_markierung_und_sprache() {
        let daten = json!({
            "einrichtung": { "$id": "e", "wurzel_beschriftung_i18n": r#"{"en":"Jesus Christ"}"# },
            "abteilungen": [{ "$id": "a", "name_i18n": r#"{"de":"Verwaltung"}"#, "farbe": "#112233" }],
            "stellen": [{
                "$id": "s1", "titel_i18n": r#"{"de":"Leitung","en":"Head"}"#, "geleitet_von": null, "abteilung_id": "a",
                "aufgaben_i18n": "{\"de\":\"Eins\\nZwei\\n\\n  \",\"en\":\"One\"}",
                "symbole": ["c", "unbekannt"], "markierung_id": "neu"
            }],
            "personen": [
                { "$id": "p1", "vorname": "Anna", "nachname": "Ahorn", "aktiv": true },
                { "$id": "p2", "vorname": "Weg", "nachname": "Gegangen", "aktiv": false }
            ],
            "besetzungen": [
                { "$id": "b1", "stelle_id": "s1", "person_id": "p1" },
                { "$id": "b2", "stelle_id": "s1", "person_id": "p2" },
                { "$id": "b3", "stelle_id": "s1", "person_id": "gibt_es_nicht" }
            ],
            "symbole": [{ "$id": "c", "bezeichnung_i18n": r#"{"de":"Cloud-Zugang","en":"Cloud access"}"#, "form": "cloud", "farbe": "#112233" }],
            "markierungen": [{ "$id": "neu", "bezeichnung_i18n": r#"{"de":"neu","en":"new"}"#, "farbe": "javascript:evil" }]
        });
        let de = baue_baum(&daten, "de", "de");
        let k = &de.wurzeln[0];
        assert_eq!(k.titel, "Leitung");
        assert_eq!(k.aufgaben, ["Eins", "Zwei"]);
        assert_eq!(
            k.symbole.len(),
            1,
            "unbekannte Symbol-Schlüssel werden ignoriert"
        );
        assert_eq!(k.symbole[0].text, "Cloud-Zugang");
        assert_eq!(k.markierung.as_ref().unwrap().farbe, ERSATZ_FARBE_ZEICHEN);
        assert_eq!(
            k.personen.len(),
            1,
            "inaktive und unbekannte Personen fehlen"
        );
        assert_eq!(
            (k.farbe.as_str(), k.abteilung_name.as_str()),
            ("#112233", "Verwaltung")
        );
        assert_eq!((de.anzahl_personen, de.anzahl_unbesetzt), (1, 0));
        assert_eq!(
            de.wurzel_text, "Jesus Christ",
            "Rückfall auf irgendeine Sprache"
        );
        let en = baue_baum(&daten, "en", "de");
        assert_eq!(en.wurzeln[0].titel, "Head");
        assert_eq!(en.wurzeln[0].aufgaben, ["One"]);
        assert_eq!(en.symbole[0].text, "Cloud access");
        assert_eq!(
            baue_baum(&leere_daten(), "de", "de").wurzel_text,
            WURZEL_TEXT
        );
    }

    #[test]
    fn baum_ordnet_und_zaehlt() {
        let mut daten = leere_daten();
        let mut s = vec![
            stelle("a", None),
            stelle("b", Some("a")),
            stelle("c", Some("b")),
            stelle("d", Some("b")),
        ];
        s[2]["sortierung"] = json!(2);
        s[3]["sortierung"] = json!(1);
        s.push(stelle("w", Some(WURZEL_ID)));
        s.push(stelle("u", Some("gibt_es_nicht")));
        s.push(stelle("selbst", Some("selbst")));
        daten["stellen"] = json!(s);
        let b = baue_baum(&daten, "de", "de");
        let oben: Vec<&str> = b.wurzeln.iter().map(|k| k.id.as_str()).collect();
        assert_eq!(
            oben,
            ["a", "selbst", "u", "w"],
            "Wurzel, Unbekanntes und sich selbst: ganz oben"
        );
        assert_eq!(b.wurzeln[0].anzahl_unterstellte, 3);
        assert_eq!(
            alle_ids(&b.wurzeln[0].kinder),
            ["b", "d", "c"],
            "nach Sortierung"
        );
        assert_eq!(
            (b.anzahl_stellen, b.anzahl_unbesetzt, b.nicht_erreichbar),
            (7, 7, 0)
        );
    }

    #[test]
    fn kreise_und_zu_tiefe_baeume_haengen_nicht() {
        let mut daten = leere_daten();
        daten["stellen"] = json!([
            stelle("x", Some("y")),
            stelle("y", Some("x")),
            stelle("ok", None)
        ]);
        let b = baue_baum(&daten, "de", "de");
        assert_eq!(alle_ids(&b.wurzeln), ["ok"]);
        assert_eq!(b.nicht_erreichbar, 2);

        let mut kette = vec![stelle("k0", None)];
        for i in 1..100 {
            kette.push(stelle(&format!("k{i}"), Some(&format!("k{}", i - 1))));
        }
        daten["stellen"] = json!(kette);
        let b = baue_baum(&daten, "de", "de");
        assert_eq!(alle_ids(&b.wurzeln).len(), MAX_TIEFE);
        assert_eq!(b.nicht_erreichbar, 100 - MAX_TIEFE);
        // Doppelte Zeilen und Zeilen ohne Kennung stören nicht.
        daten["stellen"] = json!([stelle("a", None), stelle("a", None), { "titel_i18n": "{}" }, 5]);
        assert_eq!(baue_baum(&daten, "de", "de").anzahl_stellen, 1);
    }

    #[test]
    fn abteilungen_nach_reihenfolge_und_name() {
        let mut daten = leere_daten();
        daten["abteilungen"] = json!([
            { "$id": "v", "name_i18n": r#"{"de":"Verwaltung"}"#, "reihenfolge": 2 },
            { "$id": "k", "name_i18n": r#"{"de":"Kita"}"#, "reihenfolge": 1 },
            { "$id": "a", "name_i18n": r#"{"de":"Ärzte"}"#, "reihenfolge": 2 }
        ]);
        let namen: Vec<String> = baue_baum(&daten, "de", "de")
            .abteilungen
            .into_iter()
            .map(|a| a.name)
            .collect();
        assert_eq!(namen, ["Kita", "Ärzte", "Verwaltung"]);
    }
}
