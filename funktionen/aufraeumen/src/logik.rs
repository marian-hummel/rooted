// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
//! Reine Auswahlregel ohne Netzwerk (deshalb gut testbar): Welche Deployments werden gelöscht?

/// Wie viele Deployments je Site bzw. Function übrig bleiben (Vorgabe des Auftraggebers am
/// 15.12.2026: „die letzten 3–4“; gewählt 3, weil der Speicher des Tarifs knapp ist).
pub const BEHALTEN: usize = 3;

/// Ein Deployment, soweit die Regel es braucht.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Eintrag {
    pub id: String,
    /// Erstellzeit als Text im Format von Appwrite (ISO 8601, UTC) – sortierbar als Text.
    pub erstellt: String,
    /// `true` bei „ready“, „failed“ oder „canceled“; `false`, solange noch gebaut wird.
    pub abgeschlossen: bool,
}

/// Liefert die IDs, die gelöscht werden dürfen.
///
/// - Die `behalten` neuesten Deployments bleiben (nach Erstellzeit).
/// - Das **aktive** Deployment (`aktiv`) wird nie gelöscht, auch wenn es älter ist – sonst
///   wäre die Website weg.
/// - Deployments, die noch gebaut werden, werden nie gelöscht.
pub fn zu_loeschen(eintraege: &[Eintrag], aktiv: &str, behalten: usize) -> Vec<String> {
    let mut sortiert: Vec<&Eintrag> = eintraege.iter().collect();
    // Neueste zuerst; bei gleicher Zeit entscheidet die ID, damit das Ergebnis immer gleich ist.
    sortiert.sort_by(|a, b| b.erstellt.cmp(&a.erstellt).then_with(|| b.id.cmp(&a.id)));
    sortiert
        .into_iter()
        .skip(behalten)
        .filter(|e| e.abgeschlossen && e.id != aktiv)
        .map(|e| e.id.clone())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn e(id: &str, zeit: u32, fertig: bool) -> Eintrag {
        Eintrag {
            id: id.into(),
            erstellt: format!("2026-12-14T10:{zeit:02}:00.000+00:00"),
            abgeschlossen: fertig,
        }
    }

    #[test]
    fn bis_drei_wird_nichts_geloescht() {
        let l: Vec<_> = (0..3).map(|i| e(&format!("d{i}"), i, true)).collect();
        assert!(zu_loeschen(&l, "d2", BEHALTEN).is_empty());
    }

    #[test]
    fn aelteste_werden_geloescht() {
        // d0 ist der Älteste, d4 der Neueste → d0 und d1 fliegen raus.
        let l: Vec<_> = (0..5).map(|i| e(&format!("d{i}"), i, true)).collect();
        assert_eq!(zu_loeschen(&l, "d4", BEHALTEN), vec!["d1", "d0"]);
    }

    #[test]
    fn aktives_deployment_bleibt_auch_wenn_alt() {
        let l: Vec<_> = (0..5).map(|i| e(&format!("d{i}"), i, true)).collect();
        assert_eq!(zu_loeschen(&l, "d0", BEHALTEN), vec!["d1"]);
    }

    #[test]
    fn laufender_bau_wird_nicht_geloescht() {
        let mut l: Vec<_> = (0..5).map(|i| e(&format!("d{i}"), i, true)).collect();
        l[0].abgeschlossen = false;
        assert_eq!(zu_loeschen(&l, "d4", BEHALTEN), vec!["d1"]);
    }

    #[test]
    fn reihenfolge_der_eingabe_ist_egal() {
        let mut l: Vec<_> = (0..5).map(|i| e(&format!("d{i}"), i, true)).collect();
        l.reverse();
        assert_eq!(zu_loeschen(&l, "d4", BEHALTEN), vec!["d1", "d0"]);
    }
}
