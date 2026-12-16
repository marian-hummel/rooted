// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Creates the large sample org chart "FES Beispielstadt" (a MADE-UP free Protestant
// school with association, administration, primary school, secondary school, all-day care,
// kindergarten, facility and IT services, and pastoral care). All names are made up.
//
// Run it (no extra library):  bun scripts/create-test-data-fes.ts
// It writes scripts/test-data/fes.json in the row format of the Appwrite tables.
// The result is always the same (no randomness).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const outputFile = resolve(dirname(fileURLToPath(import.meta.url)), "test-data", "fes.json");
const ORG = "fes";

const FIRST_NAMES = ["Anna", "Ben", "Clara", "David", "Eva", "Felix", "Greta", "Hannes", "Ida", "Jonas", "Klara", "Lukas", "Mia", "Noah", "Olivia", "Paul", "Rahel", "Samuel", "Tabea", "Urs", "Vera", "Willi", "Xenia", "Yannick", "Zoe", "Elias", "Lea", "Tim"];
const LAST_NAMES = ["Ahorn", "Birke", "Clemens", "Dorn", "Eller", "Fichte", "Gramm", "Hasel", "Iller", "Jost", "Kiefer", "Linde", "Mohr", "Nuss", "Olm", "Pappel", "Quell", "Reiser", "Sauer", "Tanne", "Ulme", "Vogt", "Weide", "Zeller", "Brunner", "Erle", "Falk", "Lerch"];
const i18n = (de: string, en?: string) => JSON.stringify(en ? { de, en } : { de });

const departments = [
  ["traeger", "Trägerverein", "Association", "#37474f"],
  ["verwaltung", "Verwaltung", "Administration", "#6a1b9a"],
  ["grundschule", "Grundschule", "Primary school", "#2e7d32"],
  ["sek", "Sekundarstufe", "Secondary school", "#1565c0"],
  ["ganztag", "Ganztag & Hort", "All-day care", "#ef6c00"],
  ["kita", "Kita", "Kindergarten", "#c2185b"],
  ["dienste", "Haus- & IT-Dienste", "Facility & IT", "#795548"],
  ["seelsorge", "Seelsorge", "Pastoral care", "#00838f"],
].map(([id, de, en, color], i) => ({ $id: id, organization_id: ORG, name_i18n: i18n(de, en), color, sort_order: i + 1 }));

// Free to choose: every organization picks its own symbols and their meaning.
// The second value is the icon name (`shape`, keys of the app's icon list).
const symbols = [
  ["cloud", "cloud", "Hat Cloud-Zugang", "Has cloud access", "#1565c0"],
  ["mail", "mail", "Braucht E-Mail-Zugang", "Needs e-mail access", "#4b5563"],
  ["daten", "person", "Arbeitet mit personenbezogenen Daten", "Works with personal data", "#6a1b9a"],
  ["schutz", "shield", "Datenschutz-Schulung nötig", "Data protection training required", "#2e7d32"],
  ["schluessel", "key", "Hat Schlüsselgewalt (Gebäude)", "Has building keys", "#795548"],
  ["endgeraet", "laptop", "Dienstgerät (Laptop/Tablet)", "Work device (laptop/tablet)", "#4b5563"],
  ["telefon", "phone", "Dienst-Telefon", "Work phone", "#4b5563"],
  ["kinder", "group", "Arbeitet direkt mit Kindern", "Works directly with children", "#ef6c00"],
  ["hilfe", "first_aid", "Ersthelfer/in", "First aider", "#c62828"],
  ["finanzen", "money", "Zugriff auf Finanzen", "Access to finances", "#b8860b"],
  ["seele", "heart", "Seelsorgerische Schweigepflicht", "Pastoral confidentiality", "#c2185b"],
  ["aufsicht", "eye", "Aufsichtspflicht", "Duty of supervision", "#00838f"],
].map(([id, shape, de, en, color], i) => ({ $id: id, organization_id: ORG, label_i18n: i18n(de, en), shape, color, sort_order: i + 1 }));

