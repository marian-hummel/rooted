// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The canvas in the style of Figma: endlessly movable and smoothly zoomable, with mouse,
// trackpad and touch (phone/tablet).
//
//   Pan          drag (mouse/finger) · mouse wheel/trackpad swipe · arrow keys
//   Zoom         Ctrl/Cmd + mouse wheel · trackpad pinch · spread two fingers ·
//                double click/double tap · buttons + − · keys + − 0 (fit) 1 (100 %)
//   Collapse     click/tap on a leader collapses/expands everything below it;
//                the clicked card stays at the same place on the screen
//   Details      "i" button on the card (tasks, symbols, marker)
//   Search       the caller gets the function showCard(id) through `control` (ref):
//                the view glides smoothly to the card.
//
// Technique: the surface is only moved/scaled with a CSS transform, directly on the element
// (without React redrawing). That keeps even large org charts smooth. At a small scale,
// details are hidden ("detail level"), because nobody could read them anyway.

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
import type { TreeStyle } from "../lib/settings";
import { type Locale, m } from "../lib/i18n";
import type { CanvasControl, TreeNode } from "../lib/types";
import Tree from "./Tree";

const MIN_SCALE = 0.04;
const MAX_SCALE = 4;
const ZOOM_STEP = 1.25;
const READABLE_SCALE = 0.34; // smallest start scale (names still readable)
const MARGIN = 40;
const BOTTOM_SPACE = 96; // at the start: room below the root for the toolbar
const TOP_SPACE = 72; // room at the top for the search bar when flying to a card
const DRAG_THRESHOLD = 6; // from this many px a touch counts as dragging, not as a click

const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

/** Position of the surface: offset x/y in pixels and scale s. */
interface Viewport {
  x: number;
  y: number;
  s: number;
}

/** Gesture in progress: dragging with one finger or pinching with two. */
type Gesture =
  | { type: "drag"; startX: number; startY: number; viewX: number; viewY: number }
  | { type: "pinch"; startDistance: number; centerX: number; centerY: number; view: Viewport };

/** Is the target of an event (or an element above it) excluded, e.g. buttons? */
const targetMatches = (e: Event | { target: EventTarget | null }, selector: string) =>
  e.target instanceof Element && e.target.closest(selector) !== null;

interface Props {
  roots: TreeNode[];
  rootLabel: string;
  treeStyle: TreeStyle;
  locale: Locale;
  matches: Set<string> | null;
  /** Leaders that must be expanded because of a search. */
  toExpand: Set<string> | null;
  isEditing: boolean;
  selectedId: string | null;
  onCard: (id: string) => void;
  onDetails: (id: string) => void;
  onPlus: (parentId: string | null) => void;
  onMove: (id: string, leaderId: string | null) => void;
  control: Ref<CanvasControl>;
}

