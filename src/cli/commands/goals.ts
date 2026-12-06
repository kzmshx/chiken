// Commands on goals: add, list, set, rename and remove.

import { operations } from '../../operations';
import { originOf, writeCmd, type Cmd } from '../command';
import { buildTree, ledgerOf } from '../../domain/levels';
import { setCmd, renameCmd, rmCmd, made, withInsights } from './item-verbs';

export const GOALS: Record<string, Cmd> = {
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
};
