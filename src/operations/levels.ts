// Goals, problems, approaches and actions (ADR-0029): adding them, raising an action to an approach, and folding an action into another

import type { Edit, Snapshot } from '../store/store';
import { catalogOf } from '../i18n';
import { problemOfAction } from '../domain/levels';
import { isNote, kindOf, nextId, retargetInsights, today, touch } from './shared';
import { SECTION_KEYS } from '../domain/fixed-values';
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
  const h = (s.headings[kk] as Record<string, string>)[key];
  e.update(id, (f) => { if (isNote(kk)) f.updated = today(); }, { body: (b) => replaceSection(b, h, text) });
  return { id, field: key, value: text.trim() };
}

// With goal, ties it to that goal in the same edit (ADR-0037. Goal links are written to the problem's goals)
export function newProblem(e: Edit, s: Snapshot, a: { name: string; area: string; now: string[]; why?: string; origin?: string; goal?: { id: string; reason: string }; cost?: string; outsideCost?: string; risk?: string }) {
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
  const file = e.create('problem', id, a.name, { id, area: a.area, origin: a.origin ?? 'ai', goals: a.goal ? [a.goal] : undefined, cost, outsideCost, risk, updated: today() }, `# ${a.name}\n\n## ${H.now}\n\n${a.now.map((t) => `- ${t}`).join('\n')}\n${a.why ? `\n## ${H.why}\n\n${a.why}\n` : ''}`);
  return { id, file };
}

// One main parent (problem, approach or goal). Directly under an approach or a keep goal, no "why it may work" section is written (the approach holds it, or none is needed)
export function newAction(e: Edit, s: Snapshot, a: { name: string; problem?: string; approach?: string; goal?: string; kind: string; also?: string[]; sp?: string; milestone?: string; tickets?: string[]; verify?: string; until?: string; why?: string; origin?: string }) {
  const parents = [a.problem, a.approach, a.goal].filter(Boolean);
  if (parents.length !== 1) fail(`give exactly one of --problem, --approach and --goal (got ${parents.length})`);
  const R = e.fieldRules;
  const sp = R.value('action', 'sp', a.sp);
  const bad = R.error('action', 'sp', sp) ?? R.error('action', 'milestone', a.milestone) ?? R.error('action', 'tickets', a.tickets);
  if (bad) fail(bad);
  const id = nextId(s, 'action');
  const H = s.headings.action;
  const why = a.problem || a.why ? `\n## ${H.why}\n\n${a.why ?? ''}\n` : '';
  const file = e.create('action', id, a.name, { id, kind: a.kind, origin: a.origin ?? 'ai', problem: a.problem, approach: a.approach, goal: a.goal, also: a.also, sp, milestone: a.milestone, tickets: a.tickets?.length ? a.tickets : undefined, updated: today() }, `# ${a.name}\n\n## ${H.verify}\n\n${a.verify ?? ''}\n\n## ${H.until}\n\n${a.until ?? ''}\n${why}`);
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
  const approachFile = e.create('approach', ap, a.name, { id: ap, origin: 'ai', problem: a.problem, also: a.also, option: a.option, groups: a.groups, updated: today() }, `# ${a.name}\n\n## ${H.approach.why}\n\n${why ?? ''}\n`, { mustBeNew: true });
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
  const r = newAction(e, s, { name: a.name, problem: x.problem, approach: x.approach, goal: x.goal, kind: a.kind ?? x.kind, sp: a.sp, milestone: x.milestone, origin: 'ai' });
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
