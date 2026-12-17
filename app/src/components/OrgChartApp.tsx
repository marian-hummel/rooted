// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// The whole user interface: only the canvas, with floating parts on top
//   top middle   search with filters      top right     settings
//   bottom left  edit (with permission)   bottom right  legend (can be hidden)
//
// The language is not switched by hand; it comes automatically from the browser settings.
// The server sends the raw data (only displayed fields, names only with consent) and the first
// finished tree. After that the Rust core (WebAssembly) builds the tree again here in the
// browser – so changes and language take effect at once.

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { saveAppearance } from "../app/appearance";
import { saveChanges } from "../app/save";
import { type Core, loadCore } from "../lib/core";
import { deletePosition, editPosition, insertPosition, movePosition, possibleLeaders, setPerson } from "../lib/edit";
import { errorText } from "../lib/error-messages";
import { computeChanges } from "../lib/save";
import { allNodes, ancestors, parentMap, search } from "../lib/search";
import { DEFAULT_SETTINGS, type Settings as SettingsData, STORAGE_KEY, loadStoredSettings, pickBrowserLanguage, readSettings, toCssVariables, toServerText } from "../lib/settings";
import { m, textDirection, uiLocale } from "../lib/i18n";
import type { ActiveLanguages, CanvasControl, Filter, OrgChartData, TreeResult } from "../lib/types";
import Account from "./Account";
import Detail from "./Detail";
import { EditToolbar, PositionEditor } from "./EditPanel";
import Legend from "./Legend";
import OrgChart from "./OrgChart";
import Search from "./Search";
import { SymbolsContext } from "./symbols-context";
import Settings from "./Settings";

const emptyFilter = (): Filter => ({ text: "", departments: new Set(), markers: new Set(), symbols: new Set(), status: "" });

/** Short codes from the server action `saveAppearance` that mean "saving failed". */
const APPEARANCE_FAILURE_CODES = ["server_error", "not_allowed", "request_too_large"];

interface Props {
  /** Raw data from the server (already reduced to the displayed fields). */
  data: OrgChartData;
  /** Finished tree from the server (Rust core), used until the core is loaded in the browser. */
  startTree: TreeResult;
  /** Active languages of the organization (from the server, Rust core). */
  languages: ActiveLanguages;
  /** Language in which the server created the page. */
  startLanguage: string;
  /** Language fixed with ?language=, otherwise null. */
  fixedLanguage: string | null;
  isTestEnvironment: boolean;
  /** Preview mode of the test environment (draft without sign-in). */
  editPreview: boolean;
  /** Signed-in user: display name and roles in the organization's team; null = not signed in. */
  user: { name: string; roles: string[] } | null;
  /** Appearance saved for the whole organization (text from `theme_json`) or null. */
  organizationTheme: string | null;
}

