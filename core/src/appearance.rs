// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Appearance: check colors so that texts stay readable (accessibility).
//!
//! The basis are the formulas of WCAG 2.x (relative luminance, contrast ratio).
//! We check the color pairs the app really uses:
//!
//! | Pair                     | Minimum | WCAG rule                                   |
//! |--------------------------|---------|---------------------------------------------|
//! | Text on background       | 4.5 : 1 | 1.4.3 Contrast (normal text, level AA)      |
//! | Accent on background     | 3 : 1   | 1.4.11 Non-text contrast (AA)               |
//! | White text on accent     | 4.5 : 1 | 1.4.3 – the app's buttons have white text   |
//!
//! The lines of the tree are not checked on purpose: you can see who belongs where
//! from the layout even without them, and subtle lines are wanted (assumption, see
//! docs/entstehung.md).
//!
//! Results come as codes (`{"code":"contrast_too_low", …}`) so that the app
//! can translate them into any language.

use serde::Serialize;

/// A color with 8-bit channels.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Color {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

impl Color {
    /// Reads `#rgb` or `#rrggbb` (upper or lower case). Everything else – also
    /// color names, transparency or spaces – is rejected instead of silently replaced.
    pub fn from_hex(text: &str) -> Option<Color> {
        let hex = text.strip_prefix('#')?;
        if !hex.bytes().all(|b| b.is_ascii_hexdigit()) {
            return None;
        }
        let channel = |s: &str| u8::from_str_radix(s, 16).ok();
        match hex.len() {
            3 => {
                // #abc is the short form of #aabbcc.
                let doubled = |i: usize| channel(&hex[i..i + 1].repeat(2));
                Some(Color {
                    r: doubled(0)?,
                    g: doubled(1)?,
                    b: doubled(2)?,
                })
            }
            6 => Some(Color {
                r: channel(&hex[0..2])?,
                g: channel(&hex[2..4])?,
                b: channel(&hex[4..6])?,
            }),
            _ => None,
        }
    }

    /// Relative luminance as defined by WCAG (0 = black, 1 = white).
    pub fn luminance(self) -> f64 {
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

/// Contrast ratio of two colors (1.0 to 21.0), no matter in which order.
pub fn contrast(a: Color, b: Color) -> f64 {
    let (la, lb) = (a.luminance(), b.luminance());
    let (light, dark) = if la >= lb { (la, lb) } else { (lb, la) };
    (light + 0.05) / (dark + 0.05)
}

/// The colors of an appearance, as the app stores them (hex texts).
#[derive(Debug, Clone, Copy)]
pub struct Colors<'a> {
    pub text: &'a str,
    pub background: &'a str,
    pub accent: &'a str,
}

/// Which color of a pair is meant.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ColorRole {
    Text,
    Background,
    Accent,
    /// The white text on accent buttons (fixed in the app, see `globals.css`).
    ButtonText,
}

/// One finding of the check. Empty list = everything is fine.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "code", content = "value", rename_all = "snake_case")]
pub enum Finding {
    /// The color is not a valid `#rgb`/`#rrggbb`.
    InvalidColor(ColorRole),
    /// The contrast of a pair is below the minimum.
    ContrastTooLow {
        foreground: ColorRole,
        background: ColorRole,
        /// Rounded down to two decimal places (down, so that 4.499 does not show as 4.5).
        ratio: f64,
        minimum: f64,
    },
}

/// Minimum contrast for normal text (WCAG 1.4.3, level AA).
pub const MIN_TEXT: f64 = 4.5;
/// Minimum contrast for controls and highlights (WCAG 1.4.11, level AA).
pub const MIN_ACCENT: f64 = 3.0;

/// Text color on accent buttons in the app.
const WHITE: Color = Color {
    r: 255,
    g: 255,
    b: 255,
};

/// Checks an appearance. Invalid colors are reported; pairs with an invalid
/// color are then not rated as well.
pub fn check_colors(colors: &Colors) -> Vec<Finding> {
    let mut findings = Vec::new();
    let mut read = |text: &str, role: ColorRole| {
        let c = Color::from_hex(text);
        if c.is_none() {
            findings.push(Finding::InvalidColor(role));
        }
        c
    };
    let text = read(colors.text, ColorRole::Text);
    let background = read(colors.background, ColorRole::Background);
    let accent = read(colors.accent, ColorRole::Accent);

    let pairs = [
        (
            text,
            ColorRole::Text,
            background,
            ColorRole::Background,
            MIN_TEXT,
        ),
        (
            accent,
            ColorRole::Accent,
            background,
            ColorRole::Background,
            MIN_ACCENT,
        ),
        (
            Some(WHITE),
            ColorRole::ButtonText,
            accent,
            ColorRole::Accent,
            MIN_TEXT,
        ),
    ];
    for (front, front_role, back, back_role, minimum) in pairs {
        let (Some(front), Some(back)) = (front, back) else {
            continue;
        };
        let ratio = contrast(front, back);
        if ratio < minimum {
            findings.push(Finding::ContrastTooLow {
                foreground: front_role,
                background: back_role,
                ratio: (ratio * 100.0).floor() / 100.0,
                minimum,
            });
        }
    }
    findings
}

