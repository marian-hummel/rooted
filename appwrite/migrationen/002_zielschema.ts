// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Migration 002: Testprojekt auf das Zielschema bringen (Issue #11, docs/architektur.md).
//
//   • Listen als echte Appwrite-Listenspalten statt JSON-Text:
//       einrichtungen.sprachen_json → sprachen,  stellen.symbole_json → symbole,
//       freigaben.abteilungen_json → abteilungen,  freigaben.sprachen_json → sprachen
//   • Protokoll `aenderungen` bekommt `geraet` und `ergebnis`.
//   • Je Einrichtung ein Appwrite-Team mit DERSELBEN Kennung (Team-ID = Einrichtungs-ID).
//   • Jede Zeile bekommt die Zeilenrechte aus dem Rust-Kern (scripts/zeilenrechte.json).
//   • Rechte nur noch über Teams: die (leere) Tabelle `rollen` entfällt.
//
// Zwei Schritte, damit die laufende App nie kaputtgeht („erweitern, dann aufräumen“):
//   --schritt=erweitern   neue Spalten, Daten kopieren, Teams, Zeilenrechte (nichts wird gelöscht)
//   --schritt=aufraeumen  alte Spalten und Tabelle `rollen` löschen – erst, wenn die App die
//                         neuen Spalten liest (Pull Request zu #11 ist auf main)
// Jeder Schritt ist wiederholbar: Was schon erledigt ist, wird übersprungen.
//
// Ohne Zusatzbibliothek (nur fetch). Sicherungen wie beim Testdaten-Upload: UMGEBUNG=test,
// ohne --wirklich nur Probelauf, Projekt-ID ausdrücklich bestätigen, und im Zielprojekt dürfen
// nur die erfundenen Test-Einrichtungen stehen. Der Schlüssel braucht die Scopes
// tables.read, tables.write, columns.read, columns.write, rows.read, rows.write, teams.read, teams.write.
//
// Aufruf (im Projektstamm, Variablen wie in .env.example):
//   UMGEBUNG=test bun appwrite/migrationen/002_zielschema.ts --schritt=erweitern
//   UMGEBUNG=test bun appwrite/migrationen/002_zielschema.ts --schritt=erweitern --wirklich --projekt=<ID>

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { Abbruch, ID_FORM, PLATZHALTER, pruefeUmgebung, pruefeZielprojekt } from "../../scripts/testdaten_hochladen.ts";
import type { Konfig } from "../../scripts/testdaten_hochladen.ts";

export const SCHRITTE = ["erweitern", "aufraeumen"];

/** Eine Zeile, wie Appwrite sie liefert (Felder je nach Tabelle). */
export type Zeile = { $id: string; $permissions?: string[]; [feld: string]: unknown };

/** Zeilenrechte je Tabelle aus dem Kern (scripts/zeilenrechte.json). */
export type Vorlage = Record<string, unknown>;

/**
 * Aufruf der REST-Schnittstelle: liefert JSON, `null` bei 404, oder wirft.
 * Die Antworten sind je Pfad verschieden, daher bewusst offen typisiert (`any`).
 */
export type Api = (methode: string, pfad: string, koerper?: unknown) => Promise<any>;

/** Neue Spalte im Format der Appwrite-REST-Schnittstelle (plus Tabelle und Spaltenart). */
export interface NeueSpalte {
  tabelle: string;
  art: "string" | "enum";
  key: string;
  size?: number;
  elements?: string[];
  required: boolean;
  array: boolean;
}

export type Listenart = "sprache" | "kennung";

