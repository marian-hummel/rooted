// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Lädt die ERFUNDENEN FES-Beispieldaten (scripts/testdaten/fes.json) ins Appwrite-
// TESTprojekt – mit genau den Zeilenrechten aus dem Rust-Kern (scripts/zeilenrechte.json,
// erzeugt mit `cargo run -q -p rooted-kern --example zeilenrechte`).
//
// Ohne Zusatzbibliothek (nur fetch). Konfiguration NUR über Umgebungsvariablen:
//   UMGEBUNG=test                     (Pflicht; bei allem anderen bricht das Skript ab)
//   APPWRITE_ENDPOINT=https://…/v1    (https, nur bei localhost auch http)
//   APPWRITE_PROJEKT_ID=…             (das Testprojekt)
//   APPWRITE_API_SCHLUESSEL=…         (Schlüssel des Testprojekts mit rows.read und rows.write)
//   ROOTED_DATENBANK_ID=rooted        (optional)
// Das Team der Einrichtung hat dieselbe Kennung wie die Einrichtung (Zielschema, Issue #11).
//
// Aufruf:
//   bun scripts/testdaten_hochladen.ts               Probelauf: zeigt nur, was geschrieben würde
//   bun scripts/testdaten_hochladen.ts --wirklich --projekt=<ID>
//                                                     schreibt (Upsert: vorhandene Zeilen werden ersetzt)
//
// Sicherungen, damit nie in ein Live-Projekt geschrieben wird:
//   1. UMGEBUNG muss ausdrücklich „test“ sein.
//   2. Die Projekt-ID muss beim Schreiben ein zweites Mal von Hand bestätigt werden
//      (--projekt=<ID> gleich APPWRITE_PROJEKT_ID) – schützt vor einer alten .env.
//   3. Vor dem Schreiben liest das Skript die Einrichtungen im Zielprojekt. Steht dort
//      irgendeine andere als die erfundenen Test-Einrichtungen, bricht es ab: Dann ist es
//      vermutlich kein Testprojekt.
// Der Schlüssel wird nie ausgegeben.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const hier = dirname(fileURLToPath(import.meta.url));
export const ID_FORM = /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/; // wie kern::baum::ist_gueltige_id
export const PLATZHALTER = "TEAM__PLATZHALTER";
const ID = ID_FORM;

/** Schlüssel in fes.json → Tabelle in Appwrite. Reihenfolge = Reihenfolge beim Hochladen. */
export const TABELLEN: [schluessel: string, tabelle: string][] = [
  ["einrichtung", "einrichtungen"],
  ["abteilungen", "abteilungen"],
  ["symbole", "symbole"],
  ["markierungen", "markierungen"],
  ["stellen", "stellen"],
  ["personen", "personen"],
  ["besetzungen", "besetzungen"],
];

export class Abbruch extends Error {}

/** Geprüfte Einstellungen; Adresse, Projekt und Schlüssel nur bei Verbindung zum Projekt. */
export interface Konfig {
  wirklich: boolean;
  datenbank: string;
  /** Werte der zusätzlich erlaubten Optionen (`--name=wert`). */
  optionen: Record<string, string>;
  endpoint?: string;
  projekt?: string;
  schluessel?: string;
}

/** Inhalt von testdaten/fes.json: je Tabelle eine Liste von Zeilen. */
export type Testdaten = Record<string, { $id: string; einrichtung_id?: string; [feld: string]: unknown }[]>;

/** Ein geplanter Schreibvorgang. */
export interface Schritt {
  tabelle: string;
  id: string;
  daten: Record<string, unknown>;
  rechte: string[];
}

/**
 * Prüft Umgebung und Aufruf. Wirft `Abbruch` mit verständlichem Text.
 * `weitereOptionen`: zusätzlich erlaubte Optionen der Form `--name=wert` (z. B. ["schritt"]);
 * ihre Werte stehen im Ergebnis unter `optionen`.
 * `verbindungImProbelauf`: auch der Probelauf liest das Zielprojekt (z. B. bei Migrationen);
 * die Projekt-ID muss dann nur beim Schreiben bestätigt werden.
 */
