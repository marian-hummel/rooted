// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Erzeugt das große Beispiel-Organigramm „FES Beispielstadt“ (eine ERFUNDENE freie
// evangelische Schule mit Träger, Verwaltung, Grundschule, Sekundarstufe, Ganztag,
// Kita, Haus- und IT-Diensten und Schulseelsorge). Alle Namen sind frei erfunden.
//
// Aufruf (ohne Zusatzbibliothek):  bun scripts/testdaten_fes.ts
// schreibt scripts/testdaten/fes.json im Zeilenformat der Appwrite-Tabellen.
// Das Ergebnis ist immer gleich (kein Zufall).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ausgabe = resolve(dirname(fileURLToPath(import.meta.url)), "testdaten", "fes.json");
const E = "fes";

const VORNAMEN = ["Anna", "Ben", "Clara", "David", "Eva", "Felix", "Greta", "Hannes", "Ida", "Jonas", "Klara", "Lukas", "Mia", "Noah", "Olivia", "Paul", "Rahel", "Samuel", "Tabea", "Urs", "Vera", "Willi", "Xenia", "Yannick", "Zoe", "Elias", "Lea", "Tim"];
const NACHNAMEN = ["Ahorn", "Birke", "Clemens", "Dorn", "Eller", "Fichte", "Gramm", "Hasel", "Iller", "Jost", "Kiefer", "Linde", "Mohr", "Nuss", "Olm", "Pappel", "Quell", "Reiser", "Sauer", "Tanne", "Ulme", "Vogt", "Weide", "Zeller", "Brunner", "Erle", "Falk", "Lerch"];
const i18n = (de: string, en?: string) => JSON.stringify(en ? { de, en } : { de });

const abteilungen = [
  ["traeger", "Trägerverein", "Association", "#37474f"],
  ["verwaltung", "Verwaltung", "Administration", "#6a1b9a"],
  ["grundschule", "Grundschule", "Primary school", "#2e7d32"],
  ["sek", "Sekundarstufe", "Secondary school", "#1565c0"],
  ["ganztag", "Ganztag & Hort", "All-day care", "#ef6c00"],
  ["kita", "Kita", "Kindergarten", "#c2185b"],
  ["dienste", "Haus- & IT-Dienste", "Facility & IT", "#795548"],
  ["seelsorge", "Seelsorge", "Pastoral care", "#00838f"],
].map(([id, de, en, farbe], i) => ({ $id: id, einrichtung_id: E, name_i18n: i18n(de, en), farbe, reihenfolge: i + 1 }));

// Frei definierbar: Jede Einrichtung wählt selbst Symbole und deren Erklärung.
const symbole = [
  ["cloud", "cloud", "Hat Cloud-Zugang", "Has cloud access", "#1565c0"],
  ["mail", "mail", "Braucht E-Mail-Zugang", "Needs e-mail access", "#4b5563"],
  ["daten", "person", "Arbeitet mit personenbezogenen Daten", "Works with personal data", "#6a1b9a"],
  ["schutz", "schild", "Datenschutz-Schulung nötig", "Data protection training required", "#2e7d32"],
  ["schluessel", "schluessel", "Hat Schlüsselgewalt (Gebäude)", "Has building keys", "#795548"],
  ["endgeraet", "laptop", "Dienstgerät (Laptop/Tablet)", "Work device (laptop/tablet)", "#4b5563"],
  ["telefon", "telefon", "Dienst-Telefon", "Work phone", "#4b5563"],
  ["kinder", "gruppe", "Arbeitet direkt mit Kindern", "Works directly with children", "#ef6c00"],
  ["hilfe", "erste_hilfe", "Ersthelfer/in", "First aider", "#c62828"],
  ["finanzen", "geld", "Zugriff auf Finanzen", "Access to finances", "#b8860b"],
  ["seele", "herz", "Seelsorgerische Schweigepflicht", "Pastoral confidentiality", "#c2185b"],
  ["aufsicht", "auge", "Aufsichtspflicht", "Duty of supervision", "#00838f"],
].map(([id, form, de, en, farbe], i) => ({ $id: id, einrichtung_id: E, bezeichnung_i18n: i18n(de, en), form, farbe, reihenfolge: i + 1 }));

