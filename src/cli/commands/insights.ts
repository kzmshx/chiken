// Commands on insights: add, list, set, merge and remove.

import { SETTABLE } from '../../store/markdown-folder/layout';
import { operations } from '../../operations';
import { usage } from '../args';
import { overlapLines, writeCmd, type Cmd } from '../command';
import { indexInsightLinks, refOf } from '../../domain/insight-links';
import { rmCmd, targetsOf } from './item-verbs';

export const INSIGHTS: Record<string, Cmd> = {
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
};
