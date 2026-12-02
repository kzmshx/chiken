// 課題・アクション・インプット・知見・まとまり・領域を足す・並べる・変える・名前を変える・消す命令。

import { fieldHelp, isList, listFields, SETTABLE } from '../../../schema/files';
import { ops } from '../../root/ops';
import { list, usage, type Args } from '../args';
import { currentList, ofKind, originOf, relOf, writeCmd, type Cmd, type Kind } from '../command';

const setCmd = (k: 'problem' | 'action' | 'source', examples: string[]): Cmd => writeCmd({
  usage: '<ID> <field> <value> [--add | --remove]',
  about: `Change one frontmatter field. Fields: ${fieldHelp(k)}. List fields (${listFields(k).join(', ')}) take comma-separated values and are replaced; --add adds to the current values and --remove removes from them. An empty value removes the field`,
  flags: ['add', 'remove'],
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
    return {
      op: (tx, v) => {
        ofKind(v, id, k);
        const cur = asList ? currentList(v, k, id, field) : [];
        const next = mode === 'add' ? [...cur, ...list(value).filter((x) => !cur.includes(x))] : mode === 'remove' ? cur.filter((x) => !list(value).includes(x)) : asList ? list(value) : value;
        return ops.set(tx, v, id, field, next);
      },
      human: (r) => `${id}.${field} = ${(Array.isArray(r.value) ? r.value.join(',') : r.value) || '(removed)'}`,
    };
  },
});
const renameCmd = (k: 'problem' | 'action'): Cmd => writeCmd({
  usage: '<ID> <new name>',
  about: 'Change the heading and the file name, and rewrite wiki links inside the data folder. The ID stays. A name with origin: self needs --force',
  max: Infinity,
  write: (a) => {
    const id = a.arg(0, 'ID');
    const name = a.rest(1) || usage('a new name is required');
    return {
      op: (tx, v) => ops.rename(tx, v, ofKind(v, id, k), name, a.has('force')),
      human: (r) => `${r.id} → ${r.file}${r.relinked.length ? ` (relinked: ${r.relinked.join(', ')})` : ''}`,
    };
  },
});
const rmCmd = (k: Kind): Cmd => writeCmd({
  usage: k === 'insight' ? '<source>#<n>' : '<ID>',
  about: k === 'source'
    ? 'Delete the source note, and remove what points at its insights (action basis, the source a problem was found in, collection summaries)'
    : `Delete the ${k} and remove what points at it`,
  max: 1,
  write: (a) => {
    const id = a.arg(0, 'ID');
    if (k === 'source') return { op: (tx, v) => ops.rmSource(tx, v, ofKind(v, id, k)), human: (r) => `deleted: ${r.id}${r.touched.length ? ` (unlinked: ${r.touched.join(' ')})` : ''}` };
    return { op: (tx, v) => ops.rm(tx, v, ofKind(v, id, k)), human: (r) => `deleted: ${r.id}${r.touched.length ? ` (unlinked: ${r.touched.join(' ')})` : ''}` };
  },
});
const made = (r: { id: string; file: string }) => `created: ${r.id} ${r.file}`;

