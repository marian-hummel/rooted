// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Die Arbeitsfläche („Canvas“) im Stil von Figma: unendlich verschiebbar und
// stufenlos zoombar, mit Maus, Trackpad und Touch (Handy/Tablet).
//
//   Verschieben   Ziehen (Maus/Finger) · Mausrad/Trackpad-Wischen · Pfeiltasten
//   Zoomen        Strg/Cmd + Mausrad · Trackpad-Pinch · Zwei Finger spreizen ·
//                 Doppelklick/Doppeltipp · Knöpfe + − · Tasten + − 0 (einpassen) 1 (100 %)
//   Einklappen    Klick/Tipp auf eine Leitung klappt alles ihr Unterstellte ein/aus;
//                 die angeklickte Karte bleibt dabei an derselben Stelle im Bild
//   Details       „i“-Knopf an der Karte (Aufgaben, Symbole, Markierung)
//   Suche         Der Aufrufer bekommt über `steuerung` (ref) die Funktion zeigeKarte(id):
//                 die Ansicht gleitet weich zu der Karte.
//
// Technik: Die Fläche wird nur per CSS-Transform verschoben/skaliert, direkt am
// Element (ohne React-Neuzeichnen). Dadurch bleibt es auch bei großen
// Organigrammen flüssig. Bei kleinem Maßstab werden Details ausgeblendet
// („Detailgrad“), weil man sie dann ohnehin nicht lesen könnte.

"use client";

import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Baumstil } from "../lib/einstellungen";
import type { Texte } from "../lib/texte";
import type { Knoten, Steuerung } from "../lib/typen";
import Baum from "./Baum";

const MIN = 0.04;
const MAX = 4;
const SCHRITT = 1.25;
const LESBAR = 0.34; // kleinster Start-Maßstab (Namen noch lesbar)
const RAND = 40;
const UNTEN = 96; // beim Start: Platz unter der Wurzel für die Werkzeugleiste
const OBEN = 72; // oben bleibt Platz für die Suchleiste, wenn zu einer Karte geflogen wird
const ZUG_SCHWELLE = 6; // ab so vielen px gilt eine Berührung als Ziehen, nicht als Klick

const begrenze = (s: number) => Math.min(MAX, Math.max(MIN, s));

/** Lage der Fläche: Verschiebung x/y in Pixeln und Maßstab s. */
interface Ansicht {
  x: number;
  y: number;
  s: number;
}

/** Laufende Geste: Ziehen mit einem Finger oder Pinch mit zweien. */
type Geste =
  | { art: "ziehen"; sx: number; sy: number; ax: number; ay: number }
  | { art: "pinch"; d0: number; mx: number; my: number; a: Ansicht };

/** Ist das Ziel eines Ereignisses (oder ein Element darüber) ausgenommen, z. B. Knöpfe? */
const ziel = (e: Event | { target: EventTarget | null }, auswahl: string) =>
  e.target instanceof Element && e.target.closest(auswahl) !== null;

interface Eigenschaften {
  wurzeln: Knoten[];
  wurzelText: string;
  stil: Baumstil;
  texte: Texte;
  treffer: Set<string> | null;
  /** Leitungen, die wegen einer Suche aufgeklappt sein müssen. */
  aufklappen: Set<string> | null;
  bearbeiten: boolean;
  gewaehlt: string | null;
  onKarte: (id: string) => void;
  onDetails: (id: string) => void;
  onPlus: (elternId: string | null) => void;
  steuerung: Ref<Steuerung>;
}

