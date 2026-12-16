// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Erscheinungsbild: Farben prüfen, damit Texte lesbar bleiben (Barrierefreiheit).
//!
//! Grundlage sind die Formeln der WCAG 2.x (relative Leuchtdichte, Kontrastverhältnis).
//! Geprüft werden die Farbpaare, die die App wirklich verwendet:
//!
//! | Paar                    | Mindestwert | WCAG-Regel                                   |
//! |-------------------------|-------------|----------------------------------------------|
//! | Text auf Hintergrund    | 4,5 : 1     | 1.4.3 Kontrast (normaler Text, Stufe AA)     |
//! | Akzent auf Hintergrund  | 3 : 1       | 1.4.11 Kontrast von Bedienelementen (AA)     |
//! | Weiße Schrift auf Akzent| 4,5 : 1     | 1.4.3 – Knöpfe der App sind weiß beschriftet |
//!
//! Die Linien des Baums werden bewusst nicht geprüft: Die Zuordnung ist auch ohne sie
//! durch die Anordnung erkennbar, und dezente Linien sind gewollt (Annahme, siehe
//! docs/entstehung.md).
//!
//! Ergebnisse kommen als Codes (`{"code":"kontrast_zu_gering", …}`), damit die
//! Oberfläche sie in jede Sprache übersetzen kann.

use serde::Serialize;

/// Eine Farbe in 8-Bit-Kanälen.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Farbe {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

impl Farbe {
    /// Liest `#rgb` oder `#rrggbb` (Groß-/Kleinschreibung egal). Alles andere – auch
    /// Farbnamen, Transparenz oder Leerzeichen – wird abgelehnt statt still ersetzt.
    pub fn aus_hex(text: &str) -> Option<Farbe> {
        let hex = text.strip_prefix('#')?;
        if !hex.bytes().all(|b| b.is_ascii_hexdigit()) {
            return None;
        }
        let kanal = |s: &str| u8::from_str_radix(s, 16).ok();
        match hex.len() {
            3 => {
                // #abc ist die Kurzform von #aabbcc.
                let doppelt = |i: usize| kanal(&hex[i..i + 1].repeat(2));
                Some(Farbe {
                    r: doppelt(0)?,
                    g: doppelt(1)?,
                    b: doppelt(2)?,
                })
            }
            6 => Some(Farbe {
                r: kanal(&hex[0..2])?,
                g: kanal(&hex[2..4])?,
                b: kanal(&hex[4..6])?,
            }),
            _ => None,
        }
    }

    /// Relative Leuchtdichte nach WCAG (0 = Schwarz, 1 = Weiß).
    pub fn leuchtdichte(self) -> f64 {
        let linear = |k: u8| {
            let c = f64::from(k) / 255.0;
            if c <= 0.04045 {
                c / 12.92
            } else {
                ((c + 0.055) / 1.055).powf(2.4)
            }
        };
        0.2126 * linear(self.r) + 0.7152 * linear(self.g) + 0.0722 * linear(self.b)
    }
}

/// Kontrastverhältnis zweier Farben (1,0 bis 21,0), unabhängig von der Reihenfolge.
pub fn kontrast(a: Farbe, b: Farbe) -> f64 {
    let (la, lb) = (a.leuchtdichte(), b.leuchtdichte());
    let (hell, dunkel) = if la >= lb { (la, lb) } else { (lb, la) };
    (hell + 0.05) / (dunkel + 0.05)
}

/// Die Farben eines Erscheinungsbilds, wie die App sie speichert (Hex-Texte).
#[derive(Debug, Clone, Copy)]
pub struct Farben<'a> {
    pub text: &'a str,
    pub hintergrund: &'a str,
    pub akzent: &'a str,
}

/// Welche Farbe eines Paars gemeint ist.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Rolle {
    Text,
    Hintergrund,
    Akzent,
    /// Die weiße Schrift auf Akzent-Knöpfen (fest in der App, siehe `globals.css`).
    KnopfSchrift,
}

