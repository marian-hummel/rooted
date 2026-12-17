// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Creates the large sample org chart "Sample Christian Organization" (a MADE-UP Christian
// school with association, administration, primary school, secondary school, all-day care,
// kindergarten, facility and IT services, and pastoral care). All names are made up.
//
// Run it (no extra library):  bun scripts/create-test-data-large.ts
// It writes scripts/test-data/sample-org.json in the row format of the Appwrite tables.
// IDs are English; the German titles and texts stay, because German is a supported UI language.
// The result is always the same (no randomness).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const outputFile = resolve(dirname(fileURLToPath(import.meta.url)), "test-data", "sample-org.json");
const ORG = "sample_org";

const FIRST_NAMES = ["Anna", "Ben", "Clara", "David", "Eva", "Felix", "Greta", "Hannes", "Ida", "Jonas", "Klara", "Lukas", "Mia", "Noah", "Olivia", "Paul", "Rahel", "Samuel", "Tabea", "Urs", "Vera", "Willi", "Xenia", "Yannick", "Zoe", "Elias", "Lea", "Tim"];
const LAST_NAMES = ["Ahorn", "Birke", "Clemens", "Dorn", "Eller", "Fichte", "Gramm", "Hasel", "Iller", "Jost", "Kiefer", "Linde", "Mohr", "Nuss", "Olm", "Pappel", "Quell", "Reiser", "Sauer", "Tanne", "Ulme", "Vogt", "Weide", "Zeller", "Brunner", "Erle", "Falk", "Lerch"];
const i18n = (de: string, en?: string) => JSON.stringify(en ? { de, en } : { de });

const departments = [
  ["association", "Trägerverein", "Association", "#37474f"],
  ["administration", "Verwaltung", "Administration", "#6a1b9a"],
  ["primary", "Grundschule", "Primary school", "#2e7d32"],
  ["secondary", "Sekundarstufe", "Secondary school", "#1565c0"],
  ["all_day", "Ganztag & Hort", "All-day care", "#ef6c00"],
  ["kindergarten", "Kita", "Kindergarten", "#c2185b"],
  ["services", "Haus- & IT-Dienste", "Facility & IT", "#795548"],
  ["pastoral", "Seelsorge", "Pastoral care", "#00838f"],
].map(([id, de, en, color], i) => ({ $id: id, organization_id: ORG, name_i18n: i18n(de, en), color, sort_order: i + 1 }));

// Free to choose: every organization picks its own symbols and their meaning.
// The second value is the icon name (`shape`, keys of the app's icon list).
const symbols = [
  ["cloud", "cloud", "Hat Cloud-Zugang", "Has cloud access", "#1565c0"],
  ["mail", "mail", "Braucht E-Mail-Zugang", "Needs e-mail access", "#4b5563"],
  ["personal_data", "person", "Arbeitet mit personenbezogenen Daten", "Works with personal data", "#6a1b9a"],
  ["privacy_training", "shield", "Datenschutz-Schulung nötig", "Data protection training required", "#2e7d32"],
  ["keys", "key", "Hat Schlüsselgewalt (Gebäude)", "Has building keys", "#795548"],
  ["device", "laptop", "Dienstgerät (Laptop/Tablet)", "Work device (laptop/tablet)", "#4b5563"],
  ["phone", "phone", "Dienst-Telefon", "Work phone", "#4b5563"],
  ["children", "group", "Arbeitet direkt mit Kindern", "Works directly with children", "#ef6c00"],
  ["first_aid", "first_aid", "Ersthelfer/in", "First aider", "#c62828"],
  ["finances", "money", "Zugriff auf Finanzen", "Access to finances", "#b8860b"],
  ["confidential", "heart", "Seelsorgerische Schweigepflicht", "Pastoral confidentiality", "#c2185b"],
  ["supervision", "eye", "Aufsichtspflicht", "Duty of supervision", "#00838f"],
].map(([id, shape, de, en, color], i) => ({ $id: id, organization_id: ORG, label_i18n: i18n(de, en), shape, color, sort_order: i + 1 }));

