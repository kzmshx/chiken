// Commands on questions: add, list, set, rename and remove.

import { operations } from '../../operations';
import { usage } from '../args';
import { originOf, writeCmd, type Cmd } from '../command';
import { buildTree } from '../../domain/levels';
import { setCmd, renameCmd, rmCmd, made, withInsights } from './item-verbs';

export const QUESTIONS: Record<string, Cmd> = {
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
};
