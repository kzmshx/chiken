// 画面の状態（表示の切り替え、選んだもの、絞り込み、開閉）を 1 か所で持つ。

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildModel, type Model } from './model/map';
import { ACTION_STATUS, PROBLEM_STATUS } from './model/source';

// 課題の状態の絞り込みの既定。アーカイブした課題は追わないと決めたものなので、既定では出さない（ADR-0039）
export const PSTATUS_SHOWN = PROBLEM_STATUS.filter((s) => s !== 'archived');
import type { Action, ActionKind, Origin, Payload } from '../schema/types';
import type { Scene } from '../schema/vocab';

// 場面 > ページ > 表示（ADR-0031）。場面はホーム・計画・着手・地図・ライブラリで、上部のバーに 1 行で並べる。
// 計画は Goal を立てるページとマイルストーンのページ（ADR-0036）、地図は課題とアクションのページ、ライブラリはインプットと知見のページを持つ。課題とアクションのページは、どちらもリスト・ボード・マップの 3 つの表示を持つ（ADR-0008。p は課題、a はアクション）。
// Mode は表示の単位で、ページと場面はそこから決まる
export type View = 'list' | 'board' | 'map';
export type Mode = 'home' | 'plan' | 'now' | 'sources' | 'insights' | 'goals' | `p${View}` | `a${View}`;
export type Page = 'home' | 'plan' | 'now' | 'sources' | 'insights' | 'goals' | 'problems' | 'actions';
export type { Scene };
const VIEW_SET = new Set(['list', 'board', 'map']);
export const pageOf = (m: Mode): Page => (VIEW_SET.has(m.slice(1)) ? (m[0] === 'p' ? 'problems' : 'actions') : (m as Page));
export const viewOf = (m: Mode): View | null => (VIEW_SET.has(m.slice(1)) ? (m.slice(1) as View) : null);
export const sceneOf = (m: Mode): Scene => (m === 'home' || m === 'plan' || m === 'now' ? m : m === 'goals' ? 'plan' : m === 'sources' || m === 'insights' ? 'library' : 'map');
export type Sel =
  | { k: 'root' }
  | { k: 'goal'; id: string }
  | { k: 'approach'; id: string }
  | { k: 'problem'; id: string; insight?: string }
  | { k: 'cell'; src: string; p: string }
  | { k: 'action'; id: string; insight?: string }
  | { k: 'session'; id: string; insight?: string }
  | { k: 'source'; id: string; insight?: string }; // セッションでないインプット（調べたこと・記事など）。insight は、知見から開いたときのその知見

const MODES: Mode[] = ['home', 'plan', 'now', 'sources', 'insights', 'goals', 'plist', 'pboard', 'pmap', 'alist', 'aboard', 'amap'];
const W_KEY = 'chiken.panelWidths';

// 詳細の欄の幅の既定。詳細の Markdown を読むアクションは広く、一覧を見渡す課題とセッションはそれより狭くする
const W_DEFAULT: Record<Page, number> = { home: 0.32, plan: 0.38, now: 0.38, sources: 0.36, insights: 0.32, goals: 0.38, problems: 0.38, actions: 0.42 };
const W_MIN = 320;
const defaultWidth = (pg: Page) => Math.round(Math.min(Math.max(window.innerWidth * W_DEFAULT[pg], W_MIN), 760));
const G_KEY = 'chiken.grouped';

// マップの図を領域の枠でまとめるか。まとめると領域ごとに見渡せ、まとめないとアイテムどうしのつながりを追いやすい
export type Grouped = { problems: boolean; actions: boolean };
function readGrouped(): Grouped {
  try {
    const v = JSON.parse(localStorage.getItem(G_KEY) ?? '{}');
    return { problems: v.problems === true, actions: v.actions !== false };
  } catch { return { problems: false, actions: true }; }
}

export type DocState = 'yes' | 'no';
// 課題のリストの並べ替え（優先を決める材料の列。ADR-0035）。null は領域ごとの並び
export type PSort = 'strategy' | 'downstream' | 'upstream' | 'sp' | 'unreasoned';

