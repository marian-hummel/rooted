// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Tests für appwrite/migrationen/002_zielschema.ts gegen ein nachgebautes Appwrite im Speicher.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Abbruch } from "../testdaten_hochladen.ts";
import { fuehreAus, planeZeile, wandleListe } from "../../appwrite/migrationen/002_zielschema.ts";
import type { Api, Zeile } from "../../appwrite/migrationen/002_zielschema.ts";

const vorlage = JSON.parse(readFileSync(new URL("../zeilenrechte.json", import.meta.url), "utf8"));

/** Eine nachgebaute Tabelle: vorhandene Spalten und Zeilen. */
interface Tabelle {
  spalten: Set<string>;
  zeilen: Zeile[];
}

/** Ein sehr kleines Appwrite: Tabellen mit Spalten und Zeilen, Teams. */
function fakeAppwrite({ einrichtungen = [{ $id: "fes", name: "FES Beispiel", sprachen_json: '["de","en"]' }] as Zeile[] } = {}) {
  const tabellen: Record<string, Tabelle> = {
    einrichtungen: { spalten: new Set(["name", "sprachen_json"]), zeilen: einrichtungen },
    stellen: { spalten: new Set(["symbole_json"]), zeilen: [{ $id: "s1", einrichtung_id: "fes", symbole_json: '["kreuz","x y"]' }] },
    freigaben: { spalten: new Set(["abteilungen_json", "sprachen_json"]), zeilen: [] },
    aenderungen: { spalten: new Set<string>(), zeilen: [] },
    rollen: { spalten: new Set<string>(), zeilen: [] },
  };
  for (const t of ["erscheinungsbild", "abteilungen", "symbole", "markierungen", "personen", "besetzungen"]) {
    tabellen[t] = { spalten: new Set<string>(), zeilen: [] };
  }
  const teams = new Map<string, { $id: string; name: string }>();
  const aufrufe: string[] = [];
  // Im Test reicht ein lockerer Körper-Typ; die echten Aufrufe prüft die Migration selbst.
  const api: Api = async (methode, pfad, koerperRoh) => {
    const koerper = koerperRoh as any;
    if (methode !== "GET") aufrufe.push(`${methode} ${pfad}`);
    const teile = (pfad.split("?")[0] ?? "").split("/").filter(Boolean);
    if (teile[0] === "teams") {
      if (methode === "GET") return teams.get(teile[1] ?? "") ?? null;
      teams.set(koerper.teamId, { $id: koerper.teamId, name: koerper.name });
      return {};
    }
    const t = tabellen[teile[3] ?? ""];
    if (!t) return null;
    if (teile.length === 4 && methode === "DELETE") {
      delete tabellen[teile[3] ?? ""];
      return {};
    }
    if (teile[4] === "columns") {
      if (methode === "GET") return t.spalten.has(teile[5] ?? "") ? { key: teile[5], status: "available" } : null;
      if (methode === "POST") t.spalten.add(koerper.key);
      if (methode === "DELETE") {
        t.spalten.delete(teile[5] ?? "");
        for (const z of t.zeilen) delete z[teile[5] ?? ""];
      }
      return {};
    }
    if (teile[4] === "rows") {
      if (methode === "GET") {
        // Seiten wie bei Appwrite: cursorAfter auswerten
        const cursor = /cursorAfter[^"]*"values":\["([^"]+)"/.exec(decodeURIComponent(pfad))?.[1];
        const ab = cursor ? t.zeilen.findIndex((z) => z.$id === cursor) + 1 : 0;
        const rows = t.zeilen.slice(ab, ab + 100).map((z) => ({ $permissions: [], ...z }));
        return { total: t.zeilen.length, rows };
      }
      const zeile = t.zeilen.find((z) => z.$id === teile[5]);
      for (const k of Object.keys(koerper.data)) assert.ok(t.spalten.has(k), `Spalte ${k} fehlt`);
      Object.assign(zeile ?? {}, koerper.data, { $permissions: koerper.permissions });
      return {};
    }
    throw new Error(`unerwartet: ${methode} ${pfad}`);
  };
  return { api, tabellen, teams, aufrufe };
}

test("wandleListe übernimmt nur gültige Werte", () => {
  assert.deepEqual(wandleListe('["de","en","de","<b>"]', "sprache"), ["de", "en"]);
  assert.deepEqual(wandleListe('["kreuz","x y",3]', "kennung"), ["kreuz"]);
  assert.deepEqual(wandleListe("kaputt", "kennung"), []);
  assert.deepEqual(wandleListe(null, "kennung"), []);
});

test("planeZeile setzt Rechte mit der Einrichtung als Team", () => {
  const plan = planeZeile("stellen", { $id: "s1", einrichtung_id: "fes", symbole_json: '["kreuz"]' }, vorlage, "einrichtung_id");
  assert.deepEqual(plan?.daten, { symbole: ["kreuz"] });
  assert.ok(plan && plan.rechte.length > 0 && plan.rechte.every((r) => !r.includes("TEAM__PLATZHALTER")));
  assert.ok(plan.rechte.some((r) => r.includes("team:fes")));
  assert.throws(() => planeZeile("stellen", { $id: "s2", einrichtung_id: "../x" }, vorlage, "einrichtung_id"), Abbruch);
});

test("Probelauf schreibt nichts", async () => {
  const f = fakeAppwrite();
  const log = await fuehreAus(f.api, { db: "rooted", schritt: "erweitern", wirklich: false, vorlage });
  assert.ok(log.length > 0);
  assert.deepEqual(f.aufrufe, []);
});

test("erweitern, dann aufräumen – und beides wiederholbar", async () => {
  const f = fakeAppwrite();
  await fuehreAus(f.api, { db: "rooted", schritt: "erweitern", wirklich: true, vorlage, pause: 0 });
  assert.deepEqual(f.tabellen.einrichtungen!.zeilen[0]?.sprachen, ["de", "en"]);
  assert.deepEqual(f.tabellen.stellen!.zeilen[0]?.symbole, ["kreuz"]);
  assert.ok(f.tabellen.aenderungen!.spalten.has("ergebnis"));
  assert.equal(f.teams.get("fes")?.name, "FES Beispiel");
  assert.ok(f.tabellen.einrichtungen!.zeilen[0]?.$permissions?.some((r) => r.includes("team:fes")));
  assert.deepEqual(await fuehreAus(f.api, { db: "rooted", schritt: "erweitern", wirklich: true, vorlage }), []);

  await fuehreAus(f.api, { db: "rooted", schritt: "aufraeumen", wirklich: true, vorlage });
  assert.ok(!f.tabellen.einrichtungen!.spalten.has("sprachen_json"));
  assert.equal(f.tabellen.rollen, undefined);
  assert.deepEqual(f.tabellen.einrichtungen!.zeilen[0]?.sprachen, ["de", "en"]);
  assert.deepEqual(await fuehreAus(f.api, { db: "rooted", schritt: "aufraeumen", wirklich: true, vorlage }), []);
});

test("aufräumen vor erweitern bricht ab, ohne zu löschen", async () => {
  const f = fakeAppwrite();
  await assert.rejects(fuehreAus(f.api, { db: "rooted", schritt: "aufraeumen", wirklich: true, vorlage }), Abbruch);
  assert.deepEqual(f.aufrufe, []);
});

test("fremde Einrichtung im Zielprojekt: Abbruch vor jedem Schreiben", async () => {
  const f = fakeAppwrite({ einrichtungen: [{ $id: "echte-schule", name: "x" }] });
  await assert.rejects(fuehreAus(f.api, { db: "rooted", schritt: "erweitern", wirklich: true, vorlage }), Abbruch);
  assert.deepEqual(f.aufrufe, []);
});

test("unbekannter Schritt", async () => {
  const f = fakeAppwrite();
  await assert.rejects(fuehreAus(f.api, { db: "rooted", schritt: "alles", wirklich: true, vorlage }), Abbruch);
});