const markers = [
  ["neu", "neu", "new", "#2e7d32"],
  ["endet", "hört auf", "leaving", "#ef6c00"],
  ["gesucht", "gesucht", "wanted", "#1a237e"],
].map(([id, de, en, color], i) => ({ $id: id, organization_id: ORG, label_i18n: i18n(de, en), color, sort_order: i + 1 }));

// Rows in the format of the Appwrite tables (see appwrite.config.json).
type Row = Record<string, string | number | boolean | null | string[]> & { $id: string };
const positions: Row[] = [];
const people: Row[] = [];
const assignments: Row[] = [];

/** Extra settings for position(). */
interface Options {
  /** Create several positions of the same kind. */
  count?: number;
  /** Number the titles ("Klassenleitung 1" …). */
  numbered?: boolean;
  tasks?: string[];
  tasksEn?: string[];
  /** Symbol IDs. */
  symbols?: string[];
  /** Marker, e.g. "neu". */
  marker?: string;
  /** The position stays empty. */
  empty?: boolean;
}
const sortCounter = new Map();

/** Creates a position; `count` > 1 creates several positions of the same kind. */
function position(id: string, de: string, en: string, leader: string | null, department: string, o: Options = {}) {
  const count = o.count ?? 1;
  for (let i = 1; i <= count; i++) {
    const positionId = count > 1 ? `${id}_${i}` : id;
    const sortOrder = sortCounter.get(leader) ?? 0;
    sortCounter.set(leader, sortOrder + 1);
    positions.push({
      $id: positionId, organization_id: ORG, title_i18n: i18n(count > 1 && o.numbered ? `${de} ${i}` : de, en),
      led_by: leader, department_id: department, sort_order: sortOrder, source: "manual",
      tasks_i18n: o.tasks ? i18n(o.tasks.join("\n"), o.tasksEn?.join("\n")) : null,
      symbols: o.symbols ?? [],
      marker_id: o.marker ?? null,
    });
    if (o.empty) continue;
    const n = people.length;
    const personId = `person_${String(n + 1).padStart(3, "0")}`;
    people.push({
      $id: personId, organization_id: ORG, first_name: FIRST_NAMES[n % FIRST_NAMES.length],
      last_name: LAST_NAMES[(n * 5 + 3) % LAST_NAMES.length], active: true, public_allowed: n % 3 === 0,
    });
    assignments.push({ $id: `b_${positionId}`, organization_id: ORG, position_id: positionId, person_id: personId, percentage: 100 });
  }
}

const TEACHING = ["Unterrichtet seine Fächer", "Führt Noten und Dokumentation", "Begleitet Elterngespräche"];

// ---- Association (Trägerverein)
position("vorstand", "Vorstandsvorsitz", "Chair of the board", null, "traeger", {
  tasks: ["Vertritt den Trägerverein nach außen", "Leitet Vorstandssitzungen und Mitgliederversammlung", "Begleitet und berät die Gesamtleitung"],
  symbols: ["mail", "daten", "finanzen"],
});
position("vorstand_finanzen", "Vorstand Finanzen", "Board: finances", "vorstand", "traeger", {
  tasks: ["Verantwortet Haushalt und Schulgeld", "Prüft Jahresabschluss mit der Verwaltung"], symbols: ["mail", "finanzen", "daten", "cloud"],
});
position("vorstand_paedagogik", "Vorstand Pädagogik", "Board: education", "vorstand", "traeger", {
  tasks: ["Begleitet das pädagogische Konzept", "Ansprechperson für Eltern und Kollegium"], symbols: ["mail"],
});
position("vorstand_personal", "Vorstand Personal", "Board: staff", "vorstand", "traeger", {
  tasks: ["Begleitet Einstellungen und Verträge", "Ansprechperson bei Konflikten"], symbols: ["mail", "daten", "schutz"], marker: "endet",
});

