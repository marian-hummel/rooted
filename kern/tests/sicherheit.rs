// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Sicherheitstests für den Kern.
//
// Grundidee: Hier wird nicht „ein Beispiel“ geprüft, sondern eine ZUSICHERUNG,
// die für jede mögliche Eingabe gelten muss, z. B. „Kein Nutzer darf im
// synchronisierten Modus die Struktur ändern – egal welche Rolle er hat“.
// Dazu werden alle Kombinationen durchprobiert bzw. tausende Zufallsfälle erzeugt
// (ohne Zusatzbibliothek, mit festem Startwert, damit Fehler nachvollziehbar sind).

use rooted_kern::aenderung::*;
use rooted_kern::baum::*;
use rooted_kern::rechte::*;
use std::time::{Duration, Instant};

// ---------------------------------------------------------------------------
// Kleiner Zufallsgenerator (xorshift) mit festem Startwert – nur für Tests.
// ---------------------------------------------------------------------------
struct Zufall(u64);
impl Zufall {
    fn naechste(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        x
    }
    fn bis(&mut self, grenze: usize) -> usize {
        (self.naechste() % grenze as u64) as usize
    }
}

// ===========================================================================
// 1. Rechte: vollständige Prüfung aller Kombinationen
// ===========================================================================

// Die Listen kommen aus dem Kern; dort sichert ein Test ab, dass sie
// vollständig sind (neue Aktion vergessen → Test schlägt fehl).
const ALLE_RECHTE: [Recht; 9] = Recht::ALLE;
const ALLE_AKTIONEN: [Aktion; 15] = Aktion::ALLE;

const MODI: [Datenquelle; 2] = [Datenquelle::Manuell, Datenquelle::Synchronisiert];

/// Alle Rollen mit jeder möglichen Rechte-Kombination (2^9 = 512).
fn rolle_aus_maske(maske: u32, abteilungen: Option<Vec<String>>) -> Rolle {
    Rolle {
        name: format!("test-{maske}"),
        rechte: ALLE_RECHTE
            .iter()
            .enumerate()
            .filter(|(i, _)| maske & (1 << i) != 0)
            .map(|(_, r)| *r)
            .collect(),
        abteilungen,
    }
}

/// Die Fachregel „gehört zur Struktur“, hier bewusst NOCH EINMAL unabhängig
/// vom Kern aufgeschrieben: Der Test soll die Regel prüfen, nicht abschreiben.
fn ist_struktur(a: Aktion) -> bool {
    use Aktion::*;
    matches!(
        a,
        StelleAnlegen
            | StelleAendern
            | StelleVerschieben
            | StelleLoeschen
            | PersonAnlegen
            | PersonAendern
            | PersonLoeschen
            | AbteilungVerwalten
    )
}

#[test]
fn rechte_zusicherungen_gelten_fuer_alle_kombinationen() {
    let scopes: [Option<Vec<String>>; 3] = [None, Some(vec!["kita".into()]), Some(vec![])];
    let abteilungen: [Option<&str>; 3] = [None, Some("kita"), Some("realschule")];
    let mut geprueft = 0u64;

    for scope in &scopes {
        for maske in 0..(1u32 << ALLE_RECHTE.len()) {
            let rolle = rolle_aus_maske(maske, scope.clone());
            for aktion in ALLE_AKTIONEN {
                for modus in MODI {
                    for abt in abteilungen {
                        geprueft += 1;
                        let erlaubt =
                            pruefe(Akteur::Nutzer(&rolle), aktion, modus, abt).ist_erlaubt();
                        if !erlaubt {
                            continue;
                        }
                        let ctx = format!("{rolle:?} {aktion:?} {modus:?} {abt:?}");
                        // (1) Ohne Lesen und ohne das passende Recht geht nichts.
                        assert!(rolle.hat(Recht::Lesen), "ohne Lesen erlaubt: {ctx}");
                        assert!(
                            rolle.hat(aktion.benoetigtes_recht()),
                            "ohne Recht erlaubt: {ctx}"
                        );
                        // (2) Struktur nie von Hand im synchronisierten Modus.
                        if ist_struktur(aktion) {
                            assert_eq!(
                                modus,
                                Datenquelle::Manuell,
                                "Struktur im Sync-Modus erlaubt: {ctx}"
                            );
                        }
                        // (3) Abteilungsbeschränkung wird nie umgangen.
                        if ist_struktur(aktion) || aktion == Aktion::FotoAendern {
                            if let Some(liste) = &rolle.abteilungen {
                                assert!(
                                    abt.is_some_and(|a| liste.iter().any(|x| x == a)),
                                    "Abteilungsgrenze umgangen: {ctx}"
                                );
                            }
                        }
                    }
                }
            }
        }
    }
    assert!(geprueft > 100_000, "es wurde wirklich alles durchprobiert");
}

