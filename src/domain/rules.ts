// The rules of a knowledge base: values and shapes against the domain model (src/domain/model.ts), references, levels, cycles and notices.
// The check of a data folder (src/store/markdown-folder/file-check.ts) adds what only the files can tell. Knows nothing of files

import type { z } from 'zod';
import * as S from './model';
import type { KnowledgeBase } from './types';
import type { Headings } from './fixed-values';
import { endGaps, endOf, unmovedEnds } from './ends';
import { buildTree, ledgerOf, parentOfQuestion, prerequisites } from './levels';
import { isQuestionId } from './ids';
import { indexInsightLinks, refOf } from './insight-links';

// code is a stable English name (a JSON contract. ADR-0017). msg is for people and may change
// tally is what a warning counts (the insights linked to nothing, the SP over a capacity), keyed by what it is about, so a write can tell a count that rose from one that only moved.
// more is how far the count rose with a write (set by the transaction)
export interface Finding { level: 'error' | 'warn'; code: string; msg: string; id?: string; tally?: { of: string; n: number }; more?: number }

// How many actions not dropped right under an open problem make it wide (problem_wide)
const WIDE = 8;

// Name of a map list → definition of its items
const LISTS: Record<string, z.ZodObject> = {
  contexts: S.Context, areas: S.Area, milestones: S.Milestone, goals: S.Goal, goalLinks: S.GoalLink, approaches: S.Approach, approachLinks: S.ApproachLink, problems: S.Problem, problemLinks: S.ProblemLink, sessions: S.Session,
  sources: S.Source, insights: S.Insight, actions: S.Action, actionLinks: S.ActionLink, questions: S.Question, questionLinks: S.QuestionLink, questionWaits: S.QuestionWait, sourceLinks: S.SourceLink,
};

// English name of the list items shown in error messages (the meta title is the display name for diagrams and tables, so it is not used)
const NAMES: Record<string, string> = {
  contexts: 'context', areas: 'area', milestones: 'milestone', goals: 'goal', goalLinks: 'goal link', approaches: 'approach', approachLinks: 'approach link', problems: 'problem', problemLinks: 'problem link', sessions: 'session',
  sources: 'source', insights: 'insight', actions: 'action', actionLinks: 'action link', questions: 'question', questionLinks: 'question link', questionWaits: 'question wait', sourceLinks: 'source link',
};

type Meta = { hint?: string };
const metaOf = (x: z.ZodType | undefined) => (x?.meta() ?? {}) as Meta;
// The inner type with optional and array wrappers removed (the shape hint lives there)
const inner = (x: z.ZodType): z.ZodType => {
  const d = (x as unknown as { _zod: { def: { type: string; innerType?: z.ZodType; element?: z.ZodType } } })._zod.def;
  return d.type === 'optional' ? inner(d.innerType!) : d.type === 'array' ? inner(d.element!) : x;
};

// Turns zod errors into messages that name the ID and field
export function schemaFindings(m: KnowledgeBase): string[] {
  // Detail Markdown (doc) is outside the definition, so it is not passed
  const r = S.KnowledgeBase.safeParse({ ...m, actions: m.actions.map(({ doc: _d, ...a }) => a) });
  if (r.success) return [];
  return r.error.issues.map((iss) => {
    const [list, idx, field] = iss.path as (string | number)[];
    const o = LISTS[String(list)];
    const item = typeof idx === 'number' ? (m as unknown as Record<string, Record<string, unknown>[]>)[String(list)]?.[idx] : undefined;
    // Links have no ID, so they are named by both ends
    const ref = item && (item.id ?? (item.up && item.down ? `${item.up} → ${item.down}` : item.from && item.to ? `${item.from} → ${item.to}` : item.goal && item.problem ? `${item.problem} → ${item.goal}` : `[${idx}]`));
    const who = item ? `${NAMES[String(list)] ?? String(list)} ${String(ref)}` : String(list ?? 'map');
    const fs = typeof field === 'string' ? (o?.shape[field] as z.ZodType | undefined) : undefined;
    const got = typeof field === 'string' && item ? item[field] : undefined;
    const hint = fs ? metaOf(inner(fs)).hint : undefined;
    if (typeof field !== 'string') return `${who} has a wrong shape: ${iss.message}`;
    if (iss.code === 'too_small' || (iss.code === 'invalid_type' && got === undefined)) return `${who}: ${field} is missing`;
    if (iss.code === 'invalid_value') return `${who}: ${field} has a wrong value: ${String(got)} (${(iss.values as unknown[]).join(' / ')})`;
    if (iss.code === 'invalid_format') return `${who}: ${field} has a wrong format: ${String(Array.isArray(got) ? (iss.path.length > 3 ? got[Number(iss.path[3])] : got) : got)}${hint ? ` (${hint})` : ''}`;
    return `${who}: ${field}: ${iss.message}`;
  });
}

