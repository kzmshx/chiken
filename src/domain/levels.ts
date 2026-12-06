// The tree of levels (ADR-0029). Reads goal → problem → approach → action as one tree followed through main parents.
// The way to read the tree lives only here, so that the rules (src/domain/rules.ts), the report (src/export/report.ts) and the screen (src/) give the same answer.
// SP adds up along the tree of main parents. "Also" (also, and the goals of a problem from the second on) does not add.
// Questions (ADR-0053) hang on the tree but are not part of it: the options a settled question did not choose add no SP and are not offered to start.
// This goes into the screen bundle, so it does not import zod

import type { Action, ActionLink, Approach, ApproachLink, Goal, GoalLink, Milestone, Problem, Question, QuestionLink, QuestionWait, Source } from './types';
import { SP_HOURS, type ActionStatus, type Risk } from './fixed-values';

export type Level = 'goal' | 'problem' | 'approach' | 'action';
// A question is not a level of the tree, but its ID has a shape of its own too
export const isQuestionId = (id: string) => /^Q[0-9]{2,}$/.test(id);
// The level from the shape of an ID. Not decided by the first letter (the AP of an approach and the A of an action overlap)
export function levelOf(id: string): Level | undefined {
  if (/^G[0-9]{2,}$/.test(id)) return 'goal';
  if (/^P[0-9]{2,}$/.test(id)) return 'problem';
  if (/^AP[0-9]{2,}$/.test(id)) return 'approach';
  if (/^A[0-9]{3,}$/.test(id)) return 'action';
  return undefined;
}

// The main parent of an action: whichever of problem, approach and goal is written (the check stops two or more; here approach, problem, goal are looked at in that order)
export const parentOfAction = (a: Pick<Action, 'problem' | 'approach' | 'goal'>): string | undefined => a.approach ?? a.problem ?? a.goal;
// The problem an action works on, held directly or through its approach. An action right under a keep goal has none
export const problemOfAction = (approaches: Pick<Approach, 'id' | 'problem'>[], a: Pick<Action, 'problem' | 'approach'>): string | undefined =>
  a.problem ?? (a.approach ? approaches.find((x) => x.id === a.approach)?.problem : undefined);
// The problems that actions move: the main problem of each (also through its approach) and the problems it or its approach also moves.
// The milestone filter of the map keeps these problems, and the export lays out each milestone with them (ADR-0068)
export function problemsMovedBy(approaches: Pick<Approach, 'id' | 'problem' | 'also'>[], actions: Pick<Action, 'problem' | 'approach' | 'also'>[]): Set<string> {
  const ap = new Map(approaches.map((x) => [x.id, x]));
  return new Set(actions.flatMap((a) => [problemOfAction(approaches, a), ...(a.also ?? []), ...((a.approach && ap.get(a.approach)?.also) || [])].filter((x): x is string => !!x)));
}
// The questions an action waits for (ADR-0081): those in its own needs, then those in needs of its approach, as every action under a waiting approach waits too
export const waitsOfAction = (waits: QuestionWait[] | undefined, a: Pick<Action, 'id' | 'approach'>): QuestionWait[] =>
  [...(waits ?? []).filter((l) => l.to === a.id), ...(a.approach ? (waits ?? []).filter((l) => l.to === a.approach) : [])];
// The parent of a question: whichever of approach, problem and goal is written (the check stops two or more)
export const parentOfQuestion = (q: Pick<Question, 'goal' | 'problem' | 'approach'>): string | undefined => q.approach ?? q.problem ?? q.goal;

// Where an option stands (ADR-0053). open: its question is not decided yet. chosen: the settled question chose it. notChosen: the settled question chose others.
// An action under an approach that was not chosen is not chosen either. An option of a dropped question, and anything that is no option, has none
export type OptionState = 'open' | 'chosen' | 'notChosen';

