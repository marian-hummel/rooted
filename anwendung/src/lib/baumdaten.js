// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Reine Aufbereitung der Daten für die Anzeige (ohne Server, ohne Appwrite) –
// dadurch einfach testbar. Die verbindlichen Regeln (Kreisschutz, Rechte …)
// liegen im Rust-Kern (kern/); hier wird nur defensiv dargestellt: Selbst wenn
// die Daten fehlerhaft wären, hängt die Anzeige nicht und stürzt nicht ab.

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
export function bestimmeSprache(wunsch, acceptLanguage, aktive, standard) {
  const erlaubt = new Set(aktive);
  const kandidaten = [];
  if (typeof wunsch === "string") kandidaten.push(wunsch.toLowerCase());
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
export function baueBaum({ abteilungen = [], stellen = [], personen = [], besetzungen = [] }, sprache, standard) {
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
    anzahlStellen: stellen.length,
    anzahlPersonen: [...personenJeStelle.values()].reduce((n, l) => n + l.length, 0),
    anzahlUnbesetzt: [...knoten.values()].filter((k) => k.personen.length === 0).length,
    nichtErreichbar: stellen.length - gesehen.size,
  };
}
