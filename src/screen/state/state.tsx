// Holds the screen state (view switches, selection, filters, folding) in one place.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildModel, type Model } from '../data/map';
import { readHash, writeHash } from './url';
import { NO_GOAL } from './focus';
import { ACTION_STATUS, PROBLEM_STATUS } from '../data/source';

// Default of the problem status filter. Archived problems were decided not to be followed, so they are hidden by default (ADR-0039)
export const PSTATUS_SHOWN = PROBLEM_STATUS.filter((s) => s !== 'archived');
import { localDate, problemsMovedBy } from '../../domain/levels';
import type { Action, ActionKind, Origin } from '../../domain/types';
import type { Payload } from '../payload';
import type { Scene } from '../../domain/fixed-values';

// Scene > page > view (ADR-0031). Scenes are home, plan, now, map and library, in one row on the top bar.
// Plan has the goal page and the milestone page (ADR-0036), map the problem and action pages, library the source and insight pages.
// The problem page has 2 views, list and map; the action page has 3, list, board and map (ADR-0051, after ADR-0008. p is problems, a is actions).
// Mode is the unit of view; the page and scene follow from it
export type View = 'list' | 'board' | 'diagram';
export type Mode = 'home' | 'plan' | 'now' | 'sources' | 'insights' | 'goals' | 'plist' | 'pdiagram' | `a${View}`;
export type Page = 'home' | 'plan' | 'now' | 'sources' | 'insights' | 'goals' | 'problems' | 'actions';
export type { Scene };
const VIEW_SET = new Set(['list', 'board', 'diagram']);
export const pageOf = (m: Mode): Page => (VIEW_SET.has(m.slice(1)) ? (m[0] === 'p' ? 'problems' : 'actions') : (m as Page));
export const viewOf = (m: Mode): View | null => (VIEW_SET.has(m.slice(1)) ? (m.slice(1) as View) : null);
// The mode of a page of the map scene and a view. The problem page has no board, so it opens the list
export const mapMode = (page: 'problems' | 'actions', view: View): Mode => (page === 'actions' ? `a${view}` : view === 'diagram' ? 'pdiagram' : 'plist');
export const sceneOf = (m: Mode): Scene => (m === 'home' || m === 'plan' || m === 'now' ? m : m === 'goals' ? 'plan' : m === 'sources' || m === 'insights' ? 'library' : 'map');
export type Sel =
  | { k: 'root' }
  | { k: 'goal'; id: string }
  | { k: 'approach'; id: string }
  | { k: 'question'; id: string }
  | { k: 'problem'; id: string; insight?: string }
  | { k: 'cell'; src: string; p: string }
  | { k: 'action'; id: string; insight?: string }
  | { k: 'session'; id: string; insight?: string }
  | { k: 'source'; id: string; insight?: string }; // A source that is not a session (research, articles, etc.). insight is the insight it was opened from

const MODES: Mode[] = ['home', 'plan', 'now', 'sources', 'insights', 'goals', 'plist', 'pdiagram', 'alist', 'aboard', 'adiagram'];
const W_KEY = 'chiken.panelWidths';

// Default width of the detail panel, the same on every page so the panel and its controls stay where the hand knows them.
// A width dragged by the user is still kept per page
const W_MIN = 320;
const defaultWidth = (_pg: Page) => Math.round(Math.min(Math.max(window.innerWidth * 0.36, 360), 600));
const G_KEY = 'chiken.grouped';
const BY_KEY = 'chiken.groupBy';
const LINES_KEY = 'chiken.lines';
const DOCK_KEY = 'chiken.filterDock';
const DOCK_OPEN_KEY = 'chiken.filterOpen';
export const FILTER_COLUMN = 320;
const VIEW_MIN = 560;

// Whether a section of the detail panel is open. Remembered per kind of section (id), the same across items and across reloads,
// so a section already read can stay closed while moving between items
export function useFold(id: string, initial = true): [boolean, (open: boolean) => void] {
  const key = `chiken.section.${id}`;
  const [open, setOpenRaw] = useState(() => { try { const v = localStorage.getItem(key); return v ? v === '1' : initial; } catch { return initial; } });
  const setOpen = useCallback((o: boolean) => {
    setOpenRaw(o);
    try { localStorage.setItem(key, o ? '1' : '0'); } catch { /* Open and close even if it cannot be remembered */ }
  }, [key]);
  return [open, setOpen];
}