const markierungen = [
  ["neu", "neu", "new", "#2e7d32"],
  ["endet", "hört auf", "leaving", "#ef6c00"],
  ["gesucht", "gesucht", "wanted", "#1a237e"],
].map(([id, de, en, farbe], i) => ({ $id: id, einrichtung_id: E, bezeichnung_i18n: i18n(de, en), farbe, reihenfolge: i + 1 }));

// Zeilen im Format der Appwrite-Tabellen (siehe appwrite.config.json).
type Zeile = Record<string, string | number | boolean | null | string[]> & { $id: string };
const stellen: Zeile[] = [];
const personen: Zeile[] = [];
const besetzungen: Zeile[] = [];

/** Zusatzangaben für stelle(). */
interface Optionen {
  /** Mehrere gleichartige Stellen anlegen. */
  anzahl?: number;
  /** Titel durchnummerieren („Klassenleitung 1“ …). */
  nummer?: boolean;
  aufgaben?: string[];
  aufgabenEn?: string[];
  /** Symbol-Kennungen. */
  sym?: string[];
  /** Markierung, z. B. "neu". */
  mark?: string;
  /** Stelle bleibt unbesetzt. */
  leer?: boolean;
}
const zaehler = new Map();

/** Legt eine Stelle an; `anzahl` > 1 erzeugt mehrere gleichartige Stellen. */
function stelle(id: string, de: string, en: string, leitung: string | null, abt: string, o: Optionen = {}) {
  const anzahl = o.anzahl ?? 1;
  for (let i = 1; i <= anzahl; i++) {
    const sid = anzahl > 1 ? `${id}_${i}` : id;
    const sort = zaehler.get(leitung) ?? 0;
    zaehler.set(leitung, sort + 1);
    stellen.push({
      $id: sid, einrichtung_id: E, titel_i18n: i18n(anzahl > 1 && o.nummer ? `${de} ${i}` : de, en),
      geleitet_von: leitung, abteilung_id: abt, sortierung: sort, quelle: "manuell",
      aufgaben_i18n: o.aufgaben ? i18n(o.aufgaben.join("\n"), o.aufgabenEn?.join("\n")) : null,
      symbole: o.sym ?? [],
      markierung_id: o.mark ?? null,
    });
    if (o.leer) continue;
    const n = personen.length;
    const pid = `person_${String(n + 1).padStart(3, "0")}`;
    personen.push({
      $id: pid, einrichtung_id: E, vorname: VORNAMEN[n % VORNAMEN.length],
      nachname: NACHNAMEN[(n * 5 + 3) % NACHNAMEN.length], aktiv: true, oeffentlich_erlaubt: n % 3 === 0,
    });
    besetzungen.push({ $id: `b_${sid}`, einrichtung_id: E, stelle_id: sid, person_id: pid, anteil_prozent: 100 });
  }
}

const LEHR = ["Unterrichtet seine Fächer", "Führt Noten und Dokumentation", "Begleitet Elterngespräche"];

// ---- Trägerverein
stelle("vorstand", "Vorstandsvorsitz", "Chair of the board", null, "traeger", {
  aufgaben: ["Vertritt den Trägerverein nach außen", "Leitet Vorstandssitzungen und Mitgliederversammlung", "Begleitet und berät die Gesamtleitung"],
  sym: ["mail", "daten", "finanzen"],
});
stelle("vorstand_finanzen", "Vorstand Finanzen", "Board: finances", "vorstand", "traeger", {
  aufgaben: ["Verantwortet Haushalt und Schulgeld", "Prüft Jahresabschluss mit der Verwaltung"], sym: ["mail", "finanzen", "daten", "cloud"],
});
stelle("vorstand_paedagogik", "Vorstand Pädagogik", "Board: education", "vorstand", "traeger", {
  aufgaben: ["Begleitet das pädagogische Konzept", "Ansprechperson für Eltern und Kollegium"], sym: ["mail"],
});
stelle("vorstand_personal", "Vorstand Personal", "Board: staff", "vorstand", "traeger", {
  aufgaben: ["Begleitet Einstellungen und Verträge", "Ansprechperson bei Konflikten"], sym: ["mail", "daten", "schutz"], mark: "endet",
});