// The status of an approach comes from the actions under it. None under it → idea. All dropped → dropped. Any doing → doing. Some done and none left as idea → done
export function derivedStatus(children: Pick<Action, 'status'>[]): ActionStatus {
  if (!children.length) return 'idea';
  if (children.every((a) => a.status === 'dropped')) return 'dropped';
  if (children.some((a) => a.status === 'doing')) return 'doing';
  if (children.every((a) => a.status === 'done' || a.status === 'dropped')) return 'done';
  return 'idea';
}

// The date in local time (YYYY-MM-DD). toISOString is UTC, so in Japan it gives the previous day from 0:00 to 9:00
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// The milestone to work in (ADR-0029): the one that contains today (now). Without one, the earliest that has not started yet (next),
// so that the quarter can be planned before it starts. when tells the two apart, so a milestone that has not started is never shown as the current one.
// With planned (ADR-0052), a milestone with nothing in it is passed over: the current one only if something is planned in it, else the earliest
// upcoming one that has something. When nothing is planned anywhere, the same as without it
export type MilestoneOn = { milestone: Milestone; when: 'now' | 'next' };
export function milestoneOn(ms: Milestone[], today: string, planned?: (id: string) => boolean): MilestoneOn | undefined {
  const now = ms.find((m) => m.start <= today && today <= m.end);
  const upcoming = [...ms].filter((m) => m.start > today).sort((a, b) => a.start.localeCompare(b.start));
  if (planned && !(now && planned(now.id))) {
    const next = upcoming.find((m) => planned(m.id));
    if (next) return { milestone: next, when: 'next' };
  }
  if (now) return { milestone: now, when: 'now' };
  return upcoming[0] && { milestone: upcoming[0], when: 'next' };
}

// The milestone being planned, where the plan scene opens: a draft not ended yet (ADR-0071); else, in the last month of the current milestone, the next one,
// since the next quarter is laid out before the current one ends; else the milestone of milestoneOn
const PLANNING_DAYS = 31;
export function planningOn(ms: Milestone[], today: string, planned?: (id: string) => boolean): Milestone | undefined {
  const sorted = [...ms].sort((a, b) => a.start.localeCompare(b.start));
  const draft = sorted.find((m) => m.draft && m.end >= today);
  if (draft) return draft;
  const on = milestoneOn(sorted, today, planned);
  if (on?.when === 'now') {
    const next = sorted.find((m) => m.start > on.milestone.end);
    const left = (Date.parse(on.milestone.end) - Date.parse(today)) / 86_400_000;
    if (next && left < PLANNING_DAYS) return next;
  }
  return on?.milestone;
}

// Whether something is planned in a milestone: an action put in it, or a goal with a budget in it
export const plannedIn = (m: Pick<TreeInput, 'actions' | 'goals'>) => {
  const ids = new Set([...m.actions.map((a) => a.milestone), ...m.goals.flatMap((g) => Object.entries(g.budget ?? {}).filter(([, sp]) => sp > 0).map(([id]) => id))]);
  return (id: string) => ids.has(id);
};