// ---- Head of school and staff positions
position("gesamtleitung", "Gesamtschulleitung", "Head of school", "vorstand", "verwaltung", {
  tasks: ["Leitet die gesamte Schule im Auftrag des Vorstands", "Führt die Schulleitungen der Bereiche", "Vertritt die Schule gegenüber Behörden"],
  symbols: ["cloud", "mail", "daten", "schutz", "endgeraet", "telefon", "schluessel"],
});
position("datenschutz", "Datenschutzbeauftragte/r", "Data protection officer", "gesamtleitung", "verwaltung", {
  tasks: ["Berät zu Datenschutz und Verarbeitungsverzeichnis", "Schult Mitarbeitende", "Meldet und dokumentiert Vorfälle"], symbols: ["mail", "daten", "schutz", "cloud"],
});
position("referent", "Referent/in der Gesamtleitung", "Assistant to head of school", "gesamtleitung", "verwaltung", {
  tasks: ["Bereitet Sitzungen und Beschlüsse vor", "Koordiniert Projekte zwischen den Bereichen"], symbols: ["cloud", "mail", "daten", "endgeraet"], marker: "neu",
});

// ---- Primary school
position("gs_leitung", "Schulleitung Grundschule", "Head of primary school", "gesamtleitung", "grundschule", {
  tasks: ["Leitet die Grundschule", "Führt Klassenleitungen und Fachkräfte", "Verantwortet Einschulung und Elternarbeit"], symbols: ["cloud", "mail", "daten", "schutz", "endgeraet", "kinder", "aufsicht", "hilfe"],
});
position("gs_stv", "Stellv. Schulleitung GS", "Deputy head GS", "gs_leitung", "grundschule", {
  tasks: ["Vertritt die Schulleitung", "Erstellt Stunden- und Vertretungsplan"], symbols: ["cloud", "mail", "daten", "kinder", "aufsicht"],
});
position("gs_klasse", "Klassenleitung", "Class teacher", "gs_stv", "grundschule", {
  count: 4, numbered: true, tasks: ["Leitet die Klasse und das Klassenbuch", ...TEACHING], symbols: ["cloud", "mail", "daten", "kinder", "aufsicht"],
});
position("gs_fach", "Fachlehrkraft", "Subject teacher", "gs_leitung", "grundschule", {
  count: 3, numbered: true, tasks: TEACHING, symbols: ["mail", "daten", "kinder", "aufsicht"],
});
position("gs_foerder", "Förderlehrkraft", "Learning support teacher", "gs_leitung", "grundschule", {
  empty: true, marker: "gesucht", tasks: ["Fördert Kinder mit Lernschwierigkeiten", "Arbeitet eng mit den Klassenleitungen"], symbols: ["mail", "daten", "kinder", "schutz"],
});
position("gs_schulbegl", "Schulbegleitung", "School assistant", "gs_klasse_1", "grundschule", {
  count: 2, numbered: true, tasks: ["Begleitet einzelne Kinder im Schulalltag", "Unterstützt bei Alltagsaufgaben"], symbols: ["kinder", "aufsicht", "daten"],
});

