// Commands on problems: add, list, split, merge, set, rename and remove.

import { operations } from '../../operations';
import { lines, list, usage } from '../args';
import { ofKind, originOf, writeCmd, type Cmd } from '../command';
import { weighProblems } from '../../domain/priority-inputs';
import { reviewProblems } from '../../domain/review-inputs';
import { setCmd, renameCmd, rmCmd, made } from './item-verbs';

export const PROBLEMS: Record<string, Cmd> = {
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
};
