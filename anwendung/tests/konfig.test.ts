// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
import test from "node:test";
import assert from "node:assert/strict";
import { KonfigFehler, leseKonfig } from "../src/lib/konfig";

const kopf = (werte: Record<string, string> = {}) => ({ get: (n: string) => werte[n.toLowerCase()] ?? null });
const basis = {
  APPWRITE_SITE_API_ENDPOINT: "https://fra.cloud.appwrite.io/v1/",
  APPWRITE_SITE_PROJECT_ID: "proj123",
  ROOTED_EINRICHTUNG_ID: "musterschule",
};

test("Standard ist immer die Testumgebung", () => {
  const k = leseKonfig(kopf({ "x-appwrite-key": "k" }), basis);
  assert.equal(k.umgebung, "test");
  assert.equal(k.datenbank, "rooted");
  assert.equal(k.endpoint, "https://fra.cloud.appwrite.io/v1"); // ohne Schrägstrich am Ende
});

test("Live nur mit ausdrücklicher Bestätigung", () => {
  const env = { ...basis, UMGEBUNG: "live" };
  assert.throws(() => leseKonfig(kopf({ "x-appwrite-key": "k" }), env), KonfigFehler);
  const ok = leseKonfig(kopf({ "x-appwrite-key": "k" }), { ...env, ROOTED_LIVE_BESTAETIGT: "ja" });
  assert.equal(ok.umgebung, "live");
  // Tippfehler oder andere Werte schalten Live nicht frei:
  for (const v of ["Ja", "true", "1", "yes", ""]) {
    assert.throws(() => leseKonfig(kopf({ "x-appwrite-key": "k" }), { ...env, ROOTED_LIVE_BESTAETIGT: v }), KonfigFehler);
  }
});

test("unbekannte Umgebung wird abgelehnt", () => {
  for (const u of ["prod", "production", "dev", "LIVE ", "staging"]) {
    assert.throws(() => leseKonfig(kopf({ "x-appwrite-key": "k" }), { ...basis, UMGEBUNG: u }), KonfigFehler, u);
  }
});

test("Adresse muss verschlüsselt sein (außer lokal)", () => {
  const mit = (endpoint: string) => () => leseKonfig(kopf({ "x-appwrite-key": "k" }), { ...basis, APPWRITE_SITE_API_ENDPOINT: endpoint });
  assert.throws(mit("http://appwrite.example.org/v1"), KonfigFehler);
  assert.throws(mit("ftp://x"), KonfigFehler);
  assert.throws(mit(""), KonfigFehler);
  assert.throws(mit("http://localhost.evil.example/v1"), KonfigFehler);
  assert.doesNotThrow(mit("http://localhost:8080/v1"));
  assert.doesNotThrow(mit("http://127.0.0.1/v1"));
});

test("Schlüssel kommt aus dem Kopf der Anfrage, ersatzweise aus der .env", () => {
  assert.equal(leseKonfig(kopf({ "x-appwrite-key": "aus-kopf" }), { ...basis, APPWRITE_API_SCHLUESSEL: "aus-env" }).schluessel, "aus-kopf");
  assert.equal(leseKonfig(kopf(), { ...basis, APPWRITE_API_SCHLUESSEL: "aus-env" }).schluessel, "aus-env");
  assert.throws(() => leseKonfig(kopf(), basis), KonfigFehler);
});

test("ungültige Kennungen werden abgelehnt", () => {
  const env = (z: Record<string, string>) => ({ ...basis, ...z });
  const k = kopf({ "x-appwrite-key": "k" });
  assert.throws(() => leseKonfig(k, env({ APPWRITE_SITE_PROJECT_ID: "a/b" })), KonfigFehler);
  assert.throws(() => leseKonfig(k, env({ APPWRITE_SITE_PROJECT_ID: "" })), KonfigFehler);
  assert.throws(() => leseKonfig(k, env({ ROOTED_DATENBANK_ID: "../x" })), KonfigFehler);
  assert.throws(() => leseKonfig(k, env({ ROOTED_EINRICHTUNG_ID: "a b" })), KonfigFehler);
});

test("Fehlermeldungen enthalten nie den Schlüssel", () => {
  try {
    leseKonfig(kopf({ "x-appwrite-key": "GEHEIM-123" }), { ...basis, UMGEBUNG: "live" });
    assert.fail("hätte Fehler werfen müssen");
  } catch (e) {
    assert.ok(!String((e as Error).message).includes("GEHEIM-123"));
  }
});
