// The answers to the questions asked when planning a milestone (ADR-0070), read at once: goals over their budget, actions held back and by what,
// actions without SP, problems bound to no goal, actions of 3 SP (to split), the chains of prerequisites not done yet with their depth, and pre links another chain already makes.
// With a milestone, the actions put in it and the goals budgeted in it, whether it is a draft, and the actions left in milestones that start before it (carry-over, ADR-0071);
// without, every action not done or dropped. Options not chosen are left out (they take no capacity, ADR-0053)

import { buildTree, heldBy, ledgerOf, prerequisites, type HeldReason } from './levels';
import type { Action, KnowledgeBase } from './types';

export interface Shape {
  milestone?: string;
  draft?: true;
  carryOver: string[];
  overBudget: { goal: string; milestone: string; budget: number; sp: number }[];
  held: { id: string; reasons: HeldReason[] }[];
  unsized: string[];
  noGoal: string[];
  big: string[];
  chains: { id: string; depth: number; prereqs: string[]; unsized: number }[];
  redundant: { from: string; to: string; via: string }[];
}

export function shapeOf(m: KnowledgeBase, milestone?: string): Shape {
  const tree = buildTree(m);
  const held = heldBy(m, tree);
  const pre = prerequisites(m, tree);
  const byId = new Map(m.actions.map((a) => [a.id, a]));
  const live = (a: Action) => (a.status === 'idea' || a.status === 'doing') && tree.optionState(a.id) !== 'notChosen';
  const scope = m.actions.filter((a) => live(a) && (!milestone || a.milestone === milestone));
  const inScope = new Set(scope.map((a) => a.id));
  const overBudget = (milestone ? [milestone] : m.milestones.map((x) => x.id)).flatMap((ms) => ledgerOf(m, ms, tree).goals
    .filter((g) => g.budget !== undefined && g.sp > g.budget)
    .map((g) => ({ goal: g.id, milestone: ms, budget: g.budget!, sp: g.sp })));
  const chains = scope.map((a) => {
    const prereqs = pre.undone(a.id);
    return { id: a.id, depth: pre.depth(a.id), prereqs, unsized: prereqs.filter((p) => byId.get(p)?.sp === undefined).length };
  }).filter((c) => c.prereqs.length > 0).sort((x, y) => y.depth - x.depth || y.prereqs.length - x.prereqs.length);
  return {
    ...(milestone ? { milestone } : {}),
    ...(milestone && m.milestones.find((x) => x.id === milestone)?.draft ? { draft: true as const } : {}),
    carryOver: milestone ? ledgerOf(m, milestone, tree).carryOver.actions : [],
    overBudget,
    held: scope.filter((a) => a.status === 'idea').map((a) => ({ id: a.id, reasons: held(a) })).filter((x) => x.reasons.length > 0),
    unsized: scope.filter((a) => a.sp === undefined).map((a) => a.id),
    noGoal: m.problems.filter((p) => p.status !== 'resolved' && p.status !== 'archived' && !m.goalLinks.some((l) => l.problem === p.id)).map((p) => p.id),
    big: scope.filter((a) => a.sp === 3).map((a) => a.id),
    chains,
    redundant: pre.redundant().filter((r) => inScope.has(r.to)),
  };
}

// One line per finding, in sections, for a person in the terminal
export function shapeLines(m: KnowledgeBase, s: Shape): string[] {
  const name = (id: string) => [...m.goals, ...m.problems, ...m.actions].find((x) => x.id === id)?.name ?? '';
  const byId = (id: string) => m.actions.find((x) => x.id === id);
  const reason = (r: HeldReason) => (r.kind === 'noSp' ? 'no SP' : r.kind === 'question' ? `question ${r.id} open` : `${r.kind === 'approachPre' ? 'approach ' : ''}${r.id} ${r.status}`);
  const section = (title: string, lines: string[]) => [`## ${title} (${lines.length})`, ...(lines.length ? lines : ['-']), ''];
  return [
    ...(s.milestone ? [`# ${s.milestone}${s.draft ? ' (draft)' : ''}`, ''] : []),
    ...(s.milestone ? section('carry-over from earlier milestones', s.carryOver.map((id) => `${id}  ${byId(id)?.milestone ?? ''}  ${name(id)}`)) : []),
    ...section('over budget', s.overBudget.map((g) => `${g.goal}  ${g.milestone}  SP ${g.sp} / budget ${g.budget}  ${name(g.goal)}`)),
    ...section('held back', s.held.map((h) => `${h.id}  ${h.reasons.map(reason).join(', ')}  ${name(h.id)}`)),
    ...section('no SP', s.unsized.map((id) => `${id}  ${name(id)}`)),
    ...section('problems with no goal', s.noGoal.map((id) => `${id}  ${name(id)}`)),
    ...section('3 SP (split?)', s.big.map((id) => `${id}  ${name(id)}`)),
    ...section('chains of prerequisites not done', s.chains.map((c) => `${c.id}  depth ${c.depth}  needs ${c.prereqs.join(',')}${c.unsized ? `  (${c.unsized} without SP)` : ''}  ${name(c.id)}`)),
    ...section('pre links another chain already makes', s.redundant.map((r) => `${r.from} → ${r.to}  (also through ${r.via})`)),
  ];
}