#[cfg(test)]
mod tests {
    use super::*;

    fn c(hex: &str) -> Color {
        Color::from_hex(hex).unwrap()
    }

    #[test]
    fn hex_is_read_strictly() {
        assert_eq!(
            c("#fff"),
            Color {
                r: 255,
                g: 255,
                b: 255
            }
        );
        assert_eq!(
            c("#4F46e5"),
            Color {
                r: 0x4f,
                g: 0x46,
                b: 0xe5
            }
        );
        for wrong in [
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
            assert_eq!(Color::from_hex(wrong), None, "{wrong:?} must be rejected");
        }
    }

    #[test]
    fn wcag_reference_values() {
        assert!((contrast(c("#000"), c("#fff")) - 21.0).abs() < 1e-9);
        assert!((contrast(c("#777"), c("#777")) - 1.0).abs() < 1e-9);
        // Known edge case: #767676 on white is just above 4.5 : 1, #777777 just below.
        assert!(contrast(c("#767676"), c("#fff")) >= 4.5);
        assert!(contrast(c("#777777"), c("#fff")) < 4.5);
        // Order does not matter.
        assert_eq!(
            contrast(c("#123456"), c("#fafafa")),
            contrast(c("#fafafa"), c("#123456"))
        );
    }

    #[test]
    fn app_presets_pass() {
        // The same values as the color presets in the app settings (app/src/lib/).
        for (text, background, accent) in [
            ("#000000", "#fafafa", "#4f46e5"),
            ("#14210f", "#f3f7f1", "#2e7d32"),
            ("#0b2233", "#eef5fa", "#0277bd"),
            ("#f3f4f6", "#111827", "#7b55ec"),
        ] {
            let findings = check_colors(&Colors {
                text,
                background,
                accent,
            });
            assert!(
                findings.is_empty(),
                "{text}/{background}/{accent}: {findings:?}"
            );
        }
    }

    #[test]
    fn too_low_contrast_is_reported() {
        let findings = check_colors(&Colors {
            text: "#aaaaaa",
            background: "#ffffff",
            accent: "#eeeeee",
        });
        assert_eq!(findings.len(), 3); // text, accent and white button text
        let Finding::ContrastTooLow {
            foreground,
            ratio,
            minimum,
            ..
        } = &findings[0]
        else {
            panic!("wrong finding: {findings:?}")
        };
        assert_eq!((*foreground, *minimum), (ColorRole::Text, MIN_TEXT));
        assert!(*ratio < MIN_TEXT);
    }

    #[test]
    fn white_button_text_on_light_accent_is_reported() {
        // Case from the code review: #888888 just meets 3 : 1 against the white
        // background, but white text on it has only about 3.5 : 1.
        let findings = check_colors(&Colors {
            text: "#000000",
            background: "#ffffff",
            accent: "#888888",
        });
        assert!(
            findings.iter().any(|f| matches!(
                f,
                Finding::ContrastTooLow {
                    foreground: ColorRole::ButtonText,
                    background: ColorRole::Accent,
                    ..
                }
            )),
            "{findings:?}"
        );
    }

    #[test]
    fn invalid_color_without_follow_up_errors() {
        let findings = check_colors(&Colors {
            text: "black",
            background: "#fff",
            accent: "#4f46e5",
        });
        assert_eq!(findings, vec![Finding::InvalidColor(ColorRole::Text)]);
        let findings = check_colors(&Colors {
            text: "#000",
            background: "url(x)",
            accent: "#000",
        });
        assert_eq!(findings, vec![Finding::InvalidColor(ColorRole::Background)]);
    }

    #[test]
    fn finding_as_code() {
        let json = serde_json::to_value(Finding::InvalidColor(ColorRole::Accent)).unwrap();
        assert_eq!(
            json,
            serde_json::json!({"code": "invalid_color", "value": "accent"})
        );
        let json = serde_json::to_value(check_colors(&Colors {
            text: "#fff",
            background: "#fff",
            accent: "#000",
        }))
        .unwrap();
        assert_eq!(json[0]["code"], "contrast_too_low");
        assert_eq!(json[0]["value"]["ratio"], 1.0);
    }
}