const markers = [
  ["new", "neu", "new", "#2e7d32"],
  ["leaving", "hört auf", "leaving", "#ef6c00"],
  ["wanted", "gesucht", "wanted", "#1a237e"],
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
  /** Marker, e.g. "new". */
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
    assignments.push({ $id: `a_${positionId}`, organization_id: ORG, position_id: positionId, person_id: personId, percentage: 100 });
  }
}

const TEACHING = ["Unterrichtet seine Fächer", "Führt Noten und Dokumentation", "Begleitet Elterngespräche"];

// ---- Association (Trägerverein)
position("board_chair", "Vorstandsvorsitz", "Chair of the board", null, "association", {
  tasks: ["Vertritt den Trägerverein nach außen", "Leitet Vorstandssitzungen und Mitgliederversammlung", "Begleitet und berät die Gesamtleitung"],
  symbols: ["mail", "personal_data", "finances"],
});
position("board_finance", "Vorstand Finanzen", "Board: finances", "board_chair", "association", {
  tasks: ["Verantwortet Haushalt und Schulgeld", "Prüft Jahresabschluss mit der Verwaltung"], symbols: ["mail", "finances", "personal_data", "cloud"],
});
position("board_education", "Vorstand Pädagogik", "Board: education", "board_chair", "association", {
  tasks: ["Begleitet das pädagogische Konzept", "Ansprechperson für Eltern und Kollegium"], symbols: ["mail"],
});
position("board_staff", "Vorstand Personal", "Board: staff", "board_chair", "association", {
  tasks: ["Begleitet Einstellungen und Verträge", "Ansprechperson bei Konflikten"], symbols: ["mail", "personal_data", "privacy_training"], marker: "leaving",
});

// ---- Head of school and staff positions
position("head", "Gesamtschulleitung", "Head of school", "board_chair", "administration", {
  tasks: ["Leitet die gesamte Schule im Auftrag des Vorstands", "Führt die Schulleitungen der Bereiche", "Vertritt die Schule gegenüber Behörden"],
  symbols: ["cloud", "mail", "personal_data", "privacy_training", "device", "phone", "keys"],
});
position("privacy_officer", "Datenschutzbeauftragte/r", "Data protection officer", "head", "administration", {
  tasks: ["Berät zu Datenschutz und Verarbeitungsverzeichnis", "Schult Mitarbeitende", "Meldet und dokumentiert Vorfälle"], symbols: ["mail", "personal_data", "privacy_training", "cloud"],
});
position("head_assistant", "Referent/in der Gesamtleitung", "Assistant to head of school", "head", "administration", {
  tasks: ["Bereitet Sitzungen und Beschlüsse vor", "Koordiniert Projekte zwischen den Bereichen"], symbols: ["cloud", "mail", "personal_data", "device"], marker: "new",
});

