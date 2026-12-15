// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Testet die Adressprüfung des Live-Prüfskripts (ohne Netzwerk).
import { describe, expect, test } from "bun:test";
import { pruefeAdresse } from "../live_pruefen.ts";

describe("live_pruefen: Adresse", () => {
  test("https ist erlaubt, Pfad wird abgeschnitten", () => {
    expect(pruefeAdresse("https://beispiel.example/abc")).toBe("https://beispiel.example");
  });
  test("http nur für localhost", () => {
    expect(pruefeAdresse("http://localhost:3000")).toBe("http://localhost:3000");
    expect(() => pruefeAdresse("http://beispiel.example")).toThrow();
  });
  test("leer oder ungültig wird abgelehnt", () => {
    expect(() => pruefeAdresse("")).toThrow();
    expect(() => pruefeAdresse("kein link")).toThrow();
  });
});
