// 課題の地図のデータ（schema/model.ts の形）を、画面が引きやすい形に組み直す。

import type { Action, ActionKind, ActionLink, Author, Insight, InsightSource, LinkKind, MapData, Origin, Problem, ProblemArea, ProblemLink, Session, SourceLink } from '../types';

// 踏み込みの浅い順。調べる（判断の材料を作る）→ 試す（1 か所で小さく動かす）→ 変える（チームや本番の仕組みを変える）
export const ACTION_KIND: Record<ActionKind, string> = { study: '調べる', try: '試す', change: '変える' };
export const LINK_KIND: Record<LinkKind, string> = { pre: '前提になる', ease: '進めると楽になる', same: '似た構造' };
export const ACTION_LINK: Record<ActionLink['kind'], string> = { pre: '前に要る', alt: 'どちらか' };

// インプットの並びの区分。イベントのセッションは聴いたものと資料だけのものに分け、メモは種別、ほかは媒体で分ける（ADR-0005）
// 足した媒体は、継いだ核の値の区分に入る。値の一覧にない媒体は「その他」（ADR-0016）
export type SourceGroup = 'attended' | 'slides' | 'talk' | 'research' | 'plan' | 'record' | 'article' | 'video' | 'podcast' | 'book' | 'paper' | 'doc' | 'interview' | 'meeting' | 'other';
export const SOURCE_GROUP: Record<SourceGroup, string> = {
  attended: '聴いたセッション',
  slides: '資料だけ読んだセッション',
  talk: '登壇',
  research: '調べたこと',
  plan: '構想のメモ',
  record: '記録',
  article: '記事',
  video: '動画',
  podcast: 'ポッドキャスト',
  book: '本',
  paper: '論文',
  doc: '組織の文書',
  interview: 'インタビュー',
  meeting: '会議',
  other: 'その他',
};
export const GROUP_ORDER: SourceGroup[] = ['attended', 'slides', 'talk', 'interview', 'meeting', 'research', 'plan', 'record', 'article', 'video', 'podcast', 'book', 'paper', 'doc', 'other'];

// 出どころと書き手の表示。どのエクスポートでも同じ語にする（ADR-0011）
export const ORIGIN_LABEL: Record<Origin, string> = { self: '自分が感じている', ai: 'AI の提案' };
export const AUTHOR_LABEL: Record<Author, string> = { self: '自分', external: '登壇・資料・記事', ai: 'AI の提案' };

export interface PRef {
  p: Problem;
  ci: number; // 領域の番号（色）
  area: ProblemArea;
}

export interface Layout {
  cols: string[][];
  alone: string[];
}

export interface Model {
  d: MapData;
  problems: Map<string, PRef>;
  order: PRef[];
  sessions: Map<string, Session>;
  sources: InsightSource[];
  sourceById: Map<string, InsightSource>;
  groupOf: (s: InsightSource) => SourceGroup;
  groups: SourceGroup[];
  insightById: Map<string, Insight>;
  insightsOf: (pid: string) => Insight[];
  insightsAt: (src: string, pid: string) => Insight[];
  insightsFrom: (src: string) => Insight[];
  actionById: Map<string, Action>;
  sourceOfSession: (sid: string) => InsightSource | undefined;
  resultsOf: (aid: string) => InsightSource[]; // アクションの結果を記録したメモ（ADR-0015）
  sourceLinksOf: (sid: string) => SourceLink[]; // インプットのつながり（両向き。ADR-0018）
  actionsOf: (pid: string) => Action[]; // 主な課題がこの課題のもの
  actionsAlso: (pid: string) => Action[]; // あわせて進む課題としてこの課題を持つもの
  ups: (pid: string) => ProblemLink[];
  downs: (pid: string) => ProblemLink[];
  sames: (pid: string) => ProblemLink[];
  below: (pid: string) => Set<string>;
  above: (pid: string) => Set<string>;
  actionLinksOf: (aid: string) => ActionLink[];
  layout: Layout;
  // 前に要るアクションをたどった先（間接も含む）。つながりの図で、選んだアクションの経路を強調するのに使う
  actionAbove: (aid: string) => Set<string>;
  actionBelow: (aid: string) => Set<string>;
}

