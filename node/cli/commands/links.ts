// 1 件を見る・探す命令と、つながりを付け外しする命令。

import { ChikenError } from '../../root/errors';
import { ops } from '../../root/ops';
import { usage } from '../args';
import { relOf, writeCmd, type Cmd } from '../command';

export const LINKS: Record<string, Cmd> = {
  show: {
    usage: '<ID> [--insights]',
    about: 'Show one item and its links in both directions. --insights also prints the start of each insight of a problem or source',
    flags: ['insights'],
    examples: ['chiken show P01 --insights'],
    max: 1,
    run: (a, c) => {
      const id = a.arg(0, 'ID');
      const v = c.v();
      const m = v.map;
      const link = (l: { up: string; down: string; kind: string; reason: string }) => ({ from: l.up, to: l.down, kind: l.kind, reason: l.reason });
      // --insights: 知見を 1 行ずつ（本文は冒頭 60 字）。JSON では insightList に本文ごと入れる
      const withIns = a.has('insights');
      const head = (t: string) => (t.length > 60 ? `${t.slice(0, 60)}…` : t);
      const insLines = (is: typeof m.insights) => (withIns ? is.map((x) => `  ${x.id}  ${x.kind}/${x.author}  [${x.problems.join(',')}]  ${head(x.text)}`) : []);
      const insList = (is: typeof m.insights) => (withIns ? { insightList: is.map((x) => ({ id: x.id, kind: x.kind, author: x.author, problems: x.problems, text: x.text })) } : {});
      const p = m.problems.find((x) => x.id === id);
      if (p) {
        const pis = m.insights.filter((i) => i.problems.includes(id));
        const data = { type: 'problem', ...p, before: m.problemLinks.filter((l) => l.down === id).map(link), after: m.problemLinks.filter((l) => l.up === id).map(link), actions: m.actions.filter((x) => x.problem === id || x.also?.includes(id)).map((x) => x.id), insights: pis.map((i) => i.id), ...insList(pis), file: relOf(v, id) };
        return c.out([`${p.id} ${p.name}\narea ${p.area}  origin ${p.origin}  status ${p.status}\nbefore ${data.before.map((l) => `${l.from}(${l.kind})`).join(' ') || '-'}\nafter ${data.after.map((l) => `${l.to}(${l.kind})`).join(' ') || '-'}\nactions ${data.actions.join(' ') || '-'}\ninsights ${data.insights.length}`, ...insLines(pis), data.file].join('\n'), data);
      }
      const x = m.actions.find((y) => y.id === id);
      if (x) {
        const { doc: _d, ...rest } = x;
        const data = { type: 'action', ...rest, needs: m.actionLinks.filter((l) => l.to === id), enables: m.actionLinks.filter((l) => l.from === id), results: m.insightSources.filter((s) => s.action === id).map((s) => s.id), detailed: !!x.doc, file: relOf(v, id) };
        return c.out(`${x.id} ${x.name}\nkind ${x.kind}  status ${x.status}  problem ${x.problem}  also ${x.also?.join(' ') || '-'}\nneeds ${data.needs.map((l) => `${l.from}(${l.kind})`).join(' ') || '-'}\nenables ${data.enables.map((l) => `${l.to}(${l.kind})`).join(' ') || '-'}\nbasis ${x.basis?.join(' ') || '-'}\nresults ${data.results.join(' ') || '-'}\n${data.file}`, data);
      }
      const i = m.insights.find((y) => y.id === id);
      if (i) {
        const usedBy = m.actions.filter((y) => y.basis?.includes(id)).map((y) => y.id);
        return c.out(`${i.id}  ${i.kind}/${i.author}  [${i.problems.join(',')}]\n${i.text}${i.verify ? `\nverify: ${i.verify}` : ''}\nused as basis by ${usedBy.join(' ') || '-'}`, { type: 'insight', ...i, usedBy });
      }
      const s = m.insightSources.find((y) => y.id === id);
      if (s) {
        const ins = m.insights.filter((y) => y.source === id);
        return c.out([`${id}  ${relOf(v, id)}\n${[s.medium, s.at, s.session ? 'session' : null].filter(Boolean).join('  ')}\ninsights ${ins.length}`, ...insLines(ins)].join('\n'), { type: 'source', ...s, file: relOf(v, id), insights: ins });
      }
      const inCollection = !id.includes('/') ? [...v.sourceOf.keys()].filter((k) => k.endsWith(`/${id}`)) : [];
      throw new ChikenError('not_found', `not found: ${id}${inCollection.length ? ` (a source inside a collection is ${inCollection.join(', ')})` : ''}`, id);
    },
  },
  search: {
    usage: '<words>',
    about: 'Search the names and text of problems, actions and insights',
    max: Infinity,
    run: (a, c) => {
      const q = (a.rest(0) || usage('words to search for are required')).toLowerCase();
      const m = c.v().map;
      const hit = (t?: string) => !!t && t.toLowerCase().includes(q);
      const res = [
        ...m.problems.filter((p) => hit(p.name) || p.now.some(hit) || hit(p.why)).map((p) => ({ type: 'problem', id: p.id, text: p.name })),
        ...m.actions.filter((x) => hit(x.name) || hit(x.check) || hit(x.why)).map((x) => ({ type: 'action', id: x.id, text: x.name })),
        ...m.insights.filter((i) => hit(i.text)).map((i) => ({ type: 'insight', id: i.id, text: i.text })),
      ];
      c.out(res.map((r) => `${r.type.padEnd(8)} ${r.id.padEnd(24)} ${r.text.slice(0, 70)}`).join('\n') || 'nothing found', res);
    },
  },
  link: writeCmd({
    usage: '--from <earlier ID> --to <later ID> --kind … --reason …',
    about: 'Link problems (pre|ease|same), actions (pre|alt) or sources (refer|same), from the earlier to the later one. For sources, --from is the one that refers. Problems and actions need --reason',
    flags: ['from', 'to', 'kind', 'reason'],
    examples: ['chiken link --from P01 --to P02 --kind ease --reason "Splitting the API makes table ownership easier to decide"', 'chiken link --from conf/keynote --to expert-generalist --kind refer'],
    max: Infinity,
    write: (a) => {
      if (a.args.length) usage('pass link as --from <earlier> --to <later>');
      const from = a.need('from', 'earlier ID');
      const to = a.need('to', 'later ID');
      const x = { kind: a.flag('kind'), reason: a.flag('reason') };
      return { op: (tx, v) => ops.link(tx, v, to, from, x), human: () => `linked: ${from} → ${to}` };
    },
  }),
  unlink: writeCmd({
    usage: '--from <earlier ID> --to <later ID>',
    about: 'Remove a link',
    flags: ['from', 'to'],
    max: Infinity,
    write: (a) => {
      if (a.args.length) usage('pass unlink as --from <earlier> --to <later>');
      const from = a.need('from', 'earlier ID');
      const to = a.need('to', 'later ID');
      return { op: (tx, v) => ops.link(tx, v, to, from, null), human: () => `unlinked: ${from} → ${to}` };
    },
  }),
  tag: writeCmd({
    usage: '<source>#<n> <problem…>',
    about: 'Link an insight to the problems it bears on',
    max: Infinity,
    examples: ['chiken tag conf/talk1#2 P01 P03'],
    write: (a) => {
      const ref = a.arg(0, 'insight (<source>#<n>)');
      const probs = a.args.length > 1 ? a.args.slice(1) : usage('problems are required');
      return { op: (tx, v) => ops.tag(tx, v, ref, probs, []), human: (r) => `${r.id}: [${r.problems.join(',')}]` };
    },
  }),
  untag: writeCmd({
    usage: '<source>#<n> <problem…>',
    about: 'Unlink an insight from problems',
    max: Infinity,
    write: (a) => {
      const ref = a.arg(0, 'insight (<source>#<n>)');
      const probs = a.args.length > 1 ? a.args.slice(1) : usage('problems are required');
      return { op: (tx, v) => ops.tag(tx, v, ref, [], probs), human: (r) => `${r.id}: [${r.problems.join(',')}]` };
    },
  }),
};
