// The whole knowledge base in one shape for AI tools (ADR-0067): every item with its fields and every link, read once instead of showing items one by one or reading the screen.
// Items keep the field names of the model (as in show --json). The main parent, also, option and chosen stay fields of the item; links lists each link written on one side once,
// in the direction of link --from --to (earlier → later, goal → problem, input → question, question → the action or approach waiting for it, insight → what it supports, referring → referred source).
// A question also gathers its parent, its options, its inputs and the actions and approaches waiting for it, which are written in four places. Milestones come with their ledgers (as in milestone ls --json). Texts of the body leave unless asked (text), since they are not read to grasp the map.
// Sources, sessions and insights come only when asked (insights): in a data folder of 160 items they are 750 insights and four fifths of the output

import { buildTree, parentOfQuestion, levelOf, localDate, milestoneLedgers } from './levels';
import type { KnowledgeBase } from './types';

export interface DumpLink { type: 'goal' | 'problem' | 'approach' | 'action' | 'question' | 'wait' | 'source' | 'insight'; from: string; to: string; kind?: string; reason?: string; main?: boolean; by?: string }

// Fields that hold texts of the body, left out unless text is asked for
const TEXTS = {
  goals: ['state'],
  problems: ['now', 'concern', 'own', 'why'],
  approaches: ['why'],
  actions: ['why', 'verify', 'until', 'doc'],
  questions: ['criteria', 'answer'],
  sessions: ['sum', 'take', 'points', 'slides'],
  sources: ['sum', 'points', 'links', 'body'],
} as const;

const drop = <T extends object>(x: T, keys: readonly string[]) => Object.fromEntries(Object.entries(x).filter(([k, v]) => !keys.includes(k) && v !== undefined));

export function dump(kb: KnowledgeBase, opts: { text?: boolean; insights?: boolean; today?: string } = {}) {
  const t = buildTree(kb);
  const strip = (kind: keyof typeof TEXTS) => <T extends object>(x: T) => drop(x, opts.text ? [] : TEXTS[kind]);
  const reason = (r?: string) => (r ? { reason: r } : {});
  const links: DumpLink[] = [
    ...kb.goalLinks.map((l) => ({ type: 'goal' as const, from: l.goal, to: l.problem, ...reason(l.reason), main: l.main })),
    ...kb.problemLinks.map((l) => ({ type: 'problem' as const, from: l.up, to: l.down, kind: l.kind, ...reason(l.reason) })),
    ...kb.approachLinks.map((l) => ({ type: 'approach' as const, from: l.from, to: l.to, kind: l.kind, ...reason(l.reason) })),
    ...kb.actionLinks.map((l) => ({ type: 'action' as const, from: l.from, to: l.to, kind: l.kind, ...reason(l.reason) })),
    ...kb.questionLinks.map((l) => ({ type: 'question' as const, from: l.from, to: l.to, kind: l.kind, ...reason(l.reason) })),
    ...kb.questionWaits.map((l) => ({ type: 'wait' as const, from: l.from, to: l.to, kind: l.kind, ...reason(l.reason) })),
    ...(opts.insights ? [
      ...kb.sourceLinks.map((l) => ({ type: 'source' as const, from: l.from, to: l.to, kind: l.kind, ...reason(l.reason) })),
      ...kb.insightLinks.map((l) => ({ type: 'insight' as const, from: l.insight, to: l.to, ...reason(l.reason), ...(l.by ? { by: l.by } : {}) })),
    ] : []),
  ];
  const questions = kb.questions.map((q) => {
    const parent = parentOfQuestion(q);
    // The parent is given once, as parent, not also as the goal, problem or approach field it was read from
    const { goal: _g, problem: _p, approach: _a, ...rest } = q;
    return {
      ...strip('questions')(rest),
      ...(parent ? { parent: { type: levelOf(parent), id: parent } } : {}),
      options: t.optionsOf(q.id).map((id) => ({ id, state: t.optionState(id) ?? 'dropped' })),
      inputs: kb.questionLinks.filter((l) => l.to === q.id).map((l) => ({ id: l.from, ...reason(l.reason) })),
      waiting: kb.questionWaits.filter((l) => l.from === q.id).map((l) => ({ id: l.to, ...reason(l.reason) })),
    };
  });
  return {
    title: kb.title,
    contexts: kb.contexts,
    areas: kb.areas,
    // Each milestone with its ledger, the same as milestone ls --json
    milestones: milestoneLedgers(kb, opts.today ?? localDate(), t),
    items: {
      goals: kb.goals.map(strip('goals')),
      problems: kb.problems.map(strip('problems')),
      approaches: kb.approaches.map((x) => ({ ...strip('approaches')(x), status: t.approachStatus(x.id) })),
      actions: kb.actions.map(strip('actions')),
      questions,
      ...(opts.insights ? {
        sessions: kb.sessions.map(({ photos: _p, ...s }) => strip('sessions')(s)),
        sources: kb.sources.map(({ pictures: _p, ...s }) => strip('sources')(s)),
        insights: kb.insights,
      } : {}),
    },
    links,
  };
}

