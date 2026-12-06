// Commands that add, list, set, rename and remove problems, actions, sources, insights, collections and areas.

import fs from 'node:fs';
import { fieldHelp, isList, listFields, SETTABLE } from '../../store/markdown-folder/layout';
import { operations } from '../../operations';
import type { Edit, Snapshot } from '../../store/store';
import { lines, list, usage, type Args } from '../args';
import { SECTION_KEYS } from '../../domain/fixed-values';
import { takeCover, type CoverImage } from '../cover';
import { notFound } from '../../runtime/errors';
import { currentList, ofKind, originOf, overlapLines, relOf, writeCmd, type Cmd, type Kind } from '../command';
import { buildTree, ledgerOf, localDate, milestoneLedgers, milestoneOn, problemOfAction, type Ledger, type Range } from '../../domain/levels';
import { indexInsightLinks, refOf } from '../../domain/insight-links';
import { weighProblems } from '../../domain/priority-inputs';
import { reviewProblems } from '../../domain/review-inputs';

const setCmd = (k: Exclude<Kind, 'insight'>, examples: string[]): Cmd => writeCmd({
  usage: '<ID> <field> <value> [--add | --remove]',
  about: `Change one frontmatter field. Fields: ${fieldHelp(k)}.${k === 'action' ? ' An action has one main parent: setting problem, approach or goal removes the other two.' : ''}${k === 'question' ? ' A question has one parent: setting goal, problem or approach removes the other two. Setting chosen settles the question; setting status open or dropped clears chosen.' : ''}${k === 'action' || k === 'approach' ? ' option makes it one of the options of a question (ADR-0053).' : ''}${k in SECTION_KEYS ? ` Sections of the body (${SECTION_KEYS[k as keyof typeof SECTION_KEYS].join(', ')}) are written like fields: the text replaces the whole section and empty removes it (ADR-0083).${k === 'problem' ? ' On a problem with origin: self, now, concern and own are the user\'s words and need --force.' : ''}` : ''}${k === 'question' ? ' Settling a question needs what was chosen or an answer: write the answer first.' : ''} List fields (${listFields(k).join(', ')}) take comma-separated values and are replaced; --add adds to the current values and --remove removes from them. An empty value removes the field`,
  flags: k in SECTION_KEYS ? ['add', 'remove', 'force'] : ['add', 'remove'],
  max: Infinity,
  examples,
  write: (a: Args) => {
    const id = a.arg(0, 'ID');
    const field = a.arg(1, 'field');
    const value = a.rest(2);
    const asList = SETTABLE[k].some((f) => f === field) && isList(k, field);
    const mode = a.has('add') ? 'add' : a.has('remove') ? 'remove' : null;
    if (a.has('add') && a.has('remove')) usage('--add and --remove cannot be used together');
    if (mode && !asList) usage(`--${mode} works only on list fields (${listFields(k).join(', ')})`);
    if (mode && !list(value).length) usage(`--${mode} needs a value`);
    // A section of the body is written whole like a field (ADR-0083)
    const section = k in SECTION_KEYS && (SECTION_KEYS[k as keyof typeof SECTION_KEYS] as readonly string[]).includes(field);
    return {
      op: (e, s) => {
        ofKind(s, id, k);
        if (section) return operations.setSection(e, s, id, field, value, a.has('force'));
        const cur = asList ? currentList(s, k, id, field) : [];
        const next = mode === 'add' ? [...cur, ...list(value).filter((x) => !cur.includes(x))] : mode === 'remove' ? cur.filter((x) => !list(value).includes(x)) : asList ? list(value) : value;
        return operations.set(e, s, id, field, next);
      },
      human: (r) => {
        const x = r.value;
        const shown = Array.isArray(x) ? x.join(typeof x[0] === 'number' ? '-' : ',') : x && typeof x === 'object' ? Object.entries(x).map(([k, n]) => `${k}:${n}`).join(',') : x === undefined || x === '' ? '' : String(x);
        return `${id}.${field} = ${shown || '(removed)'}`;
      },
    };
  },
});
const renameCmd = (k: 'goal' | 'problem' | 'approach' | 'action' | 'question'): Cmd => writeCmd({
  usage: '<ID> <new name>',
  about: 'Change the heading and the file name, and rewrite wiki links inside the data folder. The ID stays. A name with origin: self needs --force',
  max: Infinity,
  write: (a) => {
    const id = a.arg(0, 'ID');
    const name = a.rest(1) || usage('a new name is required');
    return {
      op: (e, s) => operations.rename(e, s, ofKind(s, id, k), name, a.has('force')),
      human: (r) => `${r.id} → ${r.file}${r.relinked.length ? ` (relinked: ${r.relinked.join(', ')})` : ''}`,
    };
  },
});
// What stops removing an item: what has it as the main parent
const HOLDS: Partial<Record<Kind, string>> = { goal: 'actions or questions are', approach: 'actions or questions are', problem: 'actions, approaches or questions are' };
// Kinds whose insight links rm can move to another item (an insight goes with its own links; a source with its insights)
const MOVES = (k: Kind) => k !== 'source' && k !== 'insight';
const rmCmd = (k: Kind): Cmd => writeCmd<{ id: string; touched: string[]; into?: string }>({
  usage: k === 'insight' ? '<source>#<n>' : '<ID>',
  about: (k === 'source'
    ? 'Delete the source note, and remove what points at its insights (action basis, the source a problem was found in, collection summaries)'
    : `Delete the ${k} and remove what points at it${HOLDS[k] ? `. Stops while ${HOLDS[k]} under it as the main parent (move or remove them first)` : ''}`)
    + `. Stops, listing them, when links that other items hold would be dropped with it (ADR-0066); --force drops them${MOVES(k) ? ', --into <ID> moves the insight links to another item with their reasons' : ''}. --dry-run lists them too`,
  ...(MOVES(k) ? { flags: ['into'], examples: [`chiken ${k} rm ${k === 'approach' ? 'AP03 --into AP01' : k === 'problem' ? 'P04 --into P02' : k === 'goal' ? 'G03 --into G01' : k === 'question' ? 'Q02 --into Q01' : 'A010 --into A007'}`] } : {}),
  max: 1,
  write: (a) => {
    const id = a.arg(0, 'ID');
    if (k === 'source') return { op: (e, s) => operations.rmSource(e, s, ofKind(s, id, k)), human: (r) => `deleted: ${r.id}${r.touched.length ? ` (unlinked: ${r.touched.join(' ')})` : ''}` };
    const into = MOVES(k) ? a.flag('into') : undefined;
    return { op: (e, s) => operations.rm(e, s, ofKind(s, id, k), into), human: (r) => `deleted: ${r.id}${r.into ? ` (insight links moved to ${r.into})` : ''}${r.touched.length ? ` (updated: ${r.touched.join(' ')})` : ''}` };
  },
});
const made = (r: { id: string; file: string }) => `created: ${r.id} ${r.file}`;
// --grounds: insights that ground the new item. Written to the insights' to (ADR-0034. Same notation as chiken tag).
// <insight>=<reason> gives the reason with it, so the link does not add to link_without_reason. A reason may hold commas: a comma starts a new entry only before another <source>#<n>.
// The reason is by AI when the item is (origin ai), as with tag --by ai (ADR-0038)
type Ground = { ref: string; reason?: string };
const INSIGHT_REF = /^\s*([^\s=,#]+#\d+)\s*(?:=([\s\S]*))?$/;
export function groundsOf(v: string | undefined): Ground[] {
  const out: Ground[] = [];
  for (const part of (v ?? '').split(',')) {
    const m = INSIGHT_REF.exec(part);
    if (m) out.push({ ref: m[1], ...(m[2]?.trim() ? { reason: m[2].trim() } : {}) });
    else if (out.length && out.at(-1)!.reason !== undefined) out.at(-1)!.reason += `,${part}`;
    else if (part.trim()) usage(`--grounds takes insights as <source>#<n>, or <source>#<n>=<reason>, separated by commas: ${part.trim()}`);
  }
  return out.map((g) => (g.reason ? { ...g, reason: g.reason.trim() } : g));
}
// --to of insight add: the items an insight supports, each with an optional reason, <item>=<reason> (the same form as --grounds; ADR-0034).
// A reason may hold commas: a comma starts a new entry only before another ID
// An end condition of a goal or approach is written as G04#3 or AP08#1 (ADR-0093)
const TARGET_REF = /^\s*((?:G|P|AP|A|Q)\d{2,}|(?:G|AP)\d{2,}#\d+)\s*(?:=([\s\S]*))?$/;
export function targetsOf(v: string | undefined): { id: string; reason?: string }[] {
  const out: { id: string; reason?: string }[] = [];
  for (const part of (v ?? '').split(',')) {
    const m = TARGET_REF.exec(part);
    if (m) out.push({ id: m[1], ...(m[2]?.trim() ? { reason: m[2].trim() } : {}) });
    else if (out.length && out.at(-1)!.reason !== undefined) out.at(-1)!.reason += `,${part}`;
    else if (part.trim()) usage(`--to takes items as <ID>, or <ID>=<reason>, separated by commas: ${part.trim()}`);
  }
  return out.map((t) => (t.reason ? { ...t, reason: t.reason.trim() } : t));
}
// The text of --file: a path, or - for standard input
const textOf = (f: string) => { try { return fs.readFileSync(f === '-' ? 0 : f, 'utf8'); } catch (err) { return usage(`cannot read ${f}: ${(err as Error).message}`); } };
const withInsights = <R extends { id: string }>(a: Args, make: (e: Edit, s: Snapshot) => R) => {
  const grounds = groundsOf(a.flag('grounds'));
  const by = a.flag('origin') === 'ai' ? 'ai' as const : undefined;
  return (e: Edit, s: Snapshot) => {
    const r = make(e, s);
    for (const g of grounds) operations.tag(e, s, g.ref, [r.id], [], g.reason, [r.id], g.reason ? by : undefined);
    return r;
  };
};

// What a goal returns, for milestone ls (ADR-0071): the team's hours a week lost to its problems, the weeks to pay back the SP spent, the problems without cost, and a note when the sum may count the same hours twice
const range = (r: Range) => (r.min === r.max ? `${r.min}` : `${r.min}-${r.max}`);
const returnsText = (g: Ledger['goals'][number]) => [
  g.returns ? `  returns ${range(g.returns)} team h/week${g.overlap ? ' (problems may overlap)' : ''}` : '',
  g.outsideReturns ? `  others lose ${range(g.outsideReturns)} h/week` : '',
  g.risk ? `  risk ${g.risk}` : '',
  g.payback ? `  pays back in ${range(g.payback)} weeks` : '',
  g.noCost.length ? `  hours lost not filled in: ${g.noCost.join(',')}` : '',
  g.waitsOn.length ? `  returns wait on ${g.waitsOn.join(',')}` : '',
].join('');

export const ITEMS: Record<string, Cmd> = {
  'goal add': writeCmd({
    usage: '--name … --kind improve|keep --origin self|ai [--grounds <insight>[=<reason>],…] [--state …]',
    about: 'Add a goal: the next state that several problems are bound to, drawn when you decide what to start (ADR-0029). improve closes a gap with today; keep holds a good state (only a keep goal can hold actions without a problem). Assigns an ID and writes the "state" section of the body (what is still unknown goes into questions under the goal, ADR-0053). --grounds links the insights it aims for (such as strategy insights) to it in the same write. Bind problems with link --from <goal> --to <problem> --reason …',
    flags: ['name', 'kind', 'origin', 'grounds', 'state'],
    examples: ['chiken goal add --name "Releases need no hand-run DDL" --kind improve --origin self --state "Anyone can release on any day"'],
    write: (a) => {
      const x = { name: a.need('name', 'name'), kind: a.need('kind', 'improve|keep'), state: a.flag('state'), origin: originOf(a) };
      return { op: withInsights(a, (e, s) => operations.newGoal(e, s, x)), human: made };
    },
  }),
  'goal ls': {
    usage: '[--status open|done|dropped] [--milestone <milestone>]',
    about: 'List goals with their problems, the insights linked to them as reasons to aim for them, and the SP of the actions under them (summed along the main parents). A goal is open until it is done or dropped; whether it is worked on now is read from the milestone (ADR-0074). --milestone sums only the actions in that milestone and shows its budget',
    flags: ['status', 'milestone'],
    run: (a, c) => {
      const m = c.v().map;
      const t = buildTree(m);
      const ms = a.flag('milestone');
      // With a milestone, the SP in it, as the ledger counts it
      const led = ms ? ledgerOf(m, ms, t) : undefined;
      const rowOf = (id: string) => led?.goals.find((x) => x.id === id);
      const xs = m.goals.filter((g) => !a.flag('status') || g.status === a.flag('status')).map((g) => ({
        id: g.id, kind: g.kind, status: g.status, origin: g.origin, name: g.name, budget: g.budget ?? {},
        problems: m.goalLinks.filter((l) => l.goal === g.id).map((l) => l.problem), sp: led ? rowOf(g.id)?.sp ?? 0 : t.spOf(g.id, ms),
        insights: [...new Set(m.insightLinks.filter((l) => l.to === g.id).map((l) => l.insight))],
      }));
      c.out(['# ID  kind  status  origin  SP' + (ms ? `/budget(${ms})` : '') + '  insights  problems  name', ...xs.map((g) => `${g.id}  ${g.kind.padEnd(7)} ${g.status.padEnd(7)} ${g.origin.padEnd(4)}  ${ms ? `${g.sp}/${g.budget[ms] ?? '-'}` : g.sp}  ${g.insights.length}  ${g.problems.join(',') || '-'}  ${g.name}`)].join('\n'), xs);
    },
  },
  'goal set': setCmd('goal', ['chiken goal set G01 status done', 'chiken goal set G01 budget 2027Q1:12,2027Q2:8']),
  'goal rename': renameCmd('goal'),
  'goal rm': rmCmd('goal'),

  'problem add': writeCmd({
    usage: '--name … --area <area> --now …(comma-separated) --origin self|ai [--goal <goal> --reason …] [--cost <hours a week>|<lower>-<upper>|none] [--outside-cost <hours a week>|<lower>-<upper>] [--risk high|medium|low] [--why …]',
    about: 'Add a problem. Assigns an ID and writes the "now" (and "why") sections of the body. --goal binds it to that goal in the same write, with --reason saying why it stands in the way of the goal. --cost is the hours a week the team loses to it today, a number or a range like 8-20 (ADR-0071), or none when it loses no time that can be counted (ADR-0090); --outside-cost is the hours a week people outside the team lose, kept apart; --risk is how bad the incidents it lets happen are (ADR-0073). Write their grounds in --why',
    flags: ['name', 'area', 'now', 'why', 'origin', 'goal', 'reason', 'cost', 'outside-cost', 'risk'],
    examples: ['chiken problem add --name "We cannot choose the release day" --area release --now "We can ship only once a week" --origin self'],
    write: (a) => {
      const goal = a.flag('goal');
      const x = { name: a.need('name', 'name'), area: a.need('area', 'area'), now: lines(a.need('now', 'current state; one per line, or comma-separated')), why: a.flag('why'), origin: originOf(a), goal: goal ? { id: goal, reason: a.need('reason', 'why the problem stands in the way of the goal') } : undefined, cost: a.flag('cost'), outsideCost: a.flag('outside-cost'), risk: a.flag('risk') };
      return { op: (e, s) => operations.newProblem(e, s, x), human: made };
    },
  }),
  'problem ls': {
    usage: '[--area <area>] [--status open|resolved|archived] [--goal <goal> | --unbound] [--sort strategy|downstream|upstream|sp|unreasoned]',
    about: 'List problems with what to weigh when choosing which to solve first (ADR-0035): strategy = insights from strategy sources (source set <ID> role strategy) linked to it, downstream / upstream = problems after / before it, followed through indirect links (similar is not followed), SP = SP of the actions under it that are not done or dropped, + the number of those without SP. grounds = insights linked to it with a reason (clues) / all its insights, to see which problems have been reviewed (ADR-0038). --sort orders by one of them, largest first (unreasoned = insights without a reason). --unbound lists only the problems bound to no goal',
    flags: ['area', 'status', 'goal', 'sort', 'unbound'],
    run: (a, c) => {
      const m = c.v().map;
      const w = weighProblems(m);
      const rv = reviewProblems(m);
      const sort = a.flag('sort');
      if (sort && !['strategy', 'downstream', 'upstream', 'sp', 'unreasoned'].includes(sort)) usage('--sort takes strategy, downstream, upstream, sp or unreasoned');
      const key = (id: string) => { const x = w.get(id)!; return sort === 'sp' ? x.sp : sort === 'unreasoned' ? rv.get(id)!.loose.length : x[sort as 'strategy' | 'downstream' | 'upstream'].length; };
      const xs = m.problems.filter((p) => (!a.flag('area') || p.area === a.flag('area')) && (!a.flag('status') || p.status === a.flag('status')) && (!a.flag('goal') || m.goalLinks.some((l) => l.problem === p.id && l.goal === a.flag('goal'))) && (!a.has('unbound') || !m.goalLinks.some((l) => l.problem === p.id)));
      if (sort) xs.sort((p, q) => key(q.id) - key(p.id) || p.id.localeCompare(q.id));
      const rows = xs.map(({ id, area, origin, status, name }) => {
        const x = w.get(id)!;
        const r = rv.get(id)!;
        return { id, area, origin, status, name, strategy: x.strategy.map((l) => l.insight), downstream: x.downstream, upstream: x.upstream, goals: x.goals, sp: x.sp, unsized: x.unsized, grounds: r.grounds.map((l) => l.insight), unreasoned: r.loose.length };
      });
      c.out(['# ID  area  status  strategy  downstream  upstream  SP(+unsized)  grounds(/all)  origin (AI = AI suggestion)  name', ...rows.map((p) => `${p.id}  ${p.area.padEnd(8)} ${p.status.padEnd(8)} ${String(p.strategy.length).padStart(2)}  ${String(p.downstream.length).padStart(2)}  ${String(p.upstream.length).padStart(2)}  ${`${p.sp}${p.unsized ? `+${p.unsized}` : ''}`.padStart(5)}  ${`${p.grounds.length}/${p.grounds.length + p.unreasoned}`.padStart(7)}  ${p.origin === 'ai' ? 'AI  ' : '    '}${p.name}`)].join('\n'), rows);
    },
  },
  'problem split': writeCmd({
    usage: '<problem> --name … --now …(one per line, or comma-separated) --origin self|ai (--actions <action>,… | --approaches <approach>,… | --questions <question>,…) [--insight-links <source>#<n>,…] [--links <problem>,…] [--goals <goal>[=<reason>],…] [--area <area>] [--cost <hours a week>|<lower>-<upper>|none] [--outside-cost …] [--risk high|medium|low] [--why …]',
    about: 'Split a problem that holds separate concerns (ADR-0084): add a problem in the same area and move the named actions (directly under it), approaches (with their actions) and questions (under it, or directly under one of its goals) to it. --cost, --outside-cost and --risk are written on the new problem as on problem add. The new problem takes the goals of the problem with their reasons (--goals narrows them, and G01=<reason> gives a reason of its own; --goals "" binds none) and its area (--area gives another), the insight links named in --insight-links with their reasons, and the problem links between the problem and those named in --links, and records where it came from in its lineage. The problem keeps its name, its body and the rest, so an owner\'s problem can be split without --force',
    flags: ['name', 'now', 'why', 'origin', 'area', 'actions', 'approaches', 'questions', 'insight-links', 'links', 'goals', 'cost', 'outside-cost', 'risk'],
    max: 1,
    examples: ['chiken problem split P02 --name "No one owns the module boundaries" --now "Modules call each other\'s tables" --origin ai --actions A013,A014 --links P08 --goals ""'],
    write: (a) => {
      const id = a.arg(0, 'problem');
      const goals = a.flag('goals');
      const x = { name: a.need('name', 'name'), now: lines(a.need('now', 'current state of the new problem; one per line, or comma-separated')), why: a.flag('why'), origin: originOf(a), actions: list(a.flag('actions')), approaches: list(a.flag('approaches')), questions: list(a.flag('questions')), insights: list(a.flag('insight-links')), links: list(a.flag('links')), goals: goals === undefined ? undefined : list(goals), area: a.flag('area'), cost: a.flag('cost'), outsideCost: a.flag('outside-cost'), risk: a.flag('risk') };
      return { op: (e, s) => operations.splitProblem(e, s, ofKind(s, id, 'problem'), x), human: (r) => `created: ${r.id} ${r.file}; split off ${r.from}, moved ${r.moved.join(' ')}${r.goals.length ? `; goals ${r.goals.join(' ')}` : '; no goal'}${r.insights.length ? `; insight links ${r.insights.length}` : ''}${r.links.length ? `; links with ${r.links.join(' ')}` : ''}` };
    },
  }),
  'problem merge': writeCmd({
    usage: '<problem> --into <problem>',
    about: 'Merge a problem into another and delete it (ADR-0084): its actions, approaches and questions, the goals it is bound to, its problem links, its insight links (with their reasons) and what holds it in also move to the other problem; each section of its body is appended to the same section of the other; the other records the merge in its lineage; wiki links are repointed. Links that would point at itself are removed. If either problem is the owner\'s (origin: self), --force is needed',
    flags: ['into'],
    max: 1,
    examples: ['chiken problem merge P07 --into P02'],
    write: (a) => {
      const id = a.arg(0, 'problem');
      const into = a.need('into', 'problem to merge into');
      return { op: (e, s) => operations.mergeProblem(e, s, ofKind(s, id, 'problem'), ofKind(s, into, 'problem'), a.has('force')), human: (r) => `merged: ${r.id} → ${r.into}${r.touched.length > 1 ? ` (updated: ${r.touched.slice(1).join(' ')})` : ''}${r.relinked.length ? ` (relinked: ${r.relinked.join(', ')})` : ''}` };
    },
  }),
  'problem set': setCmd('problem', ['chiken problem set P03 status resolved', 'chiken problem set P03 cost 8-20', 'chiken problem set P03 cost none', 'chiken problem set P03 why "Each release waits 2 to 5 hours for a hand-run DDL, 4 releases a week"', 'chiken problem set P03 groups private']),
  'problem rename': renameCmd('problem'),
  'problem rm': rmCmd('problem'),

  'approach add': writeCmd({
    usage: '--name … --problem <problem> --origin self|ai [--grounds <insight>[=<reason>],…] [--also <problem>,…] [--why …]',
    about: 'Add an approach: a way that should move a problem forward, held as a hypothesis and checked by the actions under it (ADR-0029). Use one when 2 or more actions share it. Assigns an ID and writes the "why" section of the body. Put actions under it with action add --approach or action set <action> approach <approach>',
    flags: ['name', 'problem', 'origin', 'also', 'grounds', 'why'],
    examples: ['chiken approach add --name "Route DDL and run it with short waits and retries" --problem P02 --grounds conf/talk1#2 --origin ai --why "Most locks come from long waits"'],
    write: (a) => {
      const x = { name: a.need('name', 'name'), problem: a.need('problem', 'main problem'), also: list(a.flag('also')), why: a.flag('why'), origin: originOf(a) };
      return { op: withInsights(a, (e, s) => operations.newApproach(e, s, x)), human: made };
    },
  }),
  'approach ls': {
    usage: '[--problem <problem>]',
    about: 'List approaches with their status and SP, both taken from the actions under them',
    flags: ['problem'],
    run: (a, c) => {
      const m = c.v().map;
      const t = buildTree(m);
      const xs = m.approaches.filter((x) => !a.flag('problem') || x.problem === a.flag('problem')).map((x) => ({ id: x.id, problem: x.problem, origin: x.origin, name: x.name, status: t.approachStatus(x.id), actions: t.childrenOf(x.id), sp: t.spOf(x.id) }));
      c.out(['# ID  problem  status  SP  actions  name', ...xs.map((x) => `${x.id}  ${x.problem}  ${x.status.padEnd(7)} ${x.sp}  ${x.actions.join(',') || '-'}  ${x.name}`)].join('\n'), xs);
    },
  },
  'approach set': setCmd('approach', ['chiken approach set AP01 also P03 --add']),
  'approach rename': renameCmd('approach'),
  'approach rm': rmCmd('approach'),

  'action add': writeCmd({
    usage: '--name … (--problem <problem> | --approach <approach> | --goal <keep goal>) --kind study|try|change --origin self|ai [--sp 1|2|3] [--milestone <milestone>] [--tickets <ticket>,…] [--grounds <insight>[=<reason>],…] [--also <problem>,…] [--verify …] [--until …] [--why …]',
    about: 'Add an action: a unit you can start, one PBI of 1 to 3 SP (ADR-0029). Its main parent is one of a problem, an approach, or a keep goal (for work with no problem). Assigns an ID and writes the "verify" (what to find out), "until" (when it is done) and, under a problem, "why" (why it may work) sections of the body. --tickets holds the keys of the tickets in another tool (such as Backlog) it stands for (ADR-0069).',
    flags: ['name', 'problem', 'approach', 'goal', 'kind', 'origin', 'also', 'grounds', 'sp', 'milestone', 'tickets', 'verify', 'until', 'why'],
    examples: ['chiken action add --name "Move one screen to the API" --problem P01 --kind try --sp 2 --grounds "conf/talk1#1=The talk moved one screen at a time" --origin ai --why "We can start small"', 'chiken action add --name "Renew the license" --goal G02 --kind change --sp 1 --milestone 2027Q1 --origin self'],
    write: (a) => {
      if ([a.flag('problem'), a.flag('approach'), a.flag('goal')].filter(Boolean).length !== 1) usage('give exactly one of --problem, --approach and --goal');
      const x = { name: a.need('name', 'name'), problem: a.flag('problem'), approach: a.flag('approach'), goal: a.flag('goal'), kind: a.need('kind', 'study|try|change'), also: list(a.flag('also')), sp: a.flag('sp'), milestone: a.flag('milestone'), tickets: list(a.flag('tickets')), verify: a.flag('verify'), until: a.flag('until'), why: a.flag('why'), origin: originOf(a) };
      return { op: withInsights(a, (e, s) => operations.newAction(e, s, x)), human: made };
    },
  }),
  'action ls': {
    usage: '[--problem <problem>] [--approach <approach>] [--goal <goal>] [--milestone <milestone>] [--kind study|try|change] [--status idea|doing|done|dropped]',
    about: 'List actions. --problem also matches actions under its approaches; --goal matches every action below the goal along the main parents',
    flags: ['problem', 'approach', 'goal', 'milestone', 'kind', 'status'],
    run: (a, c) => {
      const m = c.v().map;
      const t = buildTree(m);
      const xs = m.actions.filter((x) => (!a.flag('problem') || t.problemOf(x) === a.flag('problem')) && (!a.flag('approach') || x.approach === a.flag('approach')) && (!a.flag('goal') || t.goalOf(x.id) === a.flag('goal')) && (!a.flag('milestone') || x.milestone === a.flag('milestone')) && (!a.flag('kind') || x.kind === a.flag('kind')) && (!a.flag('status') || x.status === a.flag('status')));
      c.out(['# ID  parent  kind  status  SP  milestone  detailed  name', ...xs.map((x) => `${x.id}  ${(x.approach ?? x.problem ?? x.goal ?? '-').padEnd(5)} ${x.kind.padEnd(6)} ${x.status.padEnd(8)} ${x.sp ?? '-'}  ${(x.milestone ?? '-').padEnd(7)} ${x.doc ? 'yes ' : '    '}${x.name}`)].join('\n'), xs.map(({ id, problem, approach, goal, kind, origin, status, name, also, sp, milestone, doc }) => ({ id, problem: problemOfAction(m.approaches, { problem, approach }), approach, goal, kind, origin, status, name, also, sp, milestone, detailed: !!doc })));
    },
  },
  'action set': setCmd('action', ['chiken action set A012 status doing', 'chiken action set A012 sp 2', 'chiken action set A012 approach AP01', 'chiken action set A012 tickets INF-5768 --add', 'chiken action set A012 until "The echo service keeps a stream open for 10 minutes"']),
  'action rename': renameCmd('action'),
  'action promote': writeCmd({
    usage: '<action> [--name <new name of the action>]',
    about: 'Turn an action into an approach so that it can be split into PBIs (ADR-0029). The new approach takes over the name, the "why" section, the basis, the problems and the groups; it is made by AI (origin ai), so it can be renamed without --force while the first PBI keeps the name the owner gave. The action keeps its ID, status, links and records and becomes the first PBI under the approach; --name renames it (an owner-named action needs --force). Add the other PBIs with action add --approach. Only an action directly under a problem can be promoted',
    flags: ['name'],
    max: 1,
    examples: ['chiken action promote A024 --name "Decide the rules for routing DDL"'],
    write: (a) => {
      const id = a.arg(0, 'action');
      const name = a.flag('name');
      return { op: (e, s) => operations.promote(e, s, ofKind(s, id, 'action'), name, a.has('force')), human: (r) => `promoted: ${r.approach} ${r.approachFile}; ${r.id} is now under it (${r.file})${r.relinked.length ? ` (relinked: ${r.relinked.join(', ')})` : ''}` };
    },
  }),
  'action split': writeCmd({
    usage: '<action> --name <name of the first step> [--kind study|try|change] [--sp 1|2|3] [--reason …]',
    about: 'Split the first step off an action that is too big (ADR-0029): add an action (origin ai) under the same parent and in the same milestone, and make it needed first by the action (a pre link, with --reason or a note that it was split off). The action keeps its name, ID, status and origin, so an action named by its owner can be split without --force. Give the action a smaller SP afterwards if the step took part of it',
    flags: ['name', 'kind', 'sp', 'reason'],
    max: 1,
    examples: ['chiken action split A024 --name "List the DDL kinds seen in the last quarter" --sp 1'],
    write: (a) => {
      const id = a.arg(0, 'action');
      const x = { name: a.need('name', 'name of the first step'), kind: a.flag('kind'), sp: a.flag('sp'), reason: a.flag('reason') };
      return { op: (e, s) => operations.split(e, s, ofKind(s, id, 'action'), x), human: (r) => `created: ${r.id} ${r.file}; ${r.from} needs it first` };
    },
  }),
  'action fold': writeCmd({
    usage: '<action> --into <action>',
    about: 'Fold an action into the steps of another one and delete it (ADR-0029). Its body goes to the end of the "steps" section of the other action (created if missing) under a sub-heading with its name; its basis and needs move over, and its problems are added to also of the other action when they differ; what points at it (other actions\' needs, record notes, wiki links) is moved to the other action, and links that would then point at itself are removed. An owner\'s action (origin: self) needs --force',
    flags: ['into'],
    max: 1,
    examples: ['chiken action fold A010 --into A007'],
    write: (a) => {
      const id = a.arg(0, 'action');
      const into = a.need('into', 'action to fold into');
      return { op: (e, s) => operations.fold(e, s, ofKind(s, id, 'action'), ofKind(s, into, 'action'), a.has('force')), human: (r) => `folded: ${r.id} → ${r.into}${r.touched.length > 1 ? ` (updated: ${r.touched.slice(1).join(' ')})` : ''}${r.relinked.length ? ` (relinked: ${r.relinked.join(', ')})` : ''}` };
    },
  }),
  'action rm': rmCmd('action'),

  'question add': writeCmd({
    usage: '--name … (--goal <goal> | --problem <problem> | --approach <approach>) --origin self|ai [--grounds <insight>[=<reason>],…] [--criteria …]',
    about: 'Add a question (ADR-0053): what has to be decided or found out to go on. A choice has approaches or actions as its options (set option <question> on each); a question of fact has none. Assigns an ID and writes the "criteria" section of the body. Make what it waits for with link --from <action or question> --to <question> --reason …, and settle it with question set <question> chosen <option>,… (a choice) or status settled (a fact), writing the answer in the body',
    flags: ['name', 'goal', 'problem', 'approach', 'origin', 'grounds', 'criteria'],
    examples: ['chiken question add --name "Where should DDL run?" --problem P02 --origin self --criteria "Runs without anyone watching on release day"'],
    write: (a) => {
      if ([a.flag('goal'), a.flag('problem'), a.flag('approach')].filter(Boolean).length !== 1) usage('give exactly one of --goal, --problem and --approach');
      const x = { name: a.need('name', 'name'), goal: a.flag('goal'), problem: a.flag('problem'), approach: a.flag('approach'), criteria: a.flag('criteria'), origin: originOf(a) };
      return { op: withInsights(a, (e, s) => operations.newQuestion(e, s, x)), human: made };
    },
  }),
  'question ls': {
    usage: '[--goal <goal>] [--problem <problem>] [--approach <approach>] [--status open|settled|dropped]',
    about: 'List questions with their parent, status, options and what was chosen',
    flags: ['goal', 'problem', 'approach', 'status'],
    run: (a, c) => {
      const m = c.v().map;
      const t = buildTree(m);
      const xs = m.questions.filter((q) => (!a.flag('goal') || q.goal === a.flag('goal')) && (!a.flag('problem') || q.problem === a.flag('problem')) && (!a.flag('approach') || q.approach === a.flag('approach')) && (!a.flag('status') || q.status === a.flag('status')))
        .map((q) => ({ id: q.id, parent: q.approach ?? q.problem ?? q.goal, origin: q.origin, status: q.status, name: q.name, options: t.optionsOf(q.id), chosen: q.chosen ?? [] }));
      c.out(['# ID  parent  status  options  chosen  name', ...xs.map((x) => `${x.id}  ${(x.parent ?? '-').padEnd(5)} ${x.status.padEnd(8)} ${x.options.join(',') || '-'}  ${x.chosen.join(',') || '-'}  ${x.name}`)].join('\n'), xs);
    },
  },
  'question set': setCmd('question', ['chiken question set Q01 chosen AP01', 'chiken question set Q02 answer "Keep one gateway: both teams can add routes without waiting"', 'chiken question set Q02 status settled', 'chiken question set Q03 problem P04']),
  'question rename': renameCmd('question'),
  'question rm': rmCmd('question'),

  'source add': writeCmd({
    usage: '<medium> --id <short name> --title … --taken live|watched|read|skimmed [--collection <collection>] [--at <date or datetime>] [--taken-at <date>] [--type <note type>] [--action <action>] [--url …] [--org …] [--who …] [--file <file name>]',
    about: 'Create a source note. Dates are 2026-11-26 or 2026-11-26T10:40+09:00 with an offset. A note needs no --taken. A source inside an event with a time becomes a session. Record what you learned from an action with note --type record --action <action>. Write the summary (sum), takeaway (take) and key points (points) in the frontmatter of the note',
    flags: ['id', 'title', 'taken', 'collection', 'type', 'at', 'taken-at', 'action', 'url', 'org', 'who', 'file'],
    max: 1,
    examples: [
      'chiken source add talk --collection conf --id talk3 --title "Third talk" --taken live --at 2026-01-09T13:00+09:00',
      'chiken source add article --id online-ddl --title "Online schema changes" --taken read --at 2026-01-05 --url https://example.com/a',
      'chiken source add note --id try1 --title "Result of moving one screen" --type record --action A001 --at 2026-01-20',
    ],
    write: (a) => {
      const x = { medium: a.arg(0, 'medium (talk, article, video, podcast, book, paper, doc, note, interview, meeting, or one added in vocab)'), title: a.need('title', 'title'), id: a.need('id', 'short name of lowercase letters, digits and hyphens'), collection: a.flag('collection'), type: a.flag('type'), taken: a.flag('taken'), at: a.flag('at'), takenAt: a.flag('taken-at'), file: a.flag('file'), url: a.flag('url'), org: a.flag('org'), who: a.flag('who'), action: a.flag('action') };
      return { op: (e, s) => operations.addSource(e, s, x), human: made };
    },
  }),
  'source ls': {
    usage: '[--collection <collection>] [--medium <medium>]',
    about: 'List sources',
    flags: ['collection', 'medium'],
    run: (a, c) => {
      const v = c.v();
      const xs = v.map.sources.filter((s) => (!a.flag('collection') || s.collection === a.flag('collection')) && (!a.flag('medium') || s.medium === a.flag('medium')))
        .map((s) => ({ id: s.id, collection: s.collection ?? null, medium: s.medium ?? null, at: s.at ?? null, session: !!s.session, insights: v.map.insights.filter((i) => i.source === s.id).length, file: relOf(v, s.id) }));
      c.out(['# source  insights  file', ...xs.map((s) => `${s.id.padEnd(32)} ${String(s.insights).padStart(3)}  ${s.file}`)].join('\n'), xs);
    },
  },
  'source set': setCmd('source', ['chiken source set conf/talk1 takenAt 2026-02-01']),
  'source points': writeCmd({
    usage: '<source> --file <path>|-',
    about: 'Replace the key points of a source (points in the frontmatter) with the lines of a file, one point a line (a leading "- " is dropped; blank lines are skipped). - reads standard input. An empty file removes them',
    flags: ['file'],
    max: 1,
    examples: ['chiken source points conf/talk1 --file /tmp/points.txt'],
    write: (a) => {
      const id = a.arg(0, 'source');
      const lines = textOf(a.need('file', 'path, or - for standard input')).split(/\r?\n/);
      return { op: (e, s) => operations.setSourcePoints(e, s, id, lines), human: (r) => `${r.id}.points = ${r.points.length} points` };
    },
  }),
  'source body': writeCmd({
    usage: '<source> --file <path>|-',
    about: 'Replace the body of a source (the Markdown under the frontmatter) with a file. The frontmatter and its insights stay as they are. - reads standard input. Read the body first (chiken show <source> --text, or the file) and keep what should stay: this rewrites all of it',
    flags: ['file'],
    max: 1,
    examples: ['chiken source body conf/talk1 --file /tmp/body.md'],
    write: (a) => {
      const id = a.arg(0, 'source');
      const body = textOf(a.need('file', 'path, or - for standard input'));
      return { op: (e, s) => operations.setSourceBody(e, s, id, body), human: (r) => `${r.id}: body rewritten (${r.chars} characters)` };
    },
  }),
  'source mv': writeCmd({
    usage: '<source> <new ID>',
    about: 'Change the ID of a source. <collection>/<short name> moves it into that collection\'s folder, a short name alone moves it to items/<year>/. What points at its insights is updated too',
    max: 2,
    examples: ['chiken source mv fowler-talk conf/keynote'],
    write: (a) => {
      const id = a.arg(0, 'source ID');
      const to = a.arg(1, 'new ID');
      return { op: (e, s) => operations.mvSource(e, s, ofKind(s, id, 'source'), to), human: (r) => `${r.id} → ${r.to}  ${r.file}${r.touched.length ? ` (updated: ${r.touched.join(' ')})` : ''}` };
    },
  }),
  'source rm': rmCmd('source'),
  'source cover': {
    usage: '<source> [--image <file or URL>] [--dry-run]',
    about: 'Take the picture of a source and keep it in sources/covers/ (ADR-0050). Without --image, reads the og:image (else twitter:image) of the page at the url of the source. The cards of the library show it, as a session shows its first venue photo. Run it when ingesting an article, a video or a document that has a url',
    flags: ['image', 'dry-run'],
    max: 1,
    examples: ['chiken source cover example-blog', 'chiken source cover example-blog --image ~/Downloads/cover.png'],
    run: async (a, c) => {
      const id = a.arg(0, 'source ID');
      const src = c.v().map.sources.find((x) => x.id === id) ?? notFound(`no such source: ${id}`, id);
      const image = await takeCover(a.flag('image'), src.url);
      const root = c.root();
      const x = c.execute(root, [{ key: 'source cover', op: { op: (e, s) => operations.setCover(e, s, id, image), human: () => '' } }], { dryRun: a.has('dry-run') });
      const r = x.results[0] as { cover: string; from: string } | undefined;
      c.report(root, x, r ? `${id}.cover = ${r.cover}  (from ${r.from})` : '', r ?? null);
    },
  },
  'source image': {
    usage: '<source> <file or URL>… [--dry-run] | <source> --remove <number or path> [--dry-run]',
    about: 'Keep images of the material of a source (slides, pages of a document) in sources/images/, in order (ADR-0054). The detail panel shows them, and a card without a cover shows the first. --remove drops one by its number in the list (1 for the first) or its path. Run it when ingesting material that came as pictures',
    flags: ['remove', 'dry-run'],
    max: Infinity,
    examples: ['chiken source image add-policy ~/Desktop/slide1.png ~/Desktop/slide2.png', 'chiken source image add-policy --remove 2'],
    run: async (a, c) => {
      const id = a.arg(0, 'source ID');
      c.v().map.sources.find((x) => x.id === id) ?? notFound(`no such source: ${id}`, id);
      const root = c.root();
      if (a.has('remove')) {
        const which = a.arg(1, 'the number or path of the image to remove');
        if (a.args.length > 2) usage('--remove drops one image at a time');
        const x = c.execute(root, [{ key: 'source image', op: { op: (e, s) => operations.rmImage(e, s, id, which), human: () => '' } }], { dryRun: a.has('dry-run') });
        const r = x.results[0] as { removed: string; images: string[] } | undefined;
        return c.report(root, x, r ? `${id}: removed ${r.removed} (${r.images.length} left)` : '', r ?? null);
      }
      const files = a.args.slice(1);
      if (!files.length) usage('pass the images to keep: chiken source image <source> <file or URL>…');
      const images: CoverImage[] = [];
      for (const f of files) images.push(await takeCover(f, undefined));
      const x = c.execute(root, [{ key: 'source image', op: { op: (e, s) => operations.addImages(e, s, id, images), human: () => '' } }], { dryRun: a.has('dry-run') });
      const r = x.results[0] as { added: string[]; images: string[] } | undefined;
      c.report(root, x, r ? `${id}.images += ${r.added.join(' ')}  (${r.images.length} in all)` : '', r ?? null);
    },
  },

  'insight add': writeCmd({
    usage: '<source> --text … --kind fact|impression --author self|external|ai [--to <item>[=<reason>],… [--by ai]] [--who …] [--verify …] [--scope …] [--cite …]',
    about: 'Add an insight. The number n is assigned inside the note; refer to it as <source>#<n>. --to links it to what it supports (goals, problems, approaches, actions, questions), each with its reason as <item>=<reason> (a reason may hold commas; a comma starts a new entry only before another ID; the reasons are marked as by AI with --by ai, and always on an insight with --author ai, ADR-0038); --scope is the situation it held in, --cite where it is in the source (slide number, time, section). With --to, up to 3 insights of other sources that support the same targets and share a rare word (a name) or nearly the same sentence are listed as overlaps to check; nothing is stopped',
    flags: ['text', 'kind', 'author', 'who', 'to', 'by', 'verify', 'scope', 'cite'],
    max: 1,
    examples: ['chiken insight add conf/talk1 --text "Moving one screen at a time makes it easy to roll back" --kind fact --author external --to P01 --cite "slide 12"', 'chiken insight add conf/talk1 --text "…" --kind fact --author ai --to "P01=Rolling back one screen is the risk P01 names,G01=It shows the release can be small"'],
    write: (a) => {
      const sid = a.arg(0, 'source ID');
      const by = a.flag('by');
      if (by !== undefined && by !== 'ai') usage('--by takes ai (leave it out for your own reason)');
      const x = { text: a.need('text', 'text'), kind: a.need('kind', 'fact|impression'), author: a.need('author', 'self|external|ai'), who: a.flag('who'), to: targetsOf(a.flag('to')), verify: a.flag('verify'), scope: a.flag('scope'), cite: a.flag('cite') };
      return { op: (e, s) => operations.addInsight(e, s, sid, x, by === 'ai'), human: (r) => [`added: ${r.id}`, ...overlapLines(r.overlaps)].join('\n') };
    },
  }),
  'insight ls': {
    usage: '[--to <goal|problem|approach|action|end condition> [--unreasoned]] [--source <source>] [--strategy]',
    about: 'List insights. --to lists the ones that support that item; with --unreasoned, only those linked to it without a reason, the ones to review (ADR-0038). --strategy lists only the insights from strategy sources (source set <ID> role strategy), to see which aims of the strategy have a goal yet (ADR-0036)',
    flags: ['to', 'source', 'strategy', 'unreasoned'],
    run: (a, c) => {
      const m = c.v().map;
      const L = indexInsightLinks(m.insightLinks);
      const strategic = new Set(m.sources.filter((s) => s.role === 'strategy').map((s) => s.id));
      const to = a.flag('to');
      if (a.has('unreasoned') && !to) usage('--unreasoned needs --to <item>');
      // --to takes an item or one end condition (G04#3, ADR-0093); an item also lists the insights of its end conditions
      const hits = (i: string) => L.from(i).filter((l) => l.to === to || refOf(l) === to);
      const xs = m.insights.filter((i) => (!to || hits(i.id).length) && (!a.has('unreasoned') || !hits(i.id).some((l) => l.reason)) && (!a.flag('source') || i.source === a.flag('source')) && (!a.has('strategy') || strategic.has(i.source)));
      c.out(['# insight  [to]  text', ...xs.map((i) => `${i.id}  [${L.from(i.id).map(refOf).join(',')}]  ${i.text.slice(0, 60)}`)].join('\n'), xs.map((i) => ({ ...i, to: L.from(i.id).map((l) => ({ ...l, to: refOf(l) })).map(({ to, reason, by }) => ({ id: to, ...(reason ? { reason } : {}), ...(by ? { by } : {}) })) })));
    },
  },
  'insight set': writeCmd({
    usage: `<source>#<n> ${SETTABLE.insight.join('|')} <value>`,
    about: 'Change one field of an insight. Link insights to goals, problems, approaches and actions with tag',
    max: Infinity,
    write: (a) => {
      const ref = a.arg(0, 'insight (<source>#<n>)');
      const field = a.arg(1, 'field');
      return { op: (e, s) => operations.setInsight(e, s, ref, field, a.rest(2) || undefined), human: (r) => `${r.id}.${r.field} = ${r.value ?? '(removed)'}` };
    },
  }),
  'insight merge': writeCmd({
    usage: '<insight to keep> <insight to drop>',
    about: 'Merge overlapping insights of the same source. What the dropped insight supported (with its reasons) moves to the kept one',
    max: 2,
    write: (a) => {
      const keep = a.arg(0, 'insight to keep');
      const drop = a.arg(1, 'insight to drop');
      return { op: (e, s) => operations.merge(e, s, keep, drop), human: (r) => `merged: ${r.drop} → ${r.keep} [${r.to.join(',')}]` };
    },
  }),
  'insight rm': rmCmd('insight'),

  'collection add': writeCmd({
    usage: '--id <short name> --name … --kind event|series|book [--type conference|meetup|…] [--dates YYYY-MM-DD,…] [--url …] [--dir <folder name>]',
    about: 'Add a collection. Creates sources/<events|series|books>/<folder>/_index.md. An event folder is named "YYYY-MM name" by default',
    flags: ['id', 'name', 'kind', 'type', 'dates', 'url', 'dir'],
    examples: ['chiken collection add --id conf26 --name "Example Conf 2026" --kind event --type conference --dates 2026-06-10,2026-06-11'],
    write: (a) => {
      const x = { id: a.need('id', 'short name of lowercase letters, digits and hyphens'), name: a.need('name', 'name'), kind: a.need('kind', 'event|series|book, or one added in vocab'), type: a.flag('type'), dates: list(a.flag('dates')), url: a.flag('url'), dir: a.flag('dir') };
      return { op: (e, s) => operations.addCollection(e, s, x), human: made };
    },
  }),
  'collection ls': {
    usage: '',
    about: 'List collections (events, series, books)',
    run: (_a, c) => {
      const v = c.v();
      const xs = v.collections.map((x) => ({ id: x.id, kind: x.kind, name: x.name, dates: x.dates ?? [], dir: x.dir, sources: [...v.sourceOf.values()].filter((s) => s === x.id).length }));
      c.out(['# collection  kind  sources  name', ...xs.map((x) => `${x.id.padEnd(16)} ${x.kind.padEnd(8)} ${String(x.sources).padStart(3)}  ${x.name}`)].join('\n'), xs);
    },
  },
  'milestone add': writeCmd({
    usage: '--id <ID> --start <YYYY-MM-DD> --end <YYYY-MM-DD> [--capacity <SP>] [--reserve <SP> [--reserve-note …]] [--draft]',
    about: 'Add a milestone (a period that actions go into, such as a quarter; ADR-0029) to milestones in chiken.yaml. --capacity is the SP you can use in it; budgets given to goals are taken from it, and the check warns when they go over. Put actions into it with action set <action> milestone <ID>, and give goals a budget with goal set <goal> budget <ID>:<SP> (a goal without a budget takes nothing). --reserve keeps SP of the capacity back for interrupts not known yet (at most the capacity; without a capacity the check warns), and --draft marks it as a draft not taken yet: its actions are shown as a draft and not offered to start (ADR-0071). --reserve-note says what the reserve is kept for. Keeps the comments and layout of chiken.yaml; the form of the ID, the dates and start before end are checked before writing',
    flags: ['id', 'start', 'end', 'capacity', 'reserve', 'reserve-note', 'draft'],
    examples: ['chiken milestone add --id 2027Q1 --start 2027-01-01 --end 2027-03-31 --capacity 45 --reserve 7 --draft'],
    write: (a) => {
      const x = { id: a.need('id', 'ID of letters, digits and hyphens, e.g. 2027Q1'), start: a.need('start', 'YYYY-MM-DD'), end: a.need('end', 'YYYY-MM-DD'), capacity: a.flag('capacity'), reserve: a.flag('reserve'), reserveNote: a.flag('reserve-note'), draft: a.has('draft') };
      return { op: (e, s) => operations.addMilestone(e, s, x), human: (r) => `added: ${r.id} ${r.start}..${r.end}${r.capacity !== undefined ? ` capacity ${r.capacity}` : ''}${r.reserve !== undefined ? ` reserve ${r.reserve}` : ''}${r.draft ? ' (draft)' : ''}` };
    },
  }),
  'milestone ls': {
    usage: '',
    about: 'List milestones by start date: the period, whether it is the current one (today is in it; marked *) or, when none is, the next to start (marked >), whether it is a draft, the capacity, the SP kept back for interrupts (and what for), the budgets of goals added up, what counts against the capacity (for each goal the larger of its budget and your SP, and your SP under no goal) and what remains, the SP of the actions you do in it (and how much is done), each goal\'s SP against its budget with what it returns (the team\'s hours a week its problems lose, the hours others lose, the highest risk, the weeks its SP takes to pay back, the problems without cost, and what the returns wait on: the open questions its actions in the milestone wait for, are options of or are an input to, ADR-0088), the SP of actions under no goal, the actions left in earlier milestones (carry-over) and those expected done before it starts (ending) (ADR-0071, ADR-0073). A budget is a placeholder until actions are sized; the check warns when what counts goes over the capacity or the team\'s work over its room',
    run: (_a, c) => {
      const m = c.v().map;
      const on = milestoneOn(m.milestones, localDate());
      const xs = milestoneLedgers(m, localDate());
      const line = (x: (typeof xs)[number]) => [
        `${x.id}${x.current ? '*' : 'next' in x ? '>' : ' '} ${x.start}..${x.end}${x.draft ? '  (draft)' : ''}`,
        `  capacity ${x.capacity ?? '-'}  kept back ${x.reserve ?? '-'}${x.reserveNote ? ` (${x.reserveNote})` : ''}  budgets ${x.budgets}  counted ${x.used}  remaining ${x.remaining ?? '-'}  actions ${x.actions.length}  your SP ${x.sp} (done ${x.doneSp})`,
        ...x.goals.map((g) => `  ${g.id}  SP ${g.sp} (done ${g.doneSp}) / budget ${g.budget ?? '-'}${g.budgetLeft ? ` (${g.budgetLeft} unused)` : ''}${returnsText(g)}`),
        ...(x.outside.actions.length ? [`  no goal  SP ${x.outside.sp}  ${x.outside.actions.join(' ')}`] : []),
        ...(x.carryOver.actions.length ? [`  carry-over from earlier milestones  SP ${x.carryOver.sp}  ${x.carryOver.actions.join(' ')}`] : []),
        ...(x.ending.actions.length ? [`  expected done before it starts  SP ${x.ending.sp}  ${x.ending.actions.join(' ')}`] : []),
      ].join('\n');
      const note = on && (on.when === 'now' ? '(* is the current milestone)' : '(> is the next milestone to start; none contains today)');
      c.out([...xs.map(line), ...(note ? [note] : [])].join('\n'), xs);
    },
  },
  'milestone set': writeCmd({
    usage: '<ID> start|end|capacity|reserve|reserveNote|draft <value>',
    about: 'Change the start or end (YYYY-MM-DD), the capacity or the SP kept back for interrupts (reserve, at most the capacity) and what for (reserveNote), of a milestone (empty removes them), or mark it as a draft (draft true) and take the draft (draft false) (ADR-0071)',
    max: 3,
    examples: ['chiken milestone set 2027Q1 capacity 36', 'chiken milestone set 2027Q1 reserve 7', 'chiken milestone set 2027Q1 reserveNote "5 new interrupts, 2 left from Q4"', 'chiken milestone set 2027Q1 draft false'],
    write: (a) => {
      const id = a.arg(0, 'milestone');
      const field = a.arg(1, 'start|end|capacity|reserve|reserveNote|draft');
      const value = a.rest(2);
      return { op: (e, s) => operations.setMilestone(e, s, id, field, value), human: (r) => `${r.id}.${r.field} = ${r.value ?? '(removed)'}` };
    },
  }),
  'milestone rm': writeCmd({
    usage: '<ID>',
    about: 'Remove a milestone. Stops while an action is in it or a goal has a budget for it',
    max: 1,
    write: (a) => {
      const id = a.arg(0, 'milestone');
      return { op: (e, s) => operations.rmMilestone(e, s, id), human: (r) => `removed: ${r.id}` };
    },
  }),

  'area add': writeCmd({
    usage: '--id <lowercase> --name … --sum … [--context <context>]',
    about: 'Add an area at the end of areas in areas.md (the order sets the order and colors on screen)',
    flags: ['id', 'name', 'sum', 'context'],
    examples: ['chiken area add --id release --name Release --sum "How and how often we ship" --context acme'],
    write: (a) => {
      const x = { id: a.need('id', 'lowercase letters only'), name: a.need('name', 'name'), sum: a.need('sum', 'description'), context: a.flag('context') };
      return { op: (e, s) => operations.addArea(e, s, x), human: (r) => `added: ${r.id}` };
    },
  }),
  'area ls': {
    usage: '',
    about: 'List contexts and areas',
    run: (_a, c) => {
      const m = c.v().map;
      const data = { contexts: m.contexts, areas: m.areas.map((x) => ({ ...x, problems: m.problems.filter((p) => p.area === x.id).length })) };
      c.out([...m.contexts.map((x) => `context ${x.id}  ${x.name}`), ...data.areas.map((x) => `${x.id.padEnd(12)} ${String(x.problems).padStart(3)}  ${x.name}${x.context ? ` (${x.context})` : ''}`)].join('\n'), data);
    },
  },
};
