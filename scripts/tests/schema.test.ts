// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft das Datenbankschema (appwrite.config.json, Format der Appwrite-CLI) und
// die Testdaten auf Fehler, BEVOR etwas in Appwrite angelegt wird. Läuft ohne
// Zusatzbibliothek:
//   node --test "scripts/tests/*.test.ts"   (alternativ: bun test scripts/tests/)
// Dass Kern und Konfiguration dieselben Tabellen kennen, prüft `cargo test`.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
// Die Konfiguration wird hier bewusst nur grob typisiert („any“ für die einzelnen Felder):
// Dieser Test prüft ja gerade, ob sie die richtige Form hat.
type Spalte = Record<string, any> & { key: string; type: string };
type Index = Record<string, any> & { key: string; type: string; columns: string[]; orders: string[] };
interface Tabelle {
  $id: string;
  databaseId: string;
  columns: Spalte[];
  indexes: Index[];
}
interface Konfiguration {
  projectId: string;
  tablesDB: { $id: string }[];
  tables: Tabelle[];
}

const lade = (...teile: string[]): any => JSON.parse(readFileSync(resolve(wurzel, ...teile), "utf8"));
const konfiguration: Konfiguration = lade("appwrite.config.json");

const ID_FORM = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;
const TYPEN = new Set(["varchar", "string", "integer", "boolean", "datetime"]);
const FORMATE = new Set(["email", "enum"]);
// Die Zeilen-ID einer Einrichtung IST ihre Kennung. Alle anderen Tabellen tragen
// die Spalte einrichtung_id.
const OHNE_EINRICHTUNG_ID = new Set(["einrichtungen"]);

const spaltenVon = (tabellenId: string): Map<string, Spalte> =>
  new Map((konfiguration.tables.find((t) => t.$id === tabellenId)?.columns ?? []).map((s) => [s.key, s]));

test("Konfiguration: eine Datenbank, Testprojekt als Standard", () => {
  assert.equal(konfiguration.tablesDB.length, 1);
  assert.match(konfiguration.projectId, /-test$/);
  for (const t of konfiguration.tables) assert.equal(t.databaseId, konfiguration.tablesDB[0].$id);
});

test("Tabellen und Spalten sind in sich stimmig (Appwrite-Regeln)", () => {
  const tabellenIds = new Set<string>();
  for (const t of konfiguration.tables) {
    assert.match(t.$id, ID_FORM, `Tabellen-ID ${t.$id}`);
    assert.ok(!tabellenIds.has(t.$id), `Tabelle ${t.$id} doppelt`);
    tabellenIds.add(t.$id);

    const spalten = new Map<string, Spalte>();
    for (const s of t.columns) {
      const wo = `${t.$id}.${s.key}`;
      assert.ok(TYPEN.has(s.type), `${wo}: Typ ${s.type}`);
      assert.match(s.key, /^[a-z][a-z0-9_]{0,63}$/, `${wo}: Name`);
      assert.ok(!spalten.has(s.key), `${wo} doppelt`);
      assert.equal(typeof s.array, "boolean", `${wo}: array fehlt`);
      spalten.set(s.key, s);
      // Appwrite erlaubt keinen Standardwert bei Pflicht- und Listenfeldern.
      assert.ok(!((s.required || s.array) && "default" in s), `${wo}: Standardwert nicht erlaubt`);
      // Klartext: „varchar“ (neu) oder „string“ ohne Format (so legt das Testprojekt sie an).
      if (s.type === "varchar" || (s.type === "string" && !("format" in s))) {
        assert.ok(Number.isInteger(s.size) && s.size >= 1 && s.size <= 16383, `${wo}: Größe`);
        if (typeof s.default === "string") assert.ok(s.default.length <= s.size, `${wo}: Standardwert zu lang`);
        if (s.type === "varchar") assert.ok(!("format" in s), `${wo}: format nur bei type "string"`);
      }
      if ("format" in s) assert.ok(FORMATE.has(s.format), `${wo}: unbekanntes Format ${s.format}`);
      if (s.format === "enum") {
        assert.ok(Array.isArray(s.elements) && s.elements.length >= 2, `${wo}: Werte`);
        if ("default" in s) assert.ok(s.elements.includes(s.default), `${wo}: Standardwert nicht in Liste`);
      }
      if (s.type === "integer" && "default" in s) {
        if ("min" in s) assert.ok(s.default >= s.min, `${wo}: Standardwert < min`);
        if ("max" in s) assert.ok(s.default <= s.max, `${wo}: Standardwert > max`);
      }
      // Mehrsprachige Felder: JSON-Text, Standardwert muss gültiges JSON sein.
      if (s.key.endsWith("_i18n") && typeof s.default === "string") {
        assert.doesNotThrow(() => JSON.parse(s.default), `${wo}: Standardwert ist kein JSON`);
      }
      // Farben: „#rrggbb“ oder „#rrggbbaa“.
      if (s.key === "farbe" || s.key.startsWith("farbe_")) assert.ok(s.size >= 7 && s.size <= 9, `${wo}: Farbgröße`);
    }

    const indexNamen = new Set<string>();
    for (const ix of t.indexes) {
      assert.ok(!indexNamen.has(ix.key), `${t.$id}: Index ${ix.key} doppelt`);
      indexNamen.add(ix.key);
      assert.ok(["key", "unique", "fulltext"].includes(ix.type));
      assert.ok(ix.columns.length >= 1);
      assert.equal(ix.orders.length, ix.columns.length, `${t.$id}.${ix.key}: orders`);
      for (const sp of ix.columns) assert.ok(spalten.has(sp), `${t.$id}: Index ${ix.key} nennt unbekannte Spalte ${sp}`);
    }
  }
});