// ---- Secondary school
position("sek_leitung", "Schulleitung Sekundarstufe", "Head of secondary school", "gesamtleitung", "sek", {
  tasks: ["Leitet die Sekundarstufe", "Verantwortet Prüfungen und Abschlüsse", "Führt Fachbereichsleitungen"], symbols: ["cloud", "mail", "daten", "schutz", "endgeraet", "aufsicht", "hilfe"],
});
position("sek_stv", "Stellv. Schulleitung Sek", "Deputy head Sek", "sek_leitung", "sek", {
  tasks: ["Vertritt die Schulleitung", "Koordiniert Vertretungen und Klassenfahrten"], symbols: ["cloud", "mail", "daten", "aufsicht"],
});
position("sek_fb_sprachen", "Fachbereich Sprachen", "Head of languages", "sek_stv", "sek", {
  tasks: ["Leitet den Fachbereich", "Plant Lehrmittel und Prüfungen"], symbols: ["cloud", "mail", "daten", "aufsicht"],
});
position("sek_fb_mint", "Fachbereich MINT", "Head of STEM", "sek_stv", "sek", {
  tasks: ["Leitet den Fachbereich", "Verantwortet Fachräume und Geräte"], symbols: ["cloud", "mail", "daten", "aufsicht", "schluessel"],
});
position("sek_sprache", "Lehrkraft Sprachen", "Language teacher", "sek_fb_sprachen", "sek", {
  count: 3, numbered: true, tasks: TEACHING, symbols: ["cloud", "mail", "daten", "aufsicht"],
});
position("sek_mint", "Lehrkraft MINT", "STEM teacher", "sek_fb_mint", "sek", {
  count: 3, numbered: true, tasks: TEACHING, symbols: ["cloud", "mail", "daten", "aufsicht"],
});
position("sek_klasse", "Klassenleitung", "Class teacher", "sek_leitung", "sek", {
  count: 6, numbered: true, tasks: ["Leitet die Klasse und das Klassenbuch", ...TEACHING], symbols: ["cloud", "mail", "daten", "aufsicht"],
});
position("sek_sozial", "Schulsozialarbeit", "School social worker", "sek_leitung", "sek", {
  marker: "endet", tasks: ["Berät Schülerinnen und Schüler", "Vermittelt bei Konflikten", "Arbeitet mit Eltern und Jugendamt"], symbols: ["mail", "daten", "seele", "schutz", "kinder"],
});
position("sek_berufs", "Berufsorientierung", "Career guidance", "sek_leitung", "sek", {
  marker: "neu", tasks: ["Organisiert Praktika", "Begleitet Bewerbungen"], symbols: ["mail", "cloud", "daten"],
});

// ---- All-day care
position("gt_leitung", "Leitung Ganztag & Hort", "Head of all-day care", "gesamtleitung", "ganztag", {
  tasks: ["Leitet Ganztag, Hort und Ferienbetreuung", "Plant Dienste und Elternkontakt"], symbols: ["cloud", "mail", "daten", "kinder", "aufsicht", "hilfe", "telefon"],
});
position("gt_betreuung", "Betreuungskraft", "Care worker", "gt_leitung", "ganztag", {
  count: 4, numbered: true, tasks: ["Betreut Kinder nach dem Unterricht", "Begleitet Mittagessen und Freispiel"], symbols: ["kinder", "aufsicht", "hilfe", "telefon"],
});
position("gt_hausaufgaben", "Hausaufgabenbetreuung", "Homework support", "gt_leitung", "ganztag", {
  count: 2, numbered: true, tasks: ["Begleitet die Hausaufgabenzeit"], symbols: ["kinder", "aufsicht", "daten"], marker: "gesucht", empty: true,
});

// ---- Kindergarten
position("kita_leitung", "Kitaleitung", "Head of kindergarten", "gesamtleitung", "kita", {
  tasks: ["Leitet die Kita", "Verantwortet Konzept, Team und Aufsichtsbehörde"], symbols: ["cloud", "mail", "daten", "schutz", "kinder", "aufsicht", "hilfe", "telefon"],
});
position("kita_gruppe", "Gruppenleitung", "Group leader", "kita_leitung", "kita", {
  count: 3, numbered: true, tasks: ["Leitet eine Kitagruppe", "Dokumentiert Entwicklung der Kinder"], symbols: ["mail", "daten", "kinder", "aufsicht", "hilfe"],
});
for (let g = 1; g <= 3; g++) {
  position(`kita_erz_g${g}`, "Erzieher/in", "Early childhood educator", `kita_gruppe_${g}`, "kita", {
    count: 2, numbered: false, tasks: ["Begleitet die Gruppe im Alltag", "Spielt, singt und betet mit den Kindern"], symbols: ["kinder", "aufsicht", "hilfe"],
  });
}
position("kita_praktikum", "Praktikant/in (FSJ)", "Intern (volunteer year)", "kita_leitung", "kita", {
  marker: "neu", tasks: ["Unterstützt im Gruppenalltag"], symbols: ["kinder", "aufsicht"],
});

