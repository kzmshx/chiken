// Commands on approaches: add, list, set, rename and remove.

import { operations } from '../../operations';
import { list } from '../args';
import { originOf, writeCmd, type Cmd } from '../command';
import { buildTree } from '../../domain/levels';
import { setCmd, renameCmd, rmCmd, made, withInsights } from './item-verbs';

export const APPROACHES: Record<string, Cmd> = {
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
};