// ---- Gesamtleitung und Stabsstellen
stelle("gesamtleitung", "Gesamtschulleitung", "Head of school", "vorstand", "verwaltung", {
  aufgaben: ["Leitet die gesamte Schule im Auftrag des Vorstands", "Führt die Schulleitungen der Bereiche", "Vertritt die Schule gegenüber Behörden"],
  sym: ["cloud", "mail", "daten", "schutz", "endgeraet", "telefon", "schluessel"],
});
stelle("datenschutz", "Datenschutzbeauftragte/r", "Data protection officer", "gesamtleitung", "verwaltung", {
  aufgaben: ["Berät zu Datenschutz und Verarbeitungsverzeichnis", "Schult Mitarbeitende", "Meldet und dokumentiert Vorfälle"], sym: ["mail", "daten", "schutz", "cloud"],
});
stelle("referent", "Referent/in der Gesamtleitung", "Assistant to head of school", "gesamtleitung", "verwaltung", {
  aufgaben: ["Bereitet Sitzungen und Beschlüsse vor", "Koordiniert Projekte zwischen den Bereichen"], sym: ["cloud", "mail", "daten", "endgeraet"], mark: "neu",
});

// ---- Grundschule
stelle("gs_leitung", "Schulleitung Grundschule", "Head of primary school", "gesamtleitung", "grundschule", {
  aufgaben: ["Leitet die Grundschule", "Führt Klassenleitungen und Fachkräfte", "Verantwortet Einschulung und Elternarbeit"], sym: ["cloud", "mail", "daten", "schutz", "endgeraet", "kinder", "aufsicht", "hilfe"],
});
stelle("gs_stv", "Stellv. Schulleitung GS", "Deputy head GS", "gs_leitung", "grundschule", {
  aufgaben: ["Vertritt die Schulleitung", "Erstellt Stunden- und Vertretungsplan"], sym: ["cloud", "mail", "daten", "kinder", "aufsicht"],
});
stelle("gs_klasse", "Klassenleitung", "Class teacher", "gs_stv", "grundschule", {
  anzahl: 4, nummer: true, aufgaben: ["Leitet die Klasse und das Klassenbuch", ...LEHR], sym: ["cloud", "mail", "daten", "kinder", "aufsicht"],
});
stelle("gs_fach", "Fachlehrkraft", "Subject teacher", "gs_leitung", "grundschule", {
  anzahl: 3, nummer: true, aufgaben: LEHR, sym: ["mail", "daten", "kinder", "aufsicht"],
});
stelle("gs_foerder", "Förderlehrkraft", "Learning support teacher", "gs_leitung", "grundschule", {
  leer: true, mark: "gesucht", aufgaben: ["Fördert Kinder mit Lernschwierigkeiten", "Arbeitet eng mit den Klassenleitungen"], sym: ["mail", "daten", "kinder", "schutz"],
});
stelle("gs_schulbegl", "Schulbegleitung", "School assistant", "gs_klasse_1", "grundschule", {
  anzahl: 2, nummer: true, aufgaben: ["Begleitet einzelne Kinder im Schulalltag", "Unterstützt bei Alltagsaufgaben"], sym: ["kinder", "aufsicht", "daten"],
});

