// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { ladeProtokoll, leseProtokoll } from "../src/lib/protokoll";

test("Protokoll wird streng gelesen: nur bekannte Felder, gekürzt, ohne Steuerzeichen", () => {
  const r = leseProtokoll({ rows: [{ $id: "x", $createdAt: "2026-12-15T10:00:00.000+00:00", art: "stelle_person", objekt_id: "a\nb", akteur: "user:" + "u".repeat(300), quelle: "manuell", ergebnis: "uebernommen", geheim: "nein" }] });
  assert.equal(r.length, 1);
  assert.equal(r[0]!.objekt, "a b");
  assert.equal(r[0]!.akteur.length, 128);
  assert.ok(!("geheim" in r[0]!));
  assert.deepEqual(leseProtokoll(null), []);
  assert.deepEqual(leseProtokoll({ rows: "x" }), []);
});

test("Protokoll wird mit der Sitzung des Nutzers geladen, nicht mit dem Server-Schlüssel", async () => {
  let kopf: Record<string, string> = {};
  let adresse = "";
  const abrufen = async (u: string | URL, init?: RequestInit) => {
    adresse = String(u);
    kopf = init?.headers as Record<string, string>;
    return new Response(JSON.stringify({ rows: [] }), { status: 200 });
  };
  const konf = { endpoint: "https://x.invalid/v1", projekt: "p", schluessel: "GEHEIM", datenbank: "rooted" };
  assert.deepEqual(await ladeProtokoll(konf, "sitzung", "e1", 5000, abrufen), []);
  assert.equal(kopf["X-Appwrite-Session"], "sitzung");
  assert.equal(kopf["X-Appwrite-Key"], undefined);
  assert.ok(adresse.includes("limit") && adresse.includes("100"));
  await assert.rejects(ladeProtokoll(konf, "s", "e1", 5, async () => new Response("", { status: 401 })));
});
