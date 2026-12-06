// Commands on areas: add and list.

import { operations } from '../../operations';
import { writeCmd, type Cmd } from '../command';

export const AREAS: Record<string, Cmd> = {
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