// ---- Sekundarstufe
stelle("sek_leitung", "Schulleitung Sekundarstufe", "Head of secondary school", "gesamtleitung", "sek", {
  aufgaben: ["Leitet die Sekundarstufe", "Verantwortet Prüfungen und Abschlüsse", "Führt Fachbereichsleitungen"], sym: ["cloud", "mail", "daten", "schutz", "endgeraet", "aufsicht", "hilfe"],
});
stelle("sek_stv", "Stellv. Schulleitung Sek", "Deputy head Sek", "sek_leitung", "sek", {
  aufgaben: ["Vertritt die Schulleitung", "Koordiniert Vertretungen und Klassenfahrten"], sym: ["cloud", "mail", "daten", "aufsicht"],
});
stelle("sek_fb_sprachen", "Fachbereich Sprachen", "Head of languages", "sek_stv", "sek", {
  aufgaben: ["Leitet den Fachbereich", "Plant Lehrmittel und Prüfungen"], sym: ["cloud", "mail", "daten", "aufsicht"],
});
stelle("sek_fb_mint", "Fachbereich MINT", "Head of STEM", "sek_stv", "sek", {
  aufgaben: ["Leitet den Fachbereich", "Verantwortet Fachräume und Geräte"], sym: ["cloud", "mail", "daten", "aufsicht", "schluessel"],
});
stelle("sek_sprache", "Lehrkraft Sprachen", "Language teacher", "sek_fb_sprachen", "sek", {
  anzahl: 3, nummer: true, aufgaben: LEHR, sym: ["cloud", "mail", "daten", "aufsicht"],
});
stelle("sek_mint", "Lehrkraft MINT", "STEM teacher", "sek_fb_mint", "sek", {
  anzahl: 3, nummer: true, aufgaben: LEHR, sym: ["cloud", "mail", "daten", "aufsicht"],
});
stelle("sek_klasse", "Klassenleitung", "Class teacher", "sek_leitung", "sek", {
  anzahl: 6, nummer: true, aufgaben: ["Leitet die Klasse und das Klassenbuch", ...LEHR], sym: ["cloud", "mail", "daten", "aufsicht"],
});
stelle("sek_sozial", "Schulsozialarbeit", "School social worker", "sek_leitung", "sek", {
  mark: "endet", aufgaben: ["Berät Schülerinnen und Schüler", "Vermittelt bei Konflikten", "Arbeitet mit Eltern und Jugendamt"], sym: ["mail", "daten", "seele", "schutz", "kinder"],
});
stelle("sek_berufs", "Berufsorientierung", "Career guidance", "sek_leitung", "sek", {
  mark: "neu", aufgaben: ["Organisiert Praktika", "Begleitet Bewerbungen"], sym: ["mail", "cloud", "daten"],
});

// ---- Ganztag & Hort
stelle("gt_leitung", "Leitung Ganztag & Hort", "Head of all-day care", "gesamtleitung", "ganztag", {
  aufgaben: ["Leitet Ganztag, Hort und Ferienbetreuung", "Plant Dienste und Elternkontakt"], sym: ["cloud", "mail", "daten", "kinder", "aufsicht", "hilfe", "telefon"],
});
stelle("gt_betreuung", "Betreuungskraft", "Care worker", "gt_leitung", "ganztag", {
  anzahl: 4, nummer: true, aufgaben: ["Betreut Kinder nach dem Unterricht", "Begleitet Mittagessen und Freispiel"], sym: ["kinder", "aufsicht", "hilfe", "telefon"],
});
stelle("gt_hausaufgaben", "Hausaufgabenbetreuung", "Homework support", "gt_leitung", "ganztag", {
  anzahl: 2, nummer: true, aufgaben: ["Begleitet die Hausaufgabenzeit"], sym: ["kinder", "aufsicht", "daten"], mark: "gesucht", leer: true,
});

