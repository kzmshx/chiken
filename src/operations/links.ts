// Links: the order of problems, approaches and actions, goals bundling problems (ADR-0029), links between sources (ADR-0018), and insight links (ADR-0034)

import type { Edit, Snapshot } from '../store/store';
import { editInsight, kindOf, reasonOf, toEntry, toId, touch, type ToEntry } from './shared';
import { fail, notFound } from '../runtime/errors';
import { endOf, isEndRef } from '../domain/ends';

type Link = { id: string; kind: string; reason: string };
type LinkInput = { kind?: string; reason?: string; main?: boolean } | null;

// Links or unlinks problems (before of the later problem), approaches and actions (needs of the later one), what a question waits for (needs of the question, ADR-0053),
// a question an action or an approach waits for (needs of the action or approach, ADR-0081) or sources (refs of the referring side).
// A goal-to-problem link is written with a reason to the problem's goals (ADR-0029). main makes that goal the main one (first in the list)
export function link(e: Edit, s: Snapshot, later: string, earlier: string, l: LinkInput) {
  if (isEndRef(later)) return linkServe(e, s, earlier, later, l);
  if (s.sourceIds.has(later) && s.sourceIds.has(earlier)) return linkSources(e, s, earlier, later, l);
  if (kindOf(s, earlier) === 'goal' && kindOf(s, later) === 'problem') return linkGoal(e, s, earlier, later, l);
  const k = kindOf(s, later);
  const ek = kindOf(s, earlier);
  const toQuestion = k === 'question' && (ek === 'action' || ek === 'question');
  const waits = (k === 'action' || k === 'approach') && ek === 'question';
  if (!toQuestion && !waits && (k !== ek || (k !== 'problem' && k !== 'action' && k !== 'approach'))) fail(`link problems to problems, approaches to approaches, actions to actions, sources to sources, a goal to a problem, an action or question to the question that waits for it, or a question to the action or approach that waits for it (got ${earlier} and ${later}; check that they exist with chiken show)`);
  // Only problems ease or are the same; between the others, the only link is "needed first" (ADR-0053). Say what to use instead, and that link rewrites, so no unlink is needed
  if (l?.kind && l.kind !== 'pre' && k !== 'problem') fail(`between ${k === 'question' ? 'an action or question and a question' : waits ? `a question and an ${k}` : `${k}s`} there is only pre (needed first), not ${l.kind}. Leave out --kind, or pass --kind pre. For alternatives, make a question and set option on each (chiken question add, then chiken ${k === 'question' ? 'action' : k} set <ID> option <question>). To change a link, run link again: it rewrites the link between the same two items, so no unlink is needed`);
  if (later === earlier) fail('cannot link an item to itself');
  const field = k === 'problem' ? 'before' : 'needs';
  touch(e, s, later, (fm) => {
    const xs = ((fm[field] as Link[] | undefined) ?? []).filter((x) => x.id !== earlier);
    if (l) xs.push({ id: earlier, kind: l.kind ?? 'pre', reason: l.reason ?? fail('a reason is required to link') });
    fm[field] = xs;
  });
  return { from: earlier, to: later, field };
}

// Which end condition an action or approach moves (ADR-0085), written in serves of the action or approach. The reason is optional
export function linkServe(e: Edit, s: Snapshot, from: string, ref: string, l: LinkInput) {
  const k = kindOf(s, from);
  if (k !== 'action' && k !== 'approach') fail(`only an action or an approach moves an end condition: ${from}`);
  const end = endOf(ref)!;
  const owner = [...s.kb.goals, ...s.kb.approaches].find((x) => x.id === end.owner) ?? notFound(`not found: ${end.owner}`, end.owner);
  if (l && !owner.ends?.some((c) => c.n === end.n)) fail(`${end.owner} has no end condition ${end.n} (its conditions: ${owner.ends?.map((c) => c.n).join(', ') || 'none; write them as a numbered list under its "done when" section'})`);
  if (owner.id === from) fail('an approach does not move its own end conditions; its actions do');
  if (l?.kind) fail(`a link to an end condition has no kind: ${l.kind}`);
  type S = string | { id: string; reason?: string };
  touch(e, s, from, (fm) => {
    const cur = (fm.serves as S[] | undefined) ?? [];
    const old = cur.find((x) => (typeof x === 'string' ? x : x.id) === ref);
    const xs = cur.filter((x) => x !== old);
    if (l) {
      const reason = l.reason ?? (old && typeof old !== 'string' ? old.reason : undefined);
      xs.push(reason ? { id: ref, reason } : ref);
    }
    fm.serves = xs.length ? xs : undefined;
  });
  return { from, to: ref, field: 'serves' };
}

