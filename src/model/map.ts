// 課題の地図のデータ（schema/model.ts の形）を、画面が引きやすい形に組み直す。

import type { Action, ActionLink, Approach, ApproachLink, Goal, GoalLink, Insight, Source, MapData, Problem, Area, ProblemLink, Session, SourceLink } from '../../schema/types';
import type { SourceGroup } from '../../schema/vocab';
import { buildTree, problemOfAction, type Tree } from '../../schema/tree';
import { indexInsightLinks, type InsightLinks } from '../../schema/insights';
import { weighProblems, type ProblemWeight } from '../../schema/priority';
import { reviewProblems, type ProblemReview } from '../../schema/review';

// インプットの並びの区分。イベントのセッションは聴いた・読んだものと資料だけのものに分け、メモは種別、ほかは媒体で分ける（ADR-0005）
// 足した媒体は、継いだ核の値の区分に入る。値の一覧にない媒体は「その他」（ADR-0016）。表示名はカタログの sourceGroup
export type { SourceGroup };
export const GROUP_ORDER: SourceGroup[] = ['firsthand', 'slides', 'talk', 'interview', 'meeting', 'research', 'plan', 'record', 'article', 'video', 'podcast', 'book', 'paper', 'doc', 'other'];


export interface PRef {
  p: Problem;
  ci: number; // 領域の番号（色）
  area: Area;
}


export interface Model {
  d: MapData;
  problems: Map<string, PRef>;
  order: PRef[];
  sessions: Map<string, Session>;
  sources: Source[];
  sourceById: Map<string, Source>;
  groupOf: (s: Source) => SourceGroup;
  groups: SourceGroup[];
  insightById: Map<string, Insight>;
  links: InsightLinks; // 知見のつながり（ADR-0034）。知見の側からも行き先の側からも引く
  insightsOf: (id: string) => Insight[]; // その Goal・課題・アプローチ・アクションを支える知見
  insightsAt: (src: string, pid: string) => Insight[];
  insightsFrom: (src: string) => Insight[];
  actionById: Map<string, Action>;
  problemOf: (a: Action) => string | undefined; // アクションが向き合う課題（アプローチを通したものも含む。ADR-0029）
  sourceOfSession: (sid: string) => Source | undefined;
  resultsOf: (aid: string) => Source[]; // アクションの結果を記録したメモ（ADR-0015）
  sourceLinksOf: (sid: string) => SourceLink[]; // インプットのつながり（両向き。ADR-0018）
  actionsOf: (pid: string) => Action[]; // 主な課題がこの課題のもの
  actionsAlso: (pid: string) => Action[]; // あわせて進む課題としてこの課題を持つもの
  ups: (pid: string) => ProblemLink[];
  downs: (pid: string) => ProblemLink[];
  sames: (pid: string) => ProblemLink[];
  // 後ろに続く課題・前にある課題（間接も含む）。優先を決める材料（weight）と同じたどり方
  below: (pid: string) => Set<string>;
  above: (pid: string) => Set<string>;
  weight: (pid: string) => ProblemWeight; // 優先を決める材料（ADR-0035）
  review: (pid: string) => ProblemReview; // レビューの材料（ADR-0038）
  actionLinksOf: (aid: string) => ActionLink[];
  // 前に要るアクションをたどった先（間接も含む）。つながりの図で、選んだアクションの経路を強調するのに使う
  actionAbove: (aid: string) => Set<string>;
  actionBelow: (aid: string) => Set<string>;
  // 段（ADR-0029）。主の親の木と、Goal・アプローチの引き方
  tree: Tree;
  goalById: Map<string, Goal>;
  approachById: Map<string, Approach>;
  goalLinksOf: (pid: string) => GoalLink[]; // 課題を束ねる Goal（最初が主）
  goalLinksTo: (gid: string) => GoalLink[]; // Goal が束ねる課題
  approachesOf: (pid: string) => Approach[]; // 主な課題がこの課題のアプローチ
  approachLinksOf: (apid: string) => ApproachLink[];
}