// Whether the problem diagram is grouped in frames. Grouped gives an overview per goal or area; ungrouped makes links between problems easier to follow.
// The action diagram is always grouped, as a nested map (ADR-0062)
export type Grouped = { problems: boolean };
function readGrouped(): Grouped {
  try {
    return { problems: JSON.parse(localStorage.getItem(G_KEY) ?? '{}').problems === true };
  } catch { return { problems: false }; }
}

// What the lists and boards of the map scene are grouped by (ADR-0051). By goal is the default: deciding priority and reviewing problems are done within a goal (stories S03, S09)
export type GroupBy = 'goal' | 'area';
function readGroupBy(): GroupBy {
  try { return localStorage.getItem(BY_KEY) === 'area' ? 'area' : 'goal'; } catch { return 'goal'; }
}

// How the map diagrams draw links: each link, or bundled into one line per pair of outermost frames (story S13). The same for both diagrams
export type Lines = 'each' | 'frames';
function readLines(): Lines {
  try { return localStorage.getItem(LINES_KEY) === 'frames' ? 'frames' : 'each'; } catch { return 'each'; }
}

// Where the filters of the map scene show (ADR-0061): a popover opened from the toolbar, or a column at the left of the scene kept open while working. Remembered in the browser
export type FilterDock = 'popover' | 'side';
function readDock(): FilterDock {
  try { return localStorage.getItem(DOCK_KEY) === 'side' ? 'side' : 'popover'; } catch { return 'popover'; }
}
function readDockOpen(): boolean {
  try { return localStorage.getItem(DOCK_OPEN_KEY) !== '0'; } catch { return true; }
}

export type DocState = 'yes' | 'no';
export type Hand = 'self' | 'team';
// A field of the action filters, left out when counting what each chip of that field would show
export type ActionField = 'status' | 'kind' | 'doc' | 'hand';
import { NO_MILESTONE } from '../payload';
export { NO_MILESTONE };
// Sort of the problem list (a priority input column. ADR-0035). null is the order by area
export type PSort = 'strategy' | 'cost' | 'risk' | 'msSp' | 'sp';

interface Store {
  p: Payload;
  m: Model;
  scene: Scene;
  mode: Mode;
  today: string; // The day opened (YYYY-MM-DD, local time). Decides the current milestone
  milestone: string | null; // The milestone picked on the plan scene. null is the current one
  setMilestone: (id: string | null) => void;
  setMode: (m: Mode) => void;
  sel: Sel;
  select: (s: Sel, opts?: { quiet?: boolean }) => void;
  hover: string | null;
  setHover: (id: string | null) => void;
  origins: Set<Origin>;
  toggleOrigin: (o: Origin) => void;
  kinds: Set<ActionKind>;
  toggleActionKind: (k: ActionKind) => void;
  docs: Set<DocState>;
  toggleDoc: (d: DocState) => void;
  hands: Set<Hand>; // Whose hands do the action (ADR-0073)
  toggleHand: (h: Hand) => void;
  pstatus: Set<string>; // Problem status filter
  togglePStatus: (s: string) => void;
  mapMilestone: string; // The milestone filter of the map scene. Apart from milestone, which is what the plan scene shows
  mapGoals: string[]; // The goals the map scene is focused on, in the order they were added (NO_GOAL for problems bundled into no goal), or none for all (ADR-0063, ADR-0065). Kept in the URL
  setMapGoal: (id: string | null) => void; // Focuses on this goal alone, or on none. Focusing groups by goal; grouping by area lets go of the focus
  addMapGoal: (id: string) => void; // Adds a goal to the right of those focused on (ADR-0065)
  setMapGoals: (ids: string[]) => void; // Focuses on these goals in this order ("Draw all goals" on the list of goals, ADR-0072)
  dropMapGoal: (id: string) => void; // Takes one goal out of those focused on
  setMapMilestone: (id: string) => void;
  astatus: Set<string>; // Action status filter
  toggleAStatus: (s: string) => void;
  resetFilters: () => void;
  grouped: Grouped;
  setGrouped: (view: keyof Grouped, on: boolean) => void;
  groupBy: GroupBy;
  setGroupBy: (by: GroupBy) => void;
  lines: Lines;
  setLines: (l: Lines) => void;
  filterDock: FilterDock;
  setFilterDock: (d: FilterDock) => void;
  filterOpen: boolean; // Whether the column of filters is open, when they show as a column
  setFilterOpen: (o: boolean) => void;
  filterRoom: boolean; // Whether the column fits beside the view and the detail panel. Without room, the filters open as a popover for now
  folded: Set<string>; // Folded items. Areas (a:<id>) and problems (p:<id>) of the action list and board, areas (ba:<id>) and goals (bg:<id>, bg:- for no goal) of the problem list
  toggleFold: (key: string) => void;
  setFolded: (prefix: string, keys: string[]) => void; // Replaces only the folds starting with prefix by keys
  psort: PSort | null;
  setPSort: (s: PSort | null) => void;
  visible: (pid: string) => boolean; // Applies the problem filters. On the problem page also the milestone filter; on the action page the actions are narrowed instead
  srcFilter: string | null; // The collection or source ID when filtering by source
  setSrcFilter: (id: string | null) => void;
  looseOnly: boolean; // On the insight page, show only insights linked to nothing
  setLooseOnly: (on: boolean) => void;
  keepAction: (a: Action) => boolean; // Applies the filters (kind, status, whether it has details, hands, milestone, and the problem filters)
  keepActionBut: (a: Action, field: ActionField) => boolean; // The same, leaving out one field, so the chips of that field count what they would show
  panel: boolean;
  setPanel: (open: boolean) => void;
  panelWidth: number;
  setPanelWidth: (w: number) => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider is missing');
  return s;
}

