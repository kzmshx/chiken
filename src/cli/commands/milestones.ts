// Commands on milestones: add, list with their ledgers, set and remove.

import { operations } from '../../operations';
import { writeCmd, type Cmd } from '../command';
import { localDate, milestoneLedgers, milestoneOn, type Ledger, type Range } from '../../domain/levels';

// What a goal returns, for milestone ls (ADR-0071): the team's hours a week lost to its problems, the weeks to pay back the SP spent, the problems without cost, and a note when the sum may count the same hours twice
const range = (r: Range) => (r.min === r.max ? `${r.min}` : `${r.min}-${r.max}`);
const returnsText = (g: Ledger['goals'][number]) => [
  g.returns ? `  returns ${range(g.returns)} team h/week${g.overlap ? ' (problems may overlap)' : ''}` : '',
  g.outsideReturns ? `  others lose ${range(g.outsideReturns)} h/week` : '',
  g.risk ? `  risk ${g.risk}` : '',
  g.payback ? `  pays back in ${range(g.payback)} weeks` : '',
  g.noCost.length ? `  hours lost not filled in: ${g.noCost.join(',')}` : '',
  g.waitsOn.length ? `  returns wait on ${g.waitsOn.join(',')}` : '',
].join('');


export const MILESTONES: Record<string, Cmd> = {
  'milestone add': writeCmd({
    usage: '--id <ID> --start <YYYY-MM-DD> --end <YYYY-MM-DD> [--capacity <SP>] [--reserve <SP> [--reserve-note …]] [--draft]',
    about: 'Add a milestone (a period that actions go into, such as a quarter; ADR-0029) to milestones in chiken.yaml. --capacity is the SP you can use in it; budgets given to goals are taken from it, and the check warns when they go over. Put actions into it with action set <action> milestone <ID>, and give goals a budget with goal set <goal> budget <ID>:<SP> (a goal without a budget takes nothing). --reserve keeps SP of the capacity back for interrupts not known yet (at most the capacity; without a capacity the check warns), and --draft marks it as a draft not taken yet: its actions are shown as a draft and not offered to start (ADR-0071). --reserve-note says what the reserve is kept for. Keeps the comments and layout of chiken.yaml; the form of the ID, the dates and start before end are checked before writing',
    flags: ['id', 'start', 'end', 'capacity', 'reserve', 'reserve-note', 'draft'],
    examples: ['chiken milestone add --id 2027Q1 --start 2027-01-01 --end 2027-03-31 --capacity 45 --reserve 7 --draft'],
    write: (a) => {
      const x = { id: a.need('id', 'ID of letters, digits and hyphens, e.g. 2027Q1'), start: a.need('start', 'YYYY-MM-DD'), end: a.need('end', 'YYYY-MM-DD'), capacity: a.flag('capacity'), reserve: a.flag('reserve'), reserveNote: a.flag('reserve-note'), draft: a.has('draft') };
      return { op: (e, s) => operations.addMilestone(e, s, x), human: (r) => `added: ${r.id} ${r.start}..${r.end}${r.capacity !== undefined ? ` capacity ${r.capacity}` : ''}${r.reserve !== undefined ? ` reserve ${r.reserve}` : ''}${r.draft ? ' (draft)' : ''}` };
    },
  }),
  'milestone ls': {
    usage: '',
    about: 'List milestones by start date: the period, whether it is the current one (today is in it; marked *) or, when none is, the next to start (marked >), whether it is a draft, the capacity, the SP kept back for interrupts (and what for), the budgets of goals added up, what counts against the capacity (for each goal the larger of its budget and your SP, and your SP under no goal) and what remains, the SP of the actions you do in it (and how much is done), each goal\'s SP against its budget with what it returns (the team\'s hours a week its problems lose, the hours others lose, the highest risk, the weeks its SP takes to pay back, the problems without cost, and what the returns wait on: the open questions its actions in the milestone wait for, are options of or are an input to, ADR-0088), the SP of actions under no goal, the actions left in earlier milestones (carry-over) and those expected done before it starts (ending) (ADR-0071, ADR-0073). A budget is a placeholder until actions are sized; the check warns when what counts goes over the capacity or the team\'s work over its room',
    run: (_a, c) => {
      const m = c.v().map;
      const on = milestoneOn(m.milestones, localDate());
      const xs = milestoneLedgers(m, localDate());
      const line = (x: (typeof xs)[number]) => [
        `${x.id}${x.current ? '*' : 'next' in x ? '>' : ' '} ${x.start}..${x.end}${x.draft ? '  (draft)' : ''}`,
        `  capacity ${x.capacity ?? '-'}  kept back ${x.reserve ?? '-'}${x.reserveNote ? ` (${x.reserveNote})` : ''}  budgets ${x.budgets}  counted ${x.used}  remaining ${x.remaining ?? '-'}  actions ${x.actions.length}  your SP ${x.sp} (done ${x.doneSp})`,
        ...x.goals.map((g) => `  ${g.id}  SP ${g.sp} (done ${g.doneSp}) / budget ${g.budget ?? '-'}${g.budgetLeft ? ` (${g.budgetLeft} unused)` : ''}${returnsText(g)}`),
        ...(x.outside.actions.length ? [`  no goal  SP ${x.outside.sp}  ${x.outside.actions.join(' ')}`] : []),
        ...(x.carryOver.actions.length ? [`  carry-over from earlier milestones  SP ${x.carryOver.sp}  ${x.carryOver.actions.join(' ')}`] : []),
        ...(x.ending.actions.length ? [`  expected done before it starts  SP ${x.ending.sp}  ${x.ending.actions.join(' ')}`] : []),
      ].join('\n');
      const note = on && (on.when === 'now' ? '(* is the current milestone)' : '(> is the next milestone to start; none contains today)');
      c.out([...xs.map(line), ...(note ? [note] : [])].join('\n'), xs);
    },
  },
  'milestone set': writeCmd({
    usage: '<ID> start|end|capacity|reserve|reserveNote|draft <value>',
    about: 'Change the start or end (YYYY-MM-DD), the capacity or the SP kept back for interrupts (reserve, at most the capacity) and what for (reserveNote), of a milestone (empty removes them), or mark it as a draft (draft true) and take the draft (draft false) (ADR-0071)',
    max: 3,
    examples: ['chiken milestone set 2027Q1 capacity 36', 'chiken milestone set 2027Q1 reserve 7', 'chiken milestone set 2027Q1 reserveNote "5 new interrupts, 2 left from Q4"', 'chiken milestone set 2027Q1 draft false'],
    write: (a) => {
      const id = a.arg(0, 'milestone');
      const field = a.arg(1, 'start|end|capacity|reserve|reserveNote|draft');
      const value = a.rest(2);
      return { op: (e, s) => operations.setMilestone(e, s, id, field, value), human: (r) => `${r.id}.${r.field} = ${r.value ?? '(removed)'}` };
    },
  }),
  'milestone rm': writeCmd({
    usage: '<ID>',
    about: 'Remove a milestone. Stops while an action is in it or a goal has a budget for it',
    max: 1,
    write: (a) => {
      const id = a.arg(0, 'milestone');
      return { op: (e, s) => operations.rmMilestone(e, s, id), human: (r) => `removed: ${r.id}` };
    },
  }),
};
