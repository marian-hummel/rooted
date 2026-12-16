// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ladeKernAusBytes } from "../src/lib/kern";
import { alleKnoten, elternKarte, normalisiere, suche, vorfahren } from "../src/lib/suche";
import { aendereStelle, fuegeStelleEin, loescheStelle, neueKennung, setzePerson, setzeI18n } from "../src/lib/bearbeiten";

const fes = JSON.parse(readFileSync(new URL("../../scripts/testdaten/fes.json", import.meta.url), "utf8").replaceAll('"fes_', '"')) // Vorsilbe fes_ der Kennungen entfernen (nur für kurze Testkennungen);
const daten = { ...fes, einrichtung: fes.einrichtung[0] };
// Baum und Einwilligung kommen aus dem Rust-Kern (WebAssembly), wie in der App (Issue #119).
const kern = ladeKernAusBytes(readFileSync(new URL("../public/kern/kern_bg.wasm", import.meta.url)));
const { baueBaum } = kern;
const reduziere = (roh: Parameters<typeof kern.reduziere>[0], { nurMitEinwilligung = true } = {}) => kern.reduziere(roh, nurMitEinwilligung);
const baum = () => baueBaum(daten, "de", "de");
const kn = () => alleKnoten(baum().wurzeln);

/** Suche mit Kriterium: liefert immer eine Menge (null wäre hier ein Fehler). */
function treffer(...args: Parameters<typeof suche>): Set<string> {
  const t = suche(...args);
  assert.ok(t, "Suche ohne Kriterium");
  return t;
}

test("Normalisieren: Groß-/Kleinschreibung, Umlaute und ß", () => {
  assert.equal(normalisiere("Schüler ÄÖÜ Straße"), "schuler aou strasse");
});

test("Suche: Position, Name, Aufgabe, Symbol-Text, Abteilung und Markierung werden gefunden", () => {
  const k = kn();
  assert.ok(treffer(k, { text: "hausmeister" }).size >= 2);
  assert.ok(treffer(k, { text: "schuelerinnen" }).has("sek_sozial"), "Aufgabentext, ae/ue-Schreibweise");
  assert.ok(treffer(k, { text: "personenbezogenen daten" }).size > 10, "Symbol-Erklärung, mehrere Wörter");
  assert.ok(treffer(k, { text: "ganztag" }).has("gt_leitung"), "Abteilung");
  assert.ok(treffer(k, { text: "gesucht" }).has("gs_foerder"), "Markierung");
  const vorname = baum().wurzeln[0].personen[0].vorname;
  assert.ok(treffer(k, { text: vorname }).has("vorstand"), "Vorname");
});

test("Suche: ohne Kriterium null, Filter-Gruppen sind „und“, innerhalb „oder“", () => {
  const k = kn();
  assert.equal(suche(k, { text: "  " }), null);
  const nurSek = treffer(k, { abteilungen: new Set(["sek"]) });
  assert.ok([...nurSek].every((id) => k.get(id)?.abteilungId === "sek"));
  const sekUndGesucht = treffer(k, { abteilungen: new Set(["sek", "grundschule"]), markierungen: new Set(["gesucht"]) });
  assert.deepEqual([...sekUndGesucht], ["gs_foerder"]);
  // Unbesetzt = ohne aktive Person. Erwartung aus den Daten abgeleitet (Sonderfälle: geteilte Stellen,
  // Personen mit mehreren Stellen und inaktive Personen verändern die Zählung gegenüber „Stellen − Personen“).
  const aktiv = new Set(daten.personen.filter((p: { aktiv?: boolean }) => p.aktiv !== false).map((p: { $id: string }) => p.$id));
  const besetzt = new Set(daten.besetzungen.filter((b: { person_id: string }) => aktiv.has(b.person_id)).map((b: { stelle_id: string }) => b.stelle_id));
  const frei = treffer(k, { status: "unbesetzt" });
  assert.equal(frei.size, daten.stellen.length - besetzt.size);
  assert.ok(frei.has("kita_praktikum"), "inaktive Person (Elternzeit) gilt als unbesetzt");
  assert.equal(treffer(k, { status: "besetzt" }).size, besetzt.size);
  assert.equal(treffer(k, { text: "gibtesnicht" }).size, 0);
});

