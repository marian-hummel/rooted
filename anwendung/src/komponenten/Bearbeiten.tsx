// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Bearbeiten unten links: Knopf (nur mit Recht), Leiste im Bearbeitungsmodus und
// Editor-Fenster für die gewählte Stelle.
//
// ACHTUNG: Das ist ein Entwurf im Browser. Gespeichert wird später über Appwrite-Functions,
// die die Rechte auf dem Server prüfen. Der Knopf erscheint nur, wenn der Server
// „darfBearbeiten“ meldet (vorerst nur in der Testumgebung als Vorschau).

"use client";

import { useState } from "react";
import { GRENZEN, type Stellenaenderung } from "../lib/bearbeiten";
import type { Texte } from "../lib/texte";
import type { AbteilungAnzeige, Knoten, MarkierungAnzeige, StelleZeile, SymbolAnzeige } from "../lib/typen";

interface LeisteEigenschaften {
  texte: Texte;
  aktiv: boolean;
  onStart: () => void;
  onEnde: () => void;
  onVerwerfen: () => void;
  onNeueWurzel: () => void;
  /** Nur angemeldet: speichert den Entwurf auf dem Server. */
  onSpeichern?: () => void;
  meldung?: string | null;
  laeuft?: boolean;
}

export function BearbeitenLeiste({ texte, aktiv, onStart, onEnde, onVerwerfen, onNeueWurzel, onSpeichern, meldung, laeuft }: LeisteEigenschaften) {
  if (!aktiv) {
    return (
      <div className="unten-links" data-keinzug>
        <button type="button" className="schweber akzent" onClick={onStart}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 20l1-4L16.5 4.5a2 2 0 013 3L8 19l-4 1z" /></svg>
          <span>{texte.bearbeiten}</span>
        </button>
      </div>
    );
  }
  return (
    <div className="unten-links bearbeiten-leiste" data-keinzug role="toolbar" aria-label={texte.bearbeiten}>
      <span className="entwurf">{texte.entwurf}</span>
      <p className="klein">{texte.bearbeitenHinweis}</p>
      {meldung && <p className="klein" role="status">{meldung}</p>}
      <div className="aktionen">
        <button type="button" className="textknopf" onClick={onNeueWurzel}>+ {texte.neueStelleOben}</button>
        <button type="button" className="textknopf" onClick={onVerwerfen}>{texte.entwurfVerwerfen}</button>
        {onSpeichern && <button type="button" className="schweber akzent" disabled={laeuft} onClick={onSpeichern}>{texte.speichern}</button>}
        <button type="button" className="schweber akzent" onClick={onEnde}>{texte.bearbeitenBeenden}</button>
      </div>
    </div>
  );
}

/** Editor für eine Stelle. Wird mit key=Stellen-Kennung eingesetzt, damit die Felder bei Wechsel neu starten. */
interface EditorEigenschaften {
  texte: Texte;
  stelle: StelleZeile;
  knoten: Knoten;
  abteilungen: AbteilungAnzeige[];
  markierungen: MarkierungAnzeige[];
  symbole: SymbolAnzeige[];
  leitungen: { id: string; name: string }[];
  onLeitung: (neueLeitung: string | null) => void;
  onAendern: (aenderung: Stellenaenderung) => void;
  onPerson: (vorname: string, nachname: string) => void;
  onLoeschen: () => void;
  onSchliessen: () => void;
}

export function StellenEditor({ texte, stelle, knoten, abteilungen, markierungen, symbole, leitungen, onLeitung, onAendern, onPerson, onLoeschen, onSchliessen }: EditorEigenschaften) {
  const erste = knoten.personen[0];
  const [titel, setTitel] = useState(knoten.titel);
  const [vorname, setVorname] = useState(erste?.vorname ?? "");
  const [nachname, setNachname] = useState(erste?.nachname ?? "");
  const [aufgaben, setAufgaben] = useState(knoten.aufgaben.join("\n"));
  const [frage, setFrage] = useState(false);
  const gewaehlteSymbole = new Set(knoten.symbole.map((y) => y.id));

  const toggleSymbol = (id: string) => {
    const neu = new Set(gewaehlteSymbole);
    if (!neu.delete(id)) neu.add(id);
    // Reihenfolge der Legende beibehalten
    onAendern({ symbole: symbole.filter((y) => neu.has(y.id)).map((y) => y.id) });
  };

  return (
    <aside className="seitenfenster editor" role="dialog" aria-label={texte.bearbeitenStelle} data-keinzug>
      <button type="button" className="detail-zu" onClick={onSchliessen} aria-label={texte.schliessen}>×</button>
      <h2>{texte.bearbeitenStelle}</h2>

      <label>{texte.feldTitel}
        <input type="text" value={titel} maxLength={GRENZEN.titel} onChange={(e) => { setTitel(e.target.value); onAendern({ titel: e.target.value }); }} />
      </label>
      <div className="zwei">
        <label>{texte.feldVorname}
          <input type="text" value={vorname} maxLength={GRENZEN.name} onChange={(e) => { setVorname(e.target.value); onPerson(e.target.value, nachname); }} />
        </label>
        <label>{texte.feldNachname}
          <input type="text" value={nachname} maxLength={GRENZEN.name} onChange={(e) => { setNachname(e.target.value); onPerson(vorname, e.target.value); }} />
        </label>
      </div>
      <p className="klein">{texte.anwesendHinweis}</p>

      <label>{texte.feldLeitung}
        <select value={stelle.geleitet_von ?? ""} onChange={(e) => onLeitung(e.target.value || null)}>
          <option value="">{texte.direktJesus}</option>
          {leitungen.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>

      <label>{texte.feldAbteilung}
        <select value={stelle.abteilung_id ?? ""} onChange={(e) => onAendern({ abteilungId: e.target.value })}>
          <option value="">{texte.ohneAbteilung}</option>
          {abteilungen.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>

      <label>{texte.feldMarkierung}
        <select value={stelle.markierung_id ?? ""} onChange={(e) => onAendern({ markierungId: e.target.value })}>
          <option value="">{texte.keine}</option>
          {markierungen.map((m) => <option key={m.id} value={m.id}>{m.text}</option>)}
        </select>
      </label>

      <label>{texte.feldAufgaben}
        <textarea rows={4} value={aufgaben} maxLength={GRENZEN.aufgabenText} onChange={(e) => { setAufgaben(e.target.value); onAendern({ aufgaben: e.target.value }); }} />
      </label>

      {symbole.length > 0 && (
        <fieldset className="symbolwahl">
          <legend>{texte.symbole}</legend>
          {symbole.map((y) => (
            <button key={y.id} type="button" className={`chip${gewaehlteSymbole.has(y.id) ? " an" : ""}`} aria-pressed={gewaehlteSymbole.has(y.id)} onClick={() => toggleSymbol(y.id)} style={{ "--chip": y.farbe }}>
              {y.text}
            </button>
          ))}
        </fieldset>
      )}

      {frage ? (
        <div className="loeschfrage" role="alert">
          <p>{texte.loeschenFrage}</p>
          <button type="button" className="textknopf gefahr" onClick={onLoeschen}>{texte.loeschenJa}</button>
          <button type="button" className="textknopf" onClick={() => setFrage(false)}>{texte.abbrechen}</button>
        </div>
      ) : (
        <button type="button" className="textknopf gefahr" onClick={() => setFrage(true)}>{texte.loeschen}</button>
      )}
    </aside>
  );
}
