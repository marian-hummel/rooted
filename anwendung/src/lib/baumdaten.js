// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Reine Aufbereitung der Daten für die Anzeige (ohne Server, ohne Appwrite) –
// dadurch einfach testbar. Die verbindlichen Regeln (Kreisschutz, Rechte …)
// liegen im Rust-Kern (kern/); hier wird nur defensiv dargestellt: Selbst wenn
// die Daten fehlerhaft wären, hängt die Anzeige nicht und stürzt nicht ab.

import { leseSchluessel, symbolPfad } from "./symbole.js";

const WURZEL_ID = "jesus";
const MAX_TIEFE = 60; // Schutz gegen absurd tiefe Bäume

/** Liest einen mehrsprachigen Text (JSON-Text wie {"de":"…","en":"…"}). */
export function leseI18n(wert) {
  if (wert && typeof wert === "object") return wert;
  if (typeof wert !== "string" || wert.trim() === "") return {};
  try {
    const t = JSON.parse(wert);
    return t && typeof t === "object" && !Array.isArray(t) ? t : { de: String(wert) };
  } catch {
    return { de: wert }; // kein JSON: als reiner Text der Standardsprache behandeln
  }
}

/** Wählt die passende Sprache; fehlt sie, gilt die Standardsprache, dann irgendeine. */
export function waehleText(wert, sprache, standardsprache) {
  const t = leseI18n(wert);
  const nichtLeer = (s) => typeof s === "string" && s.trim() !== "";
  if (nichtLeer(t[sprache])) return t[sprache];
  if (nichtLeer(t[standardsprache])) return t[standardsprache];
  const erste = Object.values(t).find(nichtLeer);
  return erste ?? "";
}

/**
 * Bestimmt die Sprache der Anzeige aus Wunsch (z. B. ?sprache=en), dem
 * Accept-Language-Kopf des Browsers und den aktiven Sprachen der Einrichtung.
 */
export function bestimmeSprache(wunsch, acceptLanguage, aktive, standard, gemerkt) {
  const erlaubt = new Set(aktive);
  const kandidaten = [];
  if (typeof wunsch === "string") kandidaten.push(wunsch.toLowerCase());
  if (typeof gemerkt === "string") kandidaten.push(gemerkt.toLowerCase()); // Cookie der letzten Wahl
  if (typeof acceptLanguage === "string") {
    for (const teil of acceptLanguage.split(",")) {
      const code = teil.split(";")[0].trim().toLowerCase();
      if (code) kandidaten.push(code, code.split("-")[0]);
    }
  }
  return kandidaten.find((k) => erlaubt.has(k)) ?? standard;
}

/** Aktive Sprachen der Einrichtung (mit Rückfall auf Deutsch). */
export function aktiveSprachen(einrichtung) {
  let liste = [];
  try {
    liste = JSON.parse(einrichtung?.sprachen_json ?? "[]");
  } catch {
    liste = [];
  }
  liste = Array.isArray(liste) ? liste.filter((s) => typeof s === "string") : [];
  const standard = einrichtung?.standardsprache || "de";
  if (!liste.includes(standard)) liste.unshift(standard);
  return { liste, standard };
}

/** Farbe nur zulassen, wenn sie wirklich eine Hex-Farbe ist (kommt aus der Datenbank!). */
export function sichereFarbe(farbe, ersatz = "#6b7280") {
  return typeof farbe === "string" && /^#[0-9a-fA-F]{6}$/.test(farbe) ? farbe : ersatz;
}

/**
 * Baut den Baum für die Anzeige.
 * Ergebnis: { wurzeln: [Knoten], abteilungen, anzahlStellen, anzahlPersonen,
 *             anzahlUnbesetzt, nichtErreichbar }
 * Knoten: { id, titel, abteilungId, farbe, personen: [{vorname, nachname}], kinder: [Knoten] }
 * „Wurzeln“ sind die Stellen direkt unter Jesus.
 */
