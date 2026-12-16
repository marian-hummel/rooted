// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Zufallstests für den Offline-Abgleich: Egal in welcher Reihenfolge die Geräte ihren
// Ausgang schicken, es entsteht immer derselbe Baum mit denselben Ergebnissen – und der
// Baum bleibt immer gültig (Wurzel, keine Kreise).

use rooted_kern::abgleich::*;
use rooted_kern::aenderung::{Aenderung, Kontext};
use rooted_kern::baum::{pruefe_baum, Stelle};
use rooted_kern::rechte::{Akteur, Datenquelle, Rolle};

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

fn basis() -> Vec<Stelle> {
    let mut s = vec![Stelle::neu("s0", None)];
    for i in 1..8 {
        s.push(Stelle::neu(
            &format!("s{i}"),
            Some(&format!("s{}", (i - 1) / 2)),
        ));
    }
    s
}

fn zufallsaenderung(z: &mut Zufall, neu: usize) -> Aenderung {
    let id = |z: &mut Zufall| format!("s{}", z.bis(10));
    match z.bis(5) {
        0 => Aenderung::StelleAnlegen {
            stelle: Stelle::neu(&format!("n{neu}"), Some(&id(z))),
        },
        1 | 2 => Aenderung::StelleVerschieben {
            id: id(z),
            neue_leitung: (z.bis(4) != 0).then(|| id(z)),
        },
        3 => Aenderung::StelleZuordnen {
            id: id(z),
            abteilung: Some(["kita", "gs"][z.bis(2)].into()),
        },
        _ => Aenderung::StelleEntfernen { id: id(z) },
    }
}

#[test]
fn reihenfolge_der_geraete_ist_egal() {
    let rolle = Rolle::admin();
    let kontext = Kontext {
        akteur: Akteur::Nutzer(&rolle),
        modus: Datenquelle::Manuell,
    };
    for startwert in 1..=1500u64 {
        let mut z = Zufall(startwert.wrapping_mul(0x2545_F491_4F6C_DD1D) | 1);
        // Drei Geräte mit eigenen, leicht verschobenen Uhren.
        let mut uhren: Vec<Uhr> = ["handy", "tablet", "laptop"]
            .iter()
            .map(|g| Uhr::neu(g))
            .collect();
        let mut vorgaenge = Vec::new();
        for n in 0..z.bis(15) {
            let g = z.bis(3);
            let wand = 1_000 + (n as u64) * 10 + z.bis(30) as u64;
            let zeit = uhren[g].jetzt(wand);
            vorgaenge.push(Vorgang {
                eintrag: Eintrag {
                    zeit,
                    aenderung: zufallsaenderung(&mut z, n),
                },
                kontext,
            });
        }
        // Manchmal wird etwas doppelt gesendet (Verbindung brach ab).
        if !vorgaenge.is_empty() && z.bis(3) == 0 {
            let doppelt = vorgaenge[z.bis(vorgaenge.len())].clone();
            vorgaenge.push(doppelt);
        }
        let erwartet = fuehre_zusammen(&basis(), &vorgaenge, 2_000);
        assert!(
            pruefe_baum(&erwartet.stellen).is_ok(),
            "Startwert {startwert}: Baum ungültig"
        );

        // Dieselben Einträge in zufälliger Reihenfolge.
        for _ in 0..3 {
            let mut gemischt = vorgaenge.clone();
            for i in (1..gemischt.len()).rev() {
                gemischt.swap(i, z.bis(i + 1));
            }
            let ergebnis = fuehre_zusammen(&basis(), &gemischt, 2_000);
            assert_eq!(
                ergebnis, erwartet,
                "Startwert {startwert}: Reihenfolge verändert das Ergebnis"
            );
        }
    }
}