#[test]
fn mehr_rechte_nehmen_nie_etwas_weg() {
    // Monotonie: Wer etwas darf, darf es auch mit zusätzlichen Rechten.
    // (Ein Recht, das etwas verbietet, wäre ein Entwurfsfehler.)
    for aktion in ALLE_AKTIONEN {
        for modus in MODI {
            for abt in [None, Some("kita")] {
                let erlaubt: Vec<bool> = (0..(1u32 << ALLE_RECHTE.len()))
                    .map(|m| {
                        let r = rolle_aus_maske(m, None);
                        pruefe(Akteur::Nutzer(&r), aktion, modus, abt).ist_erlaubt()
                    })
                    .collect();
                for maske in 0..erlaubt.len() {
                    if erlaubt[maske] {
                        for bit in 0..ALLE_RECHTE.len() {
                            assert!(
                                erlaubt[maske | (1 << bit)],
                                "{aktion:?}/{modus:?}: Recht {bit} entzieht Erlaubnis"
                            );
                        }
                    }
                }
            }
        }
    }
}

#[test]
fn schnittstelle_ist_streng_begrenzt() {
    for aktion in ALLE_AKTIONEN {
        for modus in MODI {
            for abt in [None, Some("kita")] {
                let erlaubt = pruefe(Akteur::Schnittstelle, aktion, modus, abt).ist_erlaubt();
                let soll = modus == Datenquelle::Synchronisiert
                    && (ist_struktur(aktion) || aktion == Aktion::FotoAendern);
                assert_eq!(erlaubt, soll, "{aktion:?} {modus:?}");
            }
        }
    }
}

#[test]
fn neues_konto_mit_standardrolle_hat_wirklich_nur_leserecht() {
    let neu = Rolle::lesen();
    assert_eq!(neu.rechte, vec![Recht::Lesen]);
    assert_eq!(neu.abteilungen, None);
    for aktion in ALLE_AKTIONEN {
        for modus in MODI {
            let erlaubt = pruefe(Akteur::Nutzer(&neu), aktion, modus, None).ist_erlaubt();
            assert_eq!(erlaubt, aktion == Aktion::Ansehen);
        }
    }
}

#[test]
fn rolle_aus_fremdem_json_kann_keine_rechte_erschleichen() {
    // Unbekannte oder falsch geschriebene Rechte dürfen nicht stillschweigend
    // „irgendwie“ gelten, sondern müssen abgelehnt werden.
    for boese in [
        r#"{"name":"x","rechte":["Lesen"]}"#,     // falsche Schreibweise
        r#"{"name":"x","rechte":["admin"]}"#,     // unbekanntes Recht
        r#"{"name":"x","rechte":["lesen","*"]}"#, // Platzhalter
        r#"{"name":"x","rechte":"lesen"}"#,       // falscher Typ
        r#"{"name":"x","rechte":[null]}"#,        // null
        r#"{"rechte":["lesen"]}"#,                // Name fehlt
    ] {
        assert!(
            serde_json::from_str::<Rolle>(boese).is_err(),
            "hätte abgelehnt werden müssen: {boese}"
        );
    }
}

// ===========================================================================
// 2. Baum: feindliche Kennungen
// ===========================================================================

