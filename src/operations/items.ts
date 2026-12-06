// Edits that work on any kind of item: setting a field, renaming, and removing with the references to it

import type { Edit, Fields, Snapshot } from '../store/store';
import { contentKey } from '../domain/fixed-values';
import { isNote, kindOf, noteList, retargetInsights, editInsight, today, touch } from './shared';
import type { ItemKind } from '../domain/ids';
import { linkGoal } from './links';
import { fail, notFound } from '../runtime/errors';

type Link = { id: string; kind: string; reason: string };

// Sets one field. Prose is edited in the body, so it is not handled here
export function set(e: Edit, s: Snapshot, id: string, field: string, value: string | string[] | undefined) {
  const R = e.fieldRules;
  // The settable fields are fixed per kind (so mistakes like writing kind on a problem cannot get in)
  const k = s.collections.some((c) => c.id === id) ? 'collection' : kindOf(s, id);
  if (!k) notFound(`not found: ${id}`);
  if (k === 'insight') fail(`change insight fields with insight set: ${id}`);
  if (k === 'collection') fail(`${id} is a collection and set cannot change it; edit its file directly`);
  const kk = k as Exclude<ItemKind, 'insight'>;
  if (!R.settable(kk, field)) fail(`fields you can set on ${id}: ${R.settableOf(kk).join(', ')} (edit text in the body; link insights to problems with tag${kk === 'problem' ? '; link goals with link --from <goal> --to <problem>' : ''})`);
  const val = R.value(kk, field, value);
  const bad = R.error(kk, field, val);
  if (bad) fail(bad);
  if (field === 'action' && value && !s.kb.actions.some((x) => x.id === value)) notFound(`no such action: ${value}`, String(value));
  if (field === 'option' && value && !s.kb.questions.some((x) => x.id === value)) notFound(`no such question: ${value}`, String(value));
  // An action and a question have one parent (ADR-0029, ADR-0053). Writing one of problem, approach or goal removes the other two
  const parents = ['problem', 'approach', 'goal'];
  const moving = (kk === 'action' || kk === 'question') && parents.includes(field) && !!value;
  // chosen is written only on a settled question: choosing settles it, and opening or dropping it clears what was chosen
  const choosing = kk === 'question' && field === 'chosen' && Array.isArray(val) && val.length > 0;
  const unsettling = kk === 'question' && field === 'status' && val !== 'settled';
  // A settled question tells what was decided or found out: what was chosen, or the answer (ADR-0083)
  if (kk === 'question' && field === 'status' && val === 'settled') {
    const q = s.kb.questions.find((x) => x.id === id);
    if (q && !q.chosen?.length && !q.answer?.trim()) fail(`${id} has nothing chosen and no answer: write what was decided or found out first (chiken question set ${id} answer …, or chiken question set ${id} chosen <option>,…)`);
  }
  // An open goal is written as no status (ADR-0074)
  const opening = kk === 'goal' && field === 'status' && val === 'open';
  // Changing the kind of an action between change and study or try renames the heading of its content (ADR-0086)
  if (kk === 'action' && field === 'kind') {
    const H = s.headings.action;
    const from = H[contentKey(s.kb.actions.find((x) => x.id === id)?.kind)];
    const to = H[contentKey(String(val))];
    if (from !== to) e.update(id, () => {}, { body: (b) => b.replace(new RegExp(`^## ${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ \\t]*$`, 'm'), `## ${to}`) });
  }
  touch(e, s, id, (fm) => {
    if (moving) for (const f of parents) if (f !== field) delete fm[f];
    fm[field] = Array.isArray(val) ? (val.length ? val : undefined) : val === '' ? undefined : val;
    if (choosing) fm.status = 'settled';
    if (unsettling) delete fm.chosen;
    if (opening) delete fm.status;
  });
  return { id, field, value: val };
}

