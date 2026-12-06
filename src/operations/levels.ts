// Goals, problems, approaches and actions (ADR-0029): adding them, raising an action to an approach, and folding an action into another

import type { Edit, Fields, Snapshot } from '../store/store';
import { catalogOf } from '../i18n';
import { problemOfAction } from '../domain/levels';
import { addLineage, editInsight, isNote, kindOf, nextId, reasonOf, retargetInsights, toEntry, toId, today, touch, type ToEntry } from './shared';
import { SECTION_KEYS, contentKey } from '../domain/fixed-values';
import { fail, notFound } from '../runtime/errors';

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Removes the "## heading" section of the body (up to the next ## heading)
const dropSection = (body: string, h: string) => body.replace(new RegExp(`^## ${escRe(h)}\\s*\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`, 'm'), '');
// Appends to the end of the "## heading" section of the body, creating the section at the end if missing
function appendToSection(body: string, h: string, text: string): string {
  const m = new RegExp(`^## ${escRe(h)}\\s*\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`, 'm').exec(body);
  if (!m) return `${body.replace(/\s*$/, '')}\n\n## ${h}\n\n${text.trim()}\n`;
  const end = m.index + m[0].length;
  return `${body.slice(0, m.index)}${m[0].replace(/\s*$/, '')}\n\n${text.trim()}\n${end < body.length ? '\n' : ''}${body.slice(end)}`;
}

// Rewrites the "## heading" section of the body with text, adding it at the end if missing. Empty text removes the section
function replaceSection(body: string, h: string, text: string): string {
  if (!text.trim()) return `${dropSection(body, h).replace(/\s*$/, '')}\n`;
  const m = new RegExp(`^## ${escRe(h)}\\s*\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`, 'm').exec(body);
  if (!m) return `${body.replace(/\s*$/, '')}\n\n## ${h}\n\n${text.trim()}\n`;
  const end = m.index + m[0].length;
  return `${body.slice(0, m.index)}## ${h}\n\n${text.trim()}\n${end < body.length ? '\n' : ''}${body.slice(end)}`;
}

// Puts the "## from" section under the heading to: renamed in place when there is no "## to" section, removed when there is
function moveHeading(body: string, from: string, to: string): string {
  const has = (h: string) => new RegExp(`^## ${escRe(h)}[ \\t]*$`, 'm').test(body);
  if (!has(from)) return body;
  return has(to) ? dropSection(body, from) : body.replace(new RegExp(`^## ${escRe(from)}[ \\t]*$`, 'm'), `## ${to}`);
}

// The sections that hold the user's own words on an item with origin: self. An AI does not rewrite them without --force
const OWN_WORDS: Partial<Record<keyof typeof SECTION_KEYS, readonly string[]>> = { problem: ['now', 'concern', 'own'] };

// Writes one section of the body of a goal, problem, approach, action or question, so it can be written and rewritten from the CLI and apply like a field (ADR-0083). Empty text removes the section
export function setSection(e: Edit, s: Snapshot, id: string, key: string, text: string, force = false) {
  const k = kindOf(s, id);
  if (!k || !(k in SECTION_KEYS)) notFound(`not found: ${id}`, id);
  const kk = k as keyof typeof SECTION_KEYS;
  const keys = SECTION_KEYS[kk] as readonly string[];
  if (!keys.includes(key)) fail(`sections of ${id}: ${keys.join(', ')}`);
  const item = [...s.kb.goals, ...s.kb.problems, ...s.kb.approaches, ...s.kb.actions, ...s.kb.questions].find((x) => x.id === id);
  if (!force && item?.origin === 'self' && OWN_WORDS[kk]?.includes(key)) fail(`${id} has origin: self and its "${key}" section is in the user's own words; add --force only when the user asked for this change`);
  // The content of an action is one section whose heading follows its kind (ADR-0086): verify and change both write it, and the heading of the other kind
  // is removed, so content written under the wrong heading (content_heading) moves under the right one
  const act = kk === 'action' ? s.kb.actions.find((x) => x.id === id) : undefined;
  const content = act && (key === 'verify' || key === 'change') ? contentKey(act.kind) : undefined;
  const H = s.headings[kk] as Record<string, string>;
  const h = H[content ?? key];
  const other = content && H[content === 'change' ? 'verify' : 'change'];
  // The current state, concerns and own view of a problem are read as a bulleted list: lines written without bullets become one item each
  const listed = kk === 'problem' && ['now', 'concern', 'own'].includes(key) && text.trim() && !/^\s*[-*] /m.test(text) ? text.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => `- ${x}`).join('\n') : text;
  e.update(id, (f) => { if (isNote(kk)) f.updated = today(); }, { body: (b) => replaceSection(other && other !== h ? moveHeading(b, other, h) : b, h, listed) });
  return { id, field: key, value: listed.trim() };
}