interface Store {
  p: Payload;
  m: Model;
  scene: Scene;
  mode: Mode;
  today: string; // 開いた日（YYYY-MM-DD、手元の時刻）。今のマイルストーンを決める
  milestone: string | null; // 計画の場面で選んだマイルストーン。null は今のもの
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
  pstatus: Set<string>; // 課題の状態の絞り込み
  togglePStatus: (s: string) => void;
  astatus: Set<string>; // アクションの状態の絞り込み
  toggleAStatus: (s: string) => void;
  resetFilters: () => void;
  grouped: Grouped;
  setGrouped: (view: keyof Grouped, on: boolean) => void;
  folded: Set<string>; // 畳んだもの。アクションのリストとボードの領域（a:<id>）と課題（p:<id>）、課題のリストとボードの領域（ba:<id>）
  toggleFold: (key: string) => void;
  setFolded: (prefix: string, keys: string[]) => void; // prefix で始まる畳み方だけを keys に置き換える
  psort: PSort | null;
  setPSort: (s: PSort | null) => void;
  visible: (pid: string) => boolean;
  srcFilter: string | null; // インプットで絞っているときの、まとまりかインプットの ID
  setSrcFilter: (id: string | null) => void;
  looseOnly: boolean; // 知見のページで、何にも結ばれていない知見だけを出す
  setLooseOnly: (on: boolean) => void;
  keepAction: (a: Action) => boolean; // 絞り込み（種類・詳細の有無・課題の出どころ）を当てる
  panel: boolean;
  setPanel: (open: boolean) => void;
  panelWidth: number;
  setPanelWidth: (w: number) => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider がない');
  return s;
}

// URL の # の形: #<表示>、#<表示>:<課題・アクション・セッションの id>、#<表示>:<インプットの id>/<課題の id>
function parseHash(): { mode: Mode | null; id: string | null } {
  let h = '';
  try { h = decodeURIComponent(location.hash.slice(1)); } catch { h = ''; }
  const i = h.indexOf(':');
  const mode = i < 0 ? h : h.slice(0, i);
  const id = i < 0 ? '' : h.slice(i + 1);
  return { mode: MODES.includes(mode as Mode) ? (mode as Mode) : null, id: id || null };
}

function selOf(m: Model, id: string | null): Sel {
  if (!id) return { k: 'root' };
  if (m.goalById.has(id)) return { k: 'goal', id };
  if (m.approachById.has(id)) return { k: 'approach', id };
  if (m.problems.has(id)) return { k: 'problem', id };
  if (m.actionById.has(id)) return { k: 'action', id };
  if (m.sessions.has(id)) return { k: 'session', id };
  if (m.sourceById.has(id)) return { k: 'source', id };
  const j = id.lastIndexOf('/');
  if (j > 0 && m.sourceById.has(id.slice(0, j)) && m.problems.has(id.slice(j + 1))) return { k: 'cell', src: id.slice(0, j), p: id.slice(j + 1) };
  return { k: 'root' };
}