// ---- Primary school
position("ps_head", "Schulleitung Grundschule", "Head of primary school", "head", "primary", {
  tasks: ["Leitet die Grundschule", "Führt Klassenleitungen und Fachkräfte", "Verantwortet Einschulung und Elternarbeit"], symbols: ["cloud", "mail", "personal_data", "privacy_training", "device", "children", "supervision", "first_aid"],
});
position("ps_deputy", "Stellv. Schulleitung GS", "Deputy head GS", "ps_head", "primary", {
  tasks: ["Vertritt die Schulleitung", "Erstellt Stunden- und Vertretungsplan"], symbols: ["cloud", "mail", "personal_data", "children", "supervision"],
});
position("ps_class", "Klassenleitung", "Class teacher", "ps_deputy", "primary", {
  count: 4, numbered: true, tasks: ["Leitet die Klasse und das Klassenbuch", ...TEACHING], symbols: ["cloud", "mail", "personal_data", "children", "supervision"],
});
position("ps_subject", "Fachlehrkraft", "Subject teacher", "ps_head", "primary", {
  count: 3, numbered: true, tasks: TEACHING, symbols: ["mail", "personal_data", "children", "supervision"],
});
position("ps_support", "Förderlehrkraft", "Learning support teacher", "ps_head", "primary", {
  empty: true, marker: "wanted", tasks: ["Fördert Kinder mit Lernschwierigkeiten", "Arbeitet eng mit den Klassenleitungen"], symbols: ["mail", "personal_data", "children", "privacy_training"],
});
position("ps_aide", "Schulbegleitung", "School assistant", "ps_class_1", "primary", {
  count: 2, numbered: true, tasks: ["Begleitet einzelne Kinder im Schulalltag", "Unterstützt bei Alltagsaufgaben"], symbols: ["children", "supervision", "personal_data"],
});

// ---- Secondary school
position("sec_head", "Schulleitung Sekundarstufe", "Head of secondary school", "head", "secondary", {
  tasks: ["Leitet die Sekundarstufe", "Verantwortet Prüfungen und Abschlüsse", "Führt Fachbereichsleitungen"], symbols: ["cloud", "mail", "personal_data", "privacy_training", "device", "supervision", "first_aid"],
});
position("sec_deputy", "Stellv. Schulleitung Sek", "Deputy head Sek", "sec_head", "secondary", {
  tasks: ["Vertritt die Schulleitung", "Koordiniert Vertretungen und Klassenfahrten"], symbols: ["cloud", "mail", "personal_data", "supervision"],
});
position("sec_lang_head", "Fachbereich Sprachen", "Head of languages", "sec_deputy", "secondary", {
  tasks: ["Leitet den Fachbereich", "Plant Lehrmittel und Prüfungen"], symbols: ["cloud", "mail", "personal_data", "supervision"],
});
position("sec_stem_head", "Fachbereich MINT", "Head of STEM", "sec_deputy", "secondary", {
  tasks: ["Leitet den Fachbereich", "Verantwortet Fachräume und Geräte"], symbols: ["cloud", "mail", "personal_data", "supervision", "keys"],
});
position("sec_lang", "Lehrkraft Sprachen", "Language teacher", "sec_lang_head", "secondary", {
  count: 3, numbered: true, tasks: TEACHING, symbols: ["cloud", "mail", "personal_data", "supervision"],
});
position("sec_stem", "Lehrkraft MINT", "STEM teacher", "sec_stem_head", "secondary", {
  count: 3, numbered: true, tasks: TEACHING, symbols: ["cloud", "mail", "personal_data", "supervision"],
});
position("sec_class", "Klassenleitung", "Class teacher", "sec_head", "secondary", {
  count: 6, numbered: true, tasks: ["Leitet die Klasse und das Klassenbuch", ...TEACHING], symbols: ["cloud", "mail", "personal_data", "supervision"],
});
position("sec_social", "Schulsozialarbeit", "School social worker", "sec_head", "secondary", {
  marker: "leaving", tasks: ["Berät Schülerinnen und Schüler", "Vermittelt bei Konflikten", "Arbeitet mit Eltern und Jugendamt"], symbols: ["mail", "personal_data", "confidential", "privacy_training", "children"],
});
position("sec_career", "Berufsorientierung", "Career guidance", "sec_head", "secondary", {
  marker: "new", tasks: ["Organisiert Praktika", "Begleitet Bewerbungen"], symbols: ["mail", "cloud", "personal_data"],
});

