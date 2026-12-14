// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { holeZeilen, ladeOrganigramm } from "../src/lib/appwrite.js";

const konf = { endpoint: "https://x.example/v1", projekt: "proj", schluessel: "GEHEIM-KEY", datenbank: "rooted", einrichtungId: "muster" };

/** Täuscht Appwrite vor: liefert `gesamt` Zeilen seitenweise. */
function falscheApi(gesamt, aufrufe = []) {
  return async (url, opt) => {
    aufrufe.push({ url: new URL(url), opt });
    const u = new URL(url);
    const q = u.searchParams.getAll("queries[]").map((s) => JSON.parse(s));
    const nach = q.find((x) => x.method === "cursorAfter")?.values[0];
    const start = nach ? Number(nach.slice(1)) + 1 : 0;
    const rows = Array.from({ length: Math.min(100, gesamt - start) }, (_, i) => ({ $id: `r${start + i}` }));
    return { ok: true, status: 200, json: async () => ({ total: gesamt, rows }) };
  };
}

test("seitenweises Laden holt alle Zeilen (250 → 3 Abrufe)", async () => {
  const aufrufe = [];
  const zeilen = await holeZeilen(konf, "stellen", "muster", falscheApi(250, aufrufe));
  assert.equal(zeilen.length, 250);
  assert.equal(aufrufe.length, 3);
  assert.equal(new Set(zeilen.map((z) => z.$id)).size, 250);
});

test("genau 100 Zeilen: ein weiterer Abruf klärt, dass nichts mehr kommt", async () => {
  const aufrufe = [];
  const zeilen = await holeZeilen(konf, "stellen", "muster", falscheApi(100, aufrufe));
  assert.equal(zeilen.length, 100);
  assert.equal(aufrufe.length, 2);
});

test("jede Abfrage ist auf die Einrichtung beschränkt; Schlüssel nur im Kopf, nie in der Adresse", async () => {
  const aufrufe = [];
  await holeZeilen(konf, "personen", "muster", falscheApi(5, aufrufe));
  const { url, opt } = aufrufe[0];
  assert.ok(url.pathname.endsWith("/tablesdb/rooted/tables/personen/rows"));
  const q = url.searchParams.getAll("queries[]").map((s) => JSON.parse(s));
  assert.deepEqual(q[0], { method: "equal", attribute: "einrichtung_id", values: ["muster"] });
  assert.ok(!url.href.includes("GEHEIM-KEY"));
  assert.equal(opt.headers["X-Appwrite-Key"], "GEHEIM-KEY");
  assert.equal(opt.headers["X-Appwrite-Project"], "proj");
});

test("Kennungen in der Adresse werden maskiert", async () => {
  const aufrufe = [];
  await holeZeilen({ ...konf, datenbank: "a/../b" }, "t?x=1", "muster", falscheApi(1, aufrufe));
  assert.ok(!aufrufe[0].url.pathname.includes("/../"));
  assert.ok(aufrufe[0].url.pathname.includes("a%2F..%2Fb"));
});

test("Obergrenze: höchstens 5000 Zeilen, keine Endlosschleife", async () => {
  const aufrufe = [];
  const zeilen = await holeZeilen(konf, "stellen", "muster", falscheApi(1_000_000, aufrufe));
  assert.equal(zeilen.length, 5000);
  assert.equal(aufrufe.length, 50);
});

test("Fehler von Appwrite: Meldung ohne Schlüssel und ohne Adresse", async () => {
  const kaputt = async () => ({ ok: false, status: 401, json: async () => ({ message: "GEHEIM-KEY ungültig" }) });
  await assert.rejects(holeZeilen(konf, "stellen", "muster", kaputt), (e) => {
    assert.match(e.message, /HTTP 401/);
    assert.ok(!e.message.includes("GEHEIM-KEY") && !e.message.includes("x.example"));
    return true;
  });
});

test("unerwartete Antwort (ohne rows) ergibt eine leere Liste statt eines Absturzes", async () => {
  const komisch = async () => ({ ok: true, status: 200, json: async () => ({ unerwartet: true }) });
  assert.deepEqual(await holeZeilen(konf, "stellen", "muster", komisch), []);
});

test("Einrichtung unbekannt (404) → null", async () => {
  const f = async (url) => {
    if (String(url).includes("/tables/einrichtungen/rows/")) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ rows: [] }) };
  };
  const r = await ladeOrganigramm(konf, f);
  assert.equal(r.einrichtung, null);
});

test("Zwischenspeicher: gleiche Anfrage innerhalb der Frist ruft Appwrite nicht erneut ab", async () => {
  const aufrufe = [];
  const api = falscheApi(3, aufrufe);
  let zeit = 1000;
  const k = { ...konf, einrichtungId: "cachetest", cacheSekunden: 10 };
  await ladeOrganigramm(k, api, () => zeit);
  const nachErstem = aufrufe.length;
  await ladeOrganigramm(k, api, () => zeit + 5000);
  assert.equal(aufrufe.length, nachErstem, "innerhalb von 10 s kein neuer Abruf");
  await ladeOrganigramm(k, api, () => zeit + 11000);
  assert.equal(aufrufe.length, nachErstem * 2, "nach Ablauf wird neu geladen");
});

test("Zwischenspeicher: ohne cacheSekunden wird nie zwischengespeichert", async () => {
  const aufrufe = [];
  const api = falscheApi(1, aufrufe);
  const k = { ...konf, einrichtungId: "ohnecache" };
  await ladeOrganigramm(k, api);
  const n = aufrufe.length;
  await ladeOrganigramm(k, api);
  assert.equal(aufrufe.length, n * 2);
});

test("Zwischenspeicher: getrennt nach Einrichtung (kein Datenmix)", async () => {
  const aufrufe = [];
  const api = falscheApi(1, aufrufe);
  await ladeOrganigramm({ ...konf, einrichtungId: "eins", cacheSekunden: 10 }, api, () => 1);
  const n = aufrufe.length;
  await ladeOrganigramm({ ...konf, einrichtungId: "zwei", cacheSekunden: 10 }, api, () => 1);
  assert.equal(aufrufe.length, n * 2);
});