// ---- Administration
position("verw_leitung", "Verwaltungsleitung", "Head of administration", "gesamtleitung", "verwaltung", {
  tasks: ["Leitet Sekretariat, Buchhaltung und Personal", "Verantwortet Verträge und Versicherungen"], symbols: ["cloud", "mail", "daten", "schutz", "finanzen", "endgeraet", "schluessel"],
});
position("verw_sekretariat", "Sekretariat", "Office", "verw_leitung", "verwaltung", {
  count: 2, numbered: true, tasks: ["Nimmt Anrufe und Besuch an", "Pflegt Schülerdaten und Krankmeldungen"], symbols: ["cloud", "mail", "daten", "telefon", "schutz"],
});
position("verw_buchhaltung", "Buchhaltung", "Accounting", "verw_leitung", "verwaltung", {
  tasks: ["Bucht Schulgeld und Rechnungen", "Bereitet Jahresabschluss vor"], symbols: ["cloud", "mail", "finanzen", "daten", "schutz"],
});
position("verw_personal", "Personalverwaltung", "HR administration", "verw_leitung", "verwaltung", {
  marker: "neu", tasks: ["Verwaltet Verträge und Zeiterfassung", "Bereitet Gehaltsabrechnung vor"], symbols: ["cloud", "mail", "daten", "schutz", "finanzen"],
});
position("verw_aufnahme", "Anmeldung & Aufnahme", "Admissions", "verw_leitung", "verwaltung", {
  tasks: ["Führt Aufnahmegespräche", "Verwaltet Wartelisten"], symbols: ["cloud", "mail", "daten", "schutz"],
});

// ---- Facility and IT services
position("it_admin", "IT-Administration", "IT administrator", "verw_leitung", "dienste", {
  tasks: ["Betreut Netzwerk, Geräte und Konten", "Richtet Zugänge ein und entzieht sie wieder", "Sichert Daten"], symbols: ["cloud", "mail", "daten", "schutz", "endgeraet", "schluessel"],
});
position("haus_leitung", "Leitung Haustechnik", "Head of facility", "verw_leitung", "dienste", {
  tasks: ["Plant Instandhaltung und Reinigung", "Verwaltet Schlüssel und Alarmanlage"], symbols: ["schluessel", "telefon", "hilfe"],
});
position("haus_meister", "Hausmeister/in", "Caretaker", "haus_leitung", "dienste", {
  count: 2, numbered: true, tasks: ["Repariert und wartet Gebäude und Außenanlagen"], symbols: ["schluessel", "telefon"],
});
position("haus_reinigung", "Reinigungskraft", "Cleaner", "haus_leitung", "dienste", {
  count: 3, numbered: true, tasks: ["Reinigt Klassenräume und Flure"], symbols: ["schluessel"],
});
position("kueche_leitung", "Küchenleitung", "Head of kitchen", "verw_leitung", "dienste", {
  tasks: ["Plant und kocht das Mittagessen", "Beachtet Allergien und Hygiene"], symbols: ["daten", "hilfe"],
});
position("kueche_hilfe", "Küchenhilfe", "Kitchen assistant", "kueche_leitung", "dienste", {
  count: 2, numbered: true, tasks: ["Bereitet Speisen vor", "Spült und räumt auf"], symbols: ["hilfe"],
});

// ---- Pastoral care
position("seel_leitung", "Schulseelsorge", "School chaplain", "gesamtleitung", "seelsorge", {
  tasks: ["Begleitet Kinder, Eltern und Team seelsorgerlich", "Gestaltet Andachten und Schulgottesdienste"], symbols: ["mail", "seele", "daten", "schutz", "telefon"],
});
position("seel_reli", "Religionslehrkraft", "Religion teacher", "seel_leitung", "seelsorge", {
  count: 2, numbered: true, tasks: ["Unterrichtet Religion", "Bereitet Andachten vor"], symbols: ["mail", "daten", "kinder", "aufsicht"],
});
position("seel_gebet", "Gebetskreis-Koordination", "Prayer circle coordinator", "seel_leitung", "seelsorge", {
  tasks: ["Koordiniert den Gebetskreis von Eltern und Team"], symbols: ["mail", "seele"], empty: true, marker: "gesucht",
});

// ---------------------------------------------------------------------------------------------
// Special cases: they check that display, search, filters and permissions also cope with "messy"
// data. All people are made up. Each case says briefly why it exists.
// ---------------------------------------------------------------------------------------------