export default function Organigramm({ wurzeln, wurzelText, stil, texte, treffer, aufklappen, bearbeiten, gewaehlt, onKarte, onDetails, onPlus, steuerung }: Eigenschaften) {
  const rahmen = useRef<HTMLDivElement>(null); // der sichtbare Ausschnitt
  const flaeche = useRef<HTMLDivElement>(null); // die verschobene und skalierte Fläche
  const anzeige = useRef<HTMLButtonElement>(null); // Prozentanzeige
  const ansicht = useRef<Ansicht>({ x: 0, y: 0, s: 1 });
  const zeiger = useRef(new Map<number, { x: number; y: number }>()); // aktive Finger/Maus: id → {x, y}
  const geste = useRef<Geste | null>(null);
  const bewegt = useRef(false); // wurde gezogen? Dann zählt das Loslassen nicht als Klick
  const weichTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [zu, setZu] = useState(() => new Set<string>());

  /** Schreibt die Ansicht ins Element – ohne React (schnell). */
  const anwenden = useCallback((weich = false) => {
    const { x, y, s } = ansicht.current;
    if (!flaeche.current || !rahmen.current) return;
    // Weiche Bewegung (Knöpfe, Flug zur Karte): kurze CSS-Animation; beim Ziehen sofort.
    clearTimeout(weichTimer.current);
    flaeche.current.classList.toggle("fliegt", weich);
    if (weich) weichTimer.current = setTimeout(() => flaeche.current?.classList.remove("fliegt"), 500);
    flaeche.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    if (anzeige.current) anzeige.current.textContent = `${Math.round(s * 100)} %`;
    // Detailgrad: je kleiner, desto weniger Einzelheiten (wird per CSS ausgewertet).
    rahmen.current.dataset.detail = s < 0.14 ? "winzig" : s < 0.3 ? "klein" : "voll";
  }, []);

  const zoomUm = useCallback(
    (neu: number, cx: number, cy: number, weich = false) => {
      const a = ansicht.current;
      const s = begrenze(neu);
      const f = s / a.s;
      a.x = cx - (cx - a.x) * f; // der Punkt unter dem Cursor/Finger bleibt stehen
      a.y = cy - (cy - a.y) * f;
      a.s = s;
      anwenden(weich);
    },
    [anwenden],
  );

  const mitte = (): [number, number] => {
    const r = rahmen.current?.getBoundingClientRect();
    return r ? [r.width / 2, r.height / 2] : [0, 0];
  };

  /**
   * „Alles zeigen“: passt die ganze Fläche in den Ausschnitt.
   * Beim Start (`start`) nie kleiner als LESBAR – sonst sähe man bei großen Organigrammen
   * nur winzige Punkte. Dann steht die Wurzel (Jesus) unten in der Mitte im Bild.
   */
  const einpassen = useCallback(
    (start = false) => {
      if (!rahmen.current || !flaeche.current) return;
      const r = rahmen.current.getBoundingClientRect();
      const w = flaeche.current.offsetWidth;
      const h = flaeche.current.offsetHeight;
      if (!w || !h) return;
      const passt = Math.min((r.width - RAND * 2) / w, (r.height - RAND * 2) / h, 1);
      const s = begrenze(start === true ? Math.max(passt, LESBAR) : passt);
      ansicht.current = { s, x: (r.width - w * s) / 2, y: start === true && passt < LESBAR ? r.height - h * s - UNTEN : (r.height - h * s) / 2 };
      anwenden(start !== true);
    },
    [anwenden],
  );

  /** Gleitet weich zu einer Karte und zoomt bei Bedarf auf lesbare Größe. */
  const zeigeKarte = useCallback(
    (id: string) => {
      // Zwei Bilder warten: Falls gerade aufgeklappt wurde, muss die Karte erst gezeichnet sein.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!flaeche.current || !rahmen.current) return;
          const el = flaeche.current.querySelector(`[data-id="${CSS.escape(id)}"]`);
          if (!el) return;
          // Echte aktuelle Lage lesen (kann mitten in einer Animation sein).
          const m = new DOMMatrix(getComputedStyle(flaeche.current).transform);
          const r = rahmen.current.getBoundingClientRect();
          const e = el.getBoundingClientRect();
          const px = (e.left + e.width / 2 - r.left - m.m41) / m.a;
          const py = (e.top + e.height / 2 - r.top - m.m42) / m.a;
          const s = begrenze(Math.max(m.a, 0.8));
          ansicht.current = { s, x: r.width / 2 - px * s, y: (r.height + OBEN) / 2 - py * s };
          anwenden(true);
        }),
      );
    },
    [anwenden],
  );

  // ---- Ein-/Ausklappen ----
  // Beim Ein-/Ausklappen ändert sich die Breite des Baums. Weil er zentriert ist,
  // würde die angeklickte Karte dabei zur Seite rutschen und aus dem Blick geraten.
  // Darum merken wir uns vorher, wo die Karte auf dem Bildschirm steht, und schieben
  // die Ansicht nach dem Neuzeichnen so nach, dass sie genau dort stehen bleibt.
  const anker = useRef<{ selektor: string; x: number; y: number } | null>(null);
  const merkeAnker = useCallback(
    (selektor: string) => {
      if (!flaeche.current) return;
      // Läuft gerade eine weiche Bewegung, erst an ihr Ziel setzen – sonst misst man Zwischenstände.
      if (flaeche.current.classList.contains("fliegt")) anwenden(false);
      const el = flaeche.current.querySelector(selektor);
      if (!el) return;
      const r = el.getBoundingClientRect();
      anker.current = { selektor, x: r.left, y: r.top };
    },
    [anwenden],
  );
  useLayoutEffect(() => {
    const a = anker.current;
    anker.current = null;
    if (!a || !flaeche.current) return;
    const el = flaeche.current.querySelector(a.selektor);
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Verschiebung in Bildschirm-Pixeln – genau die Einheit von ansicht.x/y.
    ansicht.current.x -= r.left - a.x;
    ansicht.current.y -= r.top - a.y;
    anwenden(false);
  }, [zu, anwenden]);

  const umschalten = useCallback(
    (id: string) => {
      merkeAnker(`[data-id="${CSS.escape(id)}"]`);
      setZu((alt) => {
        const neu = new Set(alt);
        if (!neu.delete(id)) neu.add(id);
        return neu;
      });
    },
    [merkeAnker],
  );
  const oeffne = useCallback((ids: string[]) => setZu((alt) => (ids.some((i) => alt.has(i)) ? new Set([...alt].filter((i) => !ids.includes(i))) : alt)), []);

  const alle = useMemo(() => {
    const karte = new Map<string, Knoten>();
    const durchlaufe = (k: Knoten) => {
      karte.set(k.id, k);
      k.kinder.forEach(durchlaufe);
    };
    wurzeln.forEach(durchlaufe);
    return karte;
  }, [wurzeln]);
  // Alle ein-/ausklappen: Die Wurzel (Jesus) bleibt dabei an ihrem Platz.
  const alleEin = () => {
    merkeAnker(".wurzel-karte");
    setZu(new Set([...alle.values()].filter((k) => k.kinder.length > 0).map((k) => k.id)));
  };
  const alleAus = () => {
    merkeAnker(".wurzel-karte");
    setZu(new Set());
  };

  // Der Aufrufer (Suche, Bearbeiten) steuert die Ansicht über dieses Objekt.
  useImperativeHandle(steuerung, () => ({ zeigeKarte, oeffne }), [zeigeKarte, oeffne]);

  // Bei einer Suche werden alle Leitungen oberhalb der Treffer aufgeklappt.
  useEffect(() => {
    if (aufklappen && aufklappen.size > 0) oeffne([...aufklappen]);
  }, [aufklappen, oeffne]);

  // Klick auf eine Karte: im Bearbeiten wählen, sonst Leitung ein-/ausklappen, sonst Details.
  const neueste = useRef({ bearbeiten, alle, onKarte, onDetails, onPlus });
  neueste.current = { bearbeiten, alle, onKarte, onDetails, onPlus };
  const beiKarte = useCallback(
    (id: string) => {
      const n = neueste.current;
      if (n.bearbeiten) return n.onKarte(id);
      const k = n.alle.get(id);
      if (k && k.kinder.length > 0) umschalten(id);
      else n.onDetails(id);
    },
    [umschalten],
  );
  const beiDetails = useCallback((id: string) => (neueste.current.bearbeiten ? neueste.current.onKarte(id) : neueste.current.onDetails(id)), []);
  const beiPlus = useCallback((id: string | null) => neueste.current.onPlus(id), []);

  // Beim ersten Anzeigen die Ansicht setzen (vor dem ersten Zeichnen, ohne Springen).
  useLayoutEffect(() => {
    einpassen(true);
  }, [einpassen]);

  // Mausrad / Trackpad: Strg/Cmd (und Trackpad-Pinch) zoomt, sonst wird verschoben.
  // Muss als „nicht passiver“ Ereignis-Hörer angehängt werden, damit die Seite nicht mitscrollt.
  useEffect(() => {
    const el = rahmen.current;
    if (!el) return;
    const beiRad = (e: WheelEvent) => {
      if (ziel(e, "[data-keinzug]")) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const einheit = e.deltaMode === 1 ? 16 : 1;
      if (e.ctrlKey || e.metaKey) {
        const f = Math.exp(-e.deltaY * einheit * 0.01);
        zoomUm(ansicht.current.s * f, e.clientX - r.left, e.clientY - r.top);
      } else {
        ansicht.current.x -= (e.shiftKey ? e.deltaY : e.deltaX) * einheit;
        ansicht.current.y -= (e.shiftKey ? 0 : e.deltaY) * einheit;
        anwenden();
      }
    };
    el.addEventListener("wheel", beiRad, { passive: false });
    return () => el.removeEventListener("wheel", beiRad);
  }, [anwenden, zoomUm]);

  // ---- Zeigerereignisse: Ziehen mit einem Finger, Pinch mit zwei Fingern ----
  const beiZeigerRunter = (e: PointerEvent<HTMLDivElement>) => {
    const r = rahmen.current?.getBoundingClientRect();
    if (!r || ziel(e, "[data-keinzug]")) return;
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    if (zeiger.current.size === 0) bewegt.current = false;
    flaeche.current?.classList.remove("fliegt"); // eine laufende weiche Bewegung sofort beenden
    zeiger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (zeiger.current.size === 1) {
      geste.current = { art: "ziehen", sx: e.clientX, sy: e.clientY, ax: ansicht.current.x, ay: ansicht.current.y };
    } else if (zeiger.current.size === 2) {
      const [p, q] = [...zeiger.current.values()];
      if (!p || !q) return;
      geste.current = {
        art: "pinch",
        d0: Math.hypot(p.x - q.x, p.y - q.y) || 1,
        mx: (p.x + q.x) / 2 - r.left,
        my: (p.y + q.y) / 2 - r.top,
        a: { ...ansicht.current },
      };
      bewegt.current = true;
      for (const id of zeiger.current.keys()) rahmen.current?.setPointerCapture?.(id);
    }
  };

  const beiZeigerBewegt = (e: PointerEvent<HTMLDivElement>) => {
    if (!zeiger.current.has(e.pointerId)) return;
    zeiger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = geste.current;
    if (!g) return;
    if (g.art === "ziehen" && zeiger.current.size === 1) {
      const dx = e.clientX - g.sx;
      const dy = e.clientY - g.sy;
      if (!bewegt.current && Math.hypot(dx, dy) < ZUG_SCHWELLE) return;
      if (!bewegt.current) {
        bewegt.current = true;
        rahmen.current?.setPointerCapture?.(e.pointerId);
        rahmen.current?.classList.add("zieht");
      }
      ansicht.current.x = g.ax + dx;
      ansicht.current.y = g.ay + dy;
      anwenden();
    } else if (g.art === "pinch" && zeiger.current.size >= 2) {
      const [p, q] = [...zeiger.current.values()];
      const r = rahmen.current?.getBoundingClientRect();
      if (!p || !q || !r) return;
      const d = Math.hypot(p.x - q.x, p.y - q.y) || 1;
      const mx = (p.x + q.x) / 2 - r.left;
      const my = (p.y + q.y) / 2 - r.top;
      const s = begrenze(g.a.s * (d / g.d0));
      // Inhaltspunkt unter der Anfangsmitte bleibt unter der (mitwandernden) Mitte.
      const px = (g.mx - g.a.x) / g.a.s;
      const py = (g.my - g.a.y) / g.a.s;
      ansicht.current = { s, x: mx - px * s, y: my - py * s };
      anwenden();
    }
  };

  const beiZeigerHoch = (e: PointerEvent<HTMLDivElement>) => {
    zeiger.current.delete(e.pointerId);
    if (zeiger.current.size === 0) {
      geste.current = null;
      rahmen.current?.classList.remove("zieht");
    } else if (zeiger.current.size === 1) {
      // Von zwei auf einen Finger: ohne Sprung mit dem verbliebenen Finger weiterziehen.
      const [p] = [...zeiger.current.values()];
      if (p) geste.current = { art: "ziehen", sx: p.x, sy: p.y, ax: ansicht.current.x, ay: ansicht.current.y };
    }
  };

  // Nach einem Ziehen darf der „Klick“ beim Loslassen keine Karte auslösen.
  const beiKlickFangen = (e: MouseEvent<HTMLDivElement>) => {
    if (bewegt.current) {
      e.stopPropagation();
      e.preventDefault();
      bewegt.current = false;
    }
  };

  const beiDoppelklick = (e: MouseEvent<HTMLDivElement>) => {
    const r = rahmen.current?.getBoundingClientRect();
    if (!r || ziel(e, "[data-keinzug], [data-karte]")) return;
    zoomUm(ansicht.current.s * (e.shiftKey ? 1 / 1.8 : 1.8), e.clientX - r.left, e.clientY - r.top);
  };

  const beiTaste = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== rahmen.current) return; // Tasten in Knöpfen und Feldern nicht abfangen
    const [cx, cy] = mitte();
    const a = ansicht.current;
    const aktionen: Record<string, () => void> = {
      "+": () => zoomUm(a.s * SCHRITT, cx, cy),
      "=": () => zoomUm(a.s * SCHRITT, cx, cy),
      "-": () => zoomUm(a.s / SCHRITT, cx, cy),
      "0": () => einpassen(),
      "1": () => zoomUm(1, cx, cy),
      ArrowLeft: () => { a.x += 80; anwenden(); },
      ArrowRight: () => { a.x -= 80; anwenden(); },
      ArrowUp: () => { a.y += 80; anwenden(); },
      ArrowDown: () => { a.y -= 80; anwenden(); },
    };
    const aktion = Object.hasOwn(aktionen, e.key) ? aktionen[e.key] : undefined;
    if (aktion) {
      e.preventDefault();
      aktion();
    }
  };

  const mitteWeich = (faktor: number) => zoomUm(ansicht.current.s * faktor, ...mitte(), true);

  return (
    <div className="canvas-huelle">
      <div
        className={`canvas${bearbeiten ? " bearbeiten" : ""}`}
        ref={rahmen}
        data-detail="voll"
        role="application"
        aria-label={texte.canvas}
        tabIndex={0}
        onPointerDown={beiZeigerRunter}
        onPointerMove={beiZeigerBewegt}
        onPointerUp={beiZeigerHoch}
        onPointerCancel={beiZeigerHoch}
        onClickCapture={beiKlickFangen}
        onDoubleClick={beiDoppelklick}
        onKeyDown={beiTaste}
      >
        <div className="flaeche" ref={flaeche}>
          <Baum
            wurzeln={wurzeln}
            wurzelText={wurzelText}
            stil={stil}
            zu={zu}
            treffer={treffer}
            gewaehlt={gewaehlt}
            bearbeiten={bearbeiten}
            texte={texte}
            onKlick={beiKarte}
            onZaehler={umschalten}
            onDetails={beiDetails}
            onPlus={beiPlus}
          />
        </div>

        <div className="werkzeuge" data-keinzug role="toolbar" aria-label={texte.werkzeuge}>
          <button type="button" onClick={() => mitteWeich(1 / SCHRITT)} aria-label={texte.rauszoomen} title={`${texte.rauszoomen} (−)`}>−</button>
          <button type="button" className="prozent" ref={anzeige} onClick={() => zoomUm(1, ...mitte(), true)} aria-label={texte.hundert} title={`${texte.hundert} (1)`}>100 %</button>
          <button type="button" onClick={() => mitteWeich(SCHRITT)} aria-label={texte.reinzoomen} title={`${texte.reinzoomen} (+)`}>+</button>
          <span className="trenner" aria-hidden="true" />
          <button type="button" onClick={() => einpassen()} aria-label={texte.einpassen} title={`${texte.einpassen} (0)`}>⤢</button>
          <button type="button" onClick={alleEin} aria-label={texte.alleEin} title={texte.alleEin}>⊟</button>
          <button type="button" onClick={alleAus} aria-label={texte.alleAus} title={texte.alleAus}>⊞</button>
        </div>
      </div>
    </div>
  );
}