// What to fill in when adding a milestone (story S12). Milestones are added a quarter at a time: when the last one is a quarter with an ID
// like 2027Q1 and the dates of that quarter, the next quarter. Without milestones, the quarter that contains today. Otherwise only the day after the last one ends
const QUARTER = /^(\d{4})Q([1-4])$/;
const quarter = (y: number, q: number) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return { id: `${y}Q${q}`, start: `${y}-${p(q * 3 - 2)}-01`, end: `${y}-${p(q * 3)}-${q === 1 || q === 4 ? '31' : '30'}` };
};
export function suggestMilestone(ms: Milestone[], today: string): { id: string; start: string; end: string } {
  if (!ms.length) return quarter(Number(today.slice(0, 4)), Math.ceil(Number(today.slice(5, 7)) / 3));
  const last = [...ms].sort((a, b) => a.end.localeCompare(b.end)).at(-1)!;
  const m = QUARTER.exec(last.id);
  if (m) {
    const y = Number(m[1]), q = Number(m[2]);
    const cur = quarter(y, q);
    if (cur.start === last.start && cur.end === last.end) return q === 4 ? quarter(y + 1, 1) : quarter(y, q + 1);
  }
  const d = new Date(`${last.end}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return { id: '', start: d.toISOString().slice(0, 10), end: '' };
}

// The ledger of a milestone (ADR-0029, ADR-0071, ADR-0073, ADR-0076): the user's actions against the capacity. chiken counts the user's hands only (ADR-0076).
// What remains is the capacity less the SP kept back for interrupts, for each goal the larger of its budget and the user's SP in it (a budget is a placeholder
// until actions are sized), and the user's SP under no goal.
// Each goal also shows what it returns: the sum of the hours a week its open problems lose to the team (cost) and, apart, to people outside it (outsideCost),
// the problems without cost (never read as 0), whether the sum adds two or more (the problems may count the same hours twice), the highest risk of its problems,
// the weeks its SP takes to pay back, and what its returns wait on (open questions under it).
// Carry-over is the actions in milestones that start before this one and are neither done nor dropped, whether or not those have ended; those the user expects
// done (due) before this one starts are listed apart as ending, until the day has passed (today)
export interface Range { min: number; max: number }
export interface LedgerGoal {
  id: string;
  budget?: number;
  sp: number; // The SP in the milestone
  doneSp: number;
  budgetLeft?: number; // Budget over the SP
  overBudget?: number; // The SP over the budget
  returns?: Range; // Hours a week the team loses to its open problems
  outsideReturns?: Range; // Hours a week people outside the team lose, never added to returns
  noCost: string[]; // Open problems with no cost, risk or outsideCost: a problem written as a risk or as others' time has left cost out on purpose (ADR-0073)
  overlap: boolean;
  risk?: Risk;
  payback?: Range; // Weeks for the hours of its SP over the returns
  waitsOn: string[]; // The open questions its actions in the milestone wait for, are options of or are an input to (ADR-0081, ADR-0088)
}
export interface Ledger {
  id: string;
  draft?: true; // Laid out but not taken yet
  capacity?: number;
  reserve?: number; // Kept back for interrupts not known yet
  reserveNote?: string;
  budgets: number; // Sum of the budgets of goals
  used: number; // What counts against the capacity: for each goal the larger of budget and the user's SP, and the user's SP under no goal
  remaining?: number; // Capacity minus reserve and used. Absent without a capacity
  sp: number; // Sum of SP of the actions the user does in it
  doneSp: number; // Of those, the done ones
  actions: string[];
  goals: LedgerGoal[];
  outside: { sp: number; actions: string[] }; // The user's actions not under any goal
  carryOver: { sp: number; actions: string[] }; // Actions left in earlier milestones that may come here
  ending: { sp: number; actions: string[] }; // Left in earlier milestones, expected done before this one starts
}
// A cost as a range (ADR-0071)
export const costRange = (c: number | [number, number]): Range => (Array.isArray(c) ? { min: c[0], max: c[1] } : { min: c, max: c });
// The hours of a cost, or nothing when it is not set or set to none (ADR-0090)
export const hoursOfCost = (c: number | [number, number] | 'none' | undefined): Range | undefined => (c === undefined || c === 'none' ? undefined : costRange(c));
const round1 = (n: number) => Math.round(n * 10) / 10;
const RISK_ORDER: Risk[] = ['high', 'medium', 'low'];
const sumRange = (rs: Range[]): Range | undefined => (rs.length ? { min: rs.reduce((n, r) => n + r.min, 0), max: rs.reduce((n, r) => n + r.max, 0) } : undefined);
export function ledgerOf(m: TreeInput & { milestones: Milestone[]; questionWaits?: QuestionWait[]; questionLinks?: QuestionLink[] }, msId: string, tree = buildTree(m), today?: string): Ledger {
  const ms = m.milestones.find((x) => x.id === msId);
  // An option not chosen uses none of the capacity, even if it was put in the milestone before the question was settled
  const counted = (a: Action) => tree.optionState(a.id) !== 'notChosen';
  const inMs = m.actions.filter((a) => a.milestone === msId && counted(a));
  const acts = inMs;
  const sum = (xs: Action[], f: (a: Action) => number | undefined) => xs.reduce((n, a) => n + (f(a) ?? 0), 0);
  const done = (xs: Action[]) => xs.filter((a) => a.status === 'done');
  const hoursOf = (xs: Action[]) => sum(xs, (a) => (a.sp !== undefined ? SP_HOURS[a.sp] : undefined));
  const problems = new Map(m.problems.map((p) => [p.id, p]));
  const goals = m.goals.map((g) => {
    const xs = acts.filter((a) => tree.goalOf(a.id) === g.id);
    const open = [...new Set(m.goalLinks.filter((l) => l.goal === g.id).map((l) => l.problem))].map((id) => problems.get(id)).filter((p): p is Problem => !!p && p.status !== 'resolved' && p.status !== 'archived');
    const priced = open.map((p) => hoursOfCost(p.cost)).filter((r): r is Range => !!r);
    const returns = sumRange(priced);
    const outsideReturns = sumRange(open.filter((p) => p.outsideCost !== undefined).map((p) => costRange(p.outsideCost!)));
    const spent = hoursOf(xs);
    const payback = returns && returns.min > 0 && spent > 0 ? { min: round1(spent / returns.max), max: round1(spent / returns.min) } : undefined;
    const risk = RISK_ORDER.find((r) => open.some((p) => p.risk === r));
    // The open questions the goal's actions in the milestone wait on: ones they wait for, themselves or through their approach (ADR-0081), ones they are options of,
    // themselves or through their approach (ADR-0053), and ones they are an input to. An open question under the goal that none of them waits on does not hold the returns back
    const ids = new Set(xs.map((a) => a.id));
    const approachById = new Map(m.approaches.map((x) => [x.id, x]));
    const waited = new Set([
      ...xs.flatMap((a) => waitsOfAction(m.questionWaits, a).map((l) => l.from)),
      ...xs.flatMap((a) => [a.option, a.approach ? approachById.get(a.approach)?.option : undefined]).filter((q): q is string => !!q),
      ...(m.questionLinks ?? []).filter((l) => ids.has(l.from)).map((l) => l.to),
    ]);
    const questions = (m.questions ?? []).filter((q) => q.status === 'open' && waited.has(q.id)).map((q) => q.id);
    const sp = sum(xs, (a) => a.sp);
    const budget = g.budget?.[msId];
    return {
      id: g.id, ...(budget !== undefined ? { budget } : {}), sp, doneSp: sum(done(xs), (a) => a.sp),
      ...(budget !== undefined && budget > sp ? { budgetLeft: budget - sp } : {}), ...(budget !== undefined && sp > budget ? { overBudget: sp - budget } : {}),
      ...(returns ? { returns } : {}), ...(outsideReturns ? { outsideReturns } : {}), noCost: open.filter((p) => p.cost === undefined && p.risk === undefined && p.outsideCost === undefined).map((p) => p.id), overlap: priced.length > 1,
      ...(risk ? { risk } : {}), ...(payback ? { payback } : {}),
      waitsOn: questions,
      n: xs.length,
    };
  }).filter((g) => g.budget !== undefined || g.n > 0).map(({ n: _n, ...g }) => g);
  const budgets = goals.reduce((n, g) => n + (g.budget ?? 0), 0);
  const outside = acts.filter((a) => !tree.goalOf(a.id));
  const used = goals.reduce((n, g) => n + Math.max(g.budget ?? 0, g.sp), 0) + sum(outside, (a) => a.sp);
  const earlier = new Set(ms ? m.milestones.filter((x) => x.start < ms.start).map((x) => x.id) : []);
  const left = m.actions.filter((a) => a.milestone !== undefined && earlier.has(a.milestone) && (a.status === 'idea' || a.status === 'doing') && counted(a));
  // Expected done before this milestone starts, and the day has not passed yet
  const ending = left.filter((a) => a.due !== undefined && ms !== undefined && a.due < ms.start && (today === undefined || today <= a.due));
  const carry = left.filter((a) => !ending.includes(a));
  return {
    id: msId,
    ...(ms?.draft ? { draft: true as const } : {}),
    ...(ms?.capacity !== undefined ? { capacity: ms.capacity } : {}),
    ...(ms?.reserve !== undefined ? { reserve: ms.reserve } : {}),
    ...(ms?.reserveNote ? { reserveNote: ms.reserveNote } : {}),
    budgets, used,
    ...(ms?.capacity !== undefined ? { remaining: ms.capacity - (ms.reserve ?? 0) - used } : {}),
    sp: sum(acts, (a) => a.sp), doneSp: sum(done(acts), (a) => a.sp), actions: acts.map((a) => a.id),
    goals, outside: { sp: sum(outside, (a) => a.sp), actions: outside.map((a) => a.id) },
    carryOver: { sp: sum(carry, (a) => a.sp), actions: carry.map((a) => a.id) },
    ending: { sp: sum(ending, (a) => a.sp), actions: ending.map((a) => a.id) },
  };
}

// Every milestone by start date with its ledger, and whether it is the current one or, when none is, the next to start. milestone ls lists these, and dump carries them, so one call is enough
export function milestoneLedgers(m: TreeInput & { milestones: Milestone[] }, today: string, tree = buildTree(m)) {
  const on = milestoneOn(m.milestones, today);
  return [...m.milestones].sort((a, b) => a.start.localeCompare(b.start)).map((ms) => {
    const at = on?.milestone.id === ms.id ? on.when : undefined;
    return { ...ms, current: at === 'now', ...(at === 'next' ? { next: true as const } : {}), ...ledgerOf(m, ms.id, tree, today) };
  });
}

// The now scene (ADR-0031): what can start now, what is in progress, and what is done but has no record of its result.
// An action can start now when it is an idea, has SP, is in the current milestone, and the actions needed first (pre in needs) and the approaches needed first by its approach are done.
// A dropped prerequisite is not done, so it does not let the action start (removing the link or setting another prerequisite is for a person to decide).
// An option of a question not decided yet cannot start, and an option not chosen is not offered at all (ADR-0053)
export interface NowInput extends TreeInput {
  milestones: Milestone[];
  actionLinks: ActionLink[];
  approachLinks: ApproachLink[];
  questionLinks?: QuestionLink[];
  questionWaits?: QuestionWait[];
  sources: Pick<Source, 'action'>[];
}
export interface Now {
  milestone?: MilestoneOn;
  ready: Action[];
  blocked: Action[]; // Ideas in the current milestone whose prerequisites are not done, that have no SP, or whose question is not decided
  doing: Action[];
  unrecorded: Action[];
  // Open questions that can be decided now: what is needed first is finished, and the question either had something needed first or has an option,
  // or an action waiting for it, itself or through its approach (ADR-0081), in the current milestone
  settleable: Question[];
}
export function nowOf(m: NowInput, today: string, tree = buildTree(m)): Now {
  const on = milestoneOn(m.milestones, today, plannedIn(m));
  const ms = on?.milestone;
  const byId = new Map(m.actions.map((a) => [a.id, a]));
  const held = heldBy(m, tree);
  const recorded = new Set(m.sources.map((s) => s.action).filter((x): x is string => !!x));
  // A draft milestone (ADR-0071) offers nothing to start until it is taken
  const planned = ms && !ms.draft ? m.actions.filter((a) => a.milestone === ms.id && a.status === 'idea' && tree.optionState(a.id) !== 'notChosen') : [];
  const questions = m.questions ?? [];
  const qById = new Map(questions.map((q) => [q.id, q]));
  const needs = (q: string) => (m.questionLinks ?? []).filter((l) => l.to === q);
  const finished = (id: string) => (isQuestionId(id) ? qById.get(id)?.status === 'settled' : byId.get(id)?.status === 'done');
  // A waiting action counts while it is live in the milestone; a waiting approach counts through its actions
  const live = (a: Action) => a.milestone === ms?.id && (a.status === 'idea' || a.status === 'doing') && tree.optionState(a.id) !== 'notChosen';
  const inMilestone = (q: string) => !!ms && (tree.optionsOf(q).some((o) => tree.actionsUnder(o).some((a) => a.milestone === ms.id))
    || (m.questionWaits ?? []).some((l) => l.from === q && tree.actionsUnder(l.to).some(live)));
  return {
    ...(on ? { milestone: on } : {}),
    ready: planned.filter((a) => !held(a).length),
    blocked: planned.filter((a) => held(a).length > 0),
    doing: m.actions.filter((a) => a.status === 'doing'),
    unrecorded: m.actions.filter((a) => a.status === 'done' && !recorded.has(a.id)),
    settleable: questions.filter((q) => q.status === 'open' && needs(q.id).every((l) => finished(l.from)) && (needs(q.id).length > 0 || inMilestone(q.id))),
  };
}

// What holds an action back from starting (ADR-0031, ADR-0070): an action needed first (pre) that is not done, an approach needed first by its approach that is not done,
// an open question (the one it or its approach is an option of, via option, or one in its needs or its approach's needs, via needs: ADR-0081), or no SP.
// A dropped prerequisite is not done, so it holds the action back too; a dropped question is no longer asked, so it holds nothing.
// The now scene and chiken shape read "held" through this one function
export type HeldReason =
  | { kind: 'pre'; id: string; status: ActionStatus }
  | { kind: 'approachPre'; id: string; status: ActionStatus }
  | { kind: 'question'; id: string; via: 'option' | 'needs' }
  | { kind: 'noSp' };
export function heldBy(m: { actions: Action[]; approaches: Approach[]; actionLinks: ActionLink[]; approachLinks: ApproachLink[]; questions?: Question[]; questionWaits?: QuestionWait[] }, tree: Tree): (a: Action) => HeldReason[] {
  const byId = new Map(m.actions.map((a) => [a.id, a]));
  const openQ = (q?: string) => (q && m.questions?.find((x) => x.id === q)?.status === 'open' ? q : undefined);
  return (a) => {
    const out: HeldReason[] = [];
    for (const l of m.actionLinks) {
      const x = l.kind === 'pre' && l.to === a.id ? byId.get(l.from) : undefined;
      if (x && x.status !== 'done') out.push({ kind: 'pre', id: x.id, status: x.status });
    }
    if (a.approach) for (const l of m.approachLinks) if (l.kind === 'pre' && l.to === a.approach && tree.approachStatus(l.from) !== 'done') out.push({ kind: 'approachPre', id: l.from, status: tree.approachStatus(l.from) });
    if (tree.optionState(a.id) === 'open') {
      const q = openQ(a.option) ?? openQ(a.approach ? m.approaches.find((x) => x.id === a.approach)?.option : undefined);
      if (q) out.push({ kind: 'question', id: q, via: 'option' });
    }
    for (const l of waitsOfAction(m.questionWaits, a)) {
      const q = openQ(l.from);
      if (q && !out.some((r) => r.kind === 'question' && r.id === q)) out.push({ kind: 'question', id: q, via: 'needs' });
    }
    if (a.sp === undefined) out.push({ kind: 'noSp' });
    return out;
  };
}

// The prerequisites of actions as a graph (ADR-0070): an action needs the actions linked to it with pre, and every action under an approach its approach needs first.
// An open question in the way passes on what it needs first (ADR-0081): an action that waits for a question or is an option of one (directly or through its approach),
// needs the actions the question needs, directly or through the open questions it needs. Questions only join the chain; they are not steps of it.
// undone gives the prerequisites not done yet, followed through the ones not done; depth is the longest such chain (1 for a prerequisite needed directly)
export function prerequisites(m: { actions: Action[]; actionLinks: ActionLink[]; approachLinks: ApproachLink[]; approaches?: Approach[]; questions?: Question[]; questionLinks?: QuestionLink[]; questionWaits?: QuestionWait[] }, tree: Tree) {
  const byId = new Map(m.actions.map((a) => [a.id, a]));
  const direct = new Map<string, string[]>();
  const add = (to: string, from: string) => { if (from !== to) direct.set(to, [...new Set([...(direct.get(to) ?? []), from])]); };
  for (const l of m.actionLinks) if (l.kind === 'pre' && byId.has(l.from) && byId.has(l.to)) add(l.to, l.from);
  for (const a of m.actions) if (a.approach) for (const l of m.approachLinks) if (l.kind === 'pre' && l.to === a.approach) for (const x of tree.actionsUnder(l.from)) add(a.id, x.id);
  const isOpen = new Set((m.questions ?? []).filter((q) => q.status === 'open').map((q) => q.id));
  const qNeeds = (q: string, seen = new Set<string>()): string[] => {
    if (seen.has(q) || !isOpen.has(q)) return [];
    seen.add(q);
    return (m.questionLinks ?? []).filter((l) => l.to === q && l.kind === 'pre').flatMap((l) => (isQuestionId(l.from) ? qNeeds(l.from, seen) : byId.has(l.from) ? [l.from] : []));
  };
  // What links say, kept apart: an order through a question holds only while the question is open, so it cannot make a link redundant
  const linked = new Map([...direct].map(([k, v]) => [k, [...v]]));
  if (isOpen.size) {
    const approachOption = new Map((m.approaches ?? []).filter((x) => x.option).map((x) => [x.id, x.option!]));
    for (const a of m.actions) {
      const waits = [...waitsOfAction(m.questionWaits, a).map((l) => l.from), a.option, a.approach ? approachOption.get(a.approach) : undefined];
      for (const q of waits) if (q) for (const x of qNeeds(q)) add(a.id, x);
    }
  }
  const open = (id: string) => byId.get(id)?.status !== 'done';
  const memo = new Map<string, number>();
  const depthOf = (id: string, seen: Set<string>): number => {
    if (memo.has(id)) return memo.get(id)!;
    if (seen.has(id)) return 0; // a cycle; the check reports it elsewhere
    seen.add(id);
    const d = Math.max(0, ...(direct.get(id) ?? []).filter(open).map((p) => 1 + depthOf(p, seen)));
    seen.delete(id);
    memo.set(id, d);
    return d;
  };
  return {
    direct: (id: string) => direct.get(id) ?? [],
    undone: (id: string): string[] => {
      const out: string[] = [];
      const seen = new Set<string>([id]);
      const st = [...(direct.get(id) ?? [])];
      while (st.length) {
        const x = st.shift()!;
        if (seen.has(x) || !open(x)) continue;
        seen.add(x);
        out.push(x);
        st.push(...(direct.get(x) ?? []));
      }
      return out;
    },
    depth: (id: string) => depthOf(id, new Set()),
    // A pre link from → to that another chain from → … → to already makes: removing it changes no order. via is the first step of the other chain
    redundant: (): { from: string; to: string; via: string }[] => {
      // Whether from is reached by following prerequisites back from x, through links alone
      const above = (x: string, from: string): boolean => {
        const seen = new Set<string>();
        const st = [x];
        while (st.length) { const y = st.pop()!; if (y === from) return true; if (seen.has(y)) continue; seen.add(y); st.push(...(linked.get(y) ?? [])); }
        return false;
      };
      return m.actionLinks.filter((l) => l.kind === 'pre' && byId.has(l.from) && byId.has(l.to)).flatMap((l) => {
        const via = (linked.get(l.to) ?? []).find((x) => x !== l.from && above(x, l.from));
        return via ? [{ from: l.from, to: l.to, via }] : [];
      });
    },
  };
}

export interface TreeInput {
  goals: Goal[];
  goalLinks: GoalLink[];
  problems: Problem[];
  approaches: Approach[];
  actions: Action[];
  questions?: Question[];
}

export interface Tree {
  parentOf(id: string): string | undefined;
  childrenOf(id: string): string[];
  // The actions under it in the tree of main parents (indirect ones too). An action gives itself
  actionsUnder(id: string): Action[];
  problemOf(a: Action): string | undefined;
  // The goal reached by following the tree
  goalOf(id: string): string | undefined;
  // SP added up along the tree of main parents. With milestone, only the actions in that milestone are added.
  // The options not chosen are left out (ADR-0053)
  spOf(id: string, milestone?: string): number;
  approachStatus(id: string): ActionStatus;
  // Questions (ADR-0053)
  optionState(id: string): OptionState | undefined;
  optionsOf(question: string): string[]; // The approaches and actions that are options of the question
  questionsOf(id: string): Question[]; // The questions whose parent is the goal, problem or approach
}

export function buildTree(m: TreeInput): Tree {
  const parent = new Map<string, string>();
  for (const a of m.actions) { const p = parentOfAction(a); if (p) parent.set(a.id, p); }
  for (const x of m.approaches) parent.set(x.id, x.problem);
  for (const l of m.goalLinks) if (l.main) parent.set(l.problem, l.goal);
  const children = new Map<string, string[]>();
  for (const [c, p] of parent) (children.get(p) ?? children.set(p, []).get(p)!).push(c);
  const actionById = new Map(m.actions.map((a) => [a.id, a]));
  const under = (id: string): Action[] => {
    const a = actionById.get(id);
    if (a) return [a];
    const out: Action[] = [];
    const seen = new Set<string>();
    const st = [...(children.get(id) ?? [])];
    while (st.length) {
      const x = st.pop()!;
      if (seen.has(x)) continue;
      seen.add(x);
      const y = actionById.get(x);
      if (y) out.push(y);
      else st.push(...(children.get(x) ?? []));
    }
    return out;
  };
  const questions = m.questions ?? [];
  const questionById = new Map(questions.map((q) => [q.id, q]));
  const options = new Map<string, string[]>();
  for (const x of [...m.approaches, ...m.actions]) if (x.option) (options.get(x.option) ?? options.set(x.option, []).get(x.option)!).push(x.id);
  const optionOf = new Map([...m.approaches, ...m.actions].filter((x) => x.option).map((x) => [x.id, x.option!]));
  const own = (id: string): OptionState | undefined => {
    const q = questionById.get(optionOf.get(id) ?? '');
    if (!q || q.status === 'dropped') return undefined;
    if (q.status === 'open') return 'open';
    return q.chosen?.includes(id) ? 'chosen' : 'notChosen';
  };
  // Not chosen above wins. Otherwise the action's own question, then the question of its approach
  const optionState = (id: string): OptionState | undefined => {
    const a = actionById.get(id);
    const up = a?.approach ? own(a.approach) : undefined;
    if (up === 'notChosen') return 'notChosen';
    return own(id) ?? up;
  };
  const sum = (id: string, f: (a: Action) => number | undefined, ms?: string) => under(id).filter((a) => (!ms || a.milestone === ms) && optionState(a.id) !== 'notChosen').reduce((n, a) => n + (f(a) ?? 0), 0);
  return {
    parentOf: (id) => parent.get(id),
    childrenOf: (id) => children.get(id) ?? [],
    actionsUnder: under,
    problemOf: (a) => problemOfAction(m.approaches, a),
    goalOf: (id) => {
      let x: string | undefined = id;
      for (let i = 0; x && i < 5; i++) { if (levelOf(x) === 'goal') return x; x = parent.get(x); }
      return undefined;
    },
    spOf: (id, ms) => sum(id, (a) => a.sp, ms),
    approachStatus: (id) => derivedStatus((children.get(id) ?? []).map((c) => actionById.get(c)).filter((a): a is Action => !!a)),
    optionState,
    optionsOf: (q) => options.get(q) ?? [],
    questionsOf: (id) => questions.filter((q) => parentOfQuestion(q) === id),
  };
}