/// Ein Befund der Prüfung. Leere Liste = alles in Ordnung.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "code", content = "wert", rename_all = "snake_case")]
pub enum Befund {
    /// Die Farbangabe ist kein gültiges `#rgb`/`#rrggbb`.
    UngueltigeFarbe(Rolle),
    /// Der Kontrast eines Paars liegt unter dem Mindestwert.
    KontrastZuGering {
        vordergrund: Rolle,
        hintergrund: Rolle,
        /// Auf zwei Nachkommastellen abgerundet (abrunden, damit 4,499 nicht als 4,5 erscheint).
        verhaeltnis: f64,
        mindestens: f64,
    },
}

/// Mindestkontrast für normalen Text (WCAG 1.4.3, Stufe AA).
pub const MIN_TEXT: f64 = 4.5;
/// Mindestkontrast für Bedienelemente und Hervorhebungen (WCAG 1.4.11, Stufe AA).
pub const MIN_AKZENT: f64 = 3.0;

/// Schriftfarbe auf Akzent-Knöpfen in der App.
const WEISS: Farbe = Farbe {
    r: 255,
    g: 255,
    b: 255,
};

/// Prüft ein Erscheinungsbild. Ungültige Farben werden gemeldet; Paare mit einer
/// ungültigen Farbe werden dann nicht zusätzlich bewertet.
pub fn pruefe_farben(farben: &Farben) -> Vec<Befund> {
    let mut befunde = Vec::new();
    let mut lies = |text: &str, rolle: Rolle| {
        let f = Farbe::aus_hex(text);
        if f.is_none() {
            befunde.push(Befund::UngueltigeFarbe(rolle));
        }
        f
    };
    let text = lies(farben.text, Rolle::Text);
    let hintergrund = lies(farben.hintergrund, Rolle::Hintergrund);
    let akzent = lies(farben.akzent, Rolle::Akzent);

    let paare = [
        (text, Rolle::Text, hintergrund, Rolle::Hintergrund, MIN_TEXT),
        (
            akzent,
            Rolle::Akzent,
            hintergrund,
            Rolle::Hintergrund,
            MIN_AKZENT,
        ),
        (
            Some(WEISS),
            Rolle::KnopfSchrift,
            akzent,
            Rolle::Akzent,
            MIN_TEXT,
        ),
    ];
    for (vorne, rolle, hinten, rolle_hinten, mindestens) in paare {
        let (Some(vorne), Some(hinten)) = (vorne, hinten) else {
            continue;
        };
        let verhaeltnis = kontrast(vorne, hinten);
        if verhaeltnis < mindestens {
            befunde.push(Befund::KontrastZuGering {
                vordergrund: rolle,
                hintergrund: rolle_hinten,
                verhaeltnis: (verhaeltnis * 100.0).floor() / 100.0,
                mindestens,
            });
        }
    }
    befunde
}

#[cfg(test)]
mod tests {
    use super::*;

    fn f(hex: &str) -> Farbe {
        Farbe::aus_hex(hex).unwrap()
    }

    #[test]
    fn hex_wird_streng_gelesen() {
        assert_eq!(
            f("#fff"),
            Farbe {
                r: 255,
                g: 255,
                b: 255
            }
        );
        assert_eq!(
            f("#4F46e5"),
            Farbe {
                r: 0x4f,
                g: 0x46,
                b: 0xe5
            }
        );
        for falsch in [
            "",
            "#",
            "fff",
            "#ffff",
            "#fffffff",
            "#ggg",
            "red",
            " #fff",
            "#fff ",
            "#+12345",
            "#ffffff80",
        ] {
            assert_eq!(
                Farbe::aus_hex(falsch),
                None,
                "{falsch:?} muss abgelehnt werden"
            );
        }
    }