export function buildModel(d: MapData): Model {
  const areaIx = new Map(d.problemAreas.map((a, i) => [a.id, i]));
  const problems = new Map<string, PRef>();
  const order: PRef[] = [];
  for (const a of d.problemAreas) {
    for (const p of d.problems.filter((x) => x.area === a.id)) {
      const r = { p, ci: areaIx.get(a.id)!, area: a };
      problems.set(p.id, r);
      order.push(r);
    }
  }
  const sessions = new Map(d.sessions.map((s) => [s.id, s]));
  const groupOf = (s: InsightSource): SourceGroup => {
    if (s.session) return sessions.get(s.session)?.attended ? 'attended' : 'slides';
    const base = d.vocab.medium.find((e) => e.id === (s.medium ?? 'article'))?.base;
    if (base === 'note') return s.noteType === 'plan' ? 'plan' : s.noteType === 'record' ? 'record' : 'research';
    return base ? (base as SourceGroup) : 'other';
  };
  const sessionOrder = new Map(d.sessions.map((s, i) => [s.id, `${new Date(s.at).toISOString()}-${String(i).padStart(3, '0')}`]));
  const sources = [...d.insightSources].sort((a, b) => {
    const ga = GROUP_ORDER.indexOf(groupOf(a));
    const gb = GROUP_ORDER.indexOf(groupOf(b));
    if (ga !== gb) return ga - gb;
    const ka = a.session ? sessionOrder.get(a.session) ?? a.label : a.label;
    const kb = b.session ? sessionOrder.get(b.session) ?? b.label : b.label;
    return ka.localeCompare(kb, 'ja');
  });
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const byP = new Map<string, Insight[]>();
  const bySrc = new Map<string, Insight[]>();
  for (const i of d.insights) {
    for (const p of i.problems) (byP.get(p) ?? byP.set(p, []).get(p)!).push(i);
    (bySrc.get(i.source) ?? bySrc.set(i.source, []).get(i.source)!).push(i);
  }
  // アクションのつながりを、課題のつながりと同じ形（前 → 後）にそろえる。どちらか（alt）は same として扱う
  const aEdges: Edge[] = d.actionLinks.map((l) => ({ up: l.from, down: l.to, kind: l.kind === 'alt' ? 'same' : 'pre' }));
  const dir = d.problemLinks.filter((e) => e.kind !== 'same' && problems.has(e.up) && problems.has(e.down));
  // 引く回数が多いものは、組み立てのときに索引にしておく（課題・アクション・知見が増えても、1 回の描画で全件をなめないように）
  const group = <T,>(xs: T[], keys: (x: T) => string[]) => {
    const g = new Map<string, T[]>();
    for (const x of xs) for (const k of keys(x)) (g.get(k) ?? g.set(k, []).get(k)!).push(x);
    return g;
  };
  const byProblem = group(d.actions, (a) => [a.problem]);
  const byAlso = group(d.actions, (a) => a.also ?? []);
  const linksOfAction = group(d.actionLinks, (l) => [l.from, l.to]);
  const upsOf = group(dir, (e) => [e.down]);
  const downsOf = group(dir, (e) => [e.up]);
  const samesOf = group(d.problemLinks.filter((e) => e.kind === 'same' && problems.has(e.up) && problems.has(e.down)), (e) => [e.up, e.down]);
  const preUp = group(aEdges.filter((e) => e.kind === 'pre'), (e) => [e.down]);
  const preDown = group(aEdges.filter((e) => e.kind === 'pre'), (e) => [e.up]);
  const sourceOfSession = new Map(d.insightSources.filter((s) => s.session).map((s) => [s.session!, s]));
  const results = group(d.insightSources.filter((s) => s.action), (s) => [s.action!]);
  const linksOfSource = group(d.sourceLinks ?? [], (l) => [l.from, l.to]);
  const memo = <T,>(f: (k: string) => T) => { const c = new Map<string, T>(); return (k: string) => (c.has(k) ? c.get(k)! : (c.set(k, f(k)), c.get(k)!)); };
  const walk = (start: string, next: (id: string) => string[]) => {
    const seen = new Set<string>();
    const st = [...next(start)];
    while (st.length) {
      const id = st.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      st.push(...next(id));
    }
    return seen;
  };
  return {
    d,
    problems,
    order,
    sessions,
    sources,
    sourceById,
    groupOf,
    groups: GROUP_ORDER.filter((g) => sources.some((s) => groupOf(s) === g)),
    insightById: new Map(d.insights.map((i) => [i.id, i])),
    insightsOf: (pid) => byP.get(pid) ?? [],
    insightsAt: (src, pid) => (bySrc.get(src) ?? []).filter((i) => i.problems.includes(pid)),
    insightsFrom: (src) => bySrc.get(src) ?? [],
    actionById: new Map(d.actions.map((a) => [a.id, a])),
    sourceOfSession: (sid) => sourceOfSession.get(sid),
    resultsOf: (aid) => results.get(aid) ?? [],
    sourceLinksOf: (sid) => linksOfSource.get(sid) ?? [],
    actionsOf: (pid) => byProblem.get(pid) ?? [],
    actionsAlso: (pid) => byAlso.get(pid) ?? [],
    ups: (pid) => upsOf.get(pid) ?? [],
    downs: (pid) => downsOf.get(pid) ?? [],
    sames: (pid) => samesOf.get(pid) ?? [],
    below: memo((pid) => walk(pid, (id) => (downsOf.get(id) ?? []).map((e) => e.down))),
    above: memo((pid) => walk(pid, (id) => (upsOf.get(id) ?? []).map((e) => e.up))),
    actionLinksOf: (aid) => linksOfAction.get(aid) ?? [],
    layout: layoutOf(order.map((r) => r.p.id), dir, d.problemLinks),
    actionAbove: memo((aid) => walk(aid, (id) => (preUp.get(id) ?? []).map((e) => e.up))),
    actionBelow: memo((aid) => walk(aid, (id) => (preDown.get(id) ?? []).map((e) => e.down))),
  };
}