export default function OrgChart({ roots, rootLabel, treeStyle, locale, matches, toExpand, isEditing, selectedId, onCard, onDetails, onPlus, onMove, control }: Props) {
  const frame = useRef<HTMLDivElement>(null); // the visible section
  const surface = useRef<HTMLDivElement>(null); // the moved and scaled surface
  const percentDisplay = useRef<HTMLButtonElement>(null);
  const viewport = useRef<Viewport>({ x: 0, y: 0, s: 1 });
  const pointers = useRef(new Map<number, { x: number; y: number }>()); // active fingers/mouse: id → {x, y}
  const gesture = useRef<Gesture | null>(null);
  const hasMoved = useRef(false); // was there dragging? Then releasing does not count as a click
  const smoothTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [collapsed, setCollapsed] = useState(() => new Set<string>());

  /** Writes the viewport into the element – without React (fast). */
  const applyViewport = useCallback((isSmooth = false) => {
    const { x, y, s } = viewport.current;
    if (!surface.current || !frame.current) return;
    // Smooth movement (buttons, flight to a card): short CSS animation; while dragging at once.
    clearTimeout(smoothTimer.current);
    surface.current.classList.toggle("flying", isSmooth);
    if (isSmooth) smoothTimer.current = setTimeout(() => surface.current?.classList.remove("flying"), 500);
    surface.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    if (percentDisplay.current) percentDisplay.current.textContent = `${Math.round(s * 100)} %`;
    // Detail level: the smaller, the fewer details (used by the CSS).
    frame.current.dataset.detail = s < 0.14 ? "tiny" : s < 0.3 ? "small" : "full";
  }, []);

  const zoomAround = useCallback(
    (scale: number, cx: number, cy: number, isSmooth = false) => {
      const v = viewport.current;
      const s = clampScale(scale);
      const f = s / v.s;
      v.x = cx - (cx - v.x) * f; // the point under the cursor/finger stays in place
      v.y = cy - (cy - v.y) * f;
      v.s = s;
      applyViewport(isSmooth);
    },
    [applyViewport],
  );

  const center = (): [number, number] => {
    const r = frame.current?.getBoundingClientRect();
    return r ? [r.width / 2, r.height / 2] : [0, 0];
  };

  /**
   * "Show all": fits the whole surface into the visible section.
   * At the start (`isStart`) never smaller than READABLE_SCALE – otherwise large org charts
   * would only show tiny dots. Then the root (Jesus) is at the bottom middle of the view.
   */
  const fitAll = useCallback(
    (isStart = false) => {
      if (!frame.current || !surface.current) return;
      const r = frame.current.getBoundingClientRect();
      const w = surface.current.offsetWidth;
      const h = surface.current.offsetHeight;
      if (!w || !h) return;
      const fit = Math.min((r.width - MARGIN * 2) / w, (r.height - MARGIN * 2) / h, 1);
      const s = clampScale(isStart === true ? Math.max(fit, READABLE_SCALE) : fit);
      viewport.current = { s, x: (r.width - w * s) / 2, y: isStart === true && fit < READABLE_SCALE ? r.height - h * s - BOTTOM_SPACE : (r.height - h * s) / 2 };
      applyViewport(isStart !== true);
    },
    [applyViewport],
  );

  /** Glides smoothly to a card and zooms to a readable size if needed. */
  const showCard = useCallback(
    (id: string) => {
      // Wait two frames: if something was just expanded, the card must be drawn first.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!surface.current || !frame.current) return;
          const el = surface.current.querySelector(`[data-id="${CSS.escape(id)}"]`);
          if (!el) return;
          // Read the real current position (can be in the middle of an animation).
          const matrix = new DOMMatrix(getComputedStyle(surface.current).transform);
          const r = frame.current.getBoundingClientRect();
          const e = el.getBoundingClientRect();
          const px = (e.left + e.width / 2 - r.left - matrix.m41) / matrix.a;
          const py = (e.top + e.height / 2 - r.top - matrix.m42) / matrix.a;
          const s = clampScale(Math.max(matrix.a, 0.8));
          viewport.current = { s, x: r.width / 2 - px * s, y: (r.height + TOP_SPACE) / 2 - py * s };
          applyViewport(true);
        }),
      );
    },
    [applyViewport],
  );

  // ---- Collapse/expand ----
  // Collapsing or expanding changes the width of the tree. Because the tree is centered, the
  // clicked card would slide to the side and out of view. So we remember where the card is on
  // the screen before, and after redrawing we move the view so that it stays exactly there.
  const anchor = useRef<{ selector: string; x: number; y: number } | null>(null);
  const rememberAnchor = useCallback(
    (selector: string) => {
      if (!surface.current) return;
      // If a smooth movement is running, jump to its end first – otherwise we measure a step in between.
      if (surface.current.classList.contains("flying")) applyViewport(false);
      const el = surface.current.querySelector(selector);
      if (!el) return;
      const r = el.getBoundingClientRect();
      anchor.current = { selector, x: r.left, y: r.top };
    },
    [applyViewport],
  );
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    if (!a || !surface.current) return;
    const el = surface.current.querySelector(a.selector);
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Shift in screen pixels – exactly the unit of viewport.x/y.
    viewport.current.x -= r.left - a.x;
    viewport.current.y -= r.top - a.y;
    applyViewport(false);
  }, [collapsed, applyViewport]);

  const toggle = useCallback(
    (id: string) => {
      rememberAnchor(`[data-id="${CSS.escape(id)}"]`);
      setCollapsed((old) => {
        const changed = new Set(old);
        if (!changed.delete(id)) changed.add(id);
        return changed;
      });
    },
    [rememberAnchor],
  );
  const expand = useCallback((ids: string[]) => setCollapsed((old) => (ids.some((i) => old.has(i)) ? new Set([...old].filter((i) => !ids.includes(i))) : old)), []);

  const nodesById = useMemo(() => {
    const map = new Map<string, TreeNode>();
    const visit = (node: TreeNode) => {
      map.set(node.id, node);
      node.children.forEach(visit);
    };
    roots.forEach(visit);
    return map;
  }, [roots]);
  // Collapse/expand all: the root (Jesus) stays at its place.
  const collapseAll = () => {
    rememberAnchor(".root-card");
    setCollapsed(new Set([...nodesById.values()].filter((node) => node.children.length > 0).map((node) => node.id)));
  };
  const expandAll = () => {
    rememberAnchor(".root-card");
    setCollapsed(new Set());
  };

  // The caller (search, editing) controls the view through this object.
  useImperativeHandle(control, () => ({ showCard, expand }), [showCard, expand]);

  // During a search, all leaders above the matches are expanded.
  useEffect(() => {
    if (toExpand && toExpand.size > 0) expand([...toExpand]);
  }, [toExpand, expand]);

  // Click on a card: select it when editing, otherwise collapse/expand a leader, otherwise details.
  const latest = useRef({ isEditing, nodesById, onCard, onDetails, onPlus });
  latest.current = { isEditing, nodesById, onCard, onDetails, onPlus };
  const onCardClick = useCallback(
    (id: string) => {
      const l = latest.current;
      if (l.isEditing) return l.onCard(id);
      const node = l.nodesById.get(id);
      if (node && node.children.length > 0) toggle(id);
      else l.onDetails(id);
    },
    [toggle],
  );
  const onCardDetails = useCallback((id: string) => (latest.current.isEditing ? latest.current.onCard(id) : latest.current.onDetails(id)), []);
  const onCardPlus = useCallback((id: string | null) => latest.current.onPlus(id), []);

  // Set the view when first shown (before the first paint, without jumping).
  useLayoutEffect(() => {
    fitAll(true);
  }, [fitAll]);

  // Mouse wheel / trackpad: Ctrl/Cmd (and trackpad pinch) zooms, otherwise it pans.
  // Must be added as a "non-passive" event listener, so that the page does not scroll along.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (targetMatches(e, "[data-no-drag]")) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const unit = e.deltaMode === 1 ? 16 : 1;
      if (e.ctrlKey || e.metaKey) {
        const f = Math.exp(-e.deltaY * unit * 0.01);
        zoomAround(viewport.current.s * f, e.clientX - r.left, e.clientY - r.top);
      } else {
        viewport.current.x -= (e.shiftKey ? e.deltaY : e.deltaX) * unit;
        viewport.current.y -= (e.shiftKey ? 0 : e.deltaY) * unit;
        applyViewport();
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [applyViewport, zoomAround]);

  // ---- Pointer events: drag with one finger, pinch with two fingers ----
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const r = frame.current?.getBoundingClientRect();
    if (!r || targetMatches(e, "[data-no-drag]")) return;
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    if (pointers.current.size === 0) hasMoved.current = false;
    surface.current?.classList.remove("flying"); // stop a running smooth movement at once
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      gesture.current = { type: "drag", startX: e.clientX, startY: e.clientY, viewX: viewport.current.x, viewY: viewport.current.y };
    } else if (pointers.current.size === 2) {
      const [p, q] = [...pointers.current.values()];
      if (!p || !q) return;
      gesture.current = {
        type: "pinch",
        startDistance: Math.hypot(p.x - q.x, p.y - q.y) || 1,
        centerX: (p.x + q.x) / 2 - r.left,
        centerY: (p.y + q.y) / 2 - r.top,
        view: { ...viewport.current },
      };
      hasMoved.current = true;
      for (const id of pointers.current.keys()) frame.current?.setPointerCapture?.(id);
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.type === "drag" && pointers.current.size === 1) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (!hasMoved.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      if (!hasMoved.current) {
        hasMoved.current = true;
        frame.current?.setPointerCapture?.(e.pointerId);
        frame.current?.classList.add("dragging");
      }
      viewport.current.x = g.viewX + dx;
      viewport.current.y = g.viewY + dy;
      applyViewport();
    } else if (g.type === "pinch" && pointers.current.size >= 2) {
      const [p, q] = [...pointers.current.values()];
      const r = frame.current?.getBoundingClientRect();
      if (!p || !q || !r) return;
      const distance = Math.hypot(p.x - q.x, p.y - q.y) || 1;
      const cx = (p.x + q.x) / 2 - r.left;
      const cy = (p.y + q.y) / 2 - r.top;
      const s = clampScale(g.view.s * (distance / g.startDistance));
      // The content point under the starting center stays under the (moving) center.
      const px = (g.centerX - g.view.x) / g.view.s;
      const py = (g.centerY - g.view.y) / g.view.s;
      viewport.current = { s, x: cx - px * s, y: cy - py * s };
      applyViewport();
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      gesture.current = null;
      frame.current?.classList.remove("dragging");
    } else if (pointers.current.size === 1) {
      // From two fingers to one: keep dragging with the remaining finger, without a jump.
      const [p] = [...pointers.current.values()];
      if (p) gesture.current = { type: "drag", startX: p.x, startY: p.y, viewX: viewport.current.x, viewY: viewport.current.y };
    }
  };

  // After dragging, the "click" on release must not trigger a card.
  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (hasMoved.current) {
      e.stopPropagation();
      e.preventDefault();
      hasMoved.current = false;
    }
  };

  const onDoubleClick = (e: MouseEvent<HTMLDivElement>) => {
    const r = frame.current?.getBoundingClientRect();
    if (!r || targetMatches(e, "[data-no-drag], [data-card]")) return;
    zoomAround(viewport.current.s * (e.shiftKey ? 1 / 1.8 : 1.8), e.clientX - r.left, e.clientY - r.top);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== frame.current) return; // do not catch keys in buttons and fields
    const [cx, cy] = center();
    const v = viewport.current;
    const actions: Record<string, () => void> = {
      "+": () => zoomAround(v.s * ZOOM_STEP, cx, cy),
      "=": () => zoomAround(v.s * ZOOM_STEP, cx, cy),
      "-": () => zoomAround(v.s / ZOOM_STEP, cx, cy),
      "0": () => fitAll(),
      "1": () => zoomAround(1, cx, cy),
      ArrowLeft: () => { v.x += 80; applyViewport(); },
      ArrowRight: () => { v.x -= 80; applyViewport(); },
      ArrowUp: () => { v.y += 80; applyViewport(); },
      ArrowDown: () => { v.y -= 80; applyViewport(); },
    };
    const action = Object.hasOwn(actions, e.key) ? actions[e.key] : undefined;
    if (action) {
      e.preventDefault();
      action();
    }
  };

  const zoomCenterSmooth = (factor: number) => zoomAround(viewport.current.s * factor, ...center(), true);

  return (
    <div className="canvas-wrapper">
      <div
        className={`canvas${isEditing ? " editing" : ""}`}
        ref={frame}
        data-detail="full"
        role="application"
        aria-label={m.canvas({}, { locale })}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
      >
        <div className="surface" ref={surface}>
          <Tree
            roots={roots}
            rootLabel={rootLabel}
            treeStyle={treeStyle}
            collapsed={collapsed}
            matches={matches}
            selectedId={selectedId}
            isEditing={isEditing}
            locale={locale}
            onClick={onCardClick}
            onCounter={toggle}
            onDetails={onCardDetails}
            onPlus={onCardPlus}
            onMove={onMove}
          />
        </div>

        <div className="view-tools" data-no-drag role="toolbar" aria-label={m.view_tools({}, { locale })}>
          <button type="button" onClick={() => zoomCenterSmooth(1 / ZOOM_STEP)} aria-label={m.zoom_out({}, { locale })} title={`${m.zoom_out({}, { locale })} (−)`}>−</button>
          <button type="button" className="percent" ref={percentDisplay} onClick={() => zoomAround(1, ...center(), true)} aria-label={m.zoom_to_100({}, { locale })} title={`${m.zoom_to_100({}, { locale })} (1)`}>100 %</button>
          <button type="button" onClick={() => zoomCenterSmooth(ZOOM_STEP)} aria-label={m.zoom_in({}, { locale })} title={`${m.zoom_in({}, { locale })} (+)`}>+</button>
          <span className="separator" aria-hidden="true" />
          <button type="button" onClick={() => fitAll()} aria-label={m.fit_all({}, { locale })} title={`${m.fit_all({}, { locale })} (0)`}>⤢</button>
          <button type="button" onClick={collapseAll} aria-label={m.collapse_all({}, { locale })} title={m.collapse_all({}, { locale })}>⊟</button>
          <button type="button" onClick={expandAll} aria-label={m.expand_all({}, { locale })} title={m.expand_all({}, { locale })}>⊞</button>
        </div>
      </div>
    </div>
  );
}