// ---- All-day care
position("care_head", "Leitung Ganztag & Hort", "Head of all-day care", "head", "all_day", {
  tasks: ["Leitet Ganztag, Hort und Ferienbetreuung", "Plant Dienste und Elternkontakt"], symbols: ["cloud", "mail", "personal_data", "children", "supervision", "first_aid", "phone"],
});
position("care_worker", "Betreuungskraft", "Care worker", "care_head", "all_day", {
  count: 4, numbered: true, tasks: ["Betreut Kinder nach dem Unterricht", "Begleitet Mittagessen und Freispiel"], symbols: ["children", "supervision", "first_aid", "phone"],
});
position("care_homework", "Hausaufgabenbetreuung", "Homework support", "care_head", "all_day", {
  count: 2, numbered: true, tasks: ["Begleitet die Hausaufgabenzeit"], symbols: ["children", "supervision", "personal_data"], marker: "wanted", empty: true,
});

// ---- Kindergarten
position("kg_head", "Kitaleitung", "Head of kindergarten", "head", "kindergarten", {
  tasks: ["Leitet die Kita", "Verantwortet Konzept, Team und Aufsichtsbehörde"], symbols: ["cloud", "mail", "personal_data", "privacy_training", "children", "supervision", "first_aid", "phone"],
});
position("kg_group", "Gruppenleitung", "Group leader", "kg_head", "kindergarten", {
  count: 3, numbered: true, tasks: ["Leitet eine Kitagruppe", "Dokumentiert Entwicklung der Kinder"], symbols: ["mail", "personal_data", "children", "supervision", "first_aid"],
});
for (let g = 1; g <= 3; g++) {
  position(`kg_educator_g${g}`, "Erzieher/in", "Early childhood educator", `kg_group_${g}`, "kindergarten", {
    count: 2, numbered: false, tasks: ["Begleitet die Gruppe im Alltag", "Spielt, singt und betet mit den Kindern"], symbols: ["children", "supervision", "first_aid"],
  });
}
position("kg_intern", "Praktikant/in (FSJ)", "Intern (volunteer year)", "kg_head", "kindergarten", {
  marker: "new", tasks: ["Unterstützt im Gruppenalltag"], symbols: ["children", "supervision"],
});

// ---- Administration
position("admin_head", "Verwaltungsleitung", "Head of administration", "head", "administration", {
  tasks: ["Leitet Sekretariat, Buchhaltung und Personal", "Verantwortet Verträge und Versicherungen"], symbols: ["cloud", "mail", "personal_data", "privacy_training", "finances", "device", "keys"],
});
position("admin_office", "Sekretariat", "Office", "admin_head", "administration", {
  count: 2, numbered: true, tasks: ["Nimmt Anrufe und Besuch an", "Pflegt Schülerdaten und Krankmeldungen"], symbols: ["cloud", "mail", "personal_data", "phone", "privacy_training"],
});
position("admin_accounting", "Buchhaltung", "Accounting", "admin_head", "administration", {
  tasks: ["Bucht Schulgeld und Rechnungen", "Bereitet Jahresabschluss vor"], symbols: ["cloud", "mail", "finances", "personal_data", "privacy_training"],
});
position("admin_hr", "Personalverwaltung", "HR administration", "admin_head", "administration", {
  marker: "new", tasks: ["Verwaltet Verträge und Zeiterfassung", "Bereitet Gehaltsabrechnung vor"], symbols: ["cloud", "mail", "personal_data", "privacy_training", "finances"],
});
position("admin_admissions", "Anmeldung & Aufnahme", "Admissions", "admin_head", "administration", {
  tasks: ["Führt Aufnahmegespräche", "Verwaltet Wartelisten"], symbols: ["cloud", "mail", "personal_data", "privacy_training"],
});

