// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Die ganze Oberfläche: nur die Arbeitsfläche, darüber schwebend
//   oben Mitte   Suche mit Filtern        oben rechts  Einstellungen
//   unten links  Bearbeiten (mit Recht)   unten rechts Legende (ausblendbar)
//
// Die Sprache wird nicht umgeschaltet, sondern kommt automatisch aus den
// Browser-Einstellungen. Der Server schickt die Rohdaten (nur angezeigte Felder), der
// Baum wird hier im Browser gebaut – so wirken Änderungen und Sprache sofort.

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { aktiveSprachen, baueBaum, sichereFarbe, waehleText } from "../lib/baumdaten";
import { aendereStelle, fuegeStelleEin, loescheStelle, moeglicheLeitungen, setzePerson, verschiebeStelle } from "../lib/bearbeiten";
import { type Einstellungen as EinstellungenDaten, SPEICHER_NAME, STANDARD, alsServerText, alsStil, leseEinstellungen, waehleBrowserSprache } from "../lib/einstellungen";
import { alleKnoten, elternKarte, suche, vorfahren } from "../lib/suche";
import { symbolPfad } from "../lib/symbole";
import { fmt, texteFuer } from "../lib/texte";
import type { Filter, Organigrammdaten, Steuerung, SymbolAnzeige } from "../lib/typen";
import { BearbeitenLeiste, StellenEditor } from "./Bearbeiten";
import Detail from "./Detail";
import Konto from "./Konto";
import { speichereAenderungen } from "../app/speichern";
import { speichereErscheinungsbild } from "../app/erscheinungsbild";
import { berechneAenderungen } from "../lib/speichern";
import { fehlertext } from "../lib/fehlertexte";
import { ladeKern } from "../lib/kern";
import Einstellungen from "./Einstellungen";
import Legende from "./Legende";
import Organigramm from "./Organigramm";
import Suche from "./Suche";

const LEERER_FILTER = (): Filter => ({ text: "", abteilungen: new Set(), markierungen: new Set(), symbole: new Set(), status: "" });

interface Eigenschaften {
  /** Rohdaten vom Server (schon auf die angezeigten Felder reduziert). */
  daten: Organigrammdaten;
  /** Sprache, in der der Server die Seite erzeugt hat. */
  startSprache: string;
  /** Über ?sprache= fest gewählte Sprache, sonst null. */
  festgelegt: string | null;
  testumgebung: boolean;
  /** Vorschau-Modus der Testumgebung (Entwurf ohne Anmeldung). */
  darfBearbeiten: boolean;
  /** Angemeldeter Nutzer: Anzeigename und Rollen im Team der Einrichtung; null = nicht angemeldet. */
  nutzer: { name: string; rollen: string[] } | null;
  /** Für die ganze Einrichtung gespeichertes Erscheinungsbild (Text aus `farben_json`) oder null. */
  einrichtungsStil: string | null;
}