// Renames a goal, problem, approach, action or question: changes the heading on the first line of the body and the name it is kept under, and repoints links to it. The ID stays.
// Names with origin: self are the user's own words, so they change only with force
export function rename(e: Edit, s: Snapshot, id: string, name: string, force = false) {
  const k = kindOf(s, id);
  if (!isNote(k)) return fail('only goals, problems, approaches, actions and questions can be renamed');
  const item = noteList(s, k).find((x) => x.id === id)!;
  if (item.origin === 'self' && !force) fail(`${id} was named by its owner (origin: self); add force to rename it`);
  if (!/^#\s+.+$/m.test(e.body(id))) fail(`${id} has no heading in its body`);
  const r = e.rename(id, name, (fm: Fields) => { fm.updated = today(); }, { body: (b) => b.replace(/^#\s+.+$/m, `# ${name}`) });
  return { id, name, file: r.file, relinked: r.relinked };
}

// Removes a goal, problem, approach, action, question or insight along with references to it. Stops if an action, approach or question has it as its main parent.
// With into, the insight links to it move to that item, reasons and all (as fold and promote move them). Links that other items hold to it are dropped,
// which the transaction stops unless forced (ADR-0066), so the user sees them first
export function rm(e: Edit, s: Snapshot, id: string, into?: string) {
  const k = kindOf(s, id);
  const m = s.kb;
  if (into !== undefined) {
    if (k === 'insight') fail('an insight is removed with its own links; --into moves the insight links to an item, so it is for goals, problems, approaches, actions and questions');
    if (into === id) fail('cannot move the insight links of an item into itself');
    const ik = kindOf(s, into);
    if (!ik) notFound(`not found: ${into}`, into);
    if (!isNote(ik)) fail(`insight links can move to a goal, problem, approach, action or question: ${into}`);
  }
  const target = into ?? null;
  const touchedIds: string[] = [];
  const dropNeeds = (owner: string, from: string) => touch(e, s, owner, (fm) => { fm.needs = ((fm.needs as Link[]) ?? []).filter((x) => x.id !== from); });
  // Questions (ADR-0053): a parent with questions under it stops like one with actions; a removed option leaves the questions that chose it or waited for it
  const questionsUnder = m.questions.filter((q) => q.goal === id || q.problem === id || q.approach === id).map((q) => q.id);
  if (questionsUnder.length) fail(`${id} holds questions: ${questionsUnder.join(' ')} (move them or remove them first)`);
  const dropFromQuestions = () => {
    for (const q of m.questions.filter((x) => x.chosen?.includes(id) || m.questionLinks.some((l) => l.to === x.id && l.from === id))) {
      touch(e, s, q.id, (fm) => {
        const chosen = ((fm.chosen as string[] | undefined) ?? []).filter((x) => x !== id);
        fm.chosen = chosen.length ? chosen : undefined;
        const needs = ((fm.needs as Link[] | undefined) ?? []).filter((x) => x.id !== id);
        fm.needs = needs.length ? needs : undefined;
      });
      touchedIds.push(q.id);
    }
  };
  // What moves the end conditions of a removed goal or approach no longer does (ADR-0085)
  if (k === 'goal' || k === 'approach') for (const from of new Set(m.serveLinks.filter((l) => l.to.startsWith(`${id}#`)).map((l) => l.from))) {
    if (from === id) continue;
    touch(e, s, from, (fm) => { const xs = ((fm.serves as (string | { id: string })[] | undefined) ?? []).filter((x) => !(typeof x === 'string' ? x : x.id).startsWith(`${id}#`)); fm.serves = xs.length ? xs : undefined; });
    touchedIds.push(from);
  }
  if (k === 'goal') {
    const owners = m.actions.filter((a) => a.goal === id).map((a) => a.id);
    if (owners.length) fail(`${id} holds actions directly: ${owners.join(' ')} (move them or remove them first)`);
    for (const l of m.goalLinks.filter((x) => x.goal === id)) { linkGoal(e, s, id, l.problem, null); touchedIds.push(l.problem); }
    touchedIds.push(...retargetInsights(e, s, id, target));
    e.remove(id);
  } else if (k === 'approach') {
    const owners = m.actions.filter((a) => a.approach === id).map((a) => a.id);
    if (owners.length) fail(`${id} holds actions: ${owners.join(' ')} (move them or remove them first)`);
    for (const l of m.approachLinks.filter((x) => x.from === id)) { dropNeeds(l.to, id); touchedIds.push(l.to); }
    dropFromQuestions();
    touchedIds.push(...retargetInsights(e, s, id, target));
    e.remove(id);
  } else if (k === 'problem') {
    const owners = [...m.actions.filter((a) => a.problem === id), ...m.approaches.filter((x) => x.problem === id)].map((a) => a.id);
    if (owners.length) fail(`${id} is the main problem of: ${owners.join(' ')} (move them to another problem or remove them first)`);
    for (const x of m.approaches.filter((y) => y.also?.includes(id))) { touch(e, s, x.id, (fm) => { fm.also = ((fm.also as string[]) ?? []).filter((y) => y !== id); }); touchedIds.push(x.id); }
    for (const p of m.problemLinks.filter((l) => l.up === id)) { touch(e, s, p.down, (fm) => { fm.before = ((fm.before as Link[]) ?? []).filter((x) => x.id !== id); }); touchedIds.push(p.down); }
    for (const a of m.actions.filter((x) => x.also?.includes(id))) { touch(e, s, a.id, (fm) => { fm.also = ((fm.also as string[]) ?? []).filter((x) => x !== id); }); touchedIds.push(a.id); }
    touchedIds.push(...retargetInsights(e, s, id, target));
    e.remove(id);
  } else if (k === 'action') {
    for (const l of m.actionLinks.filter((x) => x.from === id)) { dropNeeds(l.to, id); touchedIds.push(l.to); }
    dropFromQuestions();
    touchedIds.push(...retargetInsights(e, s, id, target));
    e.remove(id);
  } else if (k === 'question') {
    for (const x of [...m.approaches, ...m.actions].filter((y) => y.option === id)) { touch(e, s, x.id, (fm) => { delete fm.option; }); touchedIds.push(x.id); }
    // The actions that waited for it (ADR-0081)
    for (const l of m.questionWaits.filter((x) => x.from === id)) {
      touch(e, s, l.to, (fm) => { const needs = ((fm.needs as Link[] | undefined) ?? []).filter((x) => x.id !== id); fm.needs = needs.length ? needs : undefined; });
      touchedIds.push(l.to);
    }
    dropFromQuestions();
    touchedIds.push(...retargetInsights(e, s, id, target));
    e.remove(id);
  } else if (k === 'insight') {
    editInsight(e, id, (it, list) => { list.splice(list.indexOf(it), 1); });
  } else fail(`only goals, problems, approaches, actions, questions and insights can be removed: ${id}`);
  return { id, kind: k, touched: touchedIds, into };
}
