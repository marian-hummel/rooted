// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Der Rust-Kern im Browser (WebAssembly). Dieselben Fachregeln wie auf dem Server – hier für
// sofortige Rückmeldung, auch ohne Internet. Verbindlich entscheidet immer der Server.
//
// Der Kern wird erst geladen, wenn er gebraucht wird (rund 250 KB, vom eigenen Server unter
// /kern/kern_bg.wasm). Erzeugt wird er mit `node scripts/kern_wasm_bauen.mjs`.
// Alle Funktionen nehmen und liefern gewöhnliche JavaScript-Werte; Ablehnungen und Befunde
// sind Codes wie {"code":"kreis","wert":"gf"}, die lib/fehlertexte.js übersetzt.

import ladeWasm, { darf, initSync, pruefe_farben, version, wende_an } from "./kern-wasm/kern.js";

export const WASM_PFAD = "/kern/kern_bg.wasm";

const api = {
  /** Version des geladenen Kerns. */
  version: () => version(),
  /**
   * Wendet Änderungen auf eine Kopie der Stellen an ({id, geleitet_von, abteilung, sortierung}).
   * Ergebnis: {stellen, ergebnisse: [{ok:true} | {ok:false, grund}]} oder {fehler}.
   */
  wendeAn: (stellen, aenderungen, teamRollen, datenquelle = "manuell") =>
    JSON.parse(wende_an(JSON.stringify(stellen), JSON.stringify(aenderungen), JSON.stringify(teamRollen), datenquelle)),
  /** Darf der Nutzer die Aktion (z. B. "stelle_anlegen")? Ergebnis: {erlaubt, grund?} oder {fehler}. */
  darf: (teamRollen, aktion, datenquelle = "manuell", abteilung = "") =>
    JSON.parse(darf(JSON.stringify(teamRollen), String(aktion), datenquelle, abteilung ?? "")),
  /** Kontrastprüfung (WCAG AA). Ergebnis: Liste der Befunde, leer = gut lesbar. */
  pruefeFarben: ({ text, hintergrund, akzent }) => JSON.parse(pruefe_farben(String(text), String(hintergrund), String(akzent))),
};

let laden = null;

/** Lädt den Kern einmal (im Browser) und liefert die Funktionen. */
export function ladeKern(pfad = WASM_PFAD) {
  laden ??= ladeWasm({ module_or_path: pfad }).then(
    () => api,
    (e) => {
      laden = null; // nächster Versuch lädt neu (z. B. nach Verbindungsabbruch)
      throw e;
    },
  );
  return laden;
}

/** Für Tests und Server: Kern aus vorhandenen Bytes laden (ohne Netz). */
export function ladeKernAusBytes(bytes) {
  initSync({ module: bytes });
  laden = Promise.resolve(api);
  return api;
}