export default function Anwendung({ daten: start, startSprache, festgelegt, testumgebung, darfBearbeiten: vorschau, nutzer, einrichtungsStil }: Eigenschaften) {
  const [daten, setDaten] = useState(start); // Entwurf: Änderungen bleiben im Browser, bis gespeichert wird
  const [basis, setBasis] = useState(start); // zuletzt gespeicherter Stand (Vergleich beim Speichern)
  const [meldung, setMeldung] = useState<string | null>(null);
  const [speichertGerade, setSpeichertGerade] = useState(false);
  const [einst, setEinst] = useState<EinstellungenDaten>(STANDARD);
  const [browserSprachen, setBrowserSprachen] = useState<string[]>([]);
  const [filter, setFilter] = useState(LEERER_FILTER);
  const [bearbeiten, setBearbeiten] = useState(false);
  const [auswahl, setAuswahl] = useState<string | null>(null); // Stelle im Editor
  const [detailId, setDetailId] = useState<string | null>(null); // Stelle im Detailfenster
  const [legendeOffen, setLegendeOffen] = useState(false);
  const [trefferNr, setTrefferNr] = useState(-1);
  // Der Bearbeiten-Knopf erscheint nur mit dem passenden Recht. Die Regel kommt aus dem Rust-Kern
  // (dieselbe wie auf dem Server, der beim Speichern verbindlich entscheidet).
  const [darfStruktur, setDarfStruktur] = useState(false);
  const [darfAussehen, setDarfAussehen] = useState(false);
  const [darfProtokoll, setDarfProtokoll] = useState(false);
  const rollenSchluessel = nutzer ? nutzer.rollen.join("|") : "";
  useEffect(() => {
    if (!nutzer) { setDarfStruktur(false); setDarfAussehen(false); setDarfProtokoll(false); return; }
    let aktuell = true;
    ladeKern().then((k) => {
      const r = k.darf(nutzer.rollen, "stelle_anlegen");
      const a = k.darf(nutzer.rollen, "erscheinungsbild_aendern");
      const p = k.darf(nutzer.rollen, "nutzer_verwalten");
      if (!aktuell) return;
      setDarfStruktur("erlaubt" in r && r.erlaubt);
      setDarfAussehen("erlaubt" in a && a.erlaubt);
      setDarfProtokoll("erlaubt" in p && p.erlaubt);
    }, () => aktuell && (setDarfStruktur(false), setDarfAussehen(false), setDarfProtokoll(false)));
    return () => { aktuell = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollenSchluessel, !!nutzer]);
  const darfBearbeiten = vorschau || darfStruktur;
  const steuerung = useRef<Steuerung>(null);

  const { liste: aktive, standard } = useMemo(() => aktiveSprachen(daten.einrichtung), [daten.einrichtung]);

  // Gespeicherte Einstellungen und Browsersprache erst im Browser lesen (der Server kennt sie nicht).
  useEffect(() => {
    try {
      // Gerätespeicher hat Vorrang (Offline-Kopie), sonst gilt das Erscheinungsbild der Einrichtung.
      setEinst(leseEinstellungen(window.localStorage.getItem(SPEICHER_NAME) ?? einrichtungsStil));
    } catch {
      /* Speicher gesperrt: Standard bleibt */
    }
    setBrowserSprachen([...(navigator.languages ?? [navigator.language ?? ""])]);
    // Die Legende startet eingeklappt, damit sie das Organigramm nicht verdeckt.
  }, []);

  const verfuegbar = useMemo(() => {
    const gewaehlt = einst.sprachen?.filter((s) => aktive.includes(s)) ?? [];
    return gewaehlt.length > 0 ? gewaehlt : aktive;
  }, [einst.sprachen, aktive]);
  const sprache = useMemo(
    () => festgelegt && verfuegbar.includes(festgelegt) ? festgelegt : browserSprachen.length ? waehleBrowserSprache(browserSprachen, verfuegbar, standard) : startSprache,
    [festgelegt, browserSprachen, verfuegbar, standard, startSprache],
  );
  const texte = useMemo(() => texteFuer(sprache), [sprache]);
  useEffect(() => {
    document.documentElement.lang = sprache;
  }, [sprache]);

  const fuerAlleSpeichern = async (): Promise<string> => {
    const r = await speichereErscheinungsbild(alsServerText(einst), sprache);
    if (r.ok) return texte.fuerAlleGespeichert;
    if (r.meldung === "nicht_angemeldet") return texte.speichernAnmelden;
    return ["server", "nicht_erlaubt", "zu_gross"].includes(r.meldung) ? texte.speichernFehler : r.meldung;
  };
  const aendereEinstellungen = (neu: EinstellungenDaten) => {
    setEinst(neu);
    try {
      window.localStorage.setItem(SPEICHER_NAME, JSON.stringify(neu));
    } catch {
      /* z. B. privater Modus: gilt dann nur bis zum Neuladen */
    }
  };

  // ---- Baum, Suche, Treffer ----
  const baum = useMemo(() => baueBaum(daten, sprache, standard), [daten, sprache, standard]);
  const wurzelText = useMemo(() => waehleText(daten.einrichtung.wurzel_beschriftung_i18n, sprache, standard) || "Jesus", [daten.einrichtung, sprache, standard]);
  const knoten = useMemo(() => alleKnoten(baum.wurzeln), [baum]);
  const eltern = useMemo(() => elternKarte(baum.wurzeln), [baum]);
  const symbolListe = useMemo(
    () =>
      daten.symbole
        .map((y): SymbolAnzeige => ({
          id: y.$id,
          text: waehleText(y.bezeichnung_i18n, sprache, standard),
          pfad: symbolPfad(y),
          farbe: sichereFarbe(y.farbe, "#4b5563"),
          reihenfolge: typeof y.reihenfolge === "number" && Number.isFinite(y.reihenfolge) ? y.reihenfolge : 0,
        }))
        .sort((a, b) => a.reihenfolge - b.reihenfolge),
    [daten.symbole, sprache, standard],
  );
  const treffer = useMemo(() => suche(knoten, filter), [knoten, filter]);
  const trefferListe = useMemo(() => (treffer ? [...treffer] : []), [treffer]);
  const aufklappen = useMemo(() => (treffer ? vorfahren(treffer, eltern) : null), [treffer, eltern]);
  useEffect(() => setTrefferNr(-1), [treffer]);

  const springe = useCallback(
    (richtung: 1 | -1) => {
      const nr = (trefferNr + richtung + trefferListe.length) % trefferListe.length;
      const ziel = trefferListe[nr];
      if (ziel === undefined) return; // keine Treffer
      setTrefferNr(nr);
      steuerung.current?.zeigeKarte(ziel);
    },
    [trefferListe, trefferNr],
  );

  // ---- Karten, Details, Bearbeiten ----
  const beiKarte = useCallback((id: string) => setAuswahl(id), []);
  const beiDetails = useCallback((id: string) => setDetailId(id), []);
  const zeigeNeue = (id: string, elternId: string | null) => {
    setAuswahl(id);
    steuerung.current?.oeffne(elternId ? [elternId] : []);
    steuerung.current?.zeigeKarte(id);
  };
  const datenRef = useRef(daten);
  datenRef.current = daten;
  const beiPlus = useCallback(
    (elternId: string | null) => {
      const { daten: neu, id } = fuegeStelleEin(datenRef.current, { elternId, sprache, titel: texte.neueStelleTitel });
      if (!id) return;
      setDaten(neu);
      setTimeout(() => zeigeNeue(id, elternId), 0);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sprache, texte.neueStelleTitel],
  );

  const gewaehlt = auswahl ? knoten.get(auswahl) : null;
  const gewaehlteStelle = auswahl ? daten.stellen.find((s) => s.$id === auswahl) : null;
  const detail = !bearbeiten && detailId ? knoten.get(detailId) : null;

  const startBearbeiten = () => { setBearbeiten(true); setDetailId(null); };
  const endeBearbeiten = () => { setBearbeiten(false); setAuswahl(null); };
  const verwerfen = () => { setDaten(basis); setAuswahl(null); setMeldung(null); };
  const speichern = async () => {
    setSpeichertGerade(true);
    setMeldung(null);
    try {
      const anfrage = berechneAenderungen(basis, daten);
      if (anfrage.aenderungen.length === 0) { setMeldung(texte.gespeichert); return; }
      const r = await speichereAenderungen(anfrage);
      if (r.ok) { setBasis(daten); setMeldung(texte.gespeichert); }
      else if (r.abgelehnt[0]) setMeldung(fehlertext(r.abgelehnt[0], sprache));
      else setMeldung(r.fehler === "nicht_angemeldet" ? texte.speichernAnmelden : texte.speichernFehler);
    } catch {
      setMeldung(texte.speichernFehler);
    } finally {
      setSpeichertGerade(false);
    }
  };

  return (
    <main className="buehne" style={alsStil(einst)}>
      <Organigramm
        wurzeln={baum.wurzeln}
        wurzelText={wurzelText}
        stil={einst.baumstil}
        texte={texte}
        treffer={treffer}
        aufklappen={aufklappen}
        bearbeiten={bearbeiten}
        gewaehlt={auswahl}
        onKarte={beiKarte}
        onDetails={beiDetails}
        onPlus={beiPlus}
        steuerung={steuerung}
      />

      <div className="oben">
        <div className="oben-links" data-keinzug>
          {einst.logo && <img src={einst.logo} alt="" className="logo" />}
          {testumgebung && <span className="testchip" title={texte.testband}>{texte.testchip}</span>}
        </div>
        <Suche
          texte={texte}
          filter={filter}
          onFilter={setFilter}
          anzahl={trefferListe.length}
          aktiv={treffer !== null}
          abteilungen={baum.abteilungen}
          markierungen={baum.markierungen}
          symbole={symbolListe}
          onSpringe={springe}
        />
        <div className="oben-rechts">
          <Konto texte={texte} name={nutzer ? nutzer.name || "·" : null} verwalter={darfProtokoll} />
          <Einstellungen texte={texte} einst={einst} onAendern={aendereEinstellungen} sprachen={aktive} sprache={sprache} browserSprachen={browserSprachen} onFuerAlle={nutzer && darfAussehen ? fuerAlleSpeichern : undefined} />
        </div>
      </div>

      {baum.nichtErreichbar > 0 && (
        <p className="warnung" role="alert" data-keinzug>{fmt(texte.nichtEingeordnet, baum.nichtErreichbar)}</p>
      )}

      {darfBearbeiten && (
        <BearbeitenLeiste texte={texte} aktiv={bearbeiten} onStart={startBearbeiten} onEnde={endeBearbeiten} onVerwerfen={verwerfen} onNeueWurzel={() => beiPlus(null)} onSpeichern={nutzer && darfStruktur ? speichern : undefined} meldung={meldung} laeuft={speichertGerade} />
      )}
      <Legende texte={texte} offen={legendeOffen} onUmschalten={() => setLegendeOffen(!legendeOffen)} abteilungen={baum.abteilungen} markierungen={baum.markierungen} symbole={symbolListe} />

      {detail && <Detail knoten={detail} abteilung={detail.abteilungName} texte={texte} onSchliessen={() => setDetailId(null)} />}
      {bearbeiten && gewaehlt && gewaehlteStelle && (
        <StellenEditor
          key={auswahl}
          texte={texte}
          stelle={gewaehlteStelle}
          knoten={gewaehlt}
          abteilungen={baum.abteilungen}
          markierungen={baum.markierungen}
          symbole={symbolListe}
          leitungen={moeglicheLeitungen(daten, gewaehlt.id, sprache, texte.stelleOhneTitel)}
          onLeitung={(l) => setDaten((alt) => verschiebeStelle(alt, gewaehlt.id, l))}
          onAendern={(a) => setDaten((alt) => aendereStelle(alt, gewaehlt.id, a, sprache))}
          onPerson={(v, n) => setDaten((alt) => setzePerson(alt, gewaehlt.id, v, n))}
          onLoeschen={() => { setDaten((alt) => loescheStelle(alt, gewaehlt.id)); setAuswahl(null); }}
          onSchliessen={() => setAuswahl(null)}
        />
      )}
    </main>
  );
}