export function baueBaum(
  { abteilungen = [], stellen = [], personen = [], besetzungen = [], symbole = [], markierungen = [] },
  sprache,
  standard,
) {
  // Symbole und Markierungen der Einrichtung (frei definierbar), schon in der passenden Sprache.
  const symbolNachId = new Map(
    symbole.map((y) => [
      y.$id,
      {
        id: y.$id,
        text: waehleText(y.bezeichnung_i18n, sprache, standard),
        pfad: symbolPfad(y),
        farbe: sichereFarbe(y.farbe, "#4b5563"),
        reihenfolge: Number.isFinite(y.reihenfolge) ? y.reihenfolge : 0,
      },
    ]),
  );
  const markierungNachId = new Map(
    markierungen.map((m) => [
      m.$id,
      { id: m.$id, text: waehleText(m.bezeichnung_i18n, sprache, standard), farbe: sichereFarbe(m.farbe, "#4b5563") },
    ]),
  );

  const abteilungNachId = new Map();
  for (const a of abteilungen) {
    abteilungNachId.set(a.$id, {
      id: a.$id,
      name: waehleText(a.name_i18n, sprache, standard),
      farbe: sichereFarbe(a.farbe),
      reihenfolge: Number.isFinite(a.reihenfolge) ? a.reihenfolge : 0,
    });
  }

  const personNachId = new Map(personen.filter((p) => p.aktiv !== false).map((p) => [p.$id, p]));
  const personenJeStelle = new Map();
  for (const b of besetzungen) {
    const p = personNachId.get(b.person_id);
    if (!p) continue;
    if (!personenJeStelle.has(b.stelle_id)) personenJeStelle.set(b.stelle_id, []);
    personenJeStelle.get(b.stelle_id).push({
      id: p.$id,
      vorname: String(p.vorname ?? ""),
      nachname: String(p.nachname ?? ""),
    });
  }

  const knoten = new Map();
  for (const s of stellen) {
    const abt = abteilungNachId.get(s.abteilung_id);
    knoten.set(s.$id, {
      id: s.$id,
      titel: waehleText(s.titel_i18n, sprache, standard),
      abteilungId: abt ? abt.id : null,
      abteilungName: abt ? abt.name : "",
      farbe: abt ? abt.farbe : "#6b7280",
      sortierung: Number.isFinite(s.sortierung) ? s.sortierung : 0,
      aufgaben: waehleText(s.aufgaben_i18n, sprache, standard)
        .split("\n")
        .map((z) => z.trim())
        .filter(Boolean)
        .slice(0, 20),
      symbole: leseSchluessel(s.symbole_json)
        .map((k) => symbolNachId.get(k))
        .filter(Boolean),
      markierung: markierungNachId.get(s.markierung_id) ?? null,
      personen: personenJeStelle.get(s.$id) ?? [],
      kinder: [],
    });
  }

  // Einhängen: Wer keine (oder die Wurzel als) Leitung hat, steht direkt unter Jesus.
  // Eine unbekannte Leitung wird ebenfalls wie „direkt unter Jesus“ behandelt,
  // damit niemand unsichtbar wird – der Rust-Kern verhindert solche Daten ohnehin.
  const wurzeln = [];
  for (const s of stellen) {
    const k = knoten.get(s.$id);
    const leitung = s.geleitet_von && s.geleitet_von !== WURZEL_ID ? knoten.get(s.geleitet_von) : null;
    if (leitung && leitung !== k) leitung.kinder.push(k);
    else wurzeln.push(k);
  }
  const ordnen = (liste) => liste.sort((a, b) => a.sortierung - b.sortierung || a.id.localeCompare(b.id));
  ordnen(wurzeln);
  for (const k of knoten.values()) ordnen(k.kinder);

  // Anzahl aller Unterstellten je Stelle (für die Zahl am Ein-/Ausklapp-Knopf).
  // Mit Schutz gegen Kreise und absurde Tiefe, falls die Daten fehlerhaft sind.
  const zaehle = (k, besucht, tiefe) => {
    if (besucht.has(k.id) || tiefe > MAX_TIEFE) return 0;
    besucht.add(k.id);
    let n = 0;
    for (const kind of k.kinder) n += 1 + zaehle(kind, besucht, tiefe + 1);
    return n;
  };
  for (const k of knoten.values()) k.anzahlUnterstellte = zaehle(k, new Set(), 0);

  // Erreichbarkeit prüfen (schützt vor Kreisen in fehlerhaften Daten).
  const gesehen = new Set();
  const stapel = wurzeln.map((k) => [k, 1]);
  while (stapel.length) {
    const [k, tiefe] = stapel.pop();
    if (gesehen.has(k.id) || tiefe > MAX_TIEFE) continue;
    gesehen.add(k.id);
    for (const kind of k.kinder) stapel.push([kind, tiefe + 1]);
  }

  const alleAbteilungen = [...abteilungNachId.values()].sort(
    (a, b) => a.reihenfolge - b.reihenfolge || a.name.localeCompare(b.name),
  );
  return {
    wurzeln,
    abteilungen: alleAbteilungen,
    markierungen: [...markierungNachId.values()],
    anzahlStellen: stellen.length,
    anzahlPersonen: [...personenJeStelle.values()].reduce((n, l) => n + l.length, 0),
    anzahlUnbesetzt: [...knoten.values()].filter((k) => k.personen.length === 0).length,
    nichtErreichbar: stellen.length - gesehen.size,
  };
}