// ---- Kita
stelle("kita_leitung", "Kitaleitung", "Head of kindergarten", "gesamtleitung", "kita", {
  aufgaben: ["Leitet die Kita", "Verantwortet Konzept, Team und Aufsichtsbehörde"], sym: ["cloud", "mail", "daten", "schutz", "kinder", "aufsicht", "hilfe", "telefon"],
});
stelle("kita_gruppe", "Gruppenleitung", "Group leader", "kita_leitung", "kita", {
  anzahl: 3, nummer: true, aufgaben: ["Leitet eine Kitagruppe", "Dokumentiert Entwicklung der Kinder"], sym: ["mail", "daten", "kinder", "aufsicht", "hilfe"],
});
for (let g = 1; g <= 3; g++) {
  stelle(`kita_erz_g${g}`, "Erzieher/in", "Early childhood educator", `kita_gruppe_${g}`, "kita", {
    anzahl: 2, nummer: false, aufgaben: ["Begleitet die Gruppe im Alltag", "Spielt, singt und betet mit den Kindern"], sym: ["kinder", "aufsicht", "hilfe"],
  });
}
stelle("kita_praktikum", "Praktikant/in (FSJ)", "Intern (volunteer year)", "kita_leitung", "kita", {
  mark: "neu", aufgaben: ["Unterstützt im Gruppenalltag"], sym: ["kinder", "aufsicht"],
});

// ---- Verwaltung
stelle("verw_leitung", "Verwaltungsleitung", "Head of administration", "gesamtleitung", "verwaltung", {
  aufgaben: ["Leitet Sekretariat, Buchhaltung und Personal", "Verantwortet Verträge und Versicherungen"], sym: ["cloud", "mail", "daten", "schutz", "finanzen", "endgeraet", "schluessel"],
});
stelle("verw_sekretariat", "Sekretariat", "Office", "verw_leitung", "verwaltung", {
  anzahl: 2, nummer: true, aufgaben: ["Nimmt Anrufe und Besuch an", "Pflegt Schülerdaten und Krankmeldungen"], sym: ["cloud", "mail", "daten", "telefon", "schutz"],
});
stelle("verw_buchhaltung", "Buchhaltung", "Accounting", "verw_leitung", "verwaltung", {
  aufgaben: ["Bucht Schulgeld und Rechnungen", "Bereitet Jahresabschluss vor"], sym: ["cloud", "mail", "finanzen", "daten", "schutz"],
});
stelle("verw_personal", "Personalverwaltung", "HR administration", "verw_leitung", "verwaltung", {
  mark: "neu", aufgaben: ["Verwaltet Verträge und Zeiterfassung", "Bereitet Gehaltsabrechnung vor"], sym: ["cloud", "mail", "daten", "schutz", "finanzen"],
});
stelle("verw_aufnahme", "Anmeldung & Aufnahme", "Admissions", "verw_leitung", "verwaltung", {
  aufgaben: ["Führt Aufnahmegespräche", "Verwaltet Wartelisten"], sym: ["cloud", "mail", "daten", "schutz"],
});

// ---- Haus- und IT-Dienste
stelle("it_admin", "IT-Administration", "IT administrator", "verw_leitung", "dienste", {
  aufgaben: ["Betreut Netzwerk, Geräte und Konten", "Richtet Zugänge ein und entzieht sie wieder", "Sichert Daten"], sym: ["cloud", "mail", "daten", "schutz", "endgeraet", "schluessel"],
});
stelle("haus_leitung", "Leitung Haustechnik", "Head of facility", "verw_leitung", "dienste", {
  aufgaben: ["Plant Instandhaltung und Reinigung", "Verwaltet Schlüssel und Alarmanlage"], sym: ["schluessel", "telefon", "hilfe"],
});
stelle("haus_meister", "Hausmeister/in", "Caretaker", "haus_leitung", "dienste", {
  anzahl: 2, nummer: true, aufgaben: ["Repariert und wartet Gebäude und Außenanlagen"], sym: ["schluessel", "telefon"],
});
stelle("haus_reinigung", "Reinigungskraft", "Cleaner", "haus_leitung", "dienste", {
  anzahl: 3, nummer: true, aufgaben: ["Reinigt Klassenräume und Flure"], sym: ["schluessel"],
});
stelle("kueche_leitung", "Küchenleitung", "Head of kitchen", "verw_leitung", "dienste", {
  aufgaben: ["Plant und kocht das Mittagessen", "Beachtet Allergien und Hygiene"], sym: ["daten", "hilfe"],
});
stelle("kueche_hilfe", "Küchenhilfe", "Kitchen assistant", "kueche_leitung", "dienste", {
  anzahl: 2, nummer: true, aufgaben: ["Bereitet Speisen vor", "Spült und räumt auf"], sym: ["hilfe"],
});