export function linkGoal(e: Edit, s: Snapshot, goal: string, problem: string, l: LinkInput) {
  if (l?.kind && l.kind !== 'goal') fail(`a link from a goal to a problem has no kind (or kind goal): ${l.kind}`);
  type GL = { id: string; reason: string };
  touch(e, s, problem, (fm) => {
    const cur = (fm.goals as GL[] | undefined) ?? [];
    const at = cur.findIndex((x) => x.id === goal);
    let xs = cur.filter((x) => x.id !== goal);
    if (l) {
      const reason = l.reason ?? (at >= 0 ? cur[at].reason : fail('a reason is required to link a goal and a problem (why the problem stands in the way of the goal)'));
      const entry = { id: goal, reason };
      xs = l.main ? [entry, ...xs] : at >= 0 ? [...xs.slice(0, at), entry, ...xs.slice(at)] : [...xs, entry];
    }
    fm.goals = xs.length ? xs : undefined;
  });
  return { from: goal, to: problem, field: 'goals' };
}

// Links between sources (ADR-0018). refer is written to refs of the referring side (from). same has no direction and is written on the from side.
// Unlinking removes it from whichever side it is written on
export function linkSources(e: Edit, s: Snapshot, from: string, to: string, l: { kind?: string; reason?: string } | null) {
  if (from === to) fail('cannot link an item to itself');
  const kind = l?.kind ?? 'refer';
  if (l && kind !== 'refer' && kind !== 'same') fail(`a link between sources is refer (one refers to the other) or same (same topic): ${kind}`);
  type Ref = { id: string; kind: string; reason?: string };
  const drop = (owner: string, other: string, kinds: string[]) => {
    const refs = (e.fields(owner).refs as Ref[] | undefined) ?? [];
    if (!refs.some((r) => r.id === other && kinds.includes(r.kind))) return;
    touch(e, s, owner, (f) => { f.refs = ((f.refs as Ref[] | undefined) ?? []).filter((r) => !(r.id === other && kinds.includes(r.kind))); });
  };
  if (!l) {
    drop(from, to, ['refer', 'same']);
    drop(to, from, ['same']);
    return { from, to, field: 'refs' };
  }
  if (kind === 'same') drop(to, from, ['same']);
  touch(e, s, from, (fm) => {
    const refs = ((fm.refs as Ref[] | undefined) ?? []).filter((r) => !(r.id === to && r.kind === kind));
    refs.push({ id: to, kind, ...(l.reason ? { reason: l.reason } : {}) });
    fm.refs = refs;
  });
  return { from, to, kind, field: 'refs' };
}

// Tags or untags an insight to goals, problems, approaches and actions (ADR-0034). With reason, every add gets that reason (overwriting it if already tagged).
// Re-tagging without a reason keeps the existing reason (and its writer). created holds IDs of items just created in the same transaction.
// by is the reason's writer, ai only when AI writes it. A reason given without by becomes the user's own and the AI mark is removed (ADR-0038)
// from moves a link: the insight is unlinked from it, and the targets added take its reason (and its mark) unless a reason is given
export function tag(e: Edit, s: Snapshot, ref: string, add: string[], remove: string[] = [], reason?: string, created: string[] = [], by?: 'ai', from?: string) {
  if (by && !reason) fail('--by ai marks a reason written by AI; give the reason with --reason');
  if (from && add.includes(from)) fail(`${from} is both where the link moves from and to`);
  const known = new Set([...s.kb.goals, ...s.kb.problems, ...s.kb.approaches, ...s.kb.actions, ...s.kb.questions].map((x) => x.id).concat(created));
  for (const t of add) {
    // An end condition of a goal or approach (ADR-0093): the condition has to be in its "done when" list
    const end = endOf(t);
    if (!end) { if (!known.has(t)) notFound(`no such goal, problem, approach, action or question: ${t}`, t); continue; }
    const owner = [...s.kb.goals, ...s.kb.approaches].find((x) => x.id === end.owner) ?? notFound(`no such goal or approach: ${end.owner}`, end.owner);
    if (!owner.ends?.some((c) => c.n === end.n)) fail(`${end.owner} has no end condition ${end.n} (its conditions: ${owner.ends?.map((c) => c.n).join(', ') || 'none; write them as a numbered list under its "done when" section'})`);
  }
  let out: ToEntry[] = [];
  editInsight(e, ref, (it) => {
    const was = (it.to as ToEntry[] | undefined) ?? [];
    const moved = from === undefined ? undefined : was.find((t) => toId(t) === from);
    if (from !== undefined && !moved) fail(`${ref} is not linked to ${from} (it is linked to: ${was.map(toId).join(', ') || 'nothing'})`);
    const carried = moved ? reasonOf(moved) : undefined;
    out = was.filter((t) => !remove.includes(toId(t)) && toId(t) !== from);
    for (const t of add) {
      const i = out.findIndex((x) => toId(x) === t);
      const keep = i >= 0 ? reasonOf(out[i]) : undefined;
      const next = reason ? toEntry(t, reason, by) : carried?.reason ? toEntry(t, carried.reason, carried.by) : toEntry(t, keep?.reason, keep?.by);
      if (i >= 0) out[i] = next;
      else out.push(next);
    }
    if (out.length) it.to = out;
    else delete it.to;
  });
  return { id: ref, to: out.map((t) => (typeof t === 'string' ? { id: t } : t)) };
}