export default function OrgChartApp({ data: start, startTree, languages, startLanguage, fixedLanguage, isTestEnvironment, editPreview, user, organizationTheme }: Props) {
  const [data, setData] = useState(start); // draft: changes stay in the browser until saved
  const [base, setBase] = useState(start); // last saved state (compared when saving)
  const [message, setMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState<SettingsData>(DEFAULT_SETTINGS);
  const [browserLanguages, setBrowserLanguages] = useState<string[]>([]);
  const [filter, setFilter] = useState(emptyFilter);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null); // position in the editor
  const [detailId, setDetailId] = useState<string | null>(null); // position in the detail window
  const [isLegendOpen, setIsLegendOpen] = useState(false);
  const [matchIndex, setMatchIndex] = useState(-1);
  // The edit button only appears with the matching permission. The rule comes from the Rust
  // core (the same as on the server, which decides for real when saving).
  const [canEditStructure, setCanEditStructure] = useState(false);
  const [canEditAppearance, setCanEditAppearance] = useState(false);
  const [canSeeChangeLog, setCanSeeChangeLog] = useState(false);
  const rolesKey = user ? user.roles.join("|") : "";
  useEffect(() => {
    if (!user) { setCanEditStructure(false); setCanEditAppearance(false); setCanSeeChangeLog(false); return; }
    let isCurrent = true;
    loadCore().then((core) => {
      const structure = core.can(user.roles, "create_position");
      const appearance = core.can(user.roles, "edit_appearance");
      const changeLog = core.can(user.roles, "manage_users");
      if (!isCurrent) return;
      setCanEditStructure("allowed" in structure && structure.allowed);
      setCanEditAppearance("allowed" in appearance && appearance.allowed);
      setCanSeeChangeLog("allowed" in changeLog && changeLog.allowed);
    }, () => isCurrent && (setCanEditStructure(false), setCanEditAppearance(false), setCanSeeChangeLog(false)));
    return () => { isCurrent = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolesKey, !!user]);
  // The core in the browser: builds the tree again after every change and language choice.
  const [core, setCore] = useState<Core | null>(null);
  useEffect(() => {
    let isCurrent = true;
    loadCore().then(
      (loaded) => {
        // Test call: right after a new version the service worker may still deliver the old
        // core for a short time, which lacks new functions. Then the tree from the server applies
        // until the next page load (the worker has already renewed the core in the background).
        try {
          loaded.buildTree({}, "de", "de");
        } catch (e) {
          console.error("The core is outdated, please reload:", e instanceof Error ? e.message : e);
          return;
        }
        if (isCurrent) setCore(loaded);
      },
      (e: unknown) => console.error("The core could not be loaded:", e),
    );
    return () => { isCurrent = false; };
  }, []);
  // Editing only with a loaded core – otherwise changes would not appear in the tree.
  const canEdit = (editPreview || canEditStructure) && core !== null;
  const canvasControl = useRef<CanvasControl>(null);

  const { languages: active, default_language: defaultLanguage } = languages;

  // Read stored settings and browser language only in the browser (the server does not know them).
  useEffect(() => {
    try {
      // Device storage comes first (offline copy), otherwise the organization's appearance applies.
      setSettings(readSettings(loadStoredSettings(window.localStorage) ?? organizationTheme));
    } catch {
      /* storage blocked: the default stays */
    }
    setBrowserLanguages([...(navigator.languages ?? [navigator.language ?? ""])]);
    // The legend starts collapsed, so that it does not cover the org chart.
  }, []);

  const available = useMemo(() => {
    const chosen = settings.languages?.filter((l) => active.includes(l)) ?? [];
    return chosen.length > 0 ? chosen : active;
  }, [settings.languages, active]);
  const language = useMemo(
    () => fixedLanguage && available.includes(fixedLanguage) ? fixedLanguage : browserLanguages.length ? pickBrowserLanguage(browserLanguages, available, defaultLanguage) : startLanguage,
    [fixedLanguage, browserLanguages, available, defaultLanguage, startLanguage],
  );
  // Interface texts in the shown language; without texts for it, German (lib/i18n.ts).
  const locale = uiLocale(language);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = textDirection(language);
  }, [language]);

  const saveForEveryone = async (): Promise<string> => {
    const result = await saveAppearance(toServerText(settings), language);
    if (result.ok) return m.saved_for_everyone({}, { locale });
    if (result.message === "not_signed_in") return m.sign_in_again({}, { locale });
    return APPEARANCE_FAILURE_CODES.includes(result.message) ? m.save_failed({}, { locale }) : result.message;
  };
  const changeSettings = (changed: SettingsData) => {
    setSettings(changed);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(changed));
    } catch {
      /* e.g. private mode: then it only lasts until the page is reloaded */
    }
  };

  // ---- Tree, search, matches ----
  // Until the core is loaded (and if it rejects the data), the tree from the server applies.
  const tree = useMemo(() => {
    if (!core) return startTree;
    try {
      return core.buildTree(data, language, defaultLanguage);
    } catch (e) {
      console.error("The tree could not be built:", e instanceof Error ? e.message : e);
      return startTree;
    }
  }, [core, data, language, defaultLanguage, startTree]);
  const rootLabel = tree.root_label;
  const nodes = useMemo(() => allNodes(tree.roots), [tree]);
  const parents = useMemo(() => parentMap(tree.roots), [tree]);
  const symbolList = tree.symbols;
  const symbolsByKey = useMemo(() => new Map(symbolList.map((y) => [y.id, y])), [symbolList]);
  const symbolTexts = useMemo(() => new Map(symbolList.map((y) => [y.id, y.text])), [symbolList]);
  const matches = useMemo(() => search(nodes, filter, symbolTexts), [nodes, filter, symbolTexts]);
  const matchList = useMemo(() => (matches ? [...matches] : []), [matches]);
  const toExpand = useMemo(() => (matches ? ancestors(matches, parents) : null), [matches, parents]);
  useEffect(() => setMatchIndex(-1), [matches]);

  const jumpToMatch = useCallback(
    (direction: 1 | -1) => {
      const index = (matchIndex + direction + matchList.length) % matchList.length;
      const target = matchList[index];
      if (target === undefined) return; // no matches
      setMatchIndex(index);
      canvasControl.current?.showCard(target);
    },
    [matchList, matchIndex],
  );

  // ---- Cards, details, editing ----
  const onCard = useCallback((id: string) => setSelectedId(id), []);
  const onDetails = useCallback((id: string) => setDetailId(id), []);
  const showNewPosition = (id: string, parentId: string | null) => {
    setSelectedId(id);
    canvasControl.current?.expand(parentId ? [parentId] : []);
    canvasControl.current?.showCard(id);
  };
  const dataRef = useRef(data);
  dataRef.current = data;
  // Drag and drop (issue #41): `movePosition` refuses invalid moves (cycles) and changes nothing then.
  const onMove = useCallback((id: string, leaderId: string | null) => setData((old) => movePosition(old, id, leaderId)), []);
  const onPlus = useCallback(
    (parentId: string | null) => {
      const { data: changed, id } = insertPosition(dataRef.current, { parentId, language, title: m.new_position_title({}, { locale }) });
      if (!id) return;
      setData(changed);
      setTimeout(() => showNewPosition(id, parentId), 0);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language, locale],
  );

  const selectedNode = selectedId ? nodes.get(selectedId) : null;
  const selectedPosition = selectedId ? data.positions.find((s) => s.$id === selectedId) : null;
  const detailNode = !isEditing && detailId ? nodes.get(detailId) : null;

  const startEditing = () => { setIsEditing(true); setDetailId(null); };
  const finishEditing = () => { setIsEditing(false); setSelectedId(null); };
  const discardDraft = () => { setData(base); setSelectedId(null); setMessage(null); };
  const save = async () => {
    setIsSaving(true);
    setMessage(null);
    try {
      const request = computeChanges(base, data);
      if (request.changes.length === 0) { setMessage(m.saved({}, { locale })); return; }
      const result = await saveChanges(request);
      if (result.ok) { setBase(data); setMessage(m.saved({}, { locale })); }
      else if (result.rejected[0]) setMessage(errorText(result.rejected[0], language));
      else setMessage(result.error === "not_signed_in" ? m.sign_in_again({}, { locale }) : m.save_failed({}, { locale }));
    } catch {
      setMessage(m.save_failed({}, { locale }));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SymbolsContext.Provider value={symbolsByKey}>
    <main className="stage" style={toCssVariables(settings)}>
      <OrgChart
        roots={tree.roots}
        rootLabel={rootLabel}
        treeStyle={settings.tree_style}
        locale={locale}
        matches={matches}
        toExpand={toExpand}
        isEditing={isEditing}
        selectedId={selectedId}
        onCard={onCard}
        onDetails={onDetails}
        onPlus={onPlus}
        onMove={onMove}
        control={canvasControl}
      />

      <div className="top-bar">
        <div className="top-left" data-no-drag>
          {settings.logo && <img src={settings.logo} alt="" className="logo" />}
          {isTestEnvironment && <span className="test-chip" title={m.test_banner({}, { locale })}>{m.test_chip({}, { locale })}</span>}
        </div>
        <Search
          locale={locale}
          filter={filter}
          onFilter={setFilter}
          count={matchList.length}
          isActive={matches !== null}
          departments={tree.departments}
          markers={tree.markers}
          symbols={symbolList}
          onJump={jumpToMatch}
        />
        <div className="top-right">
          <Account locale={locale} name={user ? user.name || "·" : null} isAdmin={canSeeChangeLog} />
          <Settings locale={locale} settings={settings} onChange={changeSettings} languages={active} language={language} browserLanguages={browserLanguages} onSaveForEveryone={user && canEditAppearance ? saveForEveryone : undefined} />
        </div>
      </div>

      {tree.unreachable > 0 && (
        <p className="warning" role="alert" data-no-drag>{m.not_placed({ count: tree.unreachable }, { locale })}</p>
      )}

      {canEdit && (
        <EditToolbar locale={locale} isActive={isEditing} onStart={startEditing} onFinish={finishEditing} onDiscard={discardDraft} onNewRoot={() => onPlus(null)} onSave={user && canEditStructure ? save : undefined} message={message} isSaving={isSaving} />
      )}
      <Legend locale={locale} isOpen={isLegendOpen} onToggle={() => setIsLegendOpen(!isLegendOpen)} departments={tree.departments} markers={tree.markers} symbols={symbolList} />

      {detailNode && <Detail node={detailNode} department={detailNode.department_name} locale={locale} onClose={() => setDetailId(null)} />}
      {isEditing && selectedNode && selectedPosition && (
        <PositionEditor
          key={selectedId}
          locale={locale}
          position={selectedPosition}
          node={selectedNode}
          departments={tree.departments}
          markers={tree.markers}
          symbols={symbolList}
          leaders={possibleLeaders(data, selectedNode.id, language, m.untitled_position({}, { locale }))}
          onLeader={(leader) => setData((old) => movePosition(old, selectedNode.id, leader))}
          onChange={(edit) => setData((old) => editPosition(old, selectedNode.id, edit, language))}
          onPerson={(firstName, lastName) => setData((old) => setPerson(old, selectedNode.id, firstName, lastName))}
          onDelete={() => { setData((old) => deletePosition(old, selectedNode.id)); setSelectedId(null); }}
          onClose={() => setSelectedId(null)}
        />
      )}
    </main>
    </SymbolsContext.Provider>
  );
}