    #[test]
    fn referenzwerte_der_wcag() {
        assert!((kontrast(f("#000"), f("#fff")) - 21.0).abs() < 1e-9);
        assert!((kontrast(f("#777"), f("#777")) - 1.0).abs() < 1e-9);
        // Bekannter Grenzfall: #767676 auf Weiß ist knapp über 4,5 : 1, #777777 knapp darunter.
        assert!(kontrast(f("#767676"), f("#fff")) >= 4.5);
        assert!(kontrast(f("#777777"), f("#fff")) < 4.5);
        // Reihenfolge egal.
        assert_eq!(
            kontrast(f("#123456"), f("#fafafa")),
            kontrast(f("#fafafa"), f("#123456"))
        );
    }

    #[test]
    fn vorlagen_der_app_bestehen() {
        // Dieselben Werte wie VORLAGEN in anwendung/src/lib/einstellungen.js.
        for (text, hintergrund, akzent) in [
            ("#000000", "#fafafa", "#4f46e5"),
            ("#14210f", "#f3f7f1", "#2e7d32"),
            ("#0b2233", "#eef5fa", "#0277bd"),
            ("#f3f4f6", "#111827", "#7b55ec"),
        ] {
            let befunde = pruefe_farben(&Farben {
                text,
                hintergrund,
                akzent,
            });
            assert!(
                befunde.is_empty(),
                "{text}/{hintergrund}/{akzent}: {befunde:?}"
            );
        }
    }

    #[test]
    fn zu_geringer_kontrast_wird_gemeldet() {
        let befunde = pruefe_farben(&Farben {
            text: "#aaaaaa",
            hintergrund: "#ffffff",
            akzent: "#eeeeee",
        });
        assert_eq!(befunde.len(), 3); // Text, Akzent und weiße Knopfschrift
        let Befund::KontrastZuGering {
            vordergrund,
            verhaeltnis,
            mindestens,
            ..
        } = &befunde[0]
        else {
            panic!("falscher Befund: {befunde:?}")
        };
        assert_eq!((*vordergrund, *mindestens), (Rolle::Text, MIN_TEXT));
        assert!(*verhaeltnis < MIN_TEXT);
    }

    #[test]
    fn weisse_knopfschrift_auf_hellem_akzent_wird_gemeldet() {
        // Fall aus dem Code-Review: #888888 erfüllt 3 : 1 zum weißen Hintergrund knapp,
        // weiße Schrift darauf hat aber nur etwa 3,5 : 1.
        let befunde = pruefe_farben(&Farben {
            text: "#000000",
            hintergrund: "#ffffff",
            akzent: "#888888",
        });
        assert!(
            befunde.iter().any(|b| matches!(
                b,
                Befund::KontrastZuGering {
                    vordergrund: Rolle::KnopfSchrift,
                    hintergrund: Rolle::Akzent,
                    ..
                }
            )),
            "{befunde:?}"
        );
    }

    #[test]
    fn ungueltige_farbe_ohne_folgefehler() {
        let befunde = pruefe_farben(&Farben {
            text: "schwarz",
            hintergrund: "#fff",
            akzent: "#4f46e5",
        });
        assert_eq!(befunde, vec![Befund::UngueltigeFarbe(Rolle::Text)]);
        let befunde = pruefe_farben(&Farben {
            text: "#000",
            hintergrund: "url(x)",
            akzent: "#000",
        });
        assert_eq!(befunde, vec![Befund::UngueltigeFarbe(Rolle::Hintergrund)]);
    }

    #[test]
    fn befund_als_code() {
        let json = serde_json::to_value(Befund::UngueltigeFarbe(Rolle::Akzent)).unwrap();
        assert_eq!(
            json,
            serde_json::json!({"code": "ungueltige_farbe", "wert": "akzent"})
        );
        let json = serde_json::to_value(pruefe_farben(&Farben {
            text: "#fff",
            hintergrund: "#fff",
            akzent: "#000",
        }))
        .unwrap();
        assert_eq!(json[0]["code"], "kontrast_zu_gering");
        assert_eq!(json[0]["wert"]["verhaeltnis"], 1.0);
    }
}