/** Neue Spalten (Format der Appwrite-REST-Schnittstelle). */
export const NEUE_SPALTEN: NeueSpalte[] = [
  { tabelle: "einrichtungen", art: "string", key: "sprachen", size: 10, required: false, array: true },
  { tabelle: "stellen", art: "string", key: "symbole", size: 36, required: false, array: true },
  { tabelle: "freigaben", art: "string", key: "abteilungen", size: 36, required: false, array: true },
  { tabelle: "freigaben", art: "string", key: "sprachen", size: 10, required: false, array: true },
  { tabelle: "aenderungen", art: "string", key: "geraet", size: 64, required: false, array: false },
  { tabelle: "aenderungen", art: "enum", key: "ergebnis", elements: ["uebernommen", "abgelehnt"], required: false, array: false },
];

/** Alte JSON-Spalte → neue Listenspalte. */
export const UMZUG: { tabelle: string; alt: string; neu: string; art: Listenart }[] = [
  { tabelle: "einrichtungen", alt: "sprachen_json", neu: "sprachen", art: "sprache" },
  { tabelle: "stellen", alt: "symbole_json", neu: "symbole", art: "kennung" },
  { tabelle: "freigaben", alt: "abteilungen_json", neu: "abteilungen", art: "kennung" },
  { tabelle: "freigaben", alt: "sprachen_json", neu: "sprachen", art: "sprache" },
];

export const VERALTETE_TABELLE = "rollen";

/** Tabellen, deren Zeilen Rechte bekommen, und wo die Einrichtung steht. */
export const RECHTE_TABELLEN: [tabelle: string, einrichtungsFeld: string][] = [
  ["einrichtungen", "$id"],
  ["erscheinungsbild", "einrichtung_id"],
  ["abteilungen", "einrichtung_id"],
  ["symbole", "einrichtung_id"],
  ["markierungen", "einrichtung_id"],
  ["stellen", "einrichtung_id"],
  ["personen", "einrichtung_id"],
  ["besetzungen", "einrichtung_id"],
  ["freigaben", "einrichtung_id"],
  ["aenderungen", "einrichtung_id"],
];

const SPRACHE = /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/;

/**
 * Liest eine alte JSON-Liste. Ungültiges wird übersprungen statt übernommen (sicherer Standard);
 * `null`/leer ergibt eine leere Liste.
 */