export function buildModel(d: MapData): Model {
  const areaIx = new Map(d.areas.map((a, i) => [a.id, i]));
  const problems = new Map<string, PRef>();
  const order: PRef[] = [];
  for (const a of d.areas) {
    for (const p of d.problems.filter((x) => x.area === a.id)) {
      const r = { p, ci: areaIx.get(a.id)!, area: a };
      problems.set(p.id, r);
      order.push(r);
    }
  }
  const sessions = new Map(d.sessions.map((s) => [s.id, s]));
  const groupOf = (s: Source): SourceGroup => {
    if (s.session) return sessions.get(s.session)?.firsthand ? 'firsthand' : 'slides';
    const base = d.vocab.medium.find((e) => e.id === (s.medium ?? 'article'))?.base;
    if (base === 'note') return s.noteType === 'plan' ? 'plan' : s.noteType === 'record' ? 'record' : 'research';
    return base ? (base as SourceGroup) : 'other';
  };
  const sessionOrder = new Map(d.sessions.map((s, i) => [s.id, `${new Date(s.at).toISOString()}-${String(i).padStart(3, '0')}`]));
  const sources = [...d.sources].sort((a, b) => {
    const ga = GROUP_ORDER.indexOf(groupOf(a));
    const gb = GROUP_ORDER.indexOf(groupOf(b));
    if (ga !== gb) return ga - gb;
    const ka = a.session ? sessionOrder.get(a.session) ?? a.label : a.label;
    const kb = b.session ? sessionOrder.get(b.session) ?? b.label : b.label;
    return ka.localeCompare(kb, 'ja');
  });
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const bySrc = new Map<string, Insight[]>();
  for (const i of d.insights) (bySrc.get(i.source) ?? bySrc.set(i.source, []).get(i.source)!).push(i);
  const links = indexInsightLinks(d.insightLinks);
  const insightById = new Map(d.insights.map((i) => [i.id, i]));
  // アクションのつながりを、課題のつながりと同じ形（前 → 後）にそろえる。どちらか（alt）は same として扱う
  const aEdges: { up: string; down: string; kind: string }[] = d.actionLinks.map((l) => ({ up: l.from, down: l.to, kind: l.kind === 'alt' ? 'same' : 'pre' }));
  const dir = d.problemLinks.filter((e) => e.kind !== 'same' && problems.has(e.up) && problems.has(e.down));
  // 引く回数が多いものは、組み立てのときに索引にしておく（課題・アクション・知見が増えても、1 回の描画で全件をなめないように）
  const group = <T,>(xs: T[], keys: (x: T) => string[]) => {
    const g = new Map<string, T[]>();
    for (const x of xs) for (const k of keys(x)) (g.get(k) ?? g.set(k, []).get(k)!).push(x);
    return g;
  };
  const problemOf = (a: Action) => problemOfAction(d.approaches, a);
  const byProblem = group(d.actions, (a) => { const p = problemOf(a); return p ? [p] : []; });
  const byAlso = group(d.actions, (a) => a.also ?? []);
  const linksOfAction = group(d.actionLinks, (l) => [l.from, l.to]);
  const upsOf = group(dir, (e) => [e.down]);
  const downsOf = group(dir, (e) => [e.up]);
  const samesOf = group(d.problemLinks.filter((e) => e.kind === 'same' && problems.has(e.up) && problems.has(e.down)), (e) => [e.up, e.down]);
  const preUp = group(aEdges.filter((e) => e.kind === 'pre'), (e) => [e.down]);
  const preDown = group(aEdges.filter((e) => e.kind === 'pre'), (e) => [e.up]);
  const sourceOfSession = new Map(d.sources.filter((s) => s.session).map((s) => [s.session!, s]));
  const results = group(d.sources.filter((s) => s.action), (s) => [s.action!]);
  const linksOfSource = group(d.sourceLinks ?? [], (l) => [l.from, l.to]);
  const goalLinksOf = group(d.goalLinks, (l) => [l.problem]);
  const goalLinksTo = group(d.goalLinks, (l) => [l.goal]);
  const approachesOf = group(d.approaches, (x) => [x.problem]);
  const approachLinksOf = group(d.approachLinks, (l) => [l.from, l.to]);
  const tree = buildTree(d);
  const weights = weighProblems(d, tree);
  const none: ProblemWeight = { id: '', downstream: [], upstream: [], strategy: [], goals: [], sp: 0, unsized: 0 };
  const weight = (pid: string) => weights.get(pid) ?? none;
  const reviews = reviewProblems(d);
  const review = (pid: string) => reviews.get(pid) ?? { id: pid, goals: [], why: false, grounds: [], loose: [] };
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
    insightById,
    links,
    insightsOf: (id) => links.insights(id).map((x) => insightById.get(x)).filter((i): i is Insight => !!i),
    insightsAt: (src, pid) => (bySrc.get(src) ?? []).filter((i) => links.targets(i.id).includes(pid)),
    insightsFrom: (src) => bySrc.get(src) ?? [],
    actionById: new Map(d.actions.map((a) => [a.id, a])),
    problemOf,
    sourceOfSession: (sid) => sourceOfSession.get(sid),
    resultsOf: (aid) => results.get(aid) ?? [],
    sourceLinksOf: (sid) => linksOfSource.get(sid) ?? [],
    actionsOf: (pid) => byProblem.get(pid) ?? [],
    actionsAlso: (pid) => byAlso.get(pid) ?? [],
    ups: (pid) => upsOf.get(pid) ?? [],
    downs: (pid) => downsOf.get(pid) ?? [],
    sames: (pid) => samesOf.get(pid) ?? [],
    below: memo((pid) => new Set(weight(pid).downstream)),
    above: memo((pid) => new Set(weight(pid).upstream)),
    weight,
    review,
    actionLinksOf: (aid) => linksOfAction.get(aid) ?? [],
    actionAbove: memo((aid) => walk(aid, (id) => (preUp.get(id) ?? []).map((e) => e.up))),
    actionBelow: memo((aid) => walk(aid, (id) => (preDown.get(id) ?? []).map((e) => e.down))),
    tree,
    goalById: new Map(d.goals.map((g) => [g.id, g])),
    approachById: new Map(d.approaches.map((x) => [x.id, x])),
    goalLinksOf: (pid) => goalLinksOf.get(pid) ?? [],
    goalLinksTo: (gid) => goalLinksTo.get(gid) ?? [],
    approachesOf: (pid) => approachesOf.get(pid) ?? [],
    approachLinksOf: (apid) => approachLinksOf.get(apid) ?? [],
  };
}
