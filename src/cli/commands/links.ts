// Commands that add or remove links: between items, and from insights to what they support.

import { operations } from '../../operations';
import { usage } from '../args';
import { writeCmd, type Cmd } from '../command';

export const LINKS: Record<string, Cmd> = {
  link: writeCmd({
    usage: '--from <earlier ID> --to <later ID> --kind … --reason … [--main]',
    about: 'Link problems (pre|ease|same), approaches or actions (pre) or sources (refer|same), from the earlier to the later one. For sources, --from is the one that refers. An action or question that has to be finished before a question can be decided links with --from <action or question> --to <question> (ADR-0053). An action or approach that cannot start until a question is settled links with --from <question> --to <action or approach>, written in its needs (ADR-0081); every action under a waiting approach waits. Between approaches, between actions, to a question and from a question the only kind is pre (needed first): ease and same are for problems only, and alternatives are not links but the options of a question. Linking the same two items again rewrites the link (its kind and reason), so changing a link needs no unlink. A goal binds a problem with --from <goal> --to <problem> --reason <why the problem stands in the way of the goal> (without --kind), written in goals of the problem; the first goal of a problem is its main goal, and --main makes this one the main goal. Problems, approaches, actions, questions and goals need --reason',
    flags: ['from', 'to', 'kind', 'reason', 'main'],
    examples: ['chiken link --from P01 --to P02 --kind ease --reason "Splitting the API makes table ownership easier to decide"', 'chiken link --from A003 --to Q01 --reason "The study sets the longest wait"', 'chiken link --from Q01 --to A004 --reason "The retries depend on how short the waits can be"', 'chiken link --from G01 --to P02 --reason "Locks during DDL make releases need a person watching"', 'chiken link --from conf/keynote --to expert-generalist --kind refer'],
    max: Infinity,
    write: (a) => {
      if (a.args.length) usage('pass link as --from <earlier> --to <later>');
      const from = a.need('from', 'earlier ID');
      const to = a.need('to', 'later ID');
      const x = { kind: a.flag('kind'), reason: a.flag('reason'), main: a.has('main') };
      return { op: (e, s) => operations.link(e, s, to, from, x), human: () => `linked: ${from} → ${to}` };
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
      return { op: (e, s) => operations.link(e, s, to, from, null), human: () => `unlinked: ${from} → ${to}` };
    },
  }),
  tag: writeCmd({
    usage: '<source>#<n> <goal|problem|approach|action|question|end condition…> [--reason … [--by ai]] [--from <target>]',
    about: 'Link an insight to what it supports (ADR-0034). The meaning follows the target: for a goal, a reason to aim for it; for a problem, a clue; for an approach, grounds for why it may work; for an action, its grounds; for a question, grounds for settling it; for one end condition of a goal or approach (G04#3, ADR-0093), grounds for that condition, which also count as grounds of the goal or approach. --reason says why this insight supports the targets (it replaces the reason already written; without it, a written reason is kept). --by ai marks a reason written by AI (ADR-0038); a reason given without it is yours, and replaces the mark. --from <target> moves the link from what it supported to the targets in one write (from G04 to G04#3, for example): the insight is unlinked from <target>, and the targets take its reason and mark unless --reason is given',
    flags: ['reason', 'by', 'from'],
    max: Infinity,
    examples: ['chiken tag conf/talk1#2 P01 P03', 'chiken tag conf/talk1#2 G01 --reason "The talk shows the state the goal aims for"', 'chiken tag conf/talk1#3 G01#1 --reason "Shows the condition can be met without a release window"', 'chiken tag conf/talk1#3 G01#1 --from G01'],
    write: (a) => {
      const ref = a.arg(0, 'insight (<source>#<n>)');
      const targets = a.args.length > 1 ? a.args.slice(1) : usage('targets (goals, problems, approaches, actions or questions) are required');
      const by = a.flag('by');
      if (by !== undefined && by !== 'ai') usage('--by takes ai (leave it out for your own reason)');
      return { op: (e, s) => operations.tag(e, s, ref, targets, [], a.flag('reason'), [], by === 'ai' ? 'ai' : undefined, a.flag('from')), human: (r) => `${r.id}: [${r.to.map((t) => t.id).join(',')}]` };
    },
  }),
  untag: writeCmd({
    usage: '<source>#<n> <goal|problem|approach|action|question|end condition…>',
    about: 'Unlink an insight from what it supported (an end condition is unlinked as written, G04#3)',
    max: Infinity,
    write: (a) => {
      const ref = a.arg(0, 'insight (<source>#<n>)');
      const targets = a.args.length > 1 ? a.args.slice(1) : usage('targets are required');
      return { op: (e, s) => operations.tag(e, s, ref, [], targets), human: (r) => `${r.id}: [${r.to.map((t) => t.id).join(',')}]` };
    },
  }),
};