test("Suche: Vorfahren der Treffer werden bestimmt (zum Aufklappen)", () => {
  const eltern = elternKarte(baum().wurzeln);
  const v = vorfahren(new Set(["gs_klasse_1"]), eltern);
  for (const id of ["gs_stv", "gs_leitung", "gesamtleitung", "vorstand"]) assert.ok(v.has(id), id);
  assert.ok(!v.has("gs_klasse_1"));
});

test("Suche: bleibt bei 50.000 Knoten schnell", () => {
  const stellen = Array.from({ length: 50000 }, (_, i) => ({ $id: `s${i}`, titel_i18n: `{"de":"Stelle ${i}"}`, geleitet_von: i ? `s${Math.floor((i - 1) / 5)}` : null }));
  const b = baueBaum({ stellen }, "de", "de");
  const start = Date.now();
  const t = treffer(alleKnoten(b.wurzeln), { text: "stelle 4999" });
  assert.ok(t.size >= 1);
  assert.ok(Date.now() - start < 3000);
});

test("Bearbeiten: Stelle einfügen, ändern, besetzen, löschen – ohne die Eingabe zu verändern", () => {
  const original = JSON.stringify(daten);
  let r = fuegeStelleEin(daten, { elternId: "gs_leitung", sprache: "de", titel: "Neue Lehrkraft" });
  assert.ok(r.id && r.id.length <= 36);
  assert.equal(JSON.stringify(daten), original, "Eingabe bleibt unverändert");
  let d = r.daten;
  assert.equal(d.stellen.find((s) => s.$id === r.id)?.abteilung_id, "grundschule", "erbt die Abteilung der Leitung");
  d = aendereStelle(d, r.id, { aufgaben: "Eins\nZwei", markierungId: "neu", symbole: ["cloud", "mail"], abteilungId: "kita" }, "de");
  d = setzePerson(d, r.id, "Max", "Muster");
  const b = baueBaum(d, "de", "de");
  const k = alleKnoten(b.wurzeln).get(r.id);
  assert.ok(k);
  assert.deepEqual(k.aufgaben, ["Eins", "Zwei"]);
  assert.equal(k.personen[0].vorname, "Max");
  assert.equal(k.markierung?.id, "neu");
  assert.equal(k.abteilungId, "kita");
  d = setzePerson(d, r.id, "", "");
  assert.equal(alleKnoten(baueBaum(d, "de", "de").wurzeln).get(r.id)?.personen.length, 0, "leere Namen machen die Stelle unbesetzt");
  const geloescht = loescheStelle(d, "gs_stv");
  const b2 = alleKnoten(baueBaum(geloescht, "de", "de").wurzeln);
  assert.ok(!b2.has("gs_stv"));
  assert.equal(b2.get("gs_klasse_1")?.personen.length, 1);
  assert.equal(geloescht.stellen.find((s) => s.$id === "gs_klasse_1")?.geleitet_von, "gs_leitung", "Unterstellte rücken auf");
  assert.equal(baueBaum(geloescht, "de", "de").nichtErreichbar, 0);
});

test("Bearbeiten: Grenzen, andere Sprachen bleiben, unbekannte Leitung wird abgelehnt", () => {
  const lang = "x".repeat(5000);
  let r = fuegeStelleEin(daten, { elternId: null, sprache: "de", titel: lang });
  const t = JSON.parse(r.daten.stellen.at(-1)?.titel_i18n ?? "{}").de;
  assert.equal(t.length, 120);
  assert.equal(fuegeStelleEin(daten, { elternId: "gibt-es-nicht", sprache: "de", titel: "x" }).id, null);
  const d = aendereStelle(daten, "gf" in {} ? "gf" : "gesamtleitung", { titel: "Gesamtleitung neu" }, "de");
  const titel = JSON.parse(d.stellen.find((s) => s.$id === "gesamtleitung")?.titel_i18n ?? "{}");
  assert.equal(titel.de, "Gesamtleitung neu");
  assert.equal(titel.en, "Head of school", "englischer Titel bleibt erhalten");
  const viele = aendereStelle(daten, "gesamtleitung", { aufgaben: Array.from({ length: 100 }, (_, i) => `z${i}`).join("\n") }, "de");
  assert.ok(JSON.parse(viele.stellen.find((s) => s.$id === "gesamtleitung")?.aufgaben_i18n ?? "{}").de.split("\n").length <= 20);
  assert.equal(setzeI18n('{"de":"a","en":"b"}', "de", ""), '{"en":"b"}');
  assert.match(neueKennung(daten), /^neu_\d+$/);
});