// With goal, ties it to that goal in the same edit (ADR-0037. Goal links are written to the problem's goals)
// extra holds fields written by the commands that make a problem out of another (problem split: goals, before, groups and lineage)
export function newProblem(e: Edit, s: Snapshot, a: { name: string; area: string; now: string[]; why?: string; origin?: string; goal?: { id: string; reason: string }; cost?: string; outsideCost?: string; risk?: string }, extra: Fields = {}) {
  if (!a.now.length) fail('the current state (now) is required');
  const value = (f: 'cost' | 'outsideCost' | 'risk', v: string | undefined) => {
    const x = e.fieldRules.value('problem', f, v);
    const bad = e.fieldRules.error('problem', f, x);
    return bad ? fail(bad) : x;
  };
  const cost = value('cost', a.cost);
  const outsideCost = value('outsideCost', a.outsideCost);
  const risk = value('risk', a.risk);
  if (a.goal && !s.kb.goals.some((g) => g.id === a.goal!.id)) notFound(`no such goal: ${a.goal.id}`, a.goal.id);
  const id = nextId(s, 'problem');
  const H = s.headings.problem;
  const file = e.create('problem', id, a.name, { id, area: a.area, origin: a.origin ?? 'ai', goals: a.goal ? [a.goal] : undefined, cost, outsideCost, risk, ...extra, updated: today() }, `# ${a.name}\n\n## ${H.now}\n\n${a.now.map((t) => `- ${t}`).join('\n')}\n${a.why ? `\n## ${H.why}\n\n${a.why}\n` : ''}`);
  return { id, file };
}

// One main parent (problem, approach or goal). Directly under an approach or a keep goal, no "why it may work" section is written (the approach holds it, or none is needed)
export function newAction(e: Edit, s: Snapshot, a: { name: string; problem?: string; approach?: string; goal?: string; kind: string; also?: string[]; sp?: string; milestone?: string; tickets?: string[]; verify?: string; until?: string; why?: string; origin?: string }, extra: Fields = {}) {
  const parents = [a.problem, a.approach, a.goal].filter(Boolean);
  if (parents.length !== 1) fail(`give exactly one of --problem, --approach and --goal (got ${parents.length})`);
  const R = e.fieldRules;
  const sp = R.value('action', 'sp', a.sp);
  const bad = R.error('action', 'sp', sp) ?? R.error('action', 'milestone', a.milestone) ?? R.error('action', 'tickets', a.tickets);
  if (bad) fail(bad);
  const id = nextId(s, 'action');
  const H = s.headings.action;
  const why = a.problem || a.why ? `\n## ${H.why}\n\n${a.why ?? ''}\n` : '';
  const file = e.create('action', id, a.name, { id, kind: a.kind, origin: a.origin ?? 'ai', problem: a.problem, approach: a.approach, goal: a.goal, also: a.also, sp, milestone: a.milestone, tickets: a.tickets?.length ? a.tickets : undefined, ...extra, updated: today() }, `# ${a.name}\n\n## ${H[contentKey(a.kind)]}\n\n${a.verify ?? ''}\n\n## ${H.until}\n\n${a.until ?? ''}\n${why}`);
  return { id, file };
}

// Goal (ADR-0029). The body holds the target state. What is still unknown is held by questions under the goal (ADR-0053)
export function newGoal(e: Edit, s: Snapshot, a: { name: string; kind: string; state?: string; origin?: string }) {
  const bad = e.fieldRules.error('goal', 'kind', a.kind);
  if (bad) fail(bad);
  const id = nextId(s, 'goal');
  const H = s.headings.goal;
  const file = e.create('goal', id, a.name, { id, kind: a.kind, origin: a.origin ?? 'ai', updated: today() }, `# ${a.name}\n\n## ${H.state}\n\n${a.state ?? ''}\n`);
  return { id, file };
}

// Approach (ADR-0029). Sits under a problem; the body holds why it may work
export function newApproach(e: Edit, s: Snapshot, a: { name: string; problem: string; also?: string[]; why?: string; origin?: string }) {
  const id = nextId(s, 'approach');
  const H = s.headings.approach;
  const file = e.create('approach', id, a.name, { id, origin: a.origin ?? 'ai', problem: a.problem, also: a.also, updated: today() }, `# ${a.name}\n\n## ${H.why}\n\n${a.why ?? ''}\n`);
  return { id, file };
}

// Question (ADR-0053). The parent is one of a goal, a problem or an approach. The body holds the criteria; the answer is written when it is settled
export function newQuestion(e: Edit, s: Snapshot, a: { name: string; goal?: string; problem?: string; approach?: string; criteria?: string; origin?: string }) {
  const parents = { goal: a.goal, problem: a.problem, approach: a.approach };
  const given = Object.entries(parents).filter(([, v]) => v);
  if (given.length !== 1) fail('a question has exactly one parent: a goal, a problem or an approach');
  const [field, parent] = given[0];
  const kinds = { goal: s.kb.goals, problem: s.kb.problems, approach: s.kb.approaches } as const;
  if (!kinds[field as keyof typeof kinds].some((x) => x.id === parent)) notFound(`no such ${field}: ${parent}`, parent);
  const id = nextId(s, 'question');
  const H = s.headings.question;
  const file = e.create('question', id, a.name, { id, origin: a.origin ?? 'ai', [field]: parent, updated: today() }, `# ${a.name}\n${a.criteria ? `\n## ${H.criteria}\n\n${a.criteria}\n` : ''}`);
  return { id, file };
}

// Promotes an action to an approach (ADR-0029). The new approach takes over the name, why it may work, problem, groups, origin, and the insight links that supported the action.
// The original action keeps its ID, status, what to verify, done-when, steps, needs and records, and becomes the first PBI under the approach.
// With name, the original action is renamed to it (origin: self needs force)
export function promote(e: Edit, s: Snapshot, id: string, name?: string, force = false) {
  const a = s.kb.actions.find((x) => x.id === id) ?? notFound(`no such action: ${id}`, id);
  if (a.problem === undefined) fail(`${id} is not directly under a problem (${a.approach ? `it is under ${a.approach}` : `it is under ${a.goal}`}); only an action under a problem can become an approach`);
  if (name && a.origin === 'self' && !force) fail(`${id} was named by its owner (origin: self); add force to rename it`);
  const H = s.headings;
  const why = e.section(id, H.action.why);
  const ap = nextId(s, 'approach');
  // The approach is made by the promotion: AI may rename it, while the first PBI keeps the owner's name and origin (so the two can be told apart without force)
  const approachFile = e.create('approach', ap, a.name, { id: ap, origin: 'ai', problem: a.problem, also: a.also, option: a.option, groups: a.groups, lineage: [{ id, how: 'promote', date: today() }], updated: today() }, `# ${a.name}\n\n## ${H.approach.why}\n\n${why ?? ''}\n`, { mustBeNew: true });
  const r = e.rename(id, name, (fm) => {
    delete fm.problem;
    delete fm.also;
    // The approach holds the hypothesis, so it becomes the option of the question instead (ADR-0053)
    delete fm.option;
    fm.approach = ap;
    fm.updated = today();
  }, { body: (b) => { const nb = dropSection(b, H.action.why); return name ? nb.replace(/^#\s+.+$/m, `# ${name}`) : nb; } });
  if (a.option) {
    for (const q of s.kb.questions.filter((x) => x.chosen?.includes(id))) touch(e, s, q.id, (fm) => { fm.chosen = ((fm.chosen as string[]) ?? []).map((x) => (x === id ? ap : x)); });
  }
  const insights = retargetInsights(e, s, id, ap);
  return { id, approach: ap, insights, approachFile, file: r.file, relinked: r.relinked };
}

// Splits the first step off an action that is too big: adds an AI action under the same parent and in the same milestone, and makes it needed first by the action.
// The action keeps its name, ID, status and origin, so an action the owner named can be split without force (ADR-0029)
export function split(e: Edit, s: Snapshot, id: string, a: { name: string; kind?: string; sp?: string; reason?: string }) {
  const x = s.kb.actions.find((y) => y.id === id) ?? notFound(`no such action: ${id}`, id);
  if (x.status === 'done' || x.status === 'dropped') fail(`${id} is ${x.status}; split an action that is still to do`);
  const r = newAction(e, s, { name: a.name, problem: x.problem, approach: x.approach, goal: x.goal, kind: a.kind ?? x.kind, sp: a.sp, milestone: x.milestone, origin: 'ai' }, { lineage: [{ id, how: 'split', date: today() }] });
  // Written as the action's needs directly: the new action is not in the snapshot the link checks read
  touch(e, s, id, (fm) => { fm.needs = [...((fm.needs as { id: string }[] | undefined) ?? []), { id: r.id, kind: 'pre', reason: a.reason ?? catalogOf(s.lang).write.splitFrom(id) }]; });
  return { id: r.id, file: r.file, from: id };
}

// Folds an action into the steps of another action (ADR-0029). Copies its body under a subheading in the target's steps, moves its supporting insight links and needs,
// repoints whatever points to it (needs of other actions, action of records, wiki links) to the target, and removes the folded action
export function fold(e: Edit, s: Snapshot, id: string, into: string, force = false) {
  const m = s.kb;
  const a = m.actions.find((x) => x.id === id) ?? notFound(`no such action: ${id}`, id);
  const t = m.actions.find((x) => x.id === into) ?? notFound(`no such action: ${into}`, into);
  if (id === into) fail('cannot fold an action into itself');
  if (a.origin === 'self' && !force) fail(`${id} is the owner's action (origin: self); add force to fold it (its name and body are kept in the steps of ${into})`);
  const H = s.headings.action;
  // Body to fold: without the title line, headings demoted by two levels
  const body = e.body(id).replace(/^#\s+.*\n+/m, '').replace(/^(#{2,4}) /gm, '##$1 ').trim();
  const step = `### ${a.name}${catalogOf(s.lang).write.foldedFrom(id)}${body ? `\n\n${body}` : ''}`;
  type L = { id: string; kind: string; reason: string };
  const pa = problemOfAction(m.approaches, a);
  const pt = problemOfAction(m.approaches, t);
  e.update(into, (fm) => {
    const also = new Set((fm.also as string[] | undefined) ?? []);
    for (const p of [pa, ...(a.also ?? [])]) if (p && p !== pt) also.add(p);
    if (also.size) fm.also = [...also];
    // Move the folded action's needs, leaving out the target itself and anything pointing to the folded action (it would point to itself)
    const needs = ((fm.needs as L[] | undefined) ?? []).filter((x) => x.id !== id);
    for (const l of [...m.actionLinks, ...m.questionWaits].filter((x) => x.to === id && x.from !== into)) if (!needs.some((x) => x.id === l.from)) needs.push({ id: l.from, kind: l.kind, reason: l.reason });
    fm.needs = needs.length ? needs : undefined;
    // An option folded into an action that is no option yet makes the target the option, so the question keeps its choice (ADR-0053)
    if (a.option && !fm.option) fm.option = a.option;
    // The end conditions it moved, the target now moves (ADR-0085)
    const serves = (fm.serves as (string | { id: string; reason?: string })[] | undefined) ?? [];
    for (const l of m.serveLinks.filter((x) => x.from === id)) if (!serves.some((x) => (typeof x === 'string' ? x : x.id) === l.to)) serves.push(l.reason ? { id: l.to, reason: l.reason } : l.to);
    if (serves.length) fm.serves = serves;
    addLineage(fm, id, 'fold');
    fm.updated = today();
  }, { body: (b) => appendToSection(b, H.steps, step) });
  const touched: string[] = [into, ...retargetInsights(e, s, id, into)];
  // needs of other actions: repoint the folded action to the target
  for (const l of m.actionLinks.filter((x) => x.from === id && x.to !== into)) {
    touch(e, s, l.to, (fm) => {
      const xs = (fm.needs as L[] | undefined) ?? [];
      const has = xs.some((x) => x.id === into);
      fm.needs = xs.flatMap((x) => (x.id !== id ? [x] : has ? [] : [{ ...x, id: into }]));
    });
    touched.push(l.to);
  }
  // action of records
  for (const x of m.sources.filter((y) => y.action === id)) { touch(e, s, x.id, (fm) => { fm.action = into; }); touched.push(x.id); }
  // Questions that wait for the folded action or chose it now point to the target (ADR-0053)
  for (const q of m.questions.filter((x) => x.chosen?.includes(id) || m.questionLinks.some((l) => l.to === x.id && l.from === id))) {
    touch(e, s, q.id, (fm) => {
      const swap = (xs: string[]) => [...new Set(xs.map((x) => (x === id ? into : x)))];
      if (Array.isArray(fm.chosen)) fm.chosen = swap(fm.chosen as string[]);
      const needs = (fm.needs as L[] | undefined) ?? [];
      const has = needs.some((x) => x.id === into);
      if (needs.length) fm.needs = needs.flatMap((x) => (x.id !== id ? [x] : has ? [] : [{ ...x, id: into }]));
    });
    touched.push(q.id);
  }
  const relinked = e.relink(id, into);
  e.remove(id);
  return { id, into, touched, relinked };
}

type Link = { id: string; kind: string; reason: string };
type GoalEntry = { id: string; reason: string };

// Splits a problem that holds separate concerns (ADR-0084): adds a problem in the same area with the given actions, approaches and questions moved to it.
// It takes the goals of the problem with their reasons (goals narrows them; an empty list binds none), the insight links named in insights with their reasons,
// and the problem links between the problem and those named in links. The problem keeps its name, body and the rest, so an owner's problem can be split without force
export function splitProblem(e: Edit, s: Snapshot, id: string, a: { name: string; origin: string; now: string[]; why?: string; actions: string[]; approaches: string[]; questions: string[]; insights: string[]; links: string[]; goals?: string[]; area?: string; cost?: string; outsideCost?: string; risk?: string }) {
  const m = s.kb;
  const p = m.problems.find((x) => x.id === id) ?? notFound(`no such problem: ${id}`, id);
  if (!a.actions.length && !a.approaches.length && !a.questions.length) fail(`name what moves to the new problem with --actions, --approaches or --questions`);
  for (const x of a.actions) if (m.actions.find((y) => y.id === x)?.problem !== id) fail(`${x} is not an action directly under ${id} (an action under an approach moves with the approach)`);
  for (const x of a.approaches) if (m.approaches.find((y) => y.id === x)?.problem !== id) fail(`${x} is not an approach of ${id}`);
  const goalsOf = m.goalLinks.filter((l) => l.problem === id).map((l) => ({ id: l.goal, reason: l.reason }));
  // A question under the problem moves, and so does one directly under a goal the problem is bound to (its options or inputs may be what moves)
  for (const x of a.questions) {
    const q = m.questions.find((y) => y.id === x);
    if (q?.problem !== id && !(q?.goal && goalsOf.some((g) => g.id === q.goal))) fail(`${x} is not a question under ${id} or directly under one of its goals (move it on its own with chiken question set ${x} problem <problem>)`);
  }
  for (const r of a.insights) if (!m.insightLinks.some((l) => l.insight === r && l.to === id)) fail(`${r} is not linked to ${id}`);
  for (const q of a.links) if (!m.problemLinks.some((l) => (l.up === id && l.down === q) || (l.up === q && l.down === id))) fail(`${q} has no link with ${id}`);
  // --goals G01=<reason> binds the goal with a reason of its own: the reason of the problem it was split from is about the other concern
  const named = (a.goals ?? []).map((x) => { const i = x.indexOf('='); return i < 0 ? { id: x } : { id: x.slice(0, i).trim(), reason: x.slice(i + 1).trim() }; });
  for (const g of named) if (!goalsOf.some((x) => x.id === g.id)) fail(`${g.id} is not a goal of ${id}`);
  const goals = a.goals ? named.map((g) => ({ id: g.id, reason: g.reason || goalsOf.find((x) => x.id === g.id)!.reason })) : goalsOf;
  if (a.area && !s.kb.areas.some((x) => x.id === a.area)) fail(`no such area: ${a.area} (areas: ${s.kb.areas.map((x) => x.id).join(', ')})`);
  const before = (e.fields(id).before as Link[] | undefined) ?? [];
  const moving = before.filter((x) => a.links.includes(x.id));
  const r = newProblem(e, s, { name: a.name, area: a.area ?? p.area, now: a.now, why: a.why, origin: a.origin, cost: a.cost, outsideCost: a.outsideCost, risk: a.risk }, { goals: goals.length ? goals : undefined, before: moving.length ? moving : undefined, groups: p.groups?.length ? p.groups : undefined, lineage: [{ id, how: 'split', date: today() }] });
  // The links written on the problem move with it; those written on the other side point to the new problem
  if (moving.length) touch(e, s, id, (fm) => { const xs = before.filter((x) => !a.links.includes(x.id)); fm.before = xs.length ? xs : undefined; });
  for (const q of a.links.filter((x) => !moving.some((y) => y.id === x))) touch(e, s, q, (fm) => { fm.before = ((fm.before as Link[] | undefined) ?? []).map((x) => (x.id === id ? { ...x, id: r.id } : x)); });
  for (const x of [...a.actions, ...a.approaches, ...a.questions]) touch(e, s, x, (fm) => { fm.problem = r.id; delete fm.goal; });
  for (const ref of a.insights) {
    editInsight(e, ref, (it) => {
      const list = (it.to as ToEntry[] | undefined) ?? [];
      it.to = list.map((t) => (toId(t) === id ? toEntry(r.id, reasonOf(t)?.reason, reasonOf(t)?.by) : t));
    });
  }
  return { id: r.id, file: r.file, from: id, moved: [...a.actions, ...a.approaches, ...a.questions], insights: a.insights, links: a.links, goals: goals.map((g) => g.id) };
}

// Merges a problem into another (ADR-0084): moves its actions, approaches and questions, the goals it is bound to, its problem links and insight links (with their reasons)
// and what holds it in also, appends each section of its body to the same section of the problem that stays, records the merge in its lineage and removes it.
// Either problem with origin: self needs force: the body of the owner's problem changes, or the owner's problem goes
export function mergeProblem(e: Edit, s: Snapshot, id: string, into: string, force = false) {
  const m = s.kb;
  const p = m.problems.find((x) => x.id === id) ?? notFound(`no such problem: ${id}`, id);
  const t = m.problems.find((x) => x.id === into) ?? notFound(`no such problem: ${into}`, into);
  if (id === into) fail('cannot merge a problem into itself');
  if (!force && (p.origin === 'self' || t.origin === 'self')) fail(`${p.origin === 'self' ? id : into} is the owner's problem (origin: self); add force only when the user asked to merge them (the body of ${id} is appended to ${into})`);
  const touched = new Set<string>([into]);
  // What has it as the main parent
  for (const x of [...m.actions.filter((y) => y.problem === id), ...m.approaches.filter((y) => y.problem === id), ...m.questions.filter((y) => y.problem === id)]) {
    touch(e, s, x.id, (fm) => {
      fm.problem = into;
      const also = ((fm.also as string[] | undefined) ?? []).filter((y) => y !== into);
      fm.also = also.length ? also : undefined;
    });
    touched.add(x.id);
  }
  // What holds it in also
  for (const x of [...m.actions, ...m.approaches].filter((y) => y.also?.includes(id))) {
    touch(e, s, x.id, (fm) => {
      const main = fm.problem as string | undefined;
      const also = [...new Set(((fm.also as string[] | undefined) ?? []).map((y) => (y === id ? into : y)))].filter((y) => y !== main);
      fm.also = also.length ? also : undefined;
    });
    touched.add(x.id);
  }
  // Problem links written on other problems: point to the one that stays (a link to itself, or one it already has, is dropped)
  for (const l of m.problemLinks.filter((x) => x.up === id && x.down !== into)) {
    touch(e, s, l.down, (fm) => {
      const xs = (fm.before as Link[] | undefined) ?? [];
      const has = xs.some((x) => x.id === into);
      const next = xs.flatMap((x) => (x.id !== id ? [x] : has ? [] : [{ ...x, id: into }]));
      fm.before = next.length ? next : undefined;
    });
    touched.add(l.down);
  }
  const H = s.headings.problem;
  const own = (e.fields(id).before as Link[] | undefined) ?? [];
  e.update(into, (fm) => {
    const before = ((fm.before as Link[] | undefined) ?? []).filter((x) => x.id !== id);
    for (const x of own) if (x.id !== into && !before.some((y) => y.id === x.id)) before.push(x);
    fm.before = before.length ? before : undefined;
    const goals = (fm.goals as GoalEntry[] | undefined) ?? [];
    for (const g of m.goalLinks.filter((l) => l.problem === id)) if (!goals.some((x) => x.id === g.goal)) goals.push({ id: g.goal, reason: g.reason });
    fm.goals = goals.length ? goals : undefined;
    const groups = [...new Set([...((fm.groups as string[] | undefined) ?? []), ...(p.groups ?? [])])];
    if (groups.length) fm.groups = groups;
    addLineage(fm, id, 'merge');
    fm.updated = today();
  }, {
    body: (b) => {
      let out = b;
      const lines = (xs?: string[]) => (xs?.length ? xs.map((x) => `- ${x}`).join('\n') : '');
      for (const [key, text] of [['now', lines(p.now)], ['concern', lines(p.concern)], ['own', lines(p.own)], ['why', p.why ?? '']] as const) if (text.trim()) out = appendToSection(out, H[key], text);
      return out;
    },
  });
  for (const x of retargetInsights(e, s, id, into)) touched.add(x);
  const relinked = e.relink(id, into);
  e.remove(id);
  return { id, into, touched: [...touched], relinked };
}
