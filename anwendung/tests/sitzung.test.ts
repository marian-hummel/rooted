// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { ladeNutzer, meldeAb, meldeAn } from "../src/lib/sitzung";
import type { Abrufen } from "../src/lib/appwrite";

const konf = { endpoint: "https://a.example/v1", projekt: "p1", schluessel: "GEHEIM", datenbank: "rooted", einrichtungId: "musterschule" };
const antwort = (status: number, daten: unknown = {}) => new Response(JSON.stringify(daten), { status });

test("Anmeldung liefert das Geheimnis, bei falschem Passwort null", async () => {
  const aufrufe: { url: string; init?: RequestInit }[] = [];
  const gut: Abrufen = async (url, init) => { aufrufe.push({ url: String(url), init }); return antwort(201, { secret: "abc" }); };
  assert.equal(await meldeAn(konf, "a@b.de", "pw", gut), "abc");
  assert.equal(aufrufe[0]?.url, "https://a.example/v1/account/sessions/email");
  assert.equal(JSON.parse(String(aufrufe[0]?.init?.body)).password, "pw");
  assert.equal(await meldeAn(konf, "a@b.de", "pw", async () => antwort(401)), null);
  assert.equal(await meldeAn(konf, "a@b.de", "pw", async () => antwort(429)), null);
  await assert.rejects(meldeAn(konf, "a@b.de", "pw", async () => antwort(500)));
  assert.equal(await meldeAn(konf, "", "pw", gut), null); // leere Eingaben gar nicht erst senden
});

test("Rollen kommen nur aus bestätigten Mitgliedschaften der Einrichtung", async () => {
  const abrufen: Abrufen = async (url) => {
    const u = String(url);
    if (u.endsWith("/account")) return antwort(200, { $id: "u1", name: "Erika", labels: ["betreiber"] });
    assert.match(u, /\/teams\/musterschule\/memberships/);
    return antwort(200, { memberships: [{ userId: "u1", confirm: true, roles: ["owner", "abt_kita"] }] });
  };
  const n = await ladeNutzer(konf, "sitzung", abrufen);
  assert.deepEqual(n, { id: "u1", name: "Erika", rollen: ["owner", "abt_kita"], labels: ["betreiber"] });

  const nurEingeladen: Abrufen = async (url) =>
    String(url).endsWith("/account") ? antwort(200, { $id: "u1", name: "E" }) : antwort(200, { memberships: [{ userId: "u1", confirm: false, roles: ["owner"] }] });
  assert.deepEqual((await ladeNutzer(konf, "s", nurEingeladen))?.rollen, []);
});

test("ohne oder mit ungültiger Sitzung: nicht angemeldet", async () => {
  assert.equal(await ladeNutzer(konf, undefined, async () => antwort(200)), null);
  assert.equal(await ladeNutzer(konf, "x", async () => antwort(401)), null);
  assert.equal(await ladeNutzer(konf, "x", async () => antwort(200, { $id: "../böse" })), null);
});

test("Abmelden verschluckt Netzwerkfehler", async () => {
  await meldeAb(konf, "x", async () => { throw new Error("offline"); });
});