// ---------- Einstellungen und Datensparsamkeit ----------
import { alsStil, helligkeit, leseEinstellungen, MAX_LOGO_BYTES, SCHRIFTEN, STANDARD, waehleBrowserSprache } from "../src/lib/einstellungen";

test("Einstellungen: ungültige oder bösartige Werte fallen auf den Standard zurück", () => {
  assert.deepEqual(leseEinstellungen("kaputt"), STANDARD);
  assert.deepEqual(leseEinstellungen("[]"), STANDARD);
  const boes = leseEinstellungen(JSON.stringify({
    schriftTitel: "https://fremd.example/font.woff", schriftNamen: "__proto__",
    farben: { akzent: "red; background:url(//x)", hintergrund: "#12345", linien: "#GGGGGG", text: "expression(1)" },
    logo: "https://fremd.example/logo.png", sprachen: ["de", "../../etc", 5, "en"],
  }));
  assert.equal(boes.baumstil, "baum", "unbekannter Stil fällt auf den Standard zurück");
  assert.equal(leseEinstellungen(JSON.stringify({ baumstil: "schlicht" })).baumstil, "schlicht");
  assert.equal(leseEinstellungen(JSON.stringify({ baumstil: "<script>" })).baumstil, "baum");
  assert.equal(boes.schriftTitel, "system");
  assert.equal(boes.schriftNamen, "system");
  assert.deepEqual(boes.farben, STANDARD.farben);
  assert.equal(boes.logo, null, "nur Daten-Bilder, nie fremde Adressen");
  assert.deepEqual(boes.sprachen, ["de", "en"]);
  assert.equal(leseEinstellungen('{"logo":"data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="}').logo !== null, true);
  assert.equal(leseEinstellungen('{"logo":"data:text/html;base64,PHNjcmlwdD4="}').logo, null, "HTML als Logo wird abgelehnt");
  assert.equal(leseEinstellungen(JSON.stringify({ logo: "data:image/png;base64," + "A".repeat(MAX_LOGO_BYTES * 2) })).logo, null, "zu große Logos werden abgelehnt");
});

test("Einstellungen: gültige Werte bleiben, CSS-Variablen sind vollständig", () => {
  const e = leseEinstellungen(JSON.stringify({ schriftTitel: "serif", schriftNamen: "rund", farben: { akzent: "#112233", hintergrund: "#111827", linien: "#4b5563", text: "#ffffff" } }));
  assert.equal(e.schriftTitel, "serif");
  const stil = alsStil(e);
  assert.equal(stil["--akzent"], "#112233");
  assert.equal(stil["--schrift-titel"], SCHRIFTEN.serif.stack);
  assert.equal(stil["--papier"], "#1f2937", "dunkler Hintergrund → dunkles Papier");
  assert.ok(helligkeit("#ffffff") > 0.9 && helligkeit("#000000") < 0.1);
});

test("Sprache folgt dem Browser: erste passende, sonst Standard", () => {
  assert.equal(waehleBrowserSprache(["en-US", "de"], ["de", "en"], "de"), "en");
  assert.equal(waehleBrowserSprache(["fr-FR", "de-DE"], ["de", "en"], "de"), "de");
  assert.equal(waehleBrowserSprache(["fr"], ["de", "en"], "de"), "de");
  assert.equal(waehleBrowserSprache(["en"], ["de"], "de"), "de", "nicht freigegebene Sprachen werden nicht gezeigt");
  assert.equal(waehleBrowserSprache([], ["en"], "de"), "en");
});

test("Datensparsamkeit: nicht angezeigte Felder verlassen den Server nicht", () => {
  const roh = {
    einrichtung: { $id: "e", name: "N", sprachen: [], standardsprache: "de", wurzel_beschriftung_i18n: "{}", $permissions: ["x"], geheim: 1 },
    personen: [{ $id: "p", vorname: "A", nachname: "B", aktiv: true, email: "a@b.de", foto_datei: "f", externe_id: "123", $createdAt: "x" }],
    stellen: [{ $id: "s", titel_i18n: "{}", einrichtung_id: "e", $permissions: [] }],
  };
  const r = reduziere(roh);
  assert.deepEqual(Object.keys(r.personen[0]).sort(), ["$id", "aktiv", "nachname", "vorname"]);
  assert.ok(!("einrichtung_id" in r.stellen[0]) && !("$permissions" in r.stellen[0]));
  assert.ok(!("geheim" in r.einrichtung) && !("$permissions" in r.einrichtung));
  assert.ok(!JSON.stringify(r).includes("a@b.de"));
  assert.deepEqual(r.symbole, []);
});

