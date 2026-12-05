// The answers to the questions asked when planning a milestone (ADR-0070), read at once: goals over their budget, actions held back and by what,
// actions without SP, problems bound to no goal, actions of 3 SP (to split), the chains of prerequisites not done yet with their depth, and pre links another chain already makes.
// With a milestone, the actions put in it and the goals budgeted in it, whether it is a draft, and the actions left in milestones that start before it (carry-over, ADR-0071);
// without, every action not done or dropped. Options not chosen are left out (they take no capacity, ADR-0053).
// Team members' actions (hand: team, ADR-0071) are listed apart: the user cannot split, size or start them, so they stay out of the user's sections. What is read across
// the two hands is listed on its own: the team's actions that wait for the user's (handoffs), the user's that wait for the team's (waitsOnTeam), and budgets left over the user's SP (often because the work went to the team).
// Open questions with no input under goals with SP in the milestone are listed too: SP is planned on a goal whose way is still undecided and nothing is set to decide it

import { buildTree, heldBy, isTeam, ledgerOf, localDate, parentOfQuestion, prerequisites, type HeldReason } from './levels';
import type { Action, KnowledgeBase } from './types';

export interface Shape {
  milestone?: string;
  draft?: true;
  carryOver: string[];
  ending: string[]; // Carry-over expected done before the milestone starts (due), listed apart until the day passes (ADR-0073)
  overBudget: { goal: string; milestone: string; budget: number; sp: number }[];
  held: { id: string; reasons: HeldReason[] }[];
  unsized: string[];
  noGoal: string[];
  big: string[];
  chains: { id: string; depth: number; prereqs: string[]; unsized: number }[];
  redundant: { from: string; to: string; via: string }[];
  team: string[];
  handoffs: { id: string; self: string[] }[]; // Team actions waiting for the user's not done
  waitsOnTeam: { id: string; team: string[] }[]; // The user's actions waiting for team actions not done: if the team's room runs short, these stop too
  budgetOverSp: { goal: string; milestone: string; budget: number; sp: number; teamSp: number }[];
  openQuestions: { id: string; goal: string; milestones: string[] }[];
}

export function shapeOf(m: KnowledgeBase, milestone?: string, today = localDate()): Shape {
  const tree = buildTree(m);
  const held = heldBy(m, tree);
  const pre = prerequisites(m, tree);
  const byId = new Map(m.actions.map((a) => [a.id, a]));
  const live = (a: Action) => (a.status === 'idea' || a.status === 'doing') && tree.optionState(a.id) !== 'notChosen';
  const all = m.actions.filter((a) => live(a) && (!milestone || a.milestone === milestone));
  const scope = all.filter((a) => !isTeam(a));
  const team = all.filter(isTeam);
  const inScope = new Set(scope.map((a) => a.id));
  const milestones = milestone ? [milestone] : m.milestones.map((x) => x.id);
  const ledgers = milestones.map((ms) => ledgerOf(m, ms, tree, today));
  const overBudget = ledgers.flatMap((l) => l.goals
    .filter((g) => g.budget !== undefined && g.sp > g.budget)
    .map((g) => ({ goal: g.id, milestone: l.id, budget: g.budget!, sp: g.sp })));
  const budgetOverSp = ledgers.flatMap((l) => l.goals
    .filter((g) => g.budgetLeft)
    .map((g) => ({ goal: g.id, milestone: l.id, budget: g.budget!, sp: g.sp, teamSp: g.teamSp })));
  // The goals a question is under: its goal, or the goals its problem (or its approach's problem) is bound to
  const goalsOfQuestion = (q: { goal?: string; problem?: string; approach?: string }) => {
    if (q.goal) return [q.goal];
    const p = q.problem ?? m.approaches.find((x) => x.id === q.approach)?.problem;
    return [...new Set(m.goalLinks.filter((l) => l.problem === p).map((l) => l.goal))];
  };
  const planned = new Map(m.goals.map((g) => [g.id, milestones.filter((ms) => tree.spOf(g.id, ms) > 0)]));
  const openQuestions = m.questions
    .filter((q) => q.status === 'open' && parentOfQuestion(q) && !tree.optionsOf(q.id).length && !m.questionLinks.some((l) => l.to === q.id))
    .flatMap((q) => goalsOfQuestion(q).filter((g) => planned.get(g)?.length).map((g) => ({ id: q.id, goal: g, milestones: planned.get(g)! })));
  const chains = scope.map((a) => {
    const prereqs = pre.undone(a.id);
    return { id: a.id, depth: pre.depth(a.id), prereqs, unsized: prereqs.filter((p) => byId.get(p)?.sp === undefined).length };
  }).filter((c) => c.prereqs.length > 0).sort((x, y) => y.depth - x.depth || y.prereqs.length - x.prereqs.length);
  return {
    ...(milestone ? { milestone } : {}),
    ...(milestone && m.milestones.find((x) => x.id === milestone)?.draft ? { draft: true as const } : {}),
    carryOver: milestone ? ledgers[0].carryOver.actions : [],
    ending: milestone ? ledgers[0].ending.actions : [],
    overBudget,
    held: scope.filter((a) => a.status === 'idea').map((a) => ({ id: a.id, reasons: held(a) })).filter((x) => x.reasons.length > 0),
    unsized: scope.filter((a) => a.sp === undefined).map((a) => a.id),
    noGoal: m.problems.filter((p) => p.status !== 'resolved' && p.status !== 'archived' && !m.goalLinks.some((l) => l.problem === p.id)).map((p) => p.id),
    big: scope.filter((a) => a.sp === 3).map((a) => a.id),
    chains,
    redundant: pre.redundant().filter((r) => inScope.has(r.to)),
    team: team.map((a) => a.id),
    handoffs: team.map((a) => ({ id: a.id, self: pre.undone(a.id).filter((x) => byId.get(x) && !isTeam(byId.get(x)!)) })).filter((h) => h.self.length > 0),
    waitsOnTeam: scope.map((a) => ({ id: a.id, team: pre.undone(a.id).filter((x) => byId.get(x) && isTeam(byId.get(x)!)) })).filter((h) => h.team.length > 0),
    budgetOverSp,
    openQuestions,
  };
}