#[test]
fn feindliche_kennungen_werden_abgelehnt() {
    let boese = [
        "Jesus",
        "JESUS",
        "jEsUs",
        " a",
        "a ",
        "a b",
        "a\nb",
        "a\0b",
        "a\tb",
        "../etc/passwd",
        "a/b",
        "a\"b",
        "a'b",
        "a;DROP TABLE stellen",
        "<script>alert(1)</script>",
        "a%20b",
        "ä",
        "😀",
        "-startet-mit-bindestrich",
        ".punkt",
        "_unterstrich",
        "a\u{202e}b", // Umkehr der Schreibrichtung (Täuschung in Anzeigen)
        "a\u{200b}b", // unsichtbares Zeichen
        "ａ",         // Vollbreiten-Buchstabe (sieht aus wie a)
        "dieses-ist-eine-viel-zu-lange-kennung-weit-ueber-36-zeichen",
        "",
        "   ",
    ];
    for id in boese {
        let baum = vec![Stelle::neu(id, None)];
        assert!(
            pruefe_baum(&baum).is_err(),
            "Kennung {id:?} hätte abgelehnt werden müssen"
        );
        let mut leer: Vec<Stelle> = Vec::new();
        assert!(fuege_ein(&mut leer, Stelle::neu(id, None)).is_err());
        assert!(leer.is_empty());
    }
}

#[test]
fn gueltige_kennungen_werden_akzeptiert() {
    for id in [
        "a",
        "A1",
        "gf",
        "rs_lehrkraft_1",
        "scim-123.abc",
        "0",
        &"x".repeat(36),
        "6571d2a3f0e1b9c8d7a6", // typische Appwrite-Kennung
    ] {
        assert!(ist_gueltige_id(id), "{id:?}");
        assert_eq!(pruefe_baum(&[Stelle::neu(id, None)]), Ok(()), "{id:?}");
    }
    assert!(!ist_gueltige_id(&"x".repeat(37)));
}

#[test]
fn feindliche_leitung_wird_abgelehnt() {
    // Eine Stelle darf nicht auf eine „fast Wurzel“ als Leitung zeigen.
    for leitung in [
        "Jesus", "JESUS", " jesus", "jesus ", "", "*", "null", "../x",
    ] {
        let baum = vec![Stelle::neu("a", Some(leitung))];
        assert!(pruefe_baum(&baum).is_err(), "Leitung {leitung:?}");
        let mut baum = vec![Stelle::neu("a", None)];
        assert!(
            verschiebe(&mut baum, "a", Some(leitung)).is_err(),
            "{leitung:?}"
        );
    }
}

// ===========================================================================
// 3. Baum: Überlastung (DoS) – absichtlich riesige Eingaben
// ===========================================================================

fn innerhalb(grenze: Duration, f: impl FnOnce()) {
    let start = Instant::now();
    f();
    let dauer = start.elapsed();
    assert!(dauer < grenze, "zu langsam: {dauer:?} (Grenze {grenze:?})");
}

#[test]
fn sehr_lange_kette_ist_schnell_geprueft() {
    // 50 000 Stellen, jede leitet die nächste: der schlimmste Fall für naive
    // Prüfungen (quadratischer Aufwand).
    let n = 50_000;
    let mut baum: Vec<Stelle> = Vec::with_capacity(n);
    baum.push(Stelle::neu("s0", None));
    for i in 1..n {
        baum.push(Stelle::neu(&format!("s{i}"), Some(&format!("s{}", i - 1))));
    }
    innerhalb(Duration::from_secs(5), || {
        assert_eq!(pruefe_baum(&baum), Ok(()));
    });
    assert_eq!(tiefe(&baum, &format!("s{}", n - 1)), Some(n));
}

#[test]
fn kreis_am_ende_einer_langen_kette_wird_schnell_erkannt() {
    let n = 50_000;
    let mut baum: Vec<Stelle> = Vec::with_capacity(n);
    // s0 zeigt auf die letzte Stelle → ein einziger großer Kreis.
    baum.push(Stelle::neu("s0", Some(&format!("s{}", n - 1))));
    for i in 1..n {
        baum.push(Stelle::neu(&format!("s{i}"), Some(&format!("s{}", i - 1))));
    }
    innerhalb(Duration::from_secs(5), || {
        assert!(matches!(pruefe_baum(&baum), Err(Fehler::Kreis(_))));
    });
}

