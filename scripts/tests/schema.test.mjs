// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft das Datenbankschema (appwrite/migrationen/*.json) und die Testdaten auf
// Fehler, BEVOR etwas in Appwrite angelegt wird. Läuft ohne Zusatzbibliothek:
//   bun test scripts/tests/      (alternativ: node --test "scripts/tests/*.test.mjs")

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const migrationsOrdner = resolve(wurzel, "appwrite", "migrationen");
const lade = (pfad) => JSON.parse(readFileSync(pfad, "utf8"));

const migrationen = readdirSync(migrationsOrdner)
  .filter((n) => n.endsWith(".json"))
  .sort()
  .map((n) => ({ datei: n, inhalt: lade(resolve(migrationsOrdner, n)) }));

const ERLAUBTE_TYPEN = new Set(["string", "integer", "boolean", "datetime", "enum"]);
const ID_FORM = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;

test("es gibt mindestens eine Migration, nummeriert und lückenlos", () => {
  assert.ok(migrationen.length >= 1);
  migrationen.forEach((m, i) => {
    const nr = String(i + 1).padStart(3, "0");
    assert.ok(m.datei.startsWith(nr + "_"), `${m.datei} sollte mit ${nr}_ beginnen`);
    assert.equal(m.inhalt.migration, m.datei.replace(/\.json$/, ""));
  });
});

for (const { datei, inhalt } of migrationen) {
  test(`${datei}: Tabellen und Spalten sind in sich stimmig`, () => {
    const tabellenIds = new Set();
    for (const t of inhalt.tabellen) {
      assert.match(t.id, ID_FORM, `Tabellen-ID ${t.id}`);
      assert.ok(!tabellenIds.has(t.id), `Tabelle ${t.id} doppelt`);
      tabellenIds.add(t.id);

      const spalten = new Map();
      for (const s of t.spalten) {
        assert.ok(ERLAUBTE_TYPEN.has(s.typ), `${t.id}.${s.key}: Typ ${s.typ}`);
        assert.match(s.key, /^[a-z][a-z0-9_]{0,63}$/, `${t.id}.${s.key}: Name`);
        assert.ok(!spalten.has(s.key), `${t.id}.${s.key} doppelt`);
        spalten.set(s.key, s);
        // Appwrite erlaubt keinen Standardwert bei Pflichtfeldern.
        assert.ok(!(s.required === true && "default" in s), `${t.id}.${s.key}: Pflicht + Standardwert`);
        if (s.typ === "string") {
          assert.ok(Number.isInteger(s.size) && s.size >= 1 && s.size <= 16383, `${t.id}.${s.key}: Größe`);
          if (typeof s.default === "string") assert.ok(s.default.length <= s.size, `${t.id}.${s.key}: Standardwert zu lang`);
        }
        if (s.typ === "enum") {
          assert.ok(Array.isArray(s.elements) && s.elements.length >= 2, `${t.id}.${s.key}: Werte`);
          if ("default" in s) assert.ok(s.elements.includes(s.default), `${t.id}.${s.key}: Standardwert nicht in Liste`);
        }
        // Mehrsprachige und JSON-Felder müssen gültigen JSON-Text als Standardwert haben.
        if (/(_i18n|_json)$/.test(s.key) && typeof s.default === "string") {
          assert.doesNotThrow(() => JSON.parse(s.default), `${t.id}.${s.key}: Standardwert ist kein JSON`);
        }
      }

      const indexNamen = new Set();
      for (const ix of t.indizes) {
        assert.ok(!indexNamen.has(ix.key), `${t.id}: Index ${ix.key} doppelt`);
        indexNamen.add(ix.key);
        assert.ok(["key", "unique", "fulltext"].includes(ix.typ));
        assert.ok(ix.spalten.length >= 1);
        for (const sp of ix.spalten) assert.ok(spalten.has(sp), `${t.id}: Index ${ix.key} nennt unbekannte Spalte ${sp}`);
      }
    }
  });

  test(`${datei}: Mandantentrennung – jede Tabelle gehört zu einer Einrichtung`, () => {
    for (const t of inhalt.tabellen) {
      if (t.id === "einrichtungen") continue;
      const sp = t.spalten.find((s) => s.key === "einrichtung_id");
      assert.ok(sp, `${t.id}: Spalte einrichtung_id fehlt`);
      assert.equal(sp.required, true, `${t.id}.einrichtung_id muss Pflicht sein`);
    }
  });

  test(`${datei}: Nutzer bekommen keine Schreibrechte auf Tabellenebene`, () => {
    // Geschrieben wird nur von den Rust-Functions nach Rechteprüfung.
    assert.deepEqual(inhalt.zugriff.tabellenrechte, []);
    assert.equal(inhalt.zugriff.zeilenrechte, true);
  });

  test(`${datei}: keine Geheimnisse im Klartext vorgesehen`, () => {
    // Freigabe-Codes dürfen nur als Hash gespeichert werden.
    const freigaben = inhalt.tabellen.find((t) => t.id === "freigaben");
    if (freigaben) {
      const namen = freigaben.spalten.map((s) => s.key);
      assert.ok(namen.includes("code_hash"));
      assert.ok(!namen.includes("code"), "Freigabe-Code darf nicht im Klartext gespeichert werden");
      const idx = freigaben.indizes.find((i) => i.spalten.includes("code_hash"));
      assert.equal(idx?.typ, "unique");
    }
    const alle = inhalt.tabellen.flatMap((t) => t.spalten.map((s) => s.key));
    for (const verboten of ["passwort", "password", "schluessel", "token", "secret", "api_key"]) {
      assert.ok(!alle.some((k) => k.includes(verboten)), `Spalte mit „${verboten}“ gefunden`);
    }
  });

  test(`${datei}: Spalten für externe Quellen sind pro Einrichtung eindeutig`, () => {
    // Sonst könnte ein erneuter SCIM-Abgleich Doppelte erzeugen.
    for (const id of ["stellen", "personen", "abteilungen"]) {
      const t = inhalt.tabellen.find((x) => x.id === id);
      if (!t) continue; // spätere Migrationen enthalten nur ihre neuen Tabellen
      assert.ok(
        t.indizes.some((i) => i.typ === "unique" && i.spalten.join() === "einrichtung_id,externe_id"),
        `${id}: eindeutiger Index (einrichtung_id, externe_id) fehlt`,
      );
    }
  });
}

test("Testdaten: nur Erfundenes, keine E-Mail-Adressen, passende Kennungen", () => {
  const t = lade(resolve(wurzel, "scripts", "testdaten", "musterschule.json"));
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
  const schema = migrationen[0].inhalt.tabellen;
  const maxP = Object.fromEntries(schema.find((x) => x.id === "personen").spalten.map((s) => [s.key, s.size]));
  for (const p of t.personen) {
    assert.ok(p.vorname.length <= maxP.vorname && p.nachname.length <= maxP.nachname);
  }
});