const nur = (zeile, felder) => Object.fromEntries(felder.filter((f) => f in zeile).map((f) => [f, zeile[f]]));

/**
 * Reduziert die Datenbankzeilen auf das, was die Anzeige braucht, bevor sie an den Browser
 * gehen. Nicht angezeigte Felder (z. B. E-Mail-Adressen, Zeitstempel, Rechte) verlassen
 * den Server gar nicht erst – Datensparsamkeit.
 *
 * Einwilligung: Standardmäßig (`nurMitEinwilligung = true`) gehen Namen nur an den Browser,
 * wenn bei der Person „Öffentliche Anzeige erlaubt“ (`oeffentlich_erlaubt`) gesetzt ist; sonst
 * bleibt die Karte ohne Namen (nur Position). Nur die Testumgebung mit erfundenen Daten
 * schaltet das ab. So kann eine Live-Konfiguration nie versehentlich Namen offenlegen.
 */
export function reduziere(d, { nurMitEinwilligung = true } = {}) {
  const liste = (zeilen, felder) => (zeilen ?? []).map((z) => nur(z, ["$id", ...felder]));
  const personen = (d.personen ?? []).map((p) => {
    const z = nur(p, ["$id", "vorname", "nachname", "aktiv"]);
    if (nurMitEinwilligung && p.oeffentlich_erlaubt !== true) {
      z.vorname = "";
      z.nachname = "";
    }
    return z;
  });
  return {
    einrichtung: nur(d.einrichtung ?? {}, ["$id", "name", "sprachen_json", "standardsprache", "wurzel_beschriftung_i18n"]),
    abteilungen: liste(d.abteilungen, ["name_i18n", "farbe", "reihenfolge"]),
    stellen: liste(d.stellen, ["titel_i18n", "geleitet_von", "abteilung_id", "sortierung", "aufgaben_i18n", "symbole_json", "markierung_id"]),
    personen,
    besetzungen: liste(d.besetzungen, ["stelle_id", "person_id"]),
    symbole: liste(d.symbole, ["bezeichnung_i18n", "form", "pfad", "farbe", "reihenfolge"]),
    markierungen: liste(d.markierungen, ["bezeichnung_i18n", "farbe", "reihenfolge"]),
  };
}
