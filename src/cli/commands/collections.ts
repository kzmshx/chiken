// Commands on collections (events, series, books): add and list.

import { operations } from '../../operations';
import { list } from '../args';
import { writeCmd, type Cmd } from '../command';
import { made } from './item-verbs';

export const COLLECTIONS: Record<string, Cmd> = {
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
};
