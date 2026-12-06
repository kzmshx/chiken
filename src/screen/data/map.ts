// Reshapes the problem map data (the shape in src/domain/model.ts) into a form the screen can look up easily.

import type { Action, ActionLink, Approach, ApproachLink, Goal, GoalLink, Insight, Source, Problem, Area, ProblemLink, Question, QuestionLink, QuestionWait, ServeLink, Session, SourceLink } from '../../domain/types';
import { COLOR, goalColorIndex, type SourceGroup } from '../../domain/fixed-values';
import type { LaidOutKnowledgeBase } from '../payload';
import { buildTree, problemOfAction, type Tree } from '../../domain/levels';
import { indexInsightLinks, type InsightLinks } from '../../domain/insight-links';
import { weighProblems, type ProblemWeight } from '../../domain/priority-inputs';
import { reviewProblems, type ProblemReview } from '../../domain/review-inputs';

// Groups for ordering sources. Event sessions split into heard or read and slides only, notes by type, others by medium (ADR-0005)
// An added medium falls into the group of the core value it inherits. A medium not in the value list is "other" (ADR-0016). Display names are sourceGroup in the catalog
export type { SourceGroup };
export const GROUP_ORDER: SourceGroup[] = ['firsthand', 'slides', 'talk', 'interview', 'meeting', 'research', 'plan', 'record', 'article', 'video', 'podcast', 'book', 'paper', 'doc', 'other'];


export interface PRef {
  p: Problem;
  ci: number; // The palette index of the problem: its color, else that of its area (ADR-0055)
  ai: number; // Area index (the color of the area)
  area: Area;
}


export interface Model {
  d: LaidOutKnowledgeBase;
  problems: Map<string, PRef>;
  order: PRef[];
  sessions: Map<string, Session>;
  sources: Source[];
  sourceById: Map<string, Source>;
  groupOf: (s: Source) => SourceGroup;
  groups: SourceGroup[];
  insightById: Map<string, Insight>;
  links: InsightLinks; // Insight links (ADR-0034). Looked up from both the insight side and the target side
  insightsOf: (id: string) => Insight[]; // Insights supporting that goal, problem, approach or action
  insightsAt: (src: string, pid: string) => Insight[];
  insightsFrom: (src: string) => Insight[];
  actionById: Map<string, Action>;
  problemOf: (a: Action) => string | undefined; // The problem an action faces (including through an approach. ADR-0029)
  ciOf: (id: string) => number | undefined; // The palette index an ID is drawn in: goals and problems their own, approaches and actions that of their problem, an action under a goal only that of the goal (ADR-0055, ADR-0092)
  sourceOfSession: (sid: string) => Source | undefined;
  resultsOf: (aid: string) => Source[]; // Notes recording the results of an action (ADR-0015)
  sourceLinksOf: (sid: string) => SourceLink[]; // Source links (both directions. ADR-0018)
  actionsOf: (pid: string) => Action[]; // Actions whose main problem is this problem
  actionsAlso: (pid: string) => Action[]; // Actions that also move this problem forward
  ups: (pid: string) => ProblemLink[];
  downs: (pid: string) => ProblemLink[];
  sames: (pid: string) => ProblemLink[];
  // Later and earlier problems (including indirect ones). Followed the same way as the priority inputs (weight)
  below: (pid: string) => Set<string>;
  above: (pid: string) => Set<string>;
  weight: (pid: string) => ProblemWeight; // Priority inputs (ADR-0035)
  review: (pid: string) => ProblemReview; // Review inputs (ADR-0038)
  actionLinksOf: (aid: string) => ActionLink[];
  // Actions reached by following those needed first (including indirect ones). Used to highlight the path of the selected action in the link diagram
  actionAbove: (aid: string) => Set<string>;
  actionBelow: (aid: string) => Set<string>;
  // Levels (ADR-0029). The tree of main parents, and lookups of goals and approaches
  tree: Tree;
  goalById: Map<string, Goal>;
  approachById: Map<string, Approach>;
  goalLinksOf: (pid: string) => GoalLink[]; // Goals bundling the problem (the first is main)
  goalLinksTo: (gid: string) => GoalLink[]; // Problems the goal bundles
  approachesOf: (pid: string) => Approach[]; // Approaches whose main problem is this problem
  approachLinksOf: (apid: string) => ApproachLink[];
  // Questions (ADR-0053). What a question waits for, and the questions an action or a question is waited for by
  questionById: Map<string, Question>;
  needsOf: (qid: string) => QuestionLink[];
  waitedBy: (id: string) => QuestionLink[];
  // The questions an action or an approach waits for, and the actions and approaches waiting for a question (ADR-0081)
  waitsFor: (id: string) => QuestionWait[];
  waitersOf: (qid: string) => QuestionWait[];
  servesOf: (id: string) => ServeLink[]; // The end conditions an action or approach moves (ADR-0085)
  movedBy: (ref: string) => ServeLink[]; // What moves an end condition (<goal or approach>#<n>)
  sprungFrom: (id: string) => { id: string; how: string; date: string }[]; // The items whose lineage points at this one (ADR-0084)
  groupNames: string[]; // The names put in groups anywhere in the data (ADR-0011), offered when picking groups in edit mode
}

