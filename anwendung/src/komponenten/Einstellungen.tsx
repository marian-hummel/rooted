// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Einstellungen oben rechts: Schriften, Farben, Logo und verfügbare Sprachen.
// Die Anzeigesprache wird NICHT hier gewählt, sie folgt automatisch den Browser-Einstellungen.
// Gespeichert wird auf diesem Gerät; mit Recht auch für die ganze Einrichtung (siehe lib/einstellungen.ts).

"use client";

import { type ChangeEvent, useEffect, useState } from "react";
import {
  type Baumstil,
  type Einstellungen as EinstellungenDaten,
  type Farbsatz,
  MAX_LOGO_BYTES,
  SCHRIFTEN,
  type Schrift,
  STANDARD,
  VORLAGEN,
  leseEinstellungen,
} from "../lib/einstellungen";
import { fehlertext } from "../lib/fehlertexte";
import { ladeKern, type Meldung } from "../lib/kern";
import type { Texte } from "../lib/texte";

interface Eigenschaften {
  texte: Texte;
  einst: EinstellungenDaten;
  onAendern: (neu: EinstellungenDaten) => void;
  /** Alle Sprachen der Einrichtung. */
  sprachen: string[];
  /** Aktuell angezeigte Sprache. */
  sprache: string;
  browserSprachen: string[];
  /** Nur mit Recht: speichert für die ganze Einrichtung; liefert eine Meldung zum Anzeigen. */
  onFuerAlle?: () => Promise<string>;
}