export function pruefeUmgebung(
  env: Record<string, string | undefined>,
  argv: string[],
  weitereOptionen: string[] = [],
  { verbindungImProbelauf = false }: { verbindungImProbelauf?: boolean } = {},
): Konfig {
  const umgebung = (env.UMGEBUNG ?? "").toLowerCase();
  if (umgebung !== "test") {
    throw new Abbruch(`UMGEBUNG muss „test“ sein (ist: „${umgebung || "leer"}“). Dieses Skript schreibt nie in ein Live-Projekt.`);
  }
  const wirklich = argv.includes("--wirklich");
  const bestaetigt = argv.find((a) => a.startsWith("--projekt="))?.slice("--projekt=".length) ?? "";
  const optionen: Record<string, string> = {};
  const unbekannt: string[] = [];
  for (const a of argv.filter((x) => x.startsWith("-") && x !== "--wirklich" && !x.startsWith("--projekt="))) {
    const [, name, wert] = /^--([a-z]+)=(.*)$/.exec(a) ?? [];
    if (name && weitereOptionen.includes(name)) optionen[name] = wert;
    else unbekannt.push(a);
  }
  if (unbekannt.length) throw new Abbruch(`Unbekannte Option: ${unbekannt.join(" ")}`);
  const datenbank = env.ROOTED_DATENBANK_ID || "rooted";
  if (!ID.test(datenbank)) throw new Abbruch("ROOTED_DATENBANK_ID ist keine gültige Kennung.");
  const konfig: Konfig = { wirklich, datenbank, optionen };
  if (!wirklich && !verbindungImProbelauf) return konfig; // Probelauf braucht keine Verbindung
  const endpoint = (env.APPWRITE_ENDPOINT ?? "").replace(/\/+$/, "");
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Abbruch("APPWRITE_ENDPOINT fehlt oder ist keine Adresse.");
  }
  const lokal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(lokal && url.protocol === "http:")) {
    throw new Abbruch("APPWRITE_ENDPOINT muss https verwenden (http nur für localhost).");
  }
  const projekt = env.APPWRITE_PROJEKT_ID ?? "";
  if (!ID.test(projekt)) throw new Abbruch("APPWRITE_PROJEKT_ID fehlt oder ist ungültig.");
  if (wirklich && bestaetigt !== projekt) {
    throw new Abbruch(`Bitte das Zielprojekt ausdrücklich bestätigen: --projekt=${projekt} (nur wenn das wirklich das Testprojekt ist).`);
  }
  const schluessel = env.APPWRITE_API_SCHLUESSEL ?? "";
  if (!schluessel || schluessel === "platzhalter") throw new Abbruch("APPWRITE_API_SCHLUESSEL fehlt.");
  return { ...konfig, endpoint, projekt, schluessel };
}

/** Wirft `Abbruch`, wenn die Daten nicht wie erfundene Testdaten einer Einrichtung aussehen. */
export function pruefeDaten(daten: Testdaten): string {
  const einrichtung = daten.einrichtung?.[0]?.$id;
  if (!einrichtung || daten.einrichtung?.length !== 1) throw new Abbruch("Genau eine Einrichtung erwartet.");
  for (const [schluessel] of TABELLEN) {
    for (const zeile of daten[schluessel] ?? []) {
      if (!ID.test(zeile.$id ?? "")) throw new Abbruch(`${schluessel}: ungültige Kennung ${JSON.stringify(zeile.$id)}`);
      if (schluessel !== "einrichtung" && zeile.einrichtung_id !== einrichtung) {
        throw new Abbruch(`${schluessel}/${zeile.$id}: gehört nicht zur Einrichtung „${einrichtung}“.`);
      }
      // Grober Schutz gegen echte Kontaktdaten: Testdaten enthalten keine E-Mail-Adressen.
      if (JSON.stringify(zeile).includes("@")) throw new Abbruch(`${schluessel}/${zeile.$id}: enthält „@“ – keine echten Kontaktdaten hochladen.`);
    }
  }
  return einrichtung;
}

/** Plant alle Schreibvorgänge: Tabelle, Zeilen-ID, Daten (ohne $id) und Rechte aus dem Kern. */
export function plane(daten: Testdaten, rechteVorlage: Record<string, unknown>, team: string): Schritt[] {
  const plan: Schritt[] = [];
  for (const [schluessel, tabelle] of TABELLEN) {
    const vorlage = rechteVorlage[tabelle];
    if (!Array.isArray(vorlage)) throw new Abbruch(`Keine Zeilenrechte für Tabelle „${tabelle}“ im Kern.`);
    const rechte = vorlage.map((r) => String(r).replaceAll(PLATZHALTER, team));
    for (const { $id, ...werte } of daten[schluessel] ?? []) {
      plan.push({ tabelle, id: $id, daten: werte, rechte });
    }
  }
  return plan;
}