export function buildModel(d: LaidOutKnowledgeBase): Model {
  const areaIx = new Map(d.areas.map((a, i) => [a.id, i]));
  const problems = new Map<string, PRef>();
  const order: PRef[] = [];
  for (const a of d.areas) {
    for (const p of d.problems.filter((x) => x.area === a.id)) {
      const ai = areaIx.get(a.id)!;
      const r = { p, ci: p.color ? COLOR.indexOf(p.color) : ai, ai, area: a };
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
  // Shape action links like problem links (earlier -> later)
  const aEdges: { up: string; down: string; kind: string }[] = d.actionLinks.map((l) => ({ up: l.from, down: l.to, kind: 'pre' }));
  const dir = d.problemLinks.filter((e) => e.kind !== 'same' && problems.has(e.up) && problems.has(e.down));
  // Frequent lookups are indexed at build time (so one draw does not scan everything as problems, actions and insights grow)
  const group = <T,>(xs: T[], keys: (x: T) => string[]) => {
    const g = new Map<string, T[]>();
    for (const x of xs) for (const k of keys(x)) (g.get(k) ?? g.set(k, []).get(k)!).push(x);
    return g;
  };
  const problemOf = (a: Action) => problemOfAction(d.approaches, a);
  const goalOfId = new Map(d.goals.map((g) => [g.id, g]));
  const approachOfId = new Map(d.approaches.map((x) => [x.id, x]));
  const actionOfId = new Map(d.actions.map((a) => [a.id, a]));
  const ciOf = (id: string): number | undefined => {
    const g = goalOfId.get(id);
    if (g) return goalColorIndex(g);
    const x = approachOfId.get(id);
    const a = actionOfId.get(id);
    const p = x ? x.problem : a ? problemOf(a) : id;
    const ci = p ? problems.get(p)?.ci : undefined;
    if (ci !== undefined) return ci;
    const ag = a?.goal ? goalOfId.get(a.goal) : undefined;
    return ag ? goalColorIndex(ag) : undefined;
  };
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
  const needsOf = group(d.questionLinks ?? [], (l) => [l.to]);
  const waitedBy = group(d.questionLinks ?? [], (l) => [l.from]);
  const waitsFor = group(d.questionWaits ?? [], (l) => [l.to]);
  const waitersOf = group(d.questionWaits ?? [], (l) => [l.from]);
  const servesOf = group(d.serveLinks ?? [], (l) => [l.from]);
  const movedBy = group(d.serveLinks ?? [], (l) => [l.to]);
  const sprung = group([...d.problems, ...d.approaches, ...d.actions].flatMap((x) => (x.lineage ?? []).map((l) => ({ id: x.id, how: l.how, date: l.date, from: l.id }))), (x) => [x.from]);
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
    ciOf,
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
    questionById: new Map((d.questions ?? []).map((q) => [q.id, q])),
    groupNames: [...new Set([...d.goals, ...d.problems, ...d.approaches, ...d.actions, ...(d.questions ?? []), ...d.sources, ...d.insights].flatMap((x) => x.groups ?? []))].sort(),
    needsOf: (qid) => needsOf.get(qid) ?? [],
    waitedBy: (id) => waitedBy.get(id) ?? [],
    waitsFor: (id) => waitsFor.get(id) ?? [],
    waitersOf: (qid) => waitersOf.get(qid) ?? [],
    servesOf: (id) => servesOf.get(id) ?? [],
    movedBy: (ref) => movedBy.get(ref) ?? [],
    sprungFrom: (id) => sprung.get(id) ?? [],
  };
}
