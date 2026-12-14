// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Prüft die Sicherungen des Upload-Skripts – ohne Netz, nur die reinen Funktionen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Abbruch, PLATZHALTER, TABELLEN, type Testdaten, plane, pruefeDaten, pruefeUmgebung, pruefeZielprojekt } from "../testdaten_hochladen.ts";

const lies = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const fes: Testdaten = lies("../testdaten/fes.json");
const rechte = lies("../zeilenrechte.json");
const ok = { UMGEBUNG: "test" };

test("Nur in der Testumgebung – live, leer oder Tippfehler brechen ab", () => {
  for (const UMGEBUNG of [undefined, "", "live", "Live", "prod", "test "]) {
    assert.throws(() => pruefeUmgebung({ ...ok, UMGEBUNG }, []), Abbruch, `UMGEBUNG=${UMGEBUNG}`);
  }
  assert.equal(pruefeUmgebung(ok, []).wirklich, false, "ohne --wirklich nur Probelauf");
});

test("Schreiben verlangt https, Projekt und echten Schlüssel; Kennungen werden geprüft", () => {
  const voll = { ...ok, APPWRITE_ENDPOINT: "https://fra.cloud.appwrite.io/v1", APPWRITE_PROJEKT_ID: "rooted-test", APPWRITE_API_SCHLUESSEL: "geheim" };
  const ja = ["--wirklich", "--projekt=rooted-test"];
  assert.equal(pruefeUmgebung(voll, ja).wirklich, true);
  assert.equal(pruefeUmgebung({ ...voll, APPWRITE_ENDPOINT: "http://localhost/v1" }, ja).endpoint, "http://localhost/v1");
  // Projekt muss ausdrücklich bestätigt werden (schützt vor alter .env mit Live-Projekt).
  assert.throws(() => pruefeUmgebung(voll, ["--wirklich"]), Abbruch);
  assert.throws(() => pruefeUmgebung(voll, ["--wirklich", "--projekt=anderes"]), Abbruch);
  for (const kaputt of [
    { APPWRITE_ENDPOINT: "http://beispiel.invalid/v1" },
    { APPWRITE_ENDPOINT: "kein-url" },
    { APPWRITE_PROJEKT_ID: "" },
    { APPWRITE_PROJEKT_ID: "../x" },
    { APPWRITE_API_SCHLUESSEL: "" },
    { APPWRITE_API_SCHLUESSEL: "platzhalter" },
    { ROOTED_DATENBANK_ID: "db?x=1" },
  ]) {
    assert.throws(() => pruefeUmgebung({ ...voll, ...kaputt }, ja), Abbruch, JSON.stringify(kaputt));
  }
  assert.throws(() => pruefeUmgebung(ok, ["--wirklich-nicht"]), Abbruch);
  // Weitere Optionen nur, wenn das Skript sie ausdrücklich erlaubt.
  assert.throws(() => pruefeUmgebung(ok, ["--schritt=erweitern"]), Abbruch);
  assert.deepEqual(pruefeUmgebung(ok, ["--schritt=erweitern"], ["schritt"]).optionen, { schritt: "erweitern" });
});

test("FES-Daten bestehen die Prüfung; fremde Einrichtung oder E-Mail-Adressen nicht", () => {
  assert.equal(pruefeDaten(fes), "fes");
  const fremd = structuredClone(fes);
  fremd.stellen[0].einrichtung_id = "andere";
  assert.throws(() => pruefeDaten(fremd), Abbruch);
  const mail = structuredClone(fes);
  mail.personen[0].vorname = "jemand@beispiel.invalid";
  assert.throws(() => pruefeDaten(mail), Abbruch);
});

test("Plan: jede Zeile mit den Rechten aus dem Kern, Team eingesetzt, $id nicht in den Daten", () => {
  const plan = plane(fes, rechte, "team-test");
  const erwartet = TABELLEN.reduce((n, [s]) => n + (fes[s]?.length ?? 0), 0);
  assert.equal(plan.length, erwartet);
  for (const s of plan) {
    assert.ok(!("$id" in s.daten));
    assert.ok(s.rechte.length > 0 && s.rechte.every((r) => r.includes("team:team-test") && !r.includes(PLATZHALTER)));
  }
  assert.deepEqual(plan.find((s) => s.tabelle === "stellen")?.rechte, ['read("team:team-test")']);
  assert.throws(() => plane(fes, {}, "team-test"), Abbruch, "ohne Rechte aus dem Kern wird nichts geplant");
});

test("Zielprojekt: nur mit erfundenen Test-Einrichtungen (oder leer) wird geschrieben", () => {
  pruefeZielprojekt({ total: 0, rows: [] });
  pruefeZielprojekt({ total: 2, rows: [{ $id: "fes" }, { $id: "musterschule" }] });
  for (const kaputt of [
    { total: 1, rows: [{ $id: "echte-schule" }] },
    { total: 2, rows: [{ $id: "fes" }, { $id: "andere" }] },
    { total: 300, rows: [{ $id: "fes" }] }, // mehr Einrichtungen als gelesen
    { rows: [] },
    null,
  ]) {
    assert.throws(() => pruefeZielprojekt(kaputt), Abbruch, JSON.stringify(kaputt));
  }
});