// The tree as one line per item, for a person reading the terminal: goal → problem → approach → action, questions under their parent, items with no parent at the end
export function dumpLines(kb: KnowledgeBase): string[] {
  const t = buildTree(kb);
  const byId = new Map<string, { name: string }>([...kb.goals, ...kb.problems, ...kb.approaches, ...kb.actions, ...kb.questions].map((x) => [x.id, x]));
  const list = (k: string, xs: string[]) => (xs.length ? ` ${k}=${xs.join(',')}` : '');
  const tags = (xs: (string | number | undefined | false)[]) => `[${xs.filter((x) => x !== undefined && x !== false && x !== '').join(',')}]`;
  const line = (id: string): string => {
    const g = kb.goals.find((x) => x.id === id);
    if (g) return `${id} ${tags([g.kind, g.status, g.origin])} ${g.name}`;
    const p = kb.problems.find((x) => x.id === id);
    if (p) return `${id} ${tags([p.area, p.status, p.origin, p.cost !== undefined && `cost ${Array.isArray(p.cost) ? p.cost.join('-') : p.cost}h/w`])} ${p.name}${list('before', kb.problemLinks.filter((l) => l.down === id).map((l) => `${l.up}(${l.kind})`))}${list('also-goals', kb.goalLinks.filter((l) => l.problem === id && !l.main).map((l) => l.goal))}`;
    const ap = kb.approaches.find((x) => x.id === id);
    if (ap) return `${id} ${tags([t.approachStatus(id), ap.origin, ap.option && `opt ${ap.option}`])} ${ap.name}${list('needs', [...kb.approachLinks, ...kb.questionWaits].filter((l) => l.to === id).map((l) => l.from))}${list('also', ap.also ?? [])}`;
    const a = kb.actions.find((x) => x.id === id);
    if (a) return `${id} ${tags([a.kind, a.status, a.origin, a.sp !== undefined && `sp ${a.sp}`, a.milestone, a.option && `opt ${a.option}`])} ${a.name}${list('needs', [...kb.actionLinks, ...kb.questionWaits].filter((l) => l.to === id).map((l) => l.from))}${list('also', a.also ?? [])}${list('tickets', a.tickets ?? [])}`;
    const q = kb.questions.find((x) => x.id === id)!;
    return `${id} ${tags([q.status, q.origin])} ${q.name}${list('options', t.optionsOf(id).map((o) => (q.chosen?.includes(o) ? `${o}(chosen)` : o)))}${list('inputs', kb.questionLinks.filter((l) => l.to === id).map((l) => l.from))}${list('waiting', kb.questionWaits.filter((l) => l.from === id).map((l) => l.to))}`;
  };
  const out: string[] = [];
  const seen = new Set<string>();
  const walk = (id: string, depth: number) => {
    if (seen.has(id) || !byId.has(id)) return;
    seen.add(id);
    out.push(`${'  '.repeat(depth)}${line(id)}`);
    for (const q of t.questionsOf(id)) walk(q.id, depth + 1);
    for (const c of t.childrenOf(id)) walk(c, depth + 1);
  };
  for (const g of kb.goals) walk(g.id, 0);
  for (const x of [...kb.problems, ...kb.approaches, ...kb.actions, ...kb.questions]) walk(x.id, 0);
  return out;
}