test("Einwilligung: ohne „Öffentliche Anzeige erlaubt“ verlassen Namen den Server nicht", () => {
  const roh = {
    personen: [
      { $id: "p1", vorname: "Erika", nachname: "Muster", aktiv: true, oeffentlich_erlaubt: true },
      { $id: "p2", vorname: "Max", nachname: "Beispiel", aktiv: true, oeffentlich_erlaubt: false },
      { $id: "p3", vorname: "Lea", nachname: "Probe", aktiv: true },
    ],
  };
  // Standard (z. B. live): nur mit Einwilligung
  const r = reduziere(roh);
  assert.equal(r.personen[0].vorname, "Erika");
  assert.equal(r.personen[1].vorname, "");
  assert.equal(r.personen[2].nachname, "");
  assert.ok(!JSON.stringify(r).includes("Beispiel") && !JSON.stringify(r).includes("Probe"));
  // Testumgebung mit erfundenen Daten: alle Namen
  const t = reduziere(roh, { nurMitEinwilligung: false });
  assert.equal(t.personen[1].vorname, "Max");
});

import { alsServerText, leseEinstellungen as leseEinst, STANDARD as STD } from "../src/lib/einstellungen";
test("Erscheinungsbild für die Einrichtung: Hin und Zurück, nur geprüfte Werte, ohne Logo", () => {
  const e = { ...STD, schriftTitel: "serif" as const, logo: "data:image/png;base64,AAAA" };
  const text = alsServerText(e);
  assert.ok(text.length < 2000);
  const zurueck = leseEinst(text);
  assert.equal(zurueck.schriftTitel, "serif");
  assert.equal(zurueck.logo, null);
  assert.deepEqual(leseEinst(alsServerText(leseEinst('{"farben":{"akzent":"javascript:1"},"schriftTitel":"evil"}'))).farben, STD.farben);
});

test("Sonderfälle der Testdaten: Mehrfachstellen, geteilte Stelle, Namen, Tiefe, Breite", () => {
  const k = kn();
  // Eine Person auf vier Stellen: Suche nach ihr findet alle vier Karten.
  const vielfach = treffer(k, { text: "Quellenthal" });
  for (const id of ["seel_reli_1", "seel_reli_2", "sek_klasse_3", "gt_betreuung_1"]) assert.ok(vielfach.has(id), id);
  assert.equal(vielfach.size, 4);
  // Geteilte Stelle: zwei Personen auf einer Karte.
  assert.equal(k.get("gs_klasse_2")?.personen.length, 2);
  // Sonderzeichen und lange Namen werden gefunden.
  assert.ok(treffer(k, { text: "Schmidt-Müller-Wiesenthal" }).has("sonder_namen"));
  assert.ok(treffer(k, { text: "Çelik" }).size >= 1 && treffer(k, { text: "celik" }).size >= 1, "Akzente werden normalisiert");
  assert.ok(treffer(k, { text: "张" }).size >= 1, "andere Schrift");
  // Inaktive Personen erscheinen nirgends.
  assert.equal(treffer(k, { text: "Altmann" }).size, 0);
  // Tiefe Kette und breite Ebene.
  const eltern = elternKarte(baum().wurzeln);
  assert.ok(vorfahren(new Set(["projekt_ebene_8"]), eltern).has("projekt_ebene_1"));
  assert.equal([...k.values()].filter((x) => x.id.startsWith("ferien_honorar")).length, 14);
  // Stelle ohne Abteilung und mit nur deutschem Titel brechen nichts.
  assert.equal(k.get("ohne_abteilung")?.abteilungId ?? null, null);
  assert.equal(k.get("alle_symbole")?.titel, "Mädchen für alles");
  assert.equal(k.get("alle_symbole")?.symbole.length, 12);
});