export function wandleListe(text: unknown, art: Listenart): string[] {
  let werte: unknown;
  try {
    werte = JSON.parse(typeof text === "string" ? text : "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(werte)) return [];
  const gueltig = art === "sprache" ? (w: string) => SPRACHE.test(w) : (w: string) => ID_FORM.test(w);
  return [...new Set(werte.filter((w): w is string => typeof w === "string" && gueltig(w)))];
}

const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Rechte einer Zeile aus der Vorlage des Kerns. */
export function rechteFuer(vorlage: Vorlage, tabelle: string, team: unknown): string[] {
  const liste = vorlage[tabelle];
  if (!Array.isArray(liste)) throw new Abbruch(`Keine Zeilenrechte für Tabelle „${tabelle}“ im Kern.`);
  if (typeof team !== "string" || !ID_FORM.test(team)) throw new Abbruch(`${tabelle}: ungültige Einrichtung ${JSON.stringify(team)}.`);
  return liste.map((r) => String(r).replaceAll(PLATZHALTER, team));
}

/**
 * Plant die Änderungen an einer Zeile: neue Listenspalten füllen (nur wenn noch leer bzw.
 * anders) und Zeilenrechte setzen. Ergebnis `null` = nichts zu tun.
 */
export function planeZeile(
  tabelle: string,
  zeile: Zeile,
  vorlage: Vorlage,
  einrichtungsFeld: string,
): { tabelle: string; id: string; daten: Record<string, string[]>; rechte: string[] } | null {
  const daten: Record<string, string[]> = {};
  for (const u of UMZUG.filter((x) => x.tabelle === tabelle)) {
    if (!(u.alt in zeile)) continue; // alte Spalte schon gelöscht
    const neu = wandleListe(zeile[u.alt], u.art);
    if (!gleich(zeile[u.neu] ?? [], neu)) daten[u.neu] = neu;
  }
  const team = einrichtungsFeld === "$id" ? zeile.$id : zeile[einrichtungsFeld];
  const rechte = rechteFuer(vorlage, tabelle, team);
  const rechteAendern = !gleich([...(zeile.$permissions ?? [])].sort(), [...rechte].sort());
  if (!Object.keys(daten).length && !rechteAendern) return null;
  return { tabelle, id: zeile.$id, daten, rechte };
}

/** Kleine Hülle um die REST-Schnittstelle. `api(methode, pfad, koerper)` liefert JSON oder wirft. */
export function verbindung(konfig: Konfig): Api {
  return async (methode, pfad, koerper) => {
    const antwort = await fetch(`${konfig.endpoint}${pfad}`, {
      method: methode,
      headers: { "content-type": "application/json", "x-appwrite-project": konfig.projekt ?? "", "x-appwrite-key": konfig.schluessel ?? "" },
      body: koerper === undefined ? undefined : JSON.stringify(koerper),
    });
    if (antwort.status === 404) return null;
    if (!antwort.ok) throw new Error(`${methode} ${pfad}: HTTP ${antwort.status} ${(await antwort.text()).slice(0, 300)}`);
    return antwort.status === 204 ? {} : antwort.json();
  };
}

const q = (o: unknown): string => `queries[]=${encodeURIComponent(JSON.stringify(o))}`;

/** Alle Zeilen einer Tabelle (seitenweise). `null`, wenn es die Tabelle nicht gibt. */
export async function alleZeilen(api: Api, db: string, tabelle: string): Promise<Zeile[] | null> {
  const zeilen: Zeile[] = [];
  for (;;) {
    const nach = zeilen.length ? [q({ method: "cursorAfter", values: [zeilen.at(-1)?.$id] })] : [];
    const seite = await api("GET", `/tablesdb/${db}/tables/${tabelle}/rows?${[q({ method: "limit", values: [100] }), ...nach].join("&")}`);
    if (seite === null) return zeilen.length ? zeilen : null;
    zeilen.push(...seite.rows);
    if (seite.rows.length < 100) return zeilen;
  }
}

/** Wartet, bis neu angelegte Spalten bereit sind (Appwrite legt sie im Hintergrund an). */
async function warteAufSpalten(
  api: Api,
  db: string,
  spalten: NeueSpalte[],
  { versuche = 60, pause = 1000 }: { versuche?: number; pause?: number } = {},
): Promise<void> {
  for (const s of spalten) {
    for (let i = 0; ; i++) {
      const info = await api("GET", `/tablesdb/${db}/tables/${s.tabelle}/columns/${s.key}`);
      if (info?.status === "available") break;
      if (info?.status === "failed") throw new Error(`Spalte ${s.tabelle}.${s.key} konnte nicht angelegt werden.`);
      if (i >= versuche) throw new Error(`Spalte ${s.tabelle}.${s.key} ist nach ${versuche} Versuchen nicht bereit.`);
      await new Promise((r) => setTimeout(r, pause));
    }
  }
}

/**
 * Führt einen Schritt aus. Ohne `wirklich` wird nur gelesen und berichtet.
 * Gibt die Liste der (geplanten oder ausgeführten) Vorgänge zurück.
 */
export async function fuehreAus(
  api: Api,
  { db, schritt, wirklich, vorlage, pause }: { db: string; schritt: string | undefined; wirklich: boolean; vorlage: Vorlage; pause?: number },
): Promise<string[]> {
  if (!schritt || !SCHRITTE.includes(schritt)) throw new Abbruch(`--schritt muss ${SCHRITTE.join(" oder ")} sein.`);
  pruefeZielprojekt(await api("GET", `/tablesdb/${db}/tables/einrichtungen/rows`));
  const log: string[] = [];
  const tue = async (text: string, aufruf: () => Promise<unknown>): Promise<void> => {
    log.push(text);
    if (wirklich) await aufruf();
  };

  if (schritt === "erweitern") {
    const angelegt: NeueSpalte[] = [];
    for (const s of NEUE_SPALTEN) {
      if (await api("GET", `/tablesdb/${db}/tables/${s.tabelle}/columns/${s.key}`)) continue;
      const { tabelle, art, ...koerper } = s;
      await tue(`Spalte ${tabelle}.${s.key} anlegen`, () => api("POST", `/tablesdb/${db}/tables/${tabelle}/columns/${art}`, koerper));
      angelegt.push(s);
    }
    if (wirklich) await warteAufSpalten(api, db, angelegt, { pause });

    for (const e of (await alleZeilen(api, db, "einrichtungen")) ?? []) {
      if (await api("GET", `/teams/${e.$id}`)) continue;
      await tue(`Team ${e.$id} anlegen`, () => api("POST", "/teams", { teamId: e.$id, name: String(e.name ?? e.$id).slice(0, 128) }));
    }

    for (const [tabelle, feld] of RECHTE_TABELLEN) {
      for (const zeile of (await alleZeilen(api, db, tabelle)) ?? []) {
        const plan = planeZeile(tabelle, zeile, vorlage, feld);
        if (!plan) continue;
        const was = [...Object.keys(plan.daten), "Rechte"].join(", ");
        await tue(`${tabelle}/${plan.id}: ${was}`, () =>
          api("PATCH", `/tablesdb/${db}/tables/${tabelle}/rows/${plan.id}`, { data: plan.daten, permissions: plan.rechte }),
        );
      }
    }
  } else {
    // Aufräumen nur, wenn die neuen Spalten schon gefüllt sind – sonst gingen Daten verloren.
    for (const u of UMZUG) {
      const altSpalte = await api("GET", `/tablesdb/${db}/tables/${u.tabelle}/columns/${u.alt}`);
      if (!altSpalte) continue;
      for (const zeile of (await alleZeilen(api, db, u.tabelle)) ?? []) {
        if (!gleich(zeile[u.neu] ?? [], wandleListe(zeile[u.alt], u.art))) {
          throw new Abbruch(`${u.tabelle}/${zeile.$id}: ${u.neu} ist noch nicht gefüllt – zuerst --schritt=erweitern.`);
        }
      }
      await tue(`Spalte ${u.tabelle}.${u.alt} löschen`, () => api("DELETE", `/tablesdb/${db}/tables/${u.tabelle}/columns/${u.alt}`));
    }
    const rollen = await alleZeilen(api, db, VERALTETE_TABELLE);
    if (rollen !== null) {
      if (rollen.length) throw new Abbruch(`Tabelle ${VERALTETE_TABELLE} ist nicht leer (${rollen.length} Zeilen) – bitte zuerst prüfen.`);
      await tue(`Tabelle ${VERALTETE_TABELLE} löschen`, () => api("DELETE", `/tablesdb/${db}/tables/${VERALTETE_TABELLE}`));
    }
  }
  return log;
}

async function hauptprogramm(): Promise<void> {
  const konfig = pruefeUmgebung(process.env, process.argv.slice(2), ["schritt"], { verbindungImProbelauf: true });
  const vorlage = JSON.parse(readFileSync(new URL("../../scripts/zeilenrechte.json", import.meta.url), "utf8"));
  const schritt = konfig.optionen.schritt;
  const log = await fuehreAus(verbindung(konfig), { db: konfig.datenbank, schritt, wirklich: konfig.wirklich, vorlage });
  for (const zeile of log) console.log(`  ${zeile}`);
  console.log(
    log.length === 0
      ? "Nichts zu tun – der Schritt ist bereits erledigt."
      : konfig.wirklich
        ? `Fertig: ${log.length} Vorgänge.`
        : `Probelauf – nichts geschrieben (${log.length} Vorgänge geplant). Zum Ausführen: --wirklich --projekt=<ID des Testprojekts>`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  hauptprogramm().catch((e) => {
    console.error(e instanceof Abbruch ? `Abbruch: ${e.message}` : e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
