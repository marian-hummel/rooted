// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Reine Auswahlregel ohne Netzwerk (deshalb gut testbar): Welche Deployments werden gelöscht?

/// Wie viele Deployments je Site bzw. Function übrig bleiben (Vorgabe des Auftraggebers am
/// 15.12.2026: „immer die letzten 5 deploys behalten, damit der Storage nicht voll läuft“).
pub const BEHALTEN: usize = 5;

/// Zweige, deren neuester fertiger Stand immer erhalten bleibt, auch wenn er älter ist als die
/// [`BEHALTEN`] neuesten. An ihnen hängen die Test-Adressen (`rooted.appwrite.network` → `main`,
/// `rooted-dev.appwrite.network` → `dev`). Würde dieser Stand gelöscht, zeigte die Adresse nur
/// „This page is empty, activate a deployment“ (so geschehen am 15.12.2026).
pub const GESCHUETZTE_ZWEIGE: [&str; 2] = ["main", "dev"];

/// Ein Deployment, soweit die Regel es braucht.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Eintrag {
    pub id: String,
    /// Erstellzeit als Text im Format von Appwrite (ISO 8601, UTC) – sortierbar als Text.
    pub erstellt: String,
    /// `true` bei „ready“, „failed“ oder „canceled“; `false`, solange noch gebaut wird.
    pub abgeschlossen: bool,
    /// `true` nur bei „ready“ (fertig gebaut und auslieferbar).
    pub bereit: bool,
    /// Git-Zweig, aus dem gebaut wurde; leer bei Hand-Uploads.
    pub zweig: String,
}

/// Liefert die IDs, die gelöscht werden dürfen.
///
/// - Die `behalten` neuesten Deployments bleiben (nach Erstellzeit).
/// - Das **aktive** Deployment (`aktiv`) wird nie gelöscht, auch wenn es älter ist – sonst
///   wäre die Website weg.
/// - Je geschütztem Zweig ([`GESCHUETZTE_ZWEIGE`]) bleibt das **neueste fertige** Deployment,
///   damit die an den Zweig gebundene Adresse immer etwas zeigt.
/// - Deployments, die noch gebaut werden, werden nie gelöscht.
pub fn zu_loeschen(eintraege: &[Eintrag], aktiv: &str, behalten: usize) -> Vec<String> {
    let mut sortiert: Vec<&Eintrag> = eintraege.iter().collect();
    // Neueste zuerst; bei gleicher Zeit entscheidet die ID, damit das Ergebnis immer gleich ist.
    sortiert.sort_by(|a, b| b.erstellt.cmp(&a.erstellt).then_with(|| b.id.cmp(&a.id)));

    // Je geschütztem Zweig das neueste fertige Deployment merken (Liste ist schon neueste zuerst).
    let geschuetzt: Vec<&str> = GESCHUETZTE_ZWEIGE
        .iter()
        .filter_map(|zweig| {
            sortiert
                .iter()
                .find(|e| e.bereit && e.zweig == *zweig)
                .map(|e| e.id.as_str())
        })
        .collect();

    sortiert
        .iter()
        .skip(behalten)
        .filter(|e| e.abgeschlossen && e.id != aktiv && !geschuetzt.contains(&e.id.as_str()))
        .map(|e| e.id.clone())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Fertiges Deployment aus einem Arbeitszweig.
    fn e(id: &str, zeit: u32, fertig: bool) -> Eintrag {
        Eintrag {
            id: id.into(),
            erstellt: format!("2026-12-14T10:{zeit:02}:00.000+00:00"),
            abgeschlossen: fertig,
            bereit: fertig,
            zweig: "claude/arbeit".into(),
        }
    }

    fn reihe(n: u32) -> Vec<Eintrag> {
        (0..n).map(|i| e(&format!("d{i}"), i, true)).collect()
    }

    #[test]
    fn bis_fuenf_wird_nichts_geloescht() {
        assert!(zu_loeschen(&reihe(5), "d4", BEHALTEN).is_empty());
    }

    #[test]
    fn aelteste_werden_geloescht() {
        // d0 ist der Älteste, d6 der Neueste → d0 und d1 fliegen raus.
        assert_eq!(zu_loeschen(&reihe(7), "d6", BEHALTEN), vec!["d1", "d0"]);
    }

    #[test]
    fn aktives_deployment_bleibt_auch_wenn_alt() {
        assert_eq!(zu_loeschen(&reihe(7), "d0", BEHALTEN), vec!["d1"]);
    }

    #[test]
    fn laufender_bau_wird_nicht_geloescht() {
        let mut l = reihe(7);
        l[0].abgeschlossen = false;
        l[0].bereit = false;
        assert_eq!(zu_loeschen(&l, "d6", BEHALTEN), vec!["d1"]);
    }

    #[test]
    fn reihenfolge_der_eingabe_ist_egal() {
        let mut l = reihe(7);
        l.reverse();
        assert_eq!(zu_loeschen(&l, "d6", BEHALTEN), vec!["d1", "d0"]);
    }

    #[test]
    fn neuester_dev_stand_bleibt_auch_wenn_alt() {
        // Der Fehler vom 15.12.2026: dev ist nie „aktiv“ und wurde von neueren Arbeitszweigen
        // verdrängt. Ältere dev-Stände dürfen weg, der neueste nicht.
        let mut l = reihe(9);
        l[0].zweig = "dev".into();
        l[1].zweig = "dev".into();
        assert_eq!(zu_loeschen(&l, "d8", BEHALTEN), vec!["d3", "d2", "d0"]);
    }

    #[test]
    fn neuester_main_stand_bleibt_auch_wenn_nicht_aktiv() {
        let mut l = reihe(8);
        l[0].zweig = "main".into();
        assert_eq!(zu_loeschen(&l, "d7", BEHALTEN), vec!["d2", "d1"]);
    }

    #[test]
    fn fehlgeschlagener_dev_bau_schuetzt_nicht() {
        // Der neueste dev-Bau ist fehlgeschlagen → die Adresse zeigt weiter den letzten fertigen.
        let mut l = reihe(8);
        l[0].zweig = "dev".into();
        l[1].zweig = "dev".into();
        l[1].bereit = false; // fehlgeschlagen, aber abgeschlossen
        assert_eq!(zu_loeschen(&l, "d7", BEHALTEN), vec!["d2", "d1"]);
    }

    #[test]
    fn aehnliche_zweignamen_sind_nicht_geschuetzt() {
        let mut l = reihe(7);
        l[0].zweig = "develop".into();
        l[1].zweig = "main-alt".into();
        assert_eq!(zu_loeschen(&l, "d6", BEHALTEN), vec!["d1", "d0"]);
    }
}