// ---- Seelsorge
stelle("seel_leitung", "Schulseelsorge", "School chaplain", "gesamtleitung", "seelsorge", {
  aufgaben: ["Begleitet Kinder, Eltern und Team seelsorgerlich", "Gestaltet Andachten und Schulgottesdienste"], sym: ["mail", "seele", "daten", "schutz", "telefon"],
});
stelle("seel_reli", "Religionslehrkraft", "Religion teacher", "seel_leitung", "seelsorge", {
  anzahl: 2, nummer: true, aufgaben: ["Unterrichtet Religion", "Bereitet Andachten vor"], sym: ["mail", "daten", "kinder", "aufsicht"],
});
stelle("seel_gebet", "Gebetskreis-Koordination", "Prayer circle coordinator", "seel_leitung", "seelsorge", {
  aufgaben: ["Koordiniert den Gebetskreis von Eltern und Team"], sym: ["mail", "seele"], leer: true, mark: "gesucht",
});

// ---------------------------------------------------------------------------------------------
// Sonderfälle: Hier wird getestet, ob Anzeige, Suche, Filter und Rechte auch mit „unordentlichen“
// Daten zurechtkommen. Alle Personen sind erfunden. Jeder Fall steht kurz dabei, warum es ihn gibt.
// ---------------------------------------------------------------------------------------------

/** Legt eine Person ohne Stelle an (die Stelle kommt über besetze()). */
function person(id: string, vorname: string, nachname: string, o: { aktiv?: boolean; oeffentlich?: boolean } = {}) {
  personen.push({ $id: id, einrichtung_id: E, vorname, nachname, aktiv: o.aktiv ?? true, oeffentlich_erlaubt: o.oeffentlich ?? false });
  return id;
}
/** Verknüpft eine Person mit einer Stelle (anteil = Prozent der Arbeitszeit auf dieser Stelle). */
function besetze(stelleId: string, personId: string, anteil = 100) {
  besetzungen.push({ $id: `b_${stelleId}_${personId}`, einrichtung_id: E, stelle_id: stelleId, person_id: personId, anteil_prozent: anteil });
}
/** Ändert den Anteil einer bestehenden Besetzung (die erste Person der Stelle). */
function setzeAnteil(stelleId: string, anteil: number): string {
  const b = besetzungen.find((x) => x.stelle_id === stelleId);
  if (!b) throw new Error(`Stelle ${stelleId} ist unbesetzt`);
  b.anteil_prozent = anteil;
  return String(b.person_id);
}

// 1) Eine Person mit mehreren Stellen in verschiedenen Abteilungen (Anteile ergeben zusammen 100 %):
//    die Datenschutzbeauftragte ist zugleich Referentin und Lehrkraft MINT → drei Karten, eine Person.
/** Übergibt eine bereits besetzte Stelle an eine andere Person (die bisherige Person entfällt ganz). */
function uebergeben(stelleId: string, anPerson: string, anteil: number) {
  const b = besetzungen.find((x) => x.stelle_id === stelleId);
  if (!b) throw new Error(`Stelle ${stelleId} ist unbesetzt`);
  besetzungen.splice(besetzungen.indexOf(b), 1);
  personen.splice(personen.findIndex((p) => p.$id === b.person_id), 1);
  besetze(stelleId, anPerson, anteil);
}
{
  const dsb = setzeAnteil("datenschutz", 30);
  uebergeben("referent", dsb, 30);
  uebergeben("sek_mint_1", dsb, 40);
}