function hashOf(mode: Mode, sel: Sel): string {
  const id = sel.k === 'goal' || sel.k === 'approach' || sel.k === 'problem' || sel.k === 'action' || sel.k === 'session' || sel.k === 'source' ? sel.id : sel.k === 'cell' ? `${sel.src}/${sel.p}` : '';
  return `#${mode}${id ? `:${encodeURIComponent(id)}` : ''}`;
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
  // URL に表示がなければ、ホームから始める
  const [mode, setModeRaw] = useState<Mode>(init.mode ?? 'home');
  const scene = sceneOf(mode);
  const today = useMemo(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, []);
  const [milestone, setMilestone] = useState<string | null>(null);
  const [sel, setSel] = useState<Sel>(() => selOf(m, init.id));
  const quiet = useRef(true); // 次の URL の更新を履歴に積まない（最初の 1 回、戻る・進む、スクロールに合わせた選択）
  const [hover, setHover] = useState<string | null>(null);
  const [origins, setOrigins] = useState<Set<Origin>>(() => new Set<Origin>(['self', 'ai']));
  const [kinds, setActionKinds] = useState<Set<ActionKind>>(() => new Set<ActionKind>(['study', 'try', 'change']));
  const [docs, setDocs] = useState<Set<DocState>>(() => new Set<DocState>(['yes', 'no']));
  const [pstatus, setPStatus] = useState<Set<string>>(() => new Set(PSTATUS_SHOWN));
  const [astatus, setAStatus] = useState<Set<string>>(() => new Set(ACTION_STATUS));
  const [grouped, setGroupedRaw] = useState(readGrouped);
  const setGrouped = useCallback((view: keyof Grouped, on: boolean) => {
    setGroupedRaw((cur) => {
      const next = { ...cur, [view]: on };
      localStorage.setItem(G_KEY, JSON.stringify(next));
      return next;
    });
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
  // 幅はページごとに覚える。覚えていなければ画面の幅から既定を決める
  const [widths, setWidths] = useState<Partial<Record<Page, number>>>(() => {
    try { return JSON.parse(localStorage.getItem(W_KEY) ?? '{}'); } catch { return {}; }
  });
  const page = pageOf(mode);
  const panelWidth = widths[page] && widths[page]! >= W_MIN ? widths[page]! : defaultWidth(page);
  // 0 を渡すと既定の幅に戻す（区切りのダブルクリック）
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

  // インプットで絞る（まとまりの表紙の「関係する課題」から移ったとき）。まとまりかインプットの ID で、その知見がある課題だけを出す
  const [srcFilter, setSrcFilter] = useState<string | null>(null);
  const [looseOnly, setLooseOnly] = useState(false);
  const fromSrc = useMemo(() => {
    if (!srcFilter) return null;
    const ids = new Set(m.sources.filter((s) => s.id === srcFilter || s.collection === srcFilter).map((s) => s.id));
    return new Set(m.d.insights.filter((i) => ids.has(i.source)).flatMap((i) => m.links.targets(i.id, 'Problem')));
  }, [m, srcFilter]);
  const visible = useCallback((pid: string) => {
    const r = m.problems.get(pid);
    return !!r && origins.has(r.p.origin) && pstatus.has(r.p.status) && (!fromSrc || fromSrc.has(pid));
  }, [m, origins, pstatus, fromSrc]);

  // 課題を持たないアクション（維持の Goal の直下。ADR-0029）は、課題の絞り込みでは隠さない
  const keepAction = useCallback((a: Action) => { const pid = m.problemOf(a); return kinds.has(a.kind) && astatus.has(a.status) && docs.has(a.doc ? 'yes' : 'no') && (pid === undefined || visible(pid)); }, [m, kinds, astatus, docs, visible]);

  // 絞り込みを変えて選んだ課題が隠れたら、選択を外す。データが変わったとき（編集モードで課題をアーカイブしたときなど）は外さず、
  // 詳細の欄を開いたままにして、その場で戻せるようにする（ADR-0039）
  useEffect(() => {
    const pid = sel.k === 'problem' ? sel.id : sel.k === 'cell' ? sel.p : null;
    if (pid && !visible(pid)) setSel({ k: 'root' });
  }, [origins, pstatus, srcFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const h = hashOf(mode, sel);
    if (h === location.hash) { quiet.current = false; return; }
    if (quiet.current) history.replaceState(null, '', h);
    else history.pushState(null, '', h);
    quiet.current = false;
  }, [mode, sel]);

  // ブラウザの戻る・進むで、表示と選択を戻す
  useEffect(() => {
    const pop = () => {
      const h = parseHash();
      quiet.current = true;
      setModeRaw(h.mode ?? 'home');
      setSel(selOf(m, h.id));
      if (h.id) setPanel(true);
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, [m]);

  const value: Store = {
    p, m, scene, mode, today, milestone, setMilestone, setMode, sel, select, hover, setHover,
    origins, toggleOrigin: (o) => setOrigins((s) => toggle(s, o)),
    kinds, toggleActionKind: (k) => setActionKinds((s) => toggle(s, k)),
    docs, toggleDoc: (d) => setDocs((s) => toggle(s, d)),
    pstatus, togglePStatus: (x) => setPStatus((s) => toggle(s, x)),
    astatus, toggleAStatus: (x) => setAStatus((s) => toggle(s, x)),
    resetFilters: () => { setOrigins(new Set<Origin>(['self', 'ai'])); setActionKinds(new Set<ActionKind>(['study', 'try', 'change'])); setDocs(new Set<DocState>(['yes', 'no'])); setPStatus(new Set(PSTATUS_SHOWN)); setAStatus(new Set(ACTION_STATUS)); },
    grouped, setGrouped, folded, toggleFold, setFolded, psort, setPSort,
    visible, srcFilter, setSrcFilter, looseOnly, setLooseOnly, keepAction, panel, setPanel, panelWidth, setPanelWidth,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