// ---- Facility and IT services
position("it_admin", "IT-Administration", "IT administrator", "admin_head", "services", {
  tasks: ["Betreut Netzwerk, Geräte und Konten", "Richtet Zugänge ein und entzieht sie wieder", "Sichert Daten"], symbols: ["cloud", "mail", "personal_data", "privacy_training", "device", "keys"],
});
position("facility_head", "Leitung Haustechnik", "Head of facility", "admin_head", "services", {
  tasks: ["Plant Instandhaltung und Reinigung", "Verwaltet Schlüssel und Alarmanlage"], symbols: ["keys", "phone", "first_aid"],
});
position("caretaker", "Hausmeister/in", "Caretaker", "facility_head", "services", {
  count: 2, numbered: true, tasks: ["Repariert und wartet Gebäude und Außenanlagen"], symbols: ["keys", "phone"],
});
position("cleaner", "Reinigungskraft", "Cleaner", "facility_head", "services", {
  count: 3, numbered: true, tasks: ["Reinigt Klassenräume und Flure"], symbols: ["keys"],
});
position("kitchen_head", "Küchenleitung", "Head of kitchen", "admin_head", "services", {
  tasks: ["Plant und kocht das Mittagessen", "Beachtet Allergien und Hygiene"], symbols: ["personal_data", "first_aid"],
});
position("kitchen_aide", "Küchenhilfe", "Kitchen assistant", "kitchen_head", "services", {
  count: 2, numbered: true, tasks: ["Bereitet Speisen vor", "Spült und räumt auf"], symbols: ["first_aid"],
});