export const ITEMS: Record<string, Cmd> = {
  'problem add': writeCmd({
    usage: '--name … --area <area> --now …(comma-separated) --origin self|ai [--why …]',
    about: 'Add a problem. Assigns an ID and writes the "now" (and "why") sections of the body',
    flags: ['name', 'area', 'now', 'why', 'origin'],
    examples: ['chiken problem add --name "We cannot choose the release day" --area release --now "We can ship only once a week" --origin self'],
    write: (a) => {
      const x = { name: a.need('name', 'name'), area: a.need('area', 'area'), now: list(a.need('now', 'current state; comma-separated')), why: a.flag('why'), origin: originOf(a) };
      return { op: (tx, v) => ops.newProblem(tx, v, x), human: made };
    },
  }),
  'problem ls': {
    usage: '[--area <area>] [--status open|resolved|parked]',
    about: 'List problems',
    flags: ['area', 'status'],
    run: (a, c) => {
      const xs = c.v().map.problems.filter((p) => (!a.flag('area') || p.area === a.flag('area')) && (!a.flag('status') || p.status === a.flag('status')));
      c.out(['# ID  area  status  origin (AI = AI suggestion)  name', ...xs.map((p) => `${p.id}  ${p.area.padEnd(8)} ${p.status.padEnd(8)} ${p.origin === 'ai' ? 'AI  ' : '    '}${p.name}`)].join('\n'), xs.map(({ id, area, origin, status, name }) => ({ id, area, origin, status, name })));
    },
  },
  'problem set': setCmd('problem', ['chiken problem set P03 status resolved', 'chiken problem set P03 groups private']),
  'problem rename': renameCmd('problem'),
  'problem rm': rmCmd('problem'),

  'action add': writeCmd({
    usage: '--name … --problem <problem> --kind study|try|change --origin self|ai [--basis <insight>,…] [--also <problem>,…] [--verify …] [--until …] [--why …]',
    about: 'Add an action. Assigns an ID and writes the "verify" (what to find out), "until" (when it is done) and "why" (why it may work) sections of the body',
    flags: ['name', 'problem', 'kind', 'origin', 'also', 'basis', 'verify', 'until', 'why'],
    examples: ['chiken action add --name "Move one screen to the API" --problem P01 --kind try --basis conf/talk1#1 --origin ai --why "We can start small"'],
    write: (a) => {
      const x = { name: a.need('name', 'name'), problem: a.need('problem', 'main problem'), kind: a.need('kind', 'study|try|change'), also: list(a.flag('also')), basis: list(a.flag('basis')), verify: a.flag('verify'), until: a.flag('until'), why: a.flag('why'), origin: originOf(a) };
      return { op: (tx, v) => ops.newAction(tx, v, x), human: made };
    },
  }),
  'action ls': {
    usage: '[--problem <problem>] [--kind study|try|change] [--status idea|doing|done|dropped]',
    about: 'List actions',
    flags: ['problem', 'kind', 'status'],
    run: (a, c) => {
      const xs = c.v().map.actions.filter((x) => (!a.flag('problem') || x.problem === a.flag('problem')) && (!a.flag('kind') || x.kind === a.flag('kind')) && (!a.flag('status') || x.status === a.flag('status')));
      c.out(['# ID  problem  kind  status  detailed  name', ...xs.map((x) => `${x.id}  ${x.problem}  ${x.kind.padEnd(6)} ${x.status.padEnd(8)} ${x.doc ? 'yes ' : '    '}${x.name}`)].join('\n'), xs.map(({ id, problem, kind, origin, status, name, also, basis, doc }) => ({ id, problem, kind, origin, status, name, also, basis, detailed: !!doc })));
    },
  },
  'action set': setCmd('action', ['chiken action set A012 status doing', 'chiken action set A012 basis conf/talk1#2,conf/talk2#1']),
  'action rename': renameCmd('action'),
  'action rm': rmCmd('action'),

  'source add': writeCmd({
    usage: '<medium> --id <short name> --title … --taken live|watched|read|skimmed [--collection <collection>] [--at <date or datetime>] [--taken-at <date>] [--type <note type>] [--action <action>] [--url …] [--org …] [--who …] [--file <file name>]',
    about: 'Create a source note. Dates are 2026-11-26 or 2026-11-26T10:40+09:00 with an offset. A note needs no --taken. A source inside an event with a time becomes a session. Record what you learned from an action with note --type record --action <action>',
    flags: ['id', 'title', 'taken', 'collection', 'type', 'at', 'taken-at', 'action', 'url', 'org', 'who', 'file'],
    max: 1,
    examples: [
      'chiken source add talk --collection conf --id talk3 --title "Third talk" --taken live --at 2026-01-09T13:00+09:00',
      'chiken source add article --id online-ddl --title "Online schema changes" --taken read --at 2026-01-05 --url https://example.com/a',
      'chiken source add note --id try1 --title "Result of moving one screen" --type record --action A001 --at 2026-01-20',
    ],
    write: (a) => {
      const x = { medium: a.arg(0, 'medium (talk, article, video, podcast, book, paper, doc, note, interview, meeting, or one added in vocab)'), title: a.need('title', 'title'), id: a.need('id', 'short name of lowercase letters, digits and hyphens'), collection: a.flag('collection'), type: a.flag('type'), taken: a.flag('taken'), at: a.flag('at'), takenAt: a.flag('taken-at'), file: a.flag('file'), url: a.flag('url'), org: a.flag('org'), who: a.flag('who'), action: a.flag('action') };
      return { op: (tx, v) => ops.addSource(tx, v, x), human: made };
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
  'source mv': writeCmd({
    usage: '<source> <new ID>',
    about: 'Change the ID of a source. <collection>/<short name> moves it into that collection\'s folder, a short name alone moves it to items/<year>/. What points at its insights is updated too',
    max: 2,
    examples: ['chiken source mv fowler-talk conf/keynote'],
    write: (a) => {
      const id = a.arg(0, 'source ID');
      const to = a.arg(1, 'new ID');
      return { op: (tx, v) => ops.mvSource(tx, v, ofKind(v, id, 'source'), to), human: (r) => `${r.id} → ${r.to}  ${r.file}${r.touched.length ? ` (updated: ${r.touched.join(' ')})` : ''}` };
    },
  }),
  'source rm': rmCmd('source'),

  'insight add': writeCmd({
    usage: '<source> --text … --kind fact|impression --author self|external|ai [--problems P01,P02] [--who …] [--verify …]',
    about: 'Add an insight. The number n is assigned inside the note; refer to it as <source>#<n>',
    flags: ['text', 'kind', 'author', 'who', 'problems', 'verify'],
    max: 1,
    examples: ['chiken insight add conf/talk1 --text "Moving one screen at a time makes it easy to roll back" --kind fact --author external --problems P01'],
    write: (a) => {
      const sid = a.arg(0, 'source ID');
      const x = { text: a.need('text', 'text'), kind: a.need('kind', 'fact|impression'), author: a.need('author', 'self|external|ai'), who: a.flag('who'), problems: list(a.flag('problems')), verify: a.flag('verify') };
      return { op: (tx, v) => ops.addInsight(tx, v, sid, x), human: (r) => `added: ${r.id}` };
    },
  }),
  'insight ls': {
    usage: '[--problem <problem>] [--source <source>]',
    about: 'List insights',
    flags: ['problem', 'source'],
    run: (a, c) => {
      const xs = c.v().map.insights.filter((i) => (!a.flag('problem') || i.problems.includes(a.flag('problem')!)) && (!a.flag('source') || i.source === a.flag('source')));
      c.out(['# insight  [problems]  text', ...xs.map((i) => `${i.id}  [${i.problems.join(',')}]  ${i.text.slice(0, 60)}`)].join('\n'), xs);
    },
  },
  'insight set': writeCmd({
    usage: `<source>#<n> ${SETTABLE.insight.join('|')} <value>`,
    about: 'Change one field of an insight. Link insights to problems with tag',
    max: Infinity,
    write: (a) => {
      const ref = a.arg(0, 'insight (<source>#<n>)');
      const field = a.arg(1, 'field');
      return { op: (tx, v) => ops.setInsight(tx, v, ref, field, a.rest(2) || undefined), human: (r) => `${r.id}.${r.field} = ${r.value ?? '(removed)'}` };
    },
  }),
  'insight merge': writeCmd({
    usage: '<insight to keep> <insight to drop>',
    about: 'Merge overlapping insights of the same source. The problems of the dropped insight, and the actions based on it, move to the kept one',
    max: 2,
    write: (a) => {
      const keep = a.arg(0, 'insight to keep');
      const drop = a.arg(1, 'insight to drop');
      return { op: (tx, v) => ops.merge(tx, v, keep, drop), human: (r) => `merged: ${r.drop} → ${r.keep} [${r.problems.join(',')}]` };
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
      return { op: (tx, v) => ops.addCollection(tx, v, x), human: made };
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
  'area add': writeCmd({
    usage: '--id <lowercase> --name … --sum … [--context <context>]',
    about: 'Add an area at the end of areas in areas.md (the order sets the order and colors on screen)',
    flags: ['id', 'name', 'sum', 'context'],
    examples: ['chiken area add --id release --name Release --sum "How and how often we ship" --context acme'],
    write: (a) => {
      const x = { id: a.need('id', 'lowercase letters only'), name: a.need('name', 'name'), sum: a.need('sum', 'description'), context: a.flag('context') };
      return { op: (tx, v) => ops.addArea(tx, v, x), human: (r) => `added: ${r.id}` };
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
