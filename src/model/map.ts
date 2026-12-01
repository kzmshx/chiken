// 課題の地図のデータ（schema/model.ts の形）を、画面が引きやすい形に組み直す。

import type { Action, ActionLink, Insight, InsightSource, MapData, Problem, ProblemArea, ProblemLink, Session, SourceLink } from '../../schema/types';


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


export interface PRef {
  p: Problem;
  ci: number; // 領域の番号（色）
  area: ProblemArea;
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
  const aEdges: { up: string; down: string; kind: string }[] = d.actionLinks.map((l) => ({ up: l.from, down: l.to, kind: l.kind === 'alt' ? 'same' : 'pre' }));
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
    actionAbove: memo((aid) => walk(aid, (id) => (preUp.get(id) ?? []).map((e) => e.up))),
    actionBelow: memo((aid) => walk(aid, (id) => (preDown.get(id) ?? []).map((e) => e.down))),
  };
}
