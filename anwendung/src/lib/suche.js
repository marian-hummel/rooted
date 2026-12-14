// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Suche und Filter über den Baum (reine Funktionen, ohne Browser und ohne Datenbank).
// Gesucht wird in Position, Namen, Abteilung, Aufgaben, Symbol-Erklärungen und Markierung –
// ohne Rücksicht auf Groß-/Kleinschreibung und Umlaute („Hausmeister“ findet „hausmeister“,
// „schueler“ findet „Schüler“). Mehrere Wörter müssen alle vorkommen.

/** Vereinfacht Text für den Vergleich: klein, ohne Akzente, ß → ss, ä/ö/ü → a/o/u. */
export function normalisiere(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Zweite Schreibweise für Umlaute: ä → ae, ö → oe, ü → ue („Schüler“ ↔ „schueler“). */
function normalisiereUmlautAlsE(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Alle Knoten des Baums als Karte id → Knoten. */
export function alleKnoten(wurzeln) {
  // Tiefensuche in der Lesereihenfolge des Baums (wichtig für „nächster Treffer“).
  const karte = new Map();
  const stapel = [...wurzeln].reverse();
  while (stapel.length) {
    const k = stapel.pop();
    if (karte.has(k.id)) continue; // Schutz vor Kreisen
    karte.set(k.id, k);
    for (let i = k.kinder.length - 1; i >= 0; i--) stapel.push(k.kinder[i]);
  }
  return karte;
}

/** Karte id → Kennung der Leitung (ohne Wurzel). */
export function elternKarte(wurzeln) {
  const eltern = new Map();
  const stapel = [...wurzeln];
  const gesehen = new Set();
  while (stapel.length) {
    const k = stapel.pop();
    if (gesehen.has(k.id)) continue;
    gesehen.add(k.id);
    for (const kind of k.kinder) {
      eltern.set(kind.id, k.id);
      stapel.push(kind);
    }
  }
  return eltern;
}

function heuhaufen(k) {
  const roh = [
      k.titel,
      k.abteilungName,
      k.markierung?.text,
      ...k.personen.map((p) => `${p.vorname} ${p.nachname}`),
      ...k.aufgaben,
      ...k.symbole.map((y) => y.text),
    ].join(" \n ");
  return [normalisiere(roh), normalisiereUmlautAlsE(roh)];
}

/** Gibt es überhaupt ein Suchkriterium? */
export function hatKriterium(f) {
  return Boolean(
    f && (normalisiere(f.text).trim() !== "" || f.abteilungen?.size || f.markierungen?.size || f.symbole?.size || f.status),
  );
}

/**
 * Liefert die Kennungen aller Treffer – oder null, wenn nichts gesucht wird.
 * f = { text, abteilungen: Set, markierungen: Set, symbole: Set, status: "besetzt"|"unbesetzt"|"" }
 * Innerhalb einer Filtergruppe gilt „oder“, zwischen den Gruppen „und“.
 */
export function suche(knoten, f) {
  if (!hatKriterium(f)) return null;
  const woerter = String(f.text ?? "").split(/\s+/).filter(Boolean).map((w) => [normalisiere(w), normalisiereUmlautAlsE(w)]);
  const treffer = [];
  for (const k of knoten.values()) {
    if (f.abteilungen?.size && !f.abteilungen.has(k.abteilungId)) continue;
    if (f.markierungen?.size && !(k.markierung && f.markierungen.has(k.markierung.id))) continue;
    if (f.symbole?.size && !k.symbole.some((y) => f.symbole.has(y.id))) continue;
    if (f.status === "besetzt" && k.personen.length === 0) continue;
    if (f.status === "unbesetzt" && k.personen.length > 0) continue;
    if (woerter.length) {
      const [h1, h2] = heuhaufen(k);
      if (!woerter.every(([w1, w2]) => h1.includes(w1) || h2.includes(w2))) continue;
    }
    treffer.push(k.id);
  }
  return new Set(treffer);
}

/** Alle Leitungen oberhalb der Treffer – diese müssen aufgeklappt sein, damit man sie sieht. */
export function vorfahren(trefferIds, eltern) {
  const ergebnis = new Set();
  for (const id of trefferIds) {
    let aktuell = eltern.get(id);
    let tiefe = 0;
    while (aktuell && !ergebnis.has(aktuell) && tiefe++ < 100) {
      ergebnis.add(aktuell);
      aktuell = eltern.get(aktuell);
    }
  }
  return ergebnis;
}