/** Adds a person without a position (the position comes through assign()). */
function person(id: string, firstName: string, lastName: string, o: { active?: boolean; publicAllowed?: boolean } = {}) {
  people.push({ $id: id, organization_id: ORG, first_name: firstName, last_name: lastName, active: o.active ?? true, public_allowed: o.publicAllowed ?? false });
  return id;
}
/** Links a person with a position (percentage = share of the working time on this position). */
function assign(positionId: string, personId: string, percentage = 100) {
  assignments.push({ $id: `b_${positionId}_${personId}`, organization_id: ORG, position_id: positionId, person_id: personId, percentage });
}
/** Changes the percentage of an existing assignment (the first person of the position). */
function setPercentage(positionId: string, percentage: number): string {
  const assignment = assignments.find((a) => a.position_id === positionId);
  if (!assignment) throw new Error(`position ${positionId} is empty`);
  assignment.percentage = percentage;
  return String(assignment.person_id);
}
/** Hands an already filled position over to another person (the previous person is removed completely). */
function handOver(positionId: string, toPerson: string, percentage: number) {
  const assignment = assignments.find((a) => a.position_id === positionId);
  if (!assignment) throw new Error(`position ${positionId} is empty`);
  assignments.splice(assignments.indexOf(assignment), 1);
  people.splice(people.findIndex((p) => p.$id === assignment.person_id), 1);
  assign(positionId, toPerson, percentage);
}

// 1) One person with several positions in different departments (shares add up to 100 %):
//    the data protection officer is also the assistant and a STEM teacher → three cards, one person.
{
  const officer = setPercentage("datenschutz", 30);
  handOver("referent", officer, 30);
  handOver("sek_mint_1", officer, 40);
}

// 2) One person leads two areas across departments (60 % primary school, 40 % all-day care).
{
  const lead = setPercentage("gs_leitung", 60);
  handOver("gt_leitung", lead, 40);
}

// 3) Job sharing: one position, two people with 50 % each (two names on one card).
{
  setPercentage("gs_klasse_2", 50);
  assign("gs_klasse_2", person("person_teilen", "Johanna", "Weidenau", { publicAllowed: true }), 50);
}

// 4) Part time on only one position (share below 100 %, nothing else).
setPercentage("verw_buchhaltung", 50);

// 5) Inactive person (parental leave) on a filled position: hidden in the app, the position then
//    counts as empty – must not cause errors.
{
  const assignment = assignments.find((a) => a.position_id === "kita_praktikum")!;
  people.find((p) => p.$id === assignment.person_id)!.active = false;
}

// 6) People without a position: just hired (not placed yet) and former (inactive).
person("person_ohne_stelle", "Neele", "Frühauf");
person("person_ehemalig", "Gerd", "Altmann", { active: false });

// 7) Special characters and long names: hyphens, umlauts, accents, apostrophe, other scripts.
{
  const longName = person("person_lang", "Maria-Magdalena Charlotte", "Schmidt-Müller-Wiesenthal-Hohenlohe", { publicAllowed: true });
  position("sonder_namen", "Koordination Austauschprogramm mit Partnerschulen im Ausland und Gästebetreuung", "Exchange programme coordination", "gesamtleitung", "verwaltung", {
    empty: true, tasks: ["Plant Besuche und Unterkünfte"], symbols: ["mail", "daten"],
  });
  assign("sonder_namen", longName);
  const names: [string, string, string][] = [
    ["person_ae", "Ömer", "Çelik"], ["person_ze", "Zoë", "O'Brien"], ["person_cn", "伟", "张"], ["person_se", "Åsa", "Öberg-Ñuñez"],
  ];
  names.forEach(([id, firstName, lastName], i) => {
    person(id, firstName, lastName);
    position(`sonder_gast_${i + 1}`, `Gastlehrkraft ${i + 1}`, `Visiting teacher ${i + 1}`, "sonder_namen", "sek", { empty: true, symbols: ["aufsicht"] });
    assign(`sonder_gast_${i + 1}`, id);
  });
}