// ---- Pastoral care
position("chaplain", "Schulseelsorge", "School chaplain", "head", "pastoral", {
  tasks: ["Begleitet Kinder, Eltern und Team seelsorgerlich", "Gestaltet Andachten und Schulgottesdienste"], symbols: ["mail", "confidential", "personal_data", "privacy_training", "phone"],
});
position("religion", "Religionslehrkraft", "Religion teacher", "chaplain", "pastoral", {
  count: 2, numbered: true, tasks: ["Unterrichtet Religion", "Bereitet Andachten vor"], symbols: ["mail", "personal_data", "children", "supervision"],
});
position("prayer", "Gebetskreis-Koordination", "Prayer circle coordinator", "chaplain", "pastoral", {
  tasks: ["Koordiniert den Gebetskreis von Eltern und Team"], symbols: ["mail", "confidential"], empty: true, marker: "wanted",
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
  assignments.push({ $id: `a_${positionId}_${personId}`, organization_id: ORG, position_id: positionId, person_id: personId, percentage });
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
  const officer = setPercentage("privacy_officer", 30);
  handOver("head_assistant", officer, 30);
  handOver("sec_stem_1", officer, 40);
}

// 2) One person leads two areas across departments (60 % primary school, 40 % all-day care).
{
  const lead = setPercentage("ps_head", 60);
  handOver("care_head", lead, 40);
}

// 3) Job sharing: one position, two people with 50 % each (two names on one card).
{
  setPercentage("ps_class_2", 50);
  assign("ps_class_2", person("person_shared", "Johanna", "Weidenau", { publicAllowed: true }), 50);
}

// 4) Part time on only one position (share below 100 %, nothing else).
setPercentage("admin_accounting", 50);

// 5) Inactive person (parental leave) on a filled position: hidden in the app, the position then
//    counts as empty – must not cause errors.
{
  const assignment = assignments.find((a) => a.position_id === "kg_intern")!;
  people.find((p) => p.$id === assignment.person_id)!.active = false;
}

// 6) People without a position: just hired (not placed yet) and former (inactive).
person("person_unplaced", "Neele", "Frühauf");
person("person_former", "Gerd", "Altmann", { active: false });

// 7) Special characters and long names: hyphens, umlauts, accents, apostrophe, other scripts.
{
  const longName = person("person_long", "Maria-Magdalena Charlotte", "Schmidt-Müller-Wiesenthal-Hohenlohe", { publicAllowed: true });
  position("exchange", "Koordination Austauschprogramm mit Partnerschulen im Ausland und Gästebetreuung", "Exchange programme coordination", "head", "administration", {
    empty: true, tasks: ["Plant Besuche und Unterkünfte"], symbols: ["mail", "personal_data"],
  });
  assign("exchange", longName);
  const names: [string, string, string][] = [
    ["person_ae", "Ömer", "Çelik"], ["person_ze", "Zoë", "O'Brien"], ["person_cn", "伟", "张"], ["person_se", "Åsa", "Öberg-Ñuñez"],
  ];
  names.forEach(([id, firstName, lastName], i) => {
    person(id, firstName, lastName);
    position(`guest_${i + 1}`, `Gastlehrkraft ${i + 1}`, `Visiting teacher ${i + 1}`, "exchange", "secondary", { empty: true, symbols: ["supervision"] });
    assign(`guest_${i + 1}`, id);
  });
}

// 8) Very deep hierarchy (9 levels below "Jesus") and one position without any department.
{
  const DEEPEST_LEVEL = 8;
  let leader = "head";
  for (let level = 1; level <= DEEPEST_LEVEL; level++) {
    const positionId = `project_level_${level}`;
    position(positionId, level === 1 ? "Projektleitung Neubau Mensa" : `Teilprojekt Ebene ${level}`, level === 1 ? "Project lead new canteen" : `Sub-project level ${level}`, leader, level === 1 ? "administration" : "services", {
      marker: level === DEEPEST_LEVEL ? "new" : undefined,
    });
    leader = positionId;
  }
  position("no_department", "Ehrenamtliche Vertrauensperson", "Volunteer contact person", "head", "", { symbols: ["confidential", "privacy_training"] });
  positions.find((p) => p.$id === "no_department")!.department_id = null; // no department: color and legend must cope with it
}

// 9) Very wide level: one lead with 14 direct reports (holiday care, freelancers).
position("holiday", "Honorarkraft Ferienbetreuung", "Holiday care freelancer", "care_head", "all_day", {
  count: 14, numbered: true, tasks: ["Betreut Kinder in den Ferien"], symbols: ["children", "supervision"],
});

// 10) A second "root" under Jesus: the parents' council (volunteers), with reports.
position("parents_chair", "Elternbeirat – Vorsitz", "Parents' council – chair", null, "association", { symbols: ["mail"] });
position("parents_class", "Klassenelternsprecher/in", "Class parent representative", "parents_chair", "association", { count: 5, numbered: true });

// 11) All twelve symbols on one position (the display must not overflow) and a title only in
//     German (no English text → falls back to German).
position("all_symbols", "Mädchen für alles", "Jack of all trades", "head", "services", {
  tasks: ["Springt überall ein", "Hat Zugang zu allem"], symbols: ["cloud", "mail", "personal_data", "privacy_training", "keys", "device", "phone", "children", "first_aid", "finances", "confidential", "supervision"],
});
positions.find((p) => p.$id === "all_symbols")!.title_i18n = i18n("Mädchen für alles"); // German only, no "en"

// 12) One person works on four positions (25 % each) – searching for her must find all four cards.
{
  const many = person("person_many", "Rahel", "Quellenthal", { publicAllowed: true });
  for (const positionId of ["religion_1", "religion_2", "sec_class_3", "care_worker_1"]) handOver(positionId, many, 25);
}

const data = {
  organization: [{
    $id: ORG, name: "Sample Christian Organization (made-up data)", data_source: "manual",
    languages: ["de", "en"], default_language: "de",
    root_label_i18n: i18n("Jesus", "Jesus"),
  }],
  departments, symbols, markers, positions, people, assignments,
};
// IDs are unique per table for the whole project. So that this data can sit next to other
// sample data (e.g. the sample school) in the same database, all tables (symbols and markers too)
// get the prefix "sample_".
const P = <T extends Row[string]>(id: T): T => (id == null || id === "" ? id : (`sample_${id}` as T));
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
console.log(`Sample organization test data: ${positions.length} positions, ${people.length} people, ${positions.length - assignments.length} empty → ${outputFile}`);