export default function Einstellungen({ texte, einst, onAendern, sprachen, sprache, browserSprachen, onFuerAlle }: Eigenschaften) {
  const [offen, setOffen] = useState(false);
  const [fehler, setFehler] = useState("");
  const [alleMeldung, setAlleMeldung] = useState("");
  // Kontrastprüfung mit dem Rust-Kern (dieselbe Regel wie später auf dem Server).
  const [befunde, setBefunde] = useState<Meldung[]>([]);
  const { text, hintergrund, akzent } = einst.farben;
  useEffect(() => {
    if (!offen) return;
    let aktuell = true;
    ladeKern()
      .then((kern) => aktuell && setBefunde(kern.pruefeFarben({ text, hintergrund, akzent })))
      .catch(() => aktuell && setBefunde([])); // ohne Kern keine Warnung – die Farben bleiben nutzbar
    return () => {
      aktuell = false;
    };
  }, [offen, text, hintergrund, akzent]);

  const setzeFarbe = (schluessel: keyof Farbsatz, wert: string) => onAendern({ ...einst, farben: { ...einst.farben, [schluessel]: wert } });
  const waehleVorlage = (v: Farbsatz) => onAendern({ ...einst, farben: { akzent: v.akzent, hintergrund: v.hintergrund, linien: v.linien, text: v.text } });

  const beiLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const datei = e.target.files?.[0];
    e.target.value = "";
    if (!datei) return;
    setFehler("");
    if (datei.size > MAX_LOGO_BYTES) return setFehler(texte.logoZuGross);
    const leser = new FileReader();
    leser.onload = () => {
      // Prüfung wie beim Laden: nur echte PNG/JPG/WebP/SVG-Daten werden angenommen.
      const geprueft = leseEinstellungen(JSON.stringify({ logo: String(leser.result) }));
      if (!geprueft.logo) return setFehler(texte.logoUngueltig);
      onAendern({ ...einst, logo: geprueft.logo });
    };
    leser.readAsDataURL(datei);
  };

  // Ist „sprachen“ null, sind alle Sprachen der Einrichtung angeboten.
  const angeboten = einst.sprachen ?? sprachen;
  const schalteSprache = (s: string) => {
    const neu = angeboten.includes(s) ? angeboten.filter((x) => x !== s) : [...angeboten, s];
    if (neu.length === 0) return; // mindestens eine Sprache bleibt
    onAendern({ ...einst, sprachen: neu });
  };

  return (
    <div className="einst-box" data-keinzug>
      <button type="button" className={`rund-knopf${offen ? " an" : ""}`} aria-expanded={offen} aria-label={texte.einstellungen} title={texte.einstellungen} onClick={() => setOffen(!offen)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2L5.5 5.5" />
        </svg>
      </button>
      {offen && (
        <div className="einst-fenster" role="dialog" aria-label={texte.einstellungen}>
          <button type="button" className="detail-zu" onClick={() => setOffen(false)} aria-label={texte.schliessenFenster}>×</button>
          <h2>{texte.einstellungen}</h2>

          <section>
            <h3>{texte.baumstil}</h3>
            <label>
              <select value={einst.baumstil} onChange={(e) => onAendern({ ...einst, baumstil: e.target.value as Baumstil })}>
                <option value="baum">{texte.baumstilBaum}</option>
                <option value="schlicht">{texte.baumstilSchlicht}</option>
              </select>
            </label>
          </section>

          <section>
            <h3>{texte.schrift}</h3>
            <label>{texte.schriftTitel}
              <select value={einst.schriftTitel} onChange={(e) => onAendern({ ...einst, schriftTitel: e.target.value as Schrift })}>
                {Object.entries(SCHRIFTEN).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
              </select>
            </label>
            <label>{texte.schriftNamen}
              <select value={einst.schriftNamen} onChange={(e) => onAendern({ ...einst, schriftNamen: e.target.value as Schrift })}>
                {Object.entries(SCHRIFTEN).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
              </select>
            </label>
          </section>

          <section>
            <h3>{texte.farben}</h3>
            <div className="vorlagen" role="group" aria-label={texte.vorlagen}>
              {Object.entries(VORLAGEN).map(([k, v]) => (
                <button key={k} type="button" className="vorlage" onClick={() => waehleVorlage(v)} title={v.name} style={{ background: v.hintergrund, color: v.text, borderColor: v.akzent }}>
                  <span className="punkt" style={{ background: v.akzent }} aria-hidden="true" />{v.name}
                </button>
              ))}
            </div>
            <div className="farbfelder">
              {([["akzent", texte.akzent], ["hintergrund", texte.hintergrund], ["linien", texte.linien], ["text", texte.textfarbe]] as [keyof Farbsatz, string][]).map(([k, name]) => (
                <label key={k} className="farbe">
                  <input type="color" value={einst.farben[k]} onChange={(e) => setzeFarbe(k, e.target.value)} />
                  {name}
                </label>
              ))}
            </div>
            {befunde.length > 0 && (
              <ul className="klein kontrastwarnung" role="status">
                {befunde.map((b, i) => <li key={i}>{fehlertext(b, sprache)}</li>)}
              </ul>
            )}
          </section>

          <section>
            <h3>{texte.logo}</h3>
            <div className="logo-zeile">
              {einst.logo && <img src={einst.logo} alt="" className="logo-vorschau" />}
              <label className="textknopf datei">
                {texte.logoWaehlen}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={beiLogo} />
              </label>
              {einst.logo && <button type="button" className="textknopf" onClick={() => onAendern({ ...einst, logo: null })}>{texte.logoEntfernen}</button>}
            </div>
            <p className="klein" role={fehler ? "alert" : undefined}>{fehler || texte.logoHinweis}</p>
          </section>

          <section>
            <h3>{texte.sprachenVerfuegbar}</h3>
            <div className="sprachliste">
              {sprachen.map((s) => (
                <label key={s} className="haken">
                  <input type="checkbox" checked={angeboten.includes(s)} onChange={() => schalteSprache(s)} />
                  {s.toUpperCase()}
                  {s === sprache && <em> · {texte.angezeigt}</em>}
                </label>
              ))}
            </div>
            <p className="klein">{texte.sprachenHinweis} {texte.browserSprache}: {(browserSprachen[0] ?? "–").toLowerCase()}.</p>
          </section>

          <button type="button" className="textknopf" onClick={() => onAendern({ ...STANDARD })}>{texte.einstellungenZurueck}</button>
          {onFuerAlle && (
            <button type="button" className="textknopf" onClick={async () => setAlleMeldung(await onFuerAlle())}>{texte.fuerAlleSpeichern}</button>
          )}
          {alleMeldung && <p className="klein" role="status">{alleMeldung}</p>}
          <p className="klein">{texte.einstellungenHinweis}</p>
        </div>
      )}
    </div>
  );
}