// One line per finding, in sections, for a person in the terminal
export function shapeLines(m: KnowledgeBase, s: Shape): string[] {
  const name = (id: string) => [...m.goals, ...m.problems, ...m.actions].find((x) => x.id === id)?.name ?? '';
  const byId = (id: string) => m.actions.find((x) => x.id === id);
  const qname = (id: string) => m.questions.find((x) => x.id === id)?.name ?? '';
  const reason = (r: HeldReason) => (r.kind === 'noSp' ? 'no SP' : r.kind === 'question' ? `question ${r.id} open` : `${r.kind === 'approachPre' ? 'approach ' : ''}${r.id} ${r.status}`);
  const section = (title: string, lines: string[]) => [`## ${title} (${lines.length})`, ...(lines.length ? lines : ['-']), ''];
  return [
    ...(s.milestone ? [`# ${s.milestone}${s.draft ? ' (draft)' : ''}`, ''] : []),
    ...(s.milestone ? section('carry-over from earlier milestones', s.carryOver.map((id) => `${id}  ${byId(id)?.milestone ?? ''}  ${name(id)}`)) : []),
    ...(s.milestone ? section('expected done before it starts', s.ending.map((id) => `${id}  ${byId(id)?.milestone ?? ''}  due ${byId(id)?.due ?? ''}  ${name(id)}`)) : []),
    ...section('over budget', s.overBudget.map((g) => `${g.goal}  ${g.milestone}  SP ${g.sp} / budget ${g.budget}  ${name(g.goal)}`)),
    ...section('held back', s.held.map((h) => `${h.id}  ${h.reasons.map(reason).join(', ')}  ${name(h.id)}`)),
    ...section('no SP', s.unsized.map((id) => `${id}  ${name(id)}`)),
    ...section('problems with no goal', s.noGoal.map((id) => `${id}  ${name(id)}`)),
    ...section('3 SP (split?)', s.big.map((id) => `${id}  ${name(id)}`)),
    ...section('chains of prerequisites not done', s.chains.map((c) => `${c.id}  depth ${c.depth}  needs ${c.prereqs.join(',')}${c.unsized ? `  (${c.unsized} without SP)` : ''}  ${name(c.id)}`)),
    ...section('pre links another chain already makes', s.redundant.map((r) => `${r.from} → ${r.to}  (also through ${r.via})`)),
    ...section('budget over your SP', s.budgetOverSp.map((g) => `${g.goal}  ${g.milestone}  budget ${g.budget} / your SP ${g.sp}${g.teamSp ? `  (team SP ${g.teamSp})` : ''}  ${name(g.goal)}`)),
    ...section('open questions with no input under planned goals', s.openQuestions.map((q) => `${q.id}  ${q.goal}  SP in ${q.milestones.join(',')}  ${qname(q.id)}`)),
    ...section('team members\' actions (not in your sections above)', s.team.map((id) => `${id}  ${byId(id)?.sp !== undefined ? `SP ${byId(id)!.sp}` : 'no SP'}  ${name(id)}`)),
    ...section('handoffs: team actions waiting for yours', s.handoffs.map((h) => `${h.id}  after your ${h.self.join(',')}  ${name(h.id)}`)),
    ...section('yours waiting for team actions', s.waitsOnTeam.map((h) => `${h.id}  after the team's ${h.team.join(',')}  ${name(h.id)}`)),
  ];
}