// 前から後へ層を付ける（左からの列）。後の端までの最も長い経路の長さを数え、端から逆に層を付ける。
// 前にしかつながらないものが左端に溜まらず、つながる先の近くに来る。層の中の並びは、隣の層との重心で数回並べ替える。
type Edge = { up: string; down: string; kind: string };

function layoutOf(ids: string[], dir: Edge[], all: Edge[]): Layout {
  const touched = new Set(all.flatMap((e) => [e.up, e.down]));
  const alone = ids.filter((id) => !touched.has(id));
  const live = ids.filter((id) => touched.has(id));
  const depth = new Map<string, number>();
  const dp = (id: string, seen: Set<string>): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const downs = dir.filter((e) => e.up === id).map((e) => e.down);
    const v = downs.length ? Math.max(...downs.map((x) => dp(x, seen) + 1)) : 0;
    depth.set(id, v);
    return v;
  };
  live.forEach((id) => dp(id, new Set()));
  const maxD = Math.max(0, ...depth.values());
  const rank = new Map<string, number>(live.map((id) => [id, maxD - depth.get(id)!]));
  for (const id of live) {
    const ups = dir.filter((e) => e.down === id).map((e) => rank.get(e.up)!);
    if (depth.get(id) === 0 && ups.length) rank.set(id, Math.max(...ups) + 1);
  }
  for (const e of all.filter((x) => x.kind === 'same')) {
    const ra = rank.get(e.up);
    const rb = rank.get(e.down);
    if (ra != null && !dir.some((x) => x.up === e.down || x.down === e.down)) rank.set(e.down, ra);
    else if (rb != null && !dir.some((x) => x.up === e.up || x.down === e.up)) rank.set(e.up, rb);
  }
  const n = Math.max(0, ...rank.values()) + 1;
  const cols: string[][] = Array.from({ length: n }, () => []);
  for (const id of live) cols[rank.get(id) ?? 0].push(id);
  const pos = () => new Map(cols.flatMap((c) => c.map((id, i) => [id, i] as const)));
  const nb = (id: string) => all.filter((e) => e.up === id || e.down === id).map((e) => (e.up === id ? e.down : e.up));
  for (let it = 0; it < 6; it++) {
    const p = pos();
    for (const c of cols) {
      const score = (id: string) => {
        const ns = nb(id).map((x) => p.get(x)).filter((v): v is number => v != null);
        return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : p.get(id)!;
      };
      c.sort((a, b) => score(a) - score(b));
    }
  }
  return { cols, alone };
}