// 8) Very deep hierarchy (9 levels below "Jesus") and one position without any department.
{
  const DEEPEST_LEVEL = 8;
  let leader = "gesamtleitung";
  for (let level = 1; level <= DEEPEST_LEVEL; level++) {
    const positionId = `projekt_ebene_${level}`;
    position(positionId, level === 1 ? "Projektleitung Neubau Mensa" : `Teilprojekt Ebene ${level}`, level === 1 ? "Project lead new canteen" : `Sub-project level ${level}`, leader, level === 1 ? "verwaltung" : "dienste", {
      marker: level === DEEPEST_LEVEL ? "neu" : undefined,
    });
    leader = positionId;
  }
  position("ohne_abteilung", "Ehrenamtliche Vertrauensperson", "Volunteer contact person", "gesamtleitung", "", { symbols: ["seele", "schutz"] });
  positions.find((p) => p.$id === "ohne_abteilung")!.department_id = null; // no department: color and legend must cope with it
}

// 9) Very wide level: one lead with 14 direct reports (holiday care, freelancers).
position("ferien_honorar", "Honorarkraft Ferienbetreuung", "Holiday care freelancer", "gt_leitung", "ganztag", {
  count: 14, numbered: true, tasks: ["Betreut Kinder in den Ferien"], symbols: ["kinder", "aufsicht"],
});

// 10) A second "root" under Jesus: the parents' council (volunteers), with reports.
position("elternbeirat", "Elternbeirat – Vorsitz", "Parents' council – chair", null, "traeger", { symbols: ["mail"] });
position("elternbeirat_klasse", "Klassenelternsprecher/in", "Class parent representative", "elternbeirat", "traeger", { count: 5, numbered: true });

// 11) All twelve symbols on one position (the display must not overflow) and a title only in
//     German (no English text → falls back to German).
position("alle_symbole", "Mädchen für alles", "Jack of all trades", "gesamtleitung", "dienste", {
  tasks: ["Springt überall ein", "Hat Zugang zu allem"], symbols: ["cloud", "mail", "daten", "schutz", "schluessel", "endgeraet", "telefon", "kinder", "hilfe", "finanzen", "seele", "aufsicht"],
});
positions.find((p) => p.$id === "alle_symbole")!.title_i18n = i18n("Mädchen für alles"); // German only, no "en"

// 12) One person works on four positions (25 % each) – searching for her must find all four cards.
{
  const many = person("person_vielfach", "Rahel", "Quellenthal", { publicAllowed: true });
  for (const positionId of ["seel_reli_1", "seel_reli_2", "sek_klasse_3", "gt_betreuung_1"]) handOver(positionId, many, 25);
}

const data = {
  organization: [{
    $id: ORG, name: "FES Beispielstadt (Dummy-Daten)", data_source: "manual",
    languages: ["de", "en"], default_language: "de",
    root_label_i18n: i18n("Jesus", "Jesus"),
  }],
  departments, symbols, markers, positions, people, assignments,
};
// IDs are unique per table for the whole project. So that the FES data can sit next to other
// sample data (e.g. the Musterschule) in the same database, all tables (symbols and markers too)
// get the prefix "fes_".
const P = <T extends Row[string]>(id: T): T => (id == null || id === "" ? id : (`fes_${id}` as T));
for (const d of departments) d.$id = P(d.$id);
for (const y of symbols) y.$id = P(y.$id);
for (const m of markers) m.$id = P(m.$id);
for (const p of positions) {
  p.$id = P(p.$id);
  p.led_by = P(p.led_by);
  p.department_id = P(p.department_id);
  p.marker_id = P(p.marker_id);
  p.symbols = (p.symbols as string[]).map(P);
}
for (const p of people) p.$id = P(p.$id);
for (const a of assignments) {
  a.$id = P(a.$id);
  a.position_id = P(a.position_id);
  a.person_id = P(a.person_id);
}
mkdirSync(dirname(outputFile), { recursive: true });
writeFileSync(outputFile, JSON.stringify(data) + "\n", "utf8");
console.log(`FES test data: ${positions.length} positions, ${people.length} people, ${positions.length - assignments.length} empty → ${outputFile}`);