#[test]
fn sehr_breiter_baum_ist_schnell_geprueft() {
    let mut baum = vec![Stelle::neu("chef", None)];
    for i in 0..50_000 {
        baum.push(Stelle::neu(&format!("m{i}"), Some("chef")));
    }
    innerhalb(Duration::from_secs(5), || {
        assert_eq!(pruefe_baum(&baum), Ok(()));
        assert_eq!(anzahl_unterstellte(&baum, "chef"), 50_000);
        assert_eq!(kinder(&baum, Some("chef")).len(), 50_000);
    });
}

#[test]
fn tief_verschachteltes_json_bringt_keinen_absturz() {
    // serde_json begrenzt die Verschachtelung; es muss ein Fehler kommen statt
    // eines Stapelüberlaufs.
    let tief = format!("{}{}", "[".repeat(100_000), "]".repeat(100_000));
    assert!(serde_json::from_str::<Vec<Stelle>>(&tief).is_err());
    let tief_objekt = format!("{}1{}", r#"{"id":"#.repeat(10_000), "}".repeat(10_000));
    assert!(serde_json::from_str::<Stelle>(&tief_objekt).is_err());
}

#[test]
fn json_mit_falschen_typen_wird_abgelehnt() {
    for boese in [
        r#"{"id":1}"#,
        r#"{"id":null}"#,
        r#"{"id":"a","sortierung":"zwei"}"#,
        r#"{"id":"a","geleitet_von":5}"#,
        r#"{"id":"a","sortierung":99999999999999}"#, // größer als i32
        r#"[]"#,
        r#""text""#,
    ] {
        assert!(
            serde_json::from_str::<Stelle>(boese).is_err(),
            "hätte abgelehnt werden müssen: {boese}"
        );
    }
}

// ===========================================================================
// 4. Baum: Zufallsprüfung („Property-Test“)
// ===========================================================================

#[test]
fn zufallsoperationen_koennen_den_baum_nie_kaputt_machen() {
    // Viele Startwerte, jeweils tausende zufällige Änderungen – auch absichtlich
    // unsinnige (unbekannte Stellen, Wurzel, Selbstleitung, Kreise).
    for startwert in 1..=20u64 {
        let mut z = Zufall(startwert.wrapping_mul(0x9E37_79B9_7F4A_7C15));
        let mut baum: Vec<Stelle> = Vec::new();
        let mut zaehler = 0usize;

        for _ in 0..1500 {
            let vorher = baum.clone();
            // Zufällige Kennung: meist eine vorhandene, manchmal eine seltsame.
            let waehle = |z: &mut Zufall, baum: &[Stelle]| -> String {
                match z.bis(10) {
                    0 => WURZEL_ID.to_string(),
                    1 => "gibt_es_nicht".to_string(),
                    _ if baum.is_empty() => "gibt_es_nicht".to_string(),
                    _ => baum[z.bis(baum.len())].id.clone(),
                }
            };

            match z.bis(4) {
                0 => {
                    // Einfügen
                    zaehler += 1;
                    let leitung = if z.bis(5) == 0 {
                        None
                    } else {
                        Some(waehle(&mut z, &baum))
                    };
                    let neu_id = if z.bis(20) == 0 {
                        waehle(&mut z, &baum)
                    } else {
                        format!("n{zaehler}")
                    };
                    let ergebnis = fuege_ein(&mut baum, Stelle::neu(&neu_id, leitung.as_deref()));
                    if ergebnis.is_err() {
                        assert_eq!(baum, vorher, "Fehler darf nichts verändern");
                    }
                }
                1 | 2 => {
                    // Verschieben
                    let id = waehle(&mut z, &baum);
                    let leitung = if z.bis(5) == 0 {
                        None
                    } else {
                        Some(waehle(&mut z, &baum))
                    };
                    match verschiebe(&mut baum, &id, leitung.as_deref()) {
                        Ok(()) => {
                            let gewollt = leitung.filter(|l| l != WURZEL_ID);
                            let ist = baum.iter().find(|s| s.id == id).unwrap();
                            assert_eq!(ist.geleitet_von, gewollt);
                        }
                        Err(_) => assert_eq!(baum, vorher, "Fehler darf nichts verändern"),
                    }
                }
                _ => {
                    // Entfernen
                    let id = waehle(&mut z, &baum);
                    let anzahl = baum.len();
                    match entferne_stelle(&mut baum, &id) {
                        Ok(()) => assert_eq!(baum.len(), anzahl - 1),
                        Err(_) => assert_eq!(baum, vorher),
                    }
                }
            }

            // Der Baum muss nach JEDER Operation gültig sein.
            assert_eq!(pruefe_baum(&baum), Ok(()), "Startwert {startwert}");
            // Die Wurzel taucht nie als Stelle auf.
            assert!(baum.iter().all(|s| !s.id.eq_ignore_ascii_case(WURZEL_ID)));
        }
    }
}

#[test]
fn verschieben_erzeugt_nie_einen_kreis_in_zufallsbaeumen() {
    for startwert in 100..=130u64 {
        let mut z = Zufall(startwert.wrapping_mul(0xD1B5_4A32_D192_ED03));
        // Zufälliger gültiger Baum: Jede Stelle hängt an einer früheren oder an Jesus.
        let n = 40;
        let mut baum: Vec<Stelle> = Vec::new();
        for i in 0..n {
            let leitung = if i == 0 || z.bis(6) == 0 {
                None
            } else {
                Some(format!("s{}", z.bis(i)))
            };
            baum.push(Stelle::neu(&format!("s{i}"), leitung.as_deref()));
        }
        assert_eq!(pruefe_baum(&baum), Ok(()));

        for _ in 0..500 {
            let id = format!("s{}", z.bis(n));
            let leitung = format!("s{}", z.bis(n));
            let sagt_kreis = wuerde_kreis_erzeugen(&baum, &id, Some(&leitung));
            let mut kopie = baum.clone();
            let ergebnis = verschiebe(&mut kopie, &id, Some(&leitung));
            // Die Vorab-Frage und die echte Operation müssen übereinstimmen …
            assert_eq!(sagt_kreis, ergebnis.is_err());
            // … und das Ergebnis ist immer ein gültiger Baum.
            assert_eq!(pruefe_baum(&kopie), Ok(()));
            if ergebnis.is_ok() {
                baum = kopie;
            }
        }
    }
}

// ===========================================================================
// 5. Appwrite-Team-Rollen und der zentrale Änderungsweg
// ===========================================================================

#[test]
fn falsch_geschriebene_team_rollen_geben_keine_rechte() {
    // Nur exakt „owner“ bzw. exakte Rechtenamen zählen. Alles andere ergibt
    // höchstens das Leserecht, das jedes Mitglied ohnehin hat.
    for boese in [
        "Owner",
        "OWNER",
        " owner",
        "owner ",
        "admin",
        "*",
        "",
        "lesen*",
        "Fotos_Bearbeiten",
        "fotos-bearbeiten",
        "struktur_bearbeiten ",
    ] {
        let r = Rolle::aus_team_rollen(&[boese]);
        assert_eq!(r.rechte, vec![Recht::Lesen], "{boese:?}");
    }
}

#[test]
fn abteilungsrolle_schraenkt_nur_ein_und_gibt_nie_mehr() {
    // Eine Abteilungsrolle allein gibt kein Schreibrecht – und zusammen mit
    // owner schränkt sie den Admin auf die Abteilung ein.
    let nur_abt = Rolle::aus_team_rollen(&["abt_kita"]);
    assert_eq!(nur_abt.rechte, vec![Recht::Lesen]);
    let admin_kita = Rolle::aus_team_rollen(&["owner", "abt_kita"]);
    assert!(!pruefe(
        Akteur::Nutzer(&admin_kita),
        Aktion::StelleLoeschen,
        Datenquelle::Manuell,
        Some("realschule")
    )
    .ist_erlaubt());
}

#[test]
fn zufaellige_aenderungen_halten_rechte_und_baum_ein() {
    // Tausende zufällige Änderungen von zufälligen Rollen in beiden Modi:
    // Wird eine übernommen, MUSS die Rechteprüfung sie erlauben; danach ist
    // der Baum immer gültig. Wird sie abgelehnt, bleibt der Baum gleich.
    let abteilungen = [None, Some("kita"), Some("realschule")];
    for startwert in 1..=10u64 {
        let mut z = Zufall(startwert.wrapping_mul(0x2545_F491_4F6C_DD1D));
        let mut baum: Vec<Stelle> = vec![Stelle::neu("gf", None)];
        let mut zaehler = 0usize;
        for _ in 0..2000 {
            let maske = z.bis(1 << ALLE_RECHTE.len()) as u32;
            let scope = match z.bis(3) {
                0 => None,
                1 => Some(vec!["kita".to_string()]),
                _ => Some(vec!["realschule".to_string()]),
            };
            let rolle = rolle_aus_maske(maske, scope);
            let modus = MODI[z.bis(2)];
            let akteur = if z.bis(10) == 0 {
                Akteur::Schnittstelle
            } else {
                Akteur::Nutzer(&rolle)
            };
            let k = Kontext { akteur, modus };
            let irgendeine = |z: &mut Zufall, baum: &[Stelle]| -> String {
                if z.bis(8) == 0 {
                    "gibt_es_nicht".into()
                } else {
                    baum[z.bis(baum.len())].id.clone()
                }
            };
            let abt = abteilungen[z.bis(3)].map(str::to_string);
            let aenderung = match z.bis(5) {
                0 => {
                    zaehler += 1;
                    let mut s =
                        Stelle::neu(&format!("n{zaehler}"), Some(&irgendeine(&mut z, &baum)));
                    s.abteilung = abt;
                    Aenderung::StelleAnlegen { stelle: s }
                }
                1 => Aenderung::StelleVerschieben {
                    id: irgendeine(&mut z, &baum),
                    neue_leitung: Some(irgendeine(&mut z, &baum)),
                },
                2 => Aenderung::StelleZuordnen {
                    id: irgendeine(&mut z, &baum),
                    abteilung: abt,
                },
                3 => Aenderung::StelleInhalt {
                    id: irgendeine(&mut z, &baum),
                    titel: None,
                    aufgaben: None,
                    symbole: Some(vec!["kreuz".into()]),
                    markierung: None,
                },
                _ => Aenderung::StelleEntfernen {
                    id: irgendeine(&mut z, &baum),
                },
            };
            let vorher = baum.clone();
            match wende_an(&mut baum, &aenderung, k) {
                Ok(()) => {
                    // Übernommen → die Rechteprüfung muss es erlaubt haben.
                    let abt_vorher = |id: &str| {
                        vorher
                            .iter()
                            .find(|s| s.id == id)
                            .and_then(|s| s.abteilung.clone())
                    };
                    let geprueft = match &aenderung {
                        Aenderung::StelleAnlegen { stelle } => vec![stelle.abteilung.clone()],
                        Aenderung::StelleVerschieben { id, .. }
                        | Aenderung::StelleEntfernen { id }
                        | Aenderung::StelleInhalt { id, .. } => vec![abt_vorher(id)],
                        Aenderung::StelleZuordnen { id, abteilung } => {
                            vec![abt_vorher(id), abteilung.clone()]
                        }
                    };
                    for a in geprueft {
                        assert!(
                            pruefe(akteur, aenderung.aktion(), modus, a.as_deref()).ist_erlaubt(),
                            "ohne Recht übernommen: {aenderung:?}"
                        );
                    }
                }
                Err(_) => assert_eq!(baum, vorher, "Ablehnung darf nichts verändern"),
            }
            assert_eq!(pruefe_baum(&baum), Ok(()));
            if baum.is_empty() {
                baum.push(Stelle::neu("gf", None));
            }
        }
    }
}