// The groups put on anything in the knowledge base (ADR-0011)
export const groupsInUse = (m: KnowledgeBase) => new Set([...m.goals, ...m.approaches, ...m.problems, ...m.actions, ...m.questions, ...m.sources, ...m.insights].flatMap((x) => x.groups ?? []));

// Checks a knowledge base. sourceIds are the IDs of every source read (sessions and notes included), H the section headings of the data folder (for the messages)
export function ruleFindings(m: KnowledgeBase, sourceIds: ReadonlySet<string>, H: Headings): Finding[] {
  const f: Finding[] = [];
  const err = (code: string, msg: string, id?: string) => f.push({ level: 'error', code, msg, ...(id ? { id } : {}) });
  const warn = (code: string, msg: string, id?: string) => f.push({ level: 'warn', code, msg, ...(id ? { id } : {}) });
  const dup = (xs: string[], what: string) => { const seen = new Set<string>(); for (const x of xs) { if (seen.has(x)) err('duplicate_id', `duplicate ${what}: ${x}`, x); seen.add(x); } };
  // Values and shapes are checked against the data definition (src/domain/model.ts)
  for (const msg of schemaFindings(m)) err('invalid_value', msg);
  dup(m.goals.map((g) => g.id), 'goal ID');
  dup(m.problems.map((p) => p.id), 'problem ID');
  dup(m.approaches.map((x) => x.id), 'approach ID');
  dup(m.milestones.map((x) => x.id), 'milestone ID');
  dup(m.actions.map((a) => a.id), 'action ID');
  dup(m.questions.map((q) => q.id), 'question ID');
  dup(m.insights.map((i) => i.id), 'insight number');
  dup([...sourceIds], 'source ID');
  const P = new Set(m.problems.map((p) => p.id));
  const A = new Set(m.actions.map((a) => a.id));
  const G = new Map(m.goals.map((g) => [g.id, g]));
  const AP = new Set(m.approaches.map((x) => x.id));
  const MS = new Set(m.milestones.map((x) => x.id));
  const tree = buildTree(m);
  const links = indexInsightLinks(m.insightLinks);
  const areas = new Set(m.areas.map((a) => a.id));
  const ctx = new Set(m.contexts.map((c) => c.id));
  for (const a of m.areas) if (a.context && !ctx.has(a.context)) err('missing_ref', `area ${a.id}: no such context: ${a.context} (contexts in areas.md)`, a.id);
  for (const p of m.problems) {
    if (!areas.has(p.area)) err('missing_ref', `${p.id}: no such area: ${p.area}`, p.id);
  }
  // A problem that loses no time countable per week writes cost none rather than 0 (ADR-0090); 0 would read as counted and returning nothing
  for (const p of m.problems) if (p.cost === 0 || (Array.isArray(p.cost) && p.cost[1] === 0)) warn('zero_cost', `${p.id}: cost is 0. When the problem loses no time that can be counted per week, write cost none (chiken problem set ${p.id} cost none), and write risk or outsideCost when that is what it costs`, p.id);
  for (const p of m.problems) if (p.found && !sourceIds.has(p.found)) err('missing_ref', `${p.id}: found points to a missing source: ${p.found}`, p.id);
  for (const l of m.problemLinks) { if (!P.has(l.up)) err('missing_ref', `${l.down}: before lists a missing problem: ${l.up}`, l.down); }
  // Levels (ADR-0029). Milestones, goals, links from problems to goals, approaches
  for (const x of m.milestones) if (x.start > x.end) err('invalid_value', `milestone ${x.id}: start ${x.start} is after end ${x.end}`);
  for (const g of m.goals) for (const k of Object.keys(g.budget ?? {})) if (!MS.has(k)) err('missing_ref', `${g.id}: budget has a missing milestone: ${k} (milestones in chiken.yaml)`, g.id);
  const seenGoal = new Set<string>();
  for (const l of m.goalLinks) {
    if (!G.has(l.goal)) err('missing_ref', `${l.problem}: goals lists a missing goal: ${l.goal}`, l.problem);
    if (seenGoal.has(`${l.problem}>${l.goal}`)) err('duplicate_link', `${l.problem}: goals lists ${l.goal} twice`, l.problem);
    seenGoal.add(`${l.problem}>${l.goal}`);
  }
  // An open problem that says what it costs (hours lost, a risk, others' hours) gives the grounds in "why it is a problem": what was counted and how often, or what happened (ADR-0097)
  for (const p of m.problems) {
    if (p.status !== 'open' || p.why) continue;
    const said = [typeof p.cost === 'number' || Array.isArray(p.cost) ? 'cost' : '', p.risk ? 'risk' : '', p.outsideCost !== undefined ? 'outsideCost' : ''].filter(Boolean);
    if (said.length) warn('no_why', `${p.id} has ${said.join(', ')} but no "${H.problem.why}" section with its grounds: what was counted and how often, or what happened (chiken problem set ${p.id} why "…")`, p.id);
  }
  for (const x of m.approaches) {
    if (!P.has(x.problem)) err('missing_ref', `${x.id}: problem points to a missing problem: ${x.problem}`, x.id);
    for (const y of x.also ?? []) if (!P.has(y)) err('missing_ref', `${x.id}: also lists a missing problem: ${y}`, x.id);
    if (!links.to(x.id).length) warn('no_basis', `${x.id} has no insights behind it (chiken tag <insight> ${x.id} --reason …)`, x.id);
    if (!x.why) warn('no_why', `${x.id} has no "${H.approach.why}" section (chiken approach set ${x.id} why "…")`, x.id);
    // An approach has 0 actions under it (proposed as an option, not split yet) or 2 or more. With 1, an action is enough
    if (tree.childrenOf(x.id).length === 1) warn('approach_one_action', `${x.id} has only one action (an approach groups 2 or more actions; with one, put the action under the problem)`, x.id);
  }
  for (const l of m.approachLinks) { if (!AP.has(l.from)) err('missing_ref', `${l.to}: needs lists a missing approach: ${l.from}`, l.to); }
  // A prerequisite not done of an action in a milestone that is in no milestone, or in one that starts later (ADR-0070): the action cannot start within its milestone
  {
    const pre = prerequisites(m, tree);
    const start = new Map(m.milestones.map((x) => [x.id, x.start]));
    const byId = new Map(m.actions.map((a) => [a.id, a]));
    for (const a of m.actions) {
      if (!a.milestone || !start.has(a.milestone) || a.status === 'done' || a.status === 'dropped' || tree.optionState(a.id) === 'notChosen') continue;
      const out = pre.undone(a.id).map((p) => byId.get(p)!).filter((p) => !p.milestone || !start.has(p.milestone) || start.get(p.milestone)! > start.get(a.milestone!)!);
      if (out.length) warn('pre_outside_milestone', `${a.id} is in ${a.milestone}, but needs first ${out.map((p) => `${p.id} (${p.milestone ? `in ${p.milestone}` : 'in no milestone'})`).join(', ')}, which is not done (put it in ${a.milestone} or earlier, or move ${a.id} later${out.some((p) => !p.milestone) ? '. An action someone else does stays in no milestone, since a milestone counts only the SP you spend yourself (ADR-0095): then find out when it will be done' : ''})`, a.id);
    }
  }
  // The same ticket of another tool held by two actions (ADR-0069): the same work may be kept in two places
  const holders = new Map<string, string[]>();
  for (const a of m.actions) for (const k of new Set(a.tickets ?? [])) holders.set(k, [...(holders.get(k) ?? []), a.id]);
  for (const [k, ids] of holders) if (ids.length > 1) warn('ticket_shared', `${k} is held by ${ids.join(', ')} (the same work in two places? fold one into the other, or take the ticket off one with chiken action set <action> tickets ${k} --remove)`, ids[0]);
  const Q0 = new Map(m.questions.map((q) => [q.id, q]));
  for (const a of m.actions) {
    // The main parent is exactly one of problem, approach or goal
    const parents = [a.problem, a.approach, a.goal].filter((x) => x !== undefined);
    if (parents.length !== 1) err('parent_count', `${a.id} must have exactly one of problem, approach and goal (has ${parents.length ? parents.join(', ') : 'none'})`, a.id);
    if (a.problem !== undefined && !P.has(a.problem)) err('missing_ref', `${a.id}: problem points to a missing problem: ${a.problem}`, a.id);
    if (a.approach !== undefined && !AP.has(a.approach)) err('missing_ref', `${a.id}: approach points to a missing approach: ${a.approach}`, a.id);
    if (a.goal !== undefined) {
      const g = G.get(a.goal);
      if (!g) err('missing_ref', `${a.id}: goal points to a missing goal: ${a.goal}`, a.id);
      // An action without a problem in between can sit only directly under a keep goal
      else if (g.kind !== 'keep') err('keep_only', `${a.id} is directly under ${g.id}, which is not a keep goal (only a keep goal can hold actions without a problem; put it under a problem)`, a.id);
    }
    if (a.milestone !== undefined && !MS.has(a.milestone)) err('missing_ref', `${a.id}: milestone points to a missing milestone: ${a.milestone} (milestones in chiken.yaml)`, a.id);
    for (const x of a.also ?? []) if (!P.has(x)) err('missing_ref', `${a.id}: also lists a missing problem: ${x}`, a.id);
    // Reasons and grounds are required of actions to do directly under a problem (needsOwnGrounds)
    if (needsOwnGrounds(a, tree)) {
      if (!links.to(a.id).length) warn('no_basis', `${a.id} has no insights behind it (chiken tag <insight> ${a.id} --reason …)`, a.id);
      if (!a.why) warn('no_why', `${a.id} has no "${H.action.why}" section (chiken action set ${a.id} why "…")`, a.id);
    }
    // A size is required only of actions in a milestone (the backlog may have none)
    if (a.milestone !== undefined && a.sp === undefined) warn('no_sp', `${a.id} is in milestone ${a.milestone} but has no sp (chiken action set ${a.id} sp 1|2|3)`, a.id);
    // In progress, but the problem above is resolved, or the goal above is achieved or dropped
    if (a.status === 'doing') {
      const pid = tree.problemOf(a);
      const p = pid ? m.problems.find((x) => x.id === pid) : undefined;
      if (p?.status === 'resolved' || p?.status === 'archived') warn('active_under_closed', `${a.id} is in progress under ${p.id}, which is ${p.status}`, a.id);
      const g = G.get(tree.goalOf(a.id) ?? '');
      if (g && (g.status === 'done' || g.status === 'dropped')) warn('active_under_closed', `${a.id} is in progress under ${g.id}, which is ${g.status}`, a.id);
      // In progress, but it was not chosen, or it (or its approach) waits for a question still open (ADR-0091)
      if (tree.optionState(a.id) === 'notChosen') warn('active_undecided', `${a.id} is in progress, but it was not chosen in ${[a.option, a.approach && m.approaches.find((x) => x.id === a.approach)?.option].filter(Boolean).join(' / ')} (if it was taken after all, add it to chosen; if not, chiken action set ${a.id} status dropped)`, a.id);
      const waits = m.questionWaits.filter((l) => (l.to === a.id || l.to === a.approach) && Q0.get(l.from)?.status === 'open').map((l) => l.from);
      if (waits.length) warn('active_undecided', `${a.id} is in progress while it waits for ${waits.join(', ')}, still open (if it does not wait after all, chiken unlink --from ${waits[0]} --to ${a.id}; if it does, settle the question first)`, a.id);
    }
  }
  for (const l of m.actionLinks) { if (!A.has(l.from)) err('missing_ref', `${l.to}: needs lists a missing action: ${l.from}`, l.to); }
  // Questions (ADR-0053)
  const Q = new Map(m.questions.map((q) => [q.id, q]));
  for (const q of m.questions) {
    const parents = [q.goal, q.problem, q.approach].filter((x) => x !== undefined);
    if (parents.length !== 1) err('parent_count', `${q.id} must have exactly one of goal, problem and approach (has ${parents.length ? parents.join(', ') : 'none'})`, q.id);
    if (q.goal !== undefined && !G.has(q.goal)) err('missing_ref', `${q.id}: goal points to a missing goal: ${q.goal}`, q.id);
    if (q.problem !== undefined && !P.has(q.problem)) err('missing_ref', `${q.id}: problem points to a missing problem: ${q.problem}`, q.id);
    if (q.approach !== undefined && !AP.has(q.approach)) err('missing_ref', `${q.id}: approach points to a missing approach: ${q.approach}`, q.id);
    const opts = tree.optionsOf(q.id);
    if (q.chosen?.length && q.status !== 'settled') err('chosen_unsettled', `${q.id} has chosen but is ${q.status} (chosen is written only on a settled question: chiken question set ${q.id} status settled)`, q.id);
    for (const c of q.chosen ?? []) if (!opts.includes(c)) err('chosen_not_option', `${q.id}: chosen lists ${c}, which is not an option of it (write option: ${q.id} on ${c})`, q.id);
    // An option outside the tree under the parent is allowed, like also, but told (a choice across problems is often a question one level up)
    const parent = parentOfQuestion(q);
    if (parent) for (const o of opts) {
      let x: string | undefined = o;
      for (let i = 0; x && x !== parent && i < 5; i++) x = tree.parentOf(x);
      if (x !== parent) warn('option_outside', `${q.id}: its option ${o} is not under ${parent} (if the choice spans more, put the question higher)`, q.id);
    }
    // Settled with nothing to read: a choice says what was taken with chosen, a question of fact says what was found out under its answer
    if (q.status === 'settled' && !q.chosen?.length && !q.answer?.trim()) warn('answer_missing', `${q.id} is settled but its "${H.question.answer}" section is empty (write what was decided or found out, and why, under ## ${H.question.answer} in the body; if it was a choice, chiken question set ${q.id} chosen <option>,…)`, q.id);
    // Settled while an input is still to do: it was decided without it (unlink it) or the decision waits for it (open the question again)
    if (q.status === 'settled') for (const l of m.questionLinks.filter((y) => y.to === q.id)) {
      const input = isQuestionId(l.from) ? m.questions.find((y) => y.id === l.from) : m.actions.find((y) => y.id === l.from);
      const pending = input && (isQuestionId(l.from) ? input.status === 'open' : input.status === 'idea' || input.status === 'doing');
      if (pending) warn('settled_open_input', `${q.id} is settled while its input ${l.from} is still ${input.status} (if it was decided without it, chiken unlink --from ${l.from} --to ${q.id}; if the decision waits for it, chiken question set ${q.id} status open)`, q.id);
    }
    // Keeping things as they are counts as an option (statusQuo, ADR-0090)
    if (q.status === 'open' && opts.length + (q.statusQuo ? 1 : 0) === 1) warn('one_option', `${q.id} has only one option (${opts[0] ?? 'the status quo'}); a choice needs two or more, a question of fact needs none. When keeping things as they are is the other way, write it: chiken question set ${q.id} statusQuo "<what staying as is means>"`, q.id);
  }
  for (const x of [...m.approaches, ...m.actions]) if (x.option && !Q.has(x.option)) err('missing_ref', `${x.id}: option points to a missing question: ${x.option}`, x.id);
  for (const l of m.questionLinks) {
    const ok = isQuestionId(l.from) ? Q.has(l.from) : A.has(l.from);
    if (!ok) err('missing_ref', `${l.to}: needs lists a missing action or question: ${l.from}`, l.to);
  }
  // End conditions and what moves them (ADR-0085)
  const owners = new Map<string, { id: string; ends?: { n: number }[] }>([...m.goals, ...m.approaches].map((x) => [x.id, x]));
  for (const l of m.serveLinks) {
    const end = endOf(l.to);
    const owner = end && owners.get(end.owner);
    if (!end || !owner) { err('missing_ref', `${l.from}: serves points to a missing goal or approach: ${l.to}`, l.from); continue; }
    if (!owner.ends?.some((c) => c.n === end.n)) { err('missing_end', `${l.from}: serves ${l.to}, but ${end.owner} has no end condition ${end.n} (its conditions: ${owner.ends?.map((c) => c.n).join(', ') || 'none'}; the number is read as written in its "done when" list)`, l.from); continue; }
    // An action moves the conditions of the approach it is under or of its goal; an approach those of its goal
    // A problem bound to more than one goal (and a problem listed in also) lets it move the conditions of those goals too
    const item = m.actions.find((y) => y.id === l.from) ?? m.approaches.find((y) => y.id === l.from);
    const via = item && 'kind' in item ? item.approach : undefined;
    const probs = new Set([item && 'kind' in item ? tree.problemOf(item) : item?.problem, ...(item?.also ?? []), ...(m.approaches.find((y) => y.id === via)?.also ?? [])].filter((p): p is string => !!p));
    const up = [tree.parentOf(l.from), tree.goalOf(l.from), ...m.goalLinks.filter((y) => probs.has(y.problem)).map((y) => y.goal)];
    if (!up.includes(end.owner)) warn('serves_outside', `${l.from} serves ${l.to}, but it is not under ${end.owner}`, l.from);
  }
  // A goal with end conditions: the actions to do under it that move none of them, directly or through their approach, and the conditions nothing moves (ADR-0090)
  for (const g of m.goals.filter((x) => x.ends?.length && x.status === 'open')) {
    const { idle, unmoved } = endGaps(m, tree, g);
    if (idle.length) f.push({ level: 'warn', code: 'no_end_moved', id: g.id, msg: `${g.id}: ${idle.length} actions to do move none of its end conditions: ${idle.join(' ')} (chiken link --from <action or its approach> --to ${g.id}#<n> --reason …, or move the action out of the goal)`, tally: { of: `no_end_moved:${g.id}`, n: idle.length } });
    if (unmoved.length) f.push({ level: 'warn', code: 'end_unmoved', id: g.id, msg: `${g.id}: nothing moves its end conditions ${unmoved.join(' ')} (chiken link --from <action or approach> --to <condition> --reason …, or add the action that moves it)`, tally: { of: `end_unmoved:${g.id}`, n: unmoved.length } });
  }
  // An approach with end conditions: the conditions nothing moves (ADR-0091). Not for an approach not chosen, done or dropped, or under a closed problem
  for (const x of m.approaches.filter((y) => y.ends?.length)) {
    if (tree.optionState(x.id) === 'notChosen' || ['done', 'dropped'].includes(tree.approachStatus(x.id)) || m.problems.find((p) => p.id === x.problem)?.status !== 'open') continue;
    const unmoved = unmovedEnds(m, tree, x);
    if (unmoved.length) f.push({ level: 'warn', code: 'end_unmoved', id: x.id, msg: `${x.id}: nothing moves its end conditions ${unmoved.join(' ')} (chiken link --from <action under it> --to <condition> --reason …, or add the action that moves it)`, tally: { of: `end_unmoved:${x.id}`, n: unmoved.length } });
  }
  // The questions an action or an approach waits for (ADR-0081)
  for (const l of m.questionWaits) if (!Q.has(l.from)) err('missing_ref', `${l.to}: needs lists a missing question: ${l.from}`, l.to);
  // Report when what counts against the capacity of a milestone (for each goal the larger of its budget and the user's SP, and the user's SP under no goal)
  // goes over the capacity less what is kept back for interrupts (ADR-0071, ADR-0073), and when the team's actions go over the team's room
  for (const x of m.milestones) {
    const l = ledgerOf(m, x.id, tree);
    // Keeping back more than there is cannot be a plan, so it is an error; a reserve with no capacity to take it from is kept but says nothing, so it is told
    if (x.reserve !== undefined && x.capacity !== undefined && x.reserve > x.capacity) err('reserve_over_capacity', `milestone ${x.id}: ${x.reserve} SP kept back for interrupts is more than its capacity of ${x.capacity} (chiken milestone set ${x.id} reserve <SP>)`);
    if (x.reserve !== undefined && x.capacity === undefined) warn('reserve_without_capacity', `milestone ${x.id} keeps ${x.reserve} SP back for interrupts but has no capacity to take it from (chiken milestone set ${x.id} capacity <SP>)`);
    if (l.remaining !== undefined && l.remaining < 0) f.push({ level: 'warn', code: 'over_capacity', msg: `milestone ${x.id}: ${l.used} SP counts against its capacity of ${l.capacity}${l.reserve ? ` less the ${l.reserve} SP kept back for interrupts` : ''} (${[...l.goals.filter((g) => g.budget || g.sp).map((g) => `${g.id} ${Math.max(g.budget ?? 0, g.sp)}`), ...(l.outside.sp ? [`no goal ${l.outside.sp}`] : [])].join(', ')})`, tally: { of: `over_capacity:${x.id}`, n: -l.remaining } });
  }
  // Result records (ADR-0015). Only notes (records) point to actions
  for (const s of m.sources) {
    if (!s.action) continue;
    if (!A.has(s.action)) err('missing_ref', `${s.id}: action points to a missing action: ${s.action}`, s.id);
    if (m.vocab.medium.find((e) => e.id === (s.medium ?? 'article'))?.base !== 'note' || s.noteType !== 'record') warn('record_not_note', `${s.id} has action but is not a record note (medium: note, type: record)`, s.id);
  }
  // Links between sources (ADR-0018). Stops broken references, links to itself and duplicate links
  const seenLink = new Set<string>();
  for (const l of m.sourceLinks) {
    if (!sourceIds.has(l.to)) err('missing_ref', `${l.from}: refs lists a missing source: ${l.to}`, l.from);
    if (l.from === l.to) err('self_link', `${l.from}: refs points to itself`, l.from);
    const k = l.kind === 'same' ? [l.from, l.to].sort().join('|') : `${l.from}>${l.to}`;
    if (seenLink.has(`${l.kind}:${k}`)) err('duplicate_link', `duplicate source link: ${l.from} → ${l.to} (${l.kind})`, l.from);
    seenLink.add(`${l.kind}:${k}`);
  }
  // Insight links (ADR-0034). Broken targets are reported while reading. The same target may not be written twice
  const seenIns = new Set<string>();
  for (const l of m.insightLinks) {
    const ref = refOf(l);
    if (seenIns.has(`${l.insight}>${ref}`)) err('duplicate_link', `${l.insight}: to lists ${ref} twice`, l.insight);
    seenIns.add(`${l.insight}>${ref}`);
    // An end condition the goal or approach does not have (ADR-0093), as for serves
    const owner = l.end ? owners.get(l.to) : undefined;
    if (l.end && !owner?.ends?.some((c) => c.n === l.end)) err('missing_end', `${l.insight}: to lists ${ref}, but ${l.to} has no end condition ${l.end} (its conditions: ${owner?.ends?.map((c) => c.n).join(', ') || 'none'}; the number is read as written in its "done when" list)`, l.insight);
  }
  // Cycles
  const cyc = (edges: [string, string][], what: string) => {
    const g = new Map<string, string[]>();
    for (const [a, b] of edges) g.set(a, [...(g.get(a) ?? []), b]);
    const state = new Map<string, 1 | 2>();
    const dfs = (n: string, trail: string[]): void => {
      state.set(n, 1);
      for (const x of g.get(n) ?? []) {
        if (state.get(x) === 1) err('cycle', `cycle in ${what}: ${[...trail, n, x].join(' → ')}`);
        else if (!state.has(x)) dfs(x, [...trail, n]);
      }
      state.set(n, 2);
    };
    for (const n of g.keys()) if (!state.has(n)) dfs(n, []);
  };
  cyc(m.problemLinks.filter((l) => l.kind !== 'same').map((l) => [l.up, l.down]), 'problem order');
  cyc(m.actionLinks.filter((l) => l.kind === 'pre').map((l) => [l.from, l.to]), 'action order');
  cyc(m.approachLinks.filter((l) => l.kind === 'pre').map((l) => [l.from, l.to]), 'approach order');
  // The order through questions (ADR-0053, ADR-0081): what a question needs first (actions and questions), the questions actions and approaches wait for, and the order between actions.
  // An approach stands for its actions: it leads to each action under it, and an approach needed first leads every action under it to the later approach.
  // Only a cycle through a question is told here; a cycle of actions alone is told above as action order. Each cycle is told once, by the set of what it passes
  {
    const g = new Map<string, string[]>();
    const edge = (a: string, b: string) => g.set(a, [...(g.get(a) ?? []), b]);
    for (const l of m.questionLinks) edge(l.from, l.to);
    for (const l of m.questionWaits) edge(l.from, l.to);
    for (const l of m.actionLinks) if (l.kind === 'pre') edge(l.from, l.to);
    for (const x of m.approaches) for (const a of tree.childrenOf(x.id)) edge(x.id, a);
    for (const l of m.approachLinks) if (l.kind === 'pre') for (const a of tree.actionsUnder(l.from)) edge(a.id, l.to);
    const told = new Set<string>();
    for (const q of [...new Set([...m.questionLinks.map((l) => l.to), ...m.questionWaits.map((l) => l.from)])].sort()) {
      // The shortest way back to the question, found breadth first
      const prev = new Map<string, string>();
      const queue = [q];
      let back: string | undefined;
      while (queue.length && !back) {
        const x = queue.shift()!;
        for (const y of g.get(x) ?? []) {
          if (y === q) { back = x; break; }
          if (!prev.has(y)) { prev.set(y, x); queue.push(y); }
        }
      }
      if (!back) continue;
      const path = [back];
      while (path[0] !== q) path.unshift(prev.get(path[0])!);
      const key = [...path].sort().join('|');
      if (told.has(key)) continue;
      told.add(key);
      err('cycle', `cycle in question order: ${[...path, q].join(' → ')}`, q);
    }
  }
  // Notices
  for (const p of m.problems) {
    // Also count actions under approaches, and approaches not split yet
    const acts = m.actions.some((a) => tree.problemOf(a) === p.id || a.also?.includes(p.id)) || m.approaches.some((x) => x.problem === p.id || x.also?.includes(p.id));
    const linked = m.problemLinks.some((l) => l.up === p.id || l.down === p.id) || m.goalLinks.some((l) => l.problem === p.id);
    const ins = links.to(p.id).length > 0;
    // A closed problem (resolved, archived) needs no actions
    if (p.status !== 'open') continue;
    if (!acts && !linked && !ins) warn('isolated_problem', `${p.id} has no links, insights or actions`, p.id);
    else if (!acts) warn('no_action', `${p.id} has no actions`, p.id);
  }
  // Many actions right under one open problem, not through an approach (ADR-0029): they may belong to separate concerns or share ways not drawn yet
  for (const p of m.problems) {
    if (p.status !== 'open') continue;
    const n = m.actions.filter((a) => a.problem === p.id && a.status !== 'dropped').length;
    if (n >= WIDE) warn('problem_wide', `${p.id} holds ${n} actions directly (they may belong to separate concerns: group the ones that share a way under an approach with chiken approach add and chiken action set <action> approach <approach>, or split the problem)`, p.id);
  }
  const loose = m.insights.filter((i) => !links.from(i.id).length).length;
  if (loose) f.push({ level: 'warn', code: 'loose_insights', msg: `insights not linked to anything: ${loose}`, tally: { of: 'loose_insights', n: loose } });
  // Links without a reason are reported only as a count (reasons are optional. ADR-0034)
  const bare = m.insightLinks.filter((l) => !l.reason).length;
  if (bare) f.push({ level: 'warn', code: 'link_without_reason', msg: `insight links without a reason: ${bare} of ${m.insightLinks.length} (chiken tag <insight> <target> --reason …)`, tally: { of: 'link_without_reason', n: bare } });
  return f;
}

// Whether an action holds its own grounds and why (no_basis, no_why, and noGrounds of show --gaps; ADR-0091): an action to do directly under a problem.
// Under an approach the approach holds them, directly under a keep goal none are needed, and one done, dropped or not chosen is not planned any more
export function needsOwnGrounds(a: { id: string; problem?: string; status: string }, tree: { optionState(id: string): string | undefined }): boolean {
  return a.problem !== undefined && (a.status === 'idea' || a.status === 'doing') && tree.optionState(a.id) !== 'notChosen';
}
