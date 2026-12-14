// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Zufallstests für öffentliche Freigabe-Links: Über viele zufällige Einrichtungen und
// Link-Einstellungen hinweg darf NIE etwas im Ergebnis stehen, das nicht freigegeben ist.
// Jeder Wert trägt eine eindeutige Markierung, damit man im JSON danach suchen kann.

use rooted_kern::freigabe::*;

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
    fn ja(&mut self) -> bool {
        self.bis(2) == 0
    }
}

const ABTEILUNGEN: [&str; 3] = ["abtA", "abtB", "abtC"];

fn zufallsdaten(z: &mut Zufall) -> Daten {
    let n = 1 + z.bis(25);
    let stellen = (0..n)
        .map(|i| StelleDaten {
            id: format!("st{i}"),
            // Leitung zufällig, auch fehlerhaft (Kreise, unbekannte Kennungen).
            geleitet_von: match z.bis(4) {
                0 => None,
                1 => Some(format!("unbekannt{i}")),
                _ => Some(format!("st{}", z.bis(n))),
            },
            abteilung_id: if z.bis(4) == 0 {
                None
            } else {
                Some(ABTEILUNGEN[z.bis(3)].to_string())
            },
            titel_i18n: format!(r#"{{"de":"TITELDE{i}X","en":"TITELEN{i}X"}}"#),
            sortierung: z.bis(5) as i64,
        })
        .collect();
    let m = z.bis(20);
    let personen = (0..m)
        .map(|i| PersonDaten {
            id: format!("pe{i}"),
            vorname: format!("VOR{i}X"),
            nachname: format!("NACH{i}X"),
            foto_datei: z.ja().then(|| format!("FOTO{i}X")),
            aktiv: z.bis(5) != 0,
            oeffentlich_erlaubt: z.ja(),
        })
        .collect();
    let besetzungen = (0..z.bis(30))
        .filter(|_| m > 0)
        .map(|_| BesetzungDaten {
            stelle_id: format!("st{}", z.bis(n)),
            person_id: format!("pe{}", z.bis(m)),
        })
        .collect();
    let abteilungen = ABTEILUNGEN
        .iter()
        .map(|a| AbteilungDaten {
            id: a.to_string(),
            name_i18n: format!(r#"{{"de":"NAME{a}X"}}"#),
            farbe: None,
        })
        .collect();
    Daten {
        stellen,
        personen,
        besetzungen,
        abteilungen,
    }
}

fn zufallsfreigabe(z: &mut Zufall) -> Freigabe {
    Freigabe {
        abteilungen: z.ja().then(|| {
            ABTEILUNGEN
                .iter()
                .filter(|_| z.ja())
                .map(|a| a.to_string())
                .collect()
        }),
        felder: Felder {
            namen: [Namen::Voll, Namen::NurVorname, Namen::Aus][z.bis(3)],
            positionen: z.ja(),
            bilder: z.ja(),
            abteilungsnamen: z.ja(),
            unbesetzte_stellen: z.ja(),
        },
        sprachen: z.ja().then(|| vec!["de".to_string()]),
        ablauf_unix: None,
        widerrufen: false,
    }
}

#[test]
fn ausgeblendete_daten_verlassen_nie_den_server() {
    for startwert in 1..=3000u64 {
        let mut z = Zufall(startwert.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1);
        let daten = zufallsdaten(&mut z);
        let f = zufallsfreigabe(&mut z);
        let ansicht = oeffentliche_ansicht(&f, &daten, 0).expect("Link ist gültig");
        let json = serde_json::to_string(&ansicht).unwrap();
        let fall = format!("Startwert {startwert}, Freigabe {f:?}");

        for (i, p) in daten.personen.iter().enumerate() {
            let sichtbar = p.aktiv && p.oeffentlich_erlaubt;
            let (vor, nach, foto) = (format!("VOR{i}X"), format!("NACH{i}X"), format!("FOTO{i}X"));
            let vor_ok = sichtbar && f.felder.namen != Namen::Aus;
            let nach_ok = sichtbar && f.felder.namen == Namen::Voll;
            let foto_ok = sichtbar && f.felder.bilder;
            assert!(
                vor_ok || !json.contains(&vor),
                "Vorname {vor} durchgerutscht – {fall}"
            );
            assert!(
                nach_ok || !json.contains(&nach),
                "Nachname {nach} durchgerutscht – {fall}"
            );
            assert!(
                foto_ok || !json.contains(&foto),
                "Foto {foto} durchgerutscht – {fall}"
            );
            // Personen-Kennungen werden nie ausgeliefert.
            assert!(!json.contains(&format!("\"pe{i}\"")), "{fall}");
        }
        if !f.felder.positionen {
            assert!(
                !json.contains("TITEL"),
                "Positionen durchgerutscht – {fall}"
            );
        }
        if f.sprachen.is_some() {
            assert!(
                !json.contains("TITELEN"),
                "nicht freigegebene Sprache – {fall}"
            );
        }
        if !f.felder.abteilungsnamen {
            assert!(
                !json.contains("NAMEabt"),
                "Abteilungsnamen durchgerutscht – {fall}"
            );
        }

        let ids: Vec<&str> = ansicht.stellen.iter().map(|s| s.id.as_str()).collect();
        for s in &ansicht.stellen {
            // Nur freigegebene Abteilungen.
            if let Some(auswahl) = &f.abteilungen {
                assert!(
                    s.abteilung_id.as_ref().is_some_and(|a| auswahl.contains(a)),
                    "{fall}"
                );
            }
            // Leitung zeigt immer auf eine ausgelieferte Stelle (keine Hinweise auf Verborgenes).
            if let Some(l) = &s.geleitet_von {
                assert_ne!(l, &s.id, "Stelle leitet sich selbst – {fall}");
                assert!(
                    ids.contains(&l.as_str()),
                    "Leitung {l} zeigt auf Verborgenes – {fall}"
                );
            }
            if !f.felder.unbesetzte_stellen {
                assert!(
                    !s.personen.is_empty(),
                    "unbesetzte Stelle {} – {fall}",
                    s.id
                );
            }
        }
    }
}