// 2) Eine Person leitet zwei Bereiche über Abteilungsgrenzen hinweg (60 % Grundschule, 40 % Ganztag).
{
  const gs = setzeAnteil("gs_leitung", 60);
  uebergeben("gt_leitung", gs, 40);
}

// 3) Jobsharing: Eine Stelle, zwei Personen mit je 50 % (zwei Namen auf einer Karte).
{
  setzeAnteil("gs_klasse_2", 50);
  besetze("gs_klasse_2", person("person_teilen", "Johanna", "Weidenau", { oeffentlich: true }), 50);
}

// 4) Teilzeit auf nur einer Stelle (Anteil unter 100 %, sonst nichts).
setzeAnteil("verw_buchhaltung", 50);

// 5) Inaktive Person (Elternzeit) auf einer besetzten Stelle: wird in der App ausgeblendet,
//    die Stelle gilt dann als unbesetzt – darf nicht zu Fehlern führen.
{
  const b = besetzungen.find((x) => x.stelle_id === "kita_praktikum")!;
  const p = personen.find((x) => x.$id === b.person_id)!;
  p.aktiv = false;
}

// 6) Personen ohne Stelle: ganz neu eingestellt (noch ohne Zuordnung) und ehemalig (inaktiv).
person("person_ohne_stelle", "Neele", "Frühauf");
person("person_ehemalig", "Gerd", "Altmann", { aktiv: false });

// 7) Sonderzeichen und lange Namen: Bindestriche, Umlaute, Akzente, Apostroph, andere Schriften.
{
  const lang = person("person_lang", "Maria-Magdalena Charlotte", "Schmidt-Müller-Wiesenthal-Hohenlohe", { oeffentlich: true });
  stelle("sonder_namen", "Koordination Austauschprogramm mit Partnerschulen im Ausland und Gästebetreuung", "Exchange programme coordination", "gesamtleitung", "verwaltung", {
    leer: true, aufgaben: ["Plant Besuche und Unterkünfte"], sym: ["mail", "daten"],
  });
  besetze("sonder_namen", lang);
  const namen: [string, string, string][] = [
    ["person_ae", "Ömer", "Çelik"], ["person_ze", "Zoë", "O'Brien"], ["person_cn", "伟", "张"], ["person_se", "Åsa", "Öberg-Ñuñez"],
  ];
  namen.forEach(([id, v, n], i) => {
    person(id, v, n);
    stelle(`sonder_gast_${i + 1}`, `Gastlehrkraft ${i + 1}`, `Visiting teacher ${i + 1}`, "sonder_namen", "sek", { leer: true, sym: ["aufsicht"] });
    besetze(`sonder_gast_${i + 1}`, id);
  });
}

// 8) Sehr tiefe Hierarchie (9 Ebenen unter „Jesus“) und eine Stelle ganz ohne Abteilung.
{
  let eltern = "gesamtleitung";
  for (let tiefe = 1; tiefe <= 8; tiefe++) {
    const sid = `projekt_ebene_${tiefe}`;
    stelle(sid, tiefe === 1 ? "Projektleitung Neubau Mensa" : `Teilprojekt Ebene ${tiefe}`, tiefe === 1 ? "Project lead new canteen" : `Sub-project level ${tiefe}`, eltern, tiefe === 1 ? "verwaltung" : "dienste", {
      mark: tiefe === 8 ? "neu" : undefined,
    });
    eltern = sid;
  }
  stelle("ohne_abteilung", "Ehrenamtliche Vertrauensperson", "Volunteer contact person", "gesamtleitung", "", { sym: ["seele", "schutz"] });
  const oa = stellen.find((x) => x.$id === "ohne_abteilung")!;
  oa.abteilung_id = null; // keine Abteilung: Farbe und Legende müssen damit umgehen
}