test("Mandantentrennung: jede Zeile gehört zu genau einer Einrichtung", () => {
  for (const t of konfiguration.tables) {
    if (OHNE_EINRICHTUNG_ID.has(t.$id)) continue;
    const sp = t.columns.find((s) => s.key === "einrichtung_id");
    assert.ok(sp, `${t.$id}: Spalte einrichtung_id fehlt`);
    assert.equal(sp.required, true, `${t.$id}.einrichtung_id muss Pflicht sein`);
    assert.ok(t.indexes.some((ix) => ix.columns[0] === "einrichtung_id"), `${t.$id}: Index auf einrichtung_id fehlt`);
  }
});

test("Externe Kennungen (SCIM/Import) sind je Einrichtung eindeutig", () => {
  for (const t of konfiguration.tables) {
    if (!t.columns.some((s) => s.key === "externe_id")) continue;
    assert.ok(
      t.indexes.some((ix) => ix.type === "unique" && ix.columns.join() === "einrichtung_id,externe_id"),
      `${t.$id}: eindeutiger Index (einrichtung_id, externe_id) fehlt`,
    );
  }
});

test("Freigabe-Codes werden nur als Hash gespeichert", () => {
  const spalten = spaltenVon("freigaben");
  assert.ok(spalten.has("code_hash"));
  assert.ok(![...spalten.keys()].some((k) => k === "code" || k === "link"), "Klartext-Code im Schema");
});

test("Testdaten: nur Erfundenes, keine E-Mail-Adressen, passende Kennungen", () => {
  const t = lade("scripts", "testdaten", "musterschule.json");
  assert.match(t.hinweis, /erfunden/);
  const text = JSON.stringify(t);
  assert.ok(!/@/.test(text), "Testdaten enthalten ein @ (E-Mail-Adresse?)");
  assert.ok(!/\+?\d[\d ()/-]{7,}\d/.test(text), "Testdaten enthalten etwas wie eine Telefonnummer");
  for (const liste of [t.abteilungen, t.stellen, t.personen]) {
    for (const x of liste) assert.match(x.id, ID_FORM, `Kennung ${x.id}`);
  }
  // Mehrsprachige Texte: jede aktive Sprache muss vorhanden sein.
  for (const s of t.stellen) {
    for (const sprache of t.einrichtung.sprachen) assert.ok(s.titel[sprache], `${s.id}: Titel in ${sprache} fehlt`);
  }
  for (const a of t.abteilungen) {
    for (const sprache of t.einrichtung.sprachen) assert.ok(a.name[sprache], `${a.id}: Name in ${sprache} fehlt`);
    assert.match(a.farbe, /^#[0-9a-f]{6}$/i);
  }
  // Feldlängen müssen in das Schema passen.
  const p = spaltenVon("personen");
  for (const person of t.personen) {
    assert.ok(person.vorname.length <= p.get("vorname")?.size && person.nachname.length <= p.get("nachname")?.size);
  }
});

test("FES-Beispieldaten: erfunden, keine E-Mail-Adressen, passen ins Schema", () => {
  const t = lade("scripts", "testdaten", "fes.json");
  const text = JSON.stringify(t);
  assert.ok(!/@/.test(text), "Beispieldaten enthalten ein @ (E-Mail-Adresse?)");
  for (const [tabelle, zeilen] of Object.entries(t)) {
    if (!Array.isArray(zeilen)) continue;
    const spalten = spaltenVon(tabelle === "einrichtung" ? "einrichtungen" : tabelle);
    for (const z of zeilen) {
      assert.match(z.$id, ID_FORM, `${tabelle}: Kennung ${z.$id}`);
      for (const [k, v] of Object.entries(z)) {
        if (k === "$id") continue;
        assert.ok(spalten.has(k), `${tabelle}.${k} gibt es im Schema nicht`);
        const sp = spalten.get(k);
        if (typeof v === "string" && sp?.size) assert.ok(v.length <= sp.size, `${tabelle}.${k} zu lang`);
      }
    }
  }
});