// URL # forms (url.ts): #<view>, #<view>:<goal, problem, approach, action, question or session id>, #<view>:<source id>/<problem id>, #plan@<milestone> for the picked milestone,
// and #<map view>@<goal> for the goal the map scene is focused on (ADR-0063). The milestone is read only on the milestone page; an unknown one opens the current milestone there (PlanView).
// The goal is read only on the map scene; an unknown one is dropped by the store
function parseHash(): { mode: Mode | null; milestone: string | null; goals: string[]; id: string | null } {
  const h = readHash(location.hash);
  const view = h.view === 'pboard' ? 'plist' : h.view; // The problem board was removed (ADR-0051); its URLs open the list
  const mode = MODES.includes(view as Mode) ? (view as Mode) : null;
  return { mode, milestone: mode === 'plan' ? h.scope : null, goals: mode && sceneOf(mode) === 'map' && h.scope ? h.scope.split(',') : [], id: h.id };
}

function selOf(m: Model, id: string | null): Sel {
  if (!id) return { k: 'root' };
  if (m.goalById.has(id)) return { k: 'goal', id };
  if (m.approachById.has(id)) return { k: 'approach', id };
  if (m.questionById.has(id)) return { k: 'question', id };
  if (m.problems.has(id)) return { k: 'problem', id };
  if (m.actionById.has(id)) return { k: 'action', id };
  if (m.sessions.has(id)) return { k: 'session', id };
  if (m.sourceById.has(id)) return { k: 'source', id };
  const j = id.lastIndexOf('/');
  if (j > 0 && m.sourceById.has(id.slice(0, j)) && m.problems.has(id.slice(j + 1))) return { k: 'cell', src: id.slice(0, j), p: id.slice(j + 1) };
  return { k: 'root' };
}

function hashOf(mode: Mode, milestone: string | null, goals: string[], sel: Sel): string {
  const id = sel.k === 'goal' || sel.k === 'approach' || sel.k === 'question' || sel.k === 'problem' || sel.k === 'action' || sel.k === 'session' || sel.k === 'source' ? sel.id : sel.k === 'cell' ? `${sel.src}/${sel.p}` : null;
  return writeHash({ view: mode, scope: mode === 'plan' ? milestone : sceneOf(mode) === 'map' ? goals.join(',') || null : null, id });
}