// 9) Sehr breite Ebene: Eine Leitung mit 14 direkt Unterstellten (Ferienbetreuung, Honorarkräfte).
stelle("ferien_honorar", "Honorarkraft Ferienbetreuung", "Holiday care freelancer", "gt_leitung", "ganztag", {
  anzahl: 14, nummer: true, aufgaben: ["Betreut Kinder in den Ferien"], sym: ["kinder", "aufsicht"],
});

// 10) Zweite „Wurzel“ unter Jesus: Elternbeirat (ehrenamtlich, ohne Abteilung), mit Unterstellten.
stelle("elternbeirat", "Elternbeirat – Vorsitz", "Parents' council – chair", null, "traeger", { sym: ["mail"] });
stelle("elternbeirat_klasse", "Klassenelternsprecher/in", "Class parent representative", "elternbeirat", "traeger", { anzahl: 5, nummer: true });

// 11) Alle zwölf Symbole auf einer Stelle (Anzeige darf nicht überlaufen) und eine Stelle mit
//     Aufgaben nur auf Deutsch (kein englischer Text vorhanden → Rückfall auf Deutsch).
stelle("alle_symbole", "Mädchen für alles", "Jack of all trades", "gesamtleitung", "dienste", {
  aufgaben: ["Springt überall ein", "Hat Zugang zu allem"], sym: ["cloud", "mail", "daten", "schutz", "schluessel", "endgeraet", "telefon", "kinder", "hilfe", "finanzen", "seele", "aufsicht"],
});
{
  const nur = stellen.find((x) => x.$id === "alle_symbole")!;
  nur.titel_i18n = i18n("Mädchen für alles"); // nur Deutsch, kein „en“
}

// 12) Eine Person ist auf vier Stellen eingesetzt (Anteile 25 % je Stelle) – Suche nach ihr
//     muss alle vier Karten finden.
{
  const vielfach = person("person_vielfach", "Rahel", "Quellenthal", { oeffentlich: true });
  for (const sid of ["seel_reli_1", "seel_reli_2", "sek_klasse_3", "gt_betreuung_1"]) uebergeben(sid, vielfach, 25);
}

const daten = {
  einrichtung: [{
    $id: E, name: "FES Beispielstadt (Dummy-Daten)", datenquelle: "manuell",
    sprachen: ["de", "en"], standardsprache: "de",
    wurzel_beschriftung_i18n: i18n("Jesus", "Jesus"),
  }],
  abteilungen, symbole, markierungen, stellen, personen, besetzungen,
};
// Kennungen sind je Tabelle für das ganze Projekt eindeutig. Damit die FES-Daten neben anderen
// Beispieldaten (z. B. der Musterschule) in derselben Datenbank liegen können, bekommen
// alle Tabellen (auch Symbole und Markierungen) die Vorsilbe „fes_“.
const P = <T extends Zeile[string]>(id: T): T => (id == null || id === "" ? id : (`fes_${id}` as T));
for (const a of abteilungen) a.$id = P(a.$id);
for (const y of symbole) y.$id = P(y.$id);
for (const m of markierungen) m.$id = P(m.$id);
for (const s of stellen) {
  s.$id = P(s.$id);
  s.geleitet_von = P(s.geleitet_von);
  s.abteilung_id = P(s.abteilung_id);
  s.markierung_id = P(s.markierung_id);
  s.symbole = (s.symbole as string[]).map(P);
}
for (const p of personen) p.$id = P(p.$id);
for (const b of besetzungen) {
  b.$id = P(b.$id);
  b.stelle_id = P(b.stelle_id);
  b.person_id = P(b.person_id);
}
mkdirSync(dirname(ausgabe), { recursive: true });
writeFileSync(ausgabe, JSON.stringify(daten) + "\n", "utf8");
console.log(`FES-Testdaten: ${stellen.length} Stellen, ${personen.length} Personen, ${stellen.length - besetzungen.length} unbesetzt → ${ausgabe}`);