/** Kennungen der erfundenen Test-Einrichtungen, die im Testprojekt stehen dürfen. */
export const TEST_EINRICHTUNGEN = new Set(["fes", "musterschule"]);

/**
 * Wirft `Abbruch`, wenn das Zielprojekt andere Einrichtungen enthält als die erfundenen.
 * `antwort` ist die Antwort von Appwrite auf „Zeilen der Tabelle einrichtungen auflisten“.
 */
export function pruefeZielprojekt(antwort: { rows?: unknown; total?: unknown } | null | undefined): void {
  const zeilen: { $id?: unknown }[] | null = Array.isArray(antwort?.rows) ? antwort.rows : null;
  if (!zeilen || !antwort || typeof antwort.total !== "number") throw new Abbruch("Unerwartete Antwort beim Prüfen des Zielprojekts.");
  if (antwort.total > zeilen.length) throw new Abbruch(`Das Zielprojekt enthält ${antwort.total} Einrichtungen – vermutlich kein Testprojekt.`);
  const fremd = zeilen.map((z) => String(z.$id)).filter((id) => !TEST_EINRICHTUNGEN.has(id));
  if (fremd.length) {
    throw new Abbruch(`Das Zielprojekt enthält andere Einrichtungen (${fremd.length}) – vermutlich kein Testprojekt. Nichts geschrieben.`);
  }
}

function kopf(konfig: Konfig): Record<string, string> {
  return { "content-type": "application/json", "x-appwrite-project": konfig.projekt ?? "", "x-appwrite-key": konfig.schluessel ?? "" };
}

async function liesEinrichtungen(konfig: Konfig) {
  const adresse = `${konfig.endpoint}/tablesdb/${konfig.datenbank}/tables/einrichtungen/rows`;
  const antwort = await fetch(adresse, { headers: kopf(konfig) });
  if (!antwort.ok) throw new Abbruch(`Zielprojekt nicht lesbar (HTTP ${antwort.status}).`);
  return (await antwort.json()) as { rows?: unknown; total?: unknown };
}

async function schreibe(konfig: Konfig, schritt: Schritt) {
  const adresse = `${konfig.endpoint}/tablesdb/${konfig.datenbank}/tables/${schritt.tabelle}/rows/${schritt.id}`;
  const antwort = await fetch(adresse, {
    method: "PUT", // Upsert: anlegen oder ersetzen
    headers: kopf(konfig),
    body: JSON.stringify({ data: schritt.daten, permissions: schritt.rechte }),
  });
  if (!antwort.ok) {
    const text = (await antwort.text()).slice(0, 300);
    throw new Error(`${schritt.tabelle}/${schritt.id}: HTTP ${antwort.status} ${text}`);
  }
}

async function hauptprogramm() {
  const konfig = pruefeUmgebung(process.env, process.argv.slice(2));
  const daten: Testdaten = JSON.parse(readFileSync(resolve(hier, "testdaten", "fes.json"), "utf8"));
  const rechte = JSON.parse(readFileSync(resolve(hier, "zeilenrechte.json"), "utf8"));
  const einrichtung = pruefeDaten(daten);
  const plan = plane(daten, rechte, einrichtung); // Team-ID = Einrichtungs-ID

  console.log(`Einrichtung „${einrichtung}“ (= Team), Datenbank „${konfig.datenbank}“`);
  for (const [, tabelle] of TABELLEN) {
    const schritte = plan.filter((s) => s.tabelle === tabelle);
    const erster = schritte[0];
    if (erster) console.log(`  ${tabelle}: ${schritte.length} Zeilen, Rechte ${erster.rechte.join(", ")}`);
  }
  if (!konfig.wirklich) {
    console.log("Probelauf – nichts geschrieben. Zum Schreiben: --wirklich --projekt=<ID des Testprojekts>");
    return;
  }
  pruefeZielprojekt(await liesEinrichtungen(konfig));
  console.log(`Schreibe ${plan.length} Zeilen ins Projekt „${konfig.projekt}“ …`);
  for (const schritt of plan) await schreibe(konfig, schritt);
  console.log("Fertig.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  hauptprogramm().catch((e: unknown) => {
    console.error(e instanceof Abbruch ? `Abbruch: ${e.message}` : e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