function toggle<T>(set: Set<T>, v: T): Set<T> {
  const next = new Set(set);
  if (next.has(v) && next.size > 1) next.delete(v);
  else next.add(v);
  return next;
}

export function StoreProvider({ p, children }: { p: Payload; children: ReactNode }) {
  const m = useMemo(() => buildModel(p.map), [p]);
  const init = useMemo(parseHash, []);
  // Without a view in the URL, start from home
  const [mode, setModeRaw] = useState<Mode>(init.mode ?? 'home');
  const scene = sceneOf(mode);
  const today = useMemo(() => localDate(), []);
  const [milestone, setMilestone] = useState<string | null>(init.milestone);
  const [sel, setSel] = useState<Sel>(() => selOf(m, init.id));
  const quiet = useRef(true); // Do not push the next URL update to history (the first one, back/forward, selection following the scroll)
  const [hover, setHover] = useState<string | null>(null);
  const [origins, setOrigins] = useState<Set<Origin>>(() => new Set<Origin>(['self', 'ai']));
  const [kinds, setActionKinds] = useState<Set<ActionKind>>(() => new Set<ActionKind>(['study', 'try', 'change']));
  const [docs, setDocs] = useState<Set<DocState>>(() => new Set<DocState>(['yes', 'no']));
  const [hands, setHands] = useState<Set<Hand>>(() => new Set<Hand>(['self', 'team']));
  const [pstatus, setPStatus] = useState<Set<string>>(() => new Set(PSTATUS_SHOWN));
  const [astatus, setAStatus] = useState<Set<string>>(() => new Set(ACTION_STATUS));
  const [mapMilestone, setMapMilestone] = useState('');
  const goalOk = useCallback((id: string | null) => (id && (id === NO_GOAL || m.goalById.has(id)) ? id : null), [m]);
  const goalsOk = useCallback((ids: string[]) => [...new Set(ids.filter((id) => goalOk(id)))], [goalOk]);
  const [mapGoals, setMapGoalsRaw] = useState<string[]>(() => goalsOk(init.goals));
  const [grouped, setGroupedRaw] = useState(readGrouped);
  const setGrouped = useCallback((view: keyof Grouped, on: boolean) => {
    setGroupedRaw((cur) => {
      const next = { ...cur, [view]: on };
      localStorage.setItem(G_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const [groupBy, setGroupByRaw] = useState(readGroupBy);
  const setGroupBy = useCallback((by: GroupBy) => {
    setGroupByRaw(by);
    if (by === 'area') setMapGoalsRaw([]);
    try { localStorage.setItem(BY_KEY, by); } catch { /* Switch even if it cannot be remembered */ }
  }, []);
  const [lines, setLinesRaw] = useState(readLines);
  const setLines = useCallback((l: Lines) => {
    setLinesRaw(l);
    try { localStorage.setItem(LINES_KEY, l); } catch { /* Switch even if it cannot be remembered */ }
  }, []);
  const [filterDock, setDockRaw] = useState(readDock);
  const setFilterDock = useCallback((d: FilterDock) => {
    setDockRaw(d);
    try { localStorage.setItem(DOCK_KEY, d); } catch { /* Switch even if it cannot be remembered */ }
  }, []);
  const [filterOpen, setDockOpenRaw] = useState(readDockOpen);
  const setFilterOpen = useCallback((o: boolean) => {
    setDockOpenRaw(o);
    try { localStorage.setItem(DOCK_OPEN_KEY, o ? '1' : '0'); } catch { /* Open and close even if it cannot be remembered */ }
  }, []);
  const [folded, setFoldedRaw] = useState<Set<string>>(() => new Set());
  const [psort, setPSort] = useState<PSort | null>(null);
  const toggleFold = useCallback((key: string) => setFoldedRaw((cur) => {
    const next = new Set(cur);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  }), []);
  const setFolded = useCallback((prefix: string, keys: string[]) => setFoldedRaw((cur) => new Set([...[...cur].filter((k) => !k.startsWith(prefix)), ...keys])), []);
  const [panel, setPanel] = useState(true);
  // Width is remembered per page. If not remembered, the default comes from the screen width
  const [widths, setWidths] = useState<Partial<Record<Page, number>>>(() => {
    try { return JSON.parse(localStorage.getItem(W_KEY) ?? '{}'); } catch { return {}; }
  });
  const page = pageOf(mode);
  const panelWidth = widths[page] && widths[page]! >= W_MIN ? widths[page]! : defaultWidth(page);
  // The column of filters takes FILTER_COLUMN px only while the view keeps VIEW_MIN px beside it and the detail panel (ADR-0061)
  const [winWidth, setWinWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const f = () => setWinWidth(window.innerWidth);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  const panelArea = sel.k === 'root' ? 0 : panel ? panelWidth : 44;
  const filterRoom = winWidth - panelArea >= FILTER_COLUMN + VIEW_MIN;
  // Passing 0 restores the default width (double-click on the divider)
  const setPanelWidth = useCallback((w: number) => {
    setWidths((cur) => {
      const next = { ...cur };
      if (w <= 0) delete next[page];
      else next[page] = Math.round(Math.min(Math.max(w, W_MIN), window.innerWidth * 0.7));
      localStorage.setItem(W_KEY, JSON.stringify(next));
      return next;
    });
  }, [page]);

  const setMode = useCallback((next: Mode) => {
    setModeRaw(next);
    setSel((cur) => ((cur.k === 'session' || cur.k === 'source') && next !== 'sources' ? { k: 'root' } : cur));
  }, []);

  const select = useCallback((s: Sel, opts?: { quiet?: boolean }) => {
    if (opts?.quiet) quiet.current = true;
    setSel(s);
    if (s.k !== 'root') setPanel(true);
  }, []);
  // Focusing on a goal groups by goal. With the detail panel showing something, the goal is selected, so the panel shows what is bound to it from other goals too.
  // With nothing selected, nothing is: the panel would open and the map shrink until its cards cannot be read, right when the user came to look at it
  const setMapGoal = useCallback((id: string | null) => {
    const g = goalOk(id);
    setMapGoalsRaw(g ? [g] : []);
    if (!g) return;
    setGroupByRaw('goal');
    if (m.goalById.has(g)) setSel((cur) => (cur.k === 'root' ? cur : { k: 'goal', id: g }));
  }, [goalOk, m]);
  // Adding a goal keeps the selection: it is added when a mark of an item in that goal is pressed, and the item is selected
  const addMapGoal = useCallback((id: string) => {
    const g = goalOk(id);
    if (!g) return;
    setMapGoalsRaw((cur) => (cur.includes(g) ? cur : [...cur, g]));
    setGroupByRaw('goal');
  }, [goalOk]);
  const dropMapGoal = useCallback((id: string) => setMapGoalsRaw((cur) => cur.filter((g) => g !== id)), []);
  const setMapGoals = useCallback((ids: string[]) => {
    setMapGoalsRaw(goalsOk(ids));
    setGroupByRaw('goal');
  }, [goalsOk]);

  // Filter by source (when coming from "Related problems" on a collection cover). With a collection or source ID, show only problems with insights from it
  const [srcFilter, setSrcFilter] = useState<string | null>(null);
  const [looseOnly, setLooseOnly] = useState(false);
  const fromSrc = useMemo(() => {
    if (!srcFilter) return null;
    const ids = new Set(m.sources.filter((s) => s.id === srcFilter || s.collection === srcFilter).map((s) => s.id));
    return new Set(m.d.insights.filter((i) => ids.has(i.source)).flatMap((i) => m.links.targets(i.id, 'Problem')));
  }, [m, srcFilter]);
  const problemKept = useCallback((pid: string) => {
    const r = m.problems.get(pid);
    return !!r && origins.has(r.p.origin) && pstatus.has(r.p.status) && (!fromSrc || fromSrc.has(pid));
  }, [m, origins, pstatus, fromSrc]);
  const inMilestone = useCallback((a: Action) => !mapMilestone || (mapMilestone === NO_MILESTONE ? !a.milestone : a.milestone === mapMilestone), [mapMilestone]);
  // The problems moved by the actions kept by the milestone filter: their main problem (also through an approach) and the ones they or their approach also move.
  // With NO_MILESTONE, the problems that no action put in a milestone moves
  const moved = useMemo(() => {
    if (!mapMilestone) return null;
    const by = (keep: (a: Action) => boolean) => problemsMovedBy(m.d.approaches, m.d.actions.filter(keep));
    if (mapMilestone !== NO_MILESTONE) return { ids: by(inMilestone), inside: true };
    return { ids: by((a) => !!a.milestone), inside: false };
  }, [m, mapMilestone, inMilestone]);
  const problemsPage = pageOf(mode) === 'problems';
  const visible = useCallback((pid: string) => problemKept(pid) && (!problemsPage || !moved || moved.ids.has(pid) === moved.inside), [problemKept, problemsPage, moved]);

  // Actions without a problem (directly under a keep goal. ADR-0029) are not hidden by the problem filters
  const keepActionBut = useCallback((a: Action, but?: ActionField) => {
    const pid = m.problemOf(a);
    return (but === 'kind' || kinds.has(a.kind)) && (but === 'status' || astatus.has(a.status)) && (but === 'doc' || docs.has(a.doc ? 'yes' : 'no')) && (but === 'hand' || hands.has(a.hand ?? 'self'))
      && inMilestone(a) && (pid === undefined || problemKept(pid));
  }, [m, kinds, astatus, docs, hands, inMilestone, problemKept]);
  const keepAction = useCallback((a: Action) => keepActionBut(a), [keepActionBut]);

  // If the selected problem is hidden by a filter change, clear the selection. Not when the data changes (such as archiving a problem in edit mode):
  // keep the detail panel open so it can be undone right there (ADR-0039)
  useEffect(() => {
    const pid = sel.k === 'problem' ? sel.id : sel.k === 'cell' ? sel.p : null;
    if (pid && !visible(pid)) setSel({ k: 'root' });
  }, [origins, pstatus, srcFilter, mapMilestone]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const h = hashOf(mode, milestone, mapGoals, sel);
    if (h === location.hash) { quiet.current = false; return; }
    if (quiet.current) history.replaceState(null, '', h);
    else history.pushState(null, '', h);
    quiet.current = false;
  }, [mode, milestone, mapGoals, sel]);

  // Browser back/forward restores the view, the milestone and the selection
  useEffect(() => {
    const pop = () => {
      const h = parseHash();
      quiet.current = true;
      setModeRaw(h.mode ?? 'home');
      setMilestone(h.milestone);
      if (h.mode && sceneOf(h.mode) === 'map') setMapGoalsRaw(goalsOk(h.goals));
      setSel(selOf(m, h.id));
      if (h.id) setPanel(true);
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, [m, goalsOk]);

  const value: Store = {
    p, m, scene, mode, today, milestone, setMilestone, setMode, sel, select, hover, setHover,
    origins, toggleOrigin: (o) => setOrigins((s) => toggle(s, o)),
    kinds, toggleActionKind: (k) => setActionKinds((s) => toggle(s, k)),
    docs, toggleDoc: (d) => setDocs((s) => toggle(s, d)),
    hands, toggleHand: (h) => setHands((s) => toggle(s, h)),
    pstatus, togglePStatus: (x) => setPStatus((s) => toggle(s, x)),
    astatus, toggleAStatus: (x) => setAStatus((s) => toggle(s, x)),
    mapMilestone, setMapMilestone, mapGoals, setMapGoal, addMapGoal, setMapGoals, dropMapGoal,
    resetFilters: () => { setOrigins(new Set<Origin>(['self', 'ai'])); setActionKinds(new Set<ActionKind>(['study', 'try', 'change'])); setDocs(new Set<DocState>(['yes', 'no'])); setHands(new Set<Hand>(['self', 'team'])); setPStatus(new Set(PSTATUS_SHOWN)); setAStatus(new Set(ACTION_STATUS)); setMapMilestone(''); },
    grouped, setGrouped, groupBy: mapGoals.length ? 'goal' : groupBy, setGroupBy, lines, setLines, filterDock, setFilterDock, filterOpen, setFilterOpen, filterRoom, folded, toggleFold, setFolded, psort, setPSort,
    visible, srcFilter, setSrcFilter, looseOnly, setLooseOnly, keepAction, keepActionBut, panel, setPanel, panelWidth, setPanelWidth,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
