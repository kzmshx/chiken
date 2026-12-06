// Commands on actions: add, list, set, rename, promote, split, fold and remove.

import { operations } from '../../operations';
import { list, usage } from '../args';
import { ofKind, originOf, writeCmd, type Cmd } from '../command';
import { buildTree, problemOfAction } from '../../domain/levels';
import { setCmd, renameCmd, rmCmd, made, withInsights } from './item-verbs';

export const ACTIONS: Record<string, Cmd> = {
  'action add': writeCmd({
    usage: '--name … (--problem <problem> | --approach <approach> | --goal <keep goal>) --kind study|try|change --origin self|ai [--sp 1|2|3] [--milestone <milestone>] [--tickets <ticket>,…] [--grounds <insight>[=<reason>],…] [--also <problem>,…] [--verify …] [--until …] [--why …]',
    about: 'Add an action: a unit you can start, one PBI of 1 to 3 SP (ADR-0029). Its main parent is one of a problem, an approach, or a keep goal (for work with no problem). Assigns an ID and writes the "verify" (what to find out), "until" (when it is done) and, under a problem, "why" (why it may work) sections of the body. --tickets holds the keys of the tickets in another tool (such as Backlog) it stands for (ADR-0069).',
    flags: ['name', 'problem', 'approach', 'goal', 'kind', 'origin', 'also', 'grounds', 'sp', 'milestone', 'tickets', 'verify', 'until', 'why'],
    examples: ['chiken action add --name "Move one screen to the API" --problem P01 --kind try --sp 2 --grounds "conf/talk1#1=The talk moved one screen at a time" --origin ai --why "We can start small"', 'chiken action add --name "Renew the license" --goal G02 --kind change --sp 1 --milestone 2027Q1 --origin self'],
    write: (a) => {
      if ([a.flag('problem'), a.flag('approach'), a.flag('goal')].filter(Boolean).length !== 1) usage('give exactly one of --problem, --approach and --goal');
      const x = { name: a.need('name', 'name'), problem: a.flag('problem'), approach: a.flag('approach'), goal: a.flag('goal'), kind: a.need('kind', 'study|try|change'), also: list(a.flag('also')), sp: a.flag('sp'), milestone: a.flag('milestone'), tickets: list(a.flag('tickets')), verify: a.flag('verify'), until: a.flag('until'), why: a.flag('why'), origin: originOf(a) };
      return { op: withInsights(a, (e, s) => operations.newAction(e, s, x)), human: made };
    },
  }),
  'action ls': {
    usage: '[--problem <problem>] [--approach <approach>] [--goal <goal>] [--milestone <milestone>] [--kind study|try|change] [--status idea|doing|done|dropped]',
    about: 'List actions. --problem also matches actions under its approaches; --goal matches every action below the goal along the main parents',
    flags: ['problem', 'approach', 'goal', 'milestone', 'kind', 'status'],
    run: (a, c) => {
      const m = c.v().map;
      const t = buildTree(m);
      const xs = m.actions.filter((x) => (!a.flag('problem') || t.problemOf(x) === a.flag('problem')) && (!a.flag('approach') || x.approach === a.flag('approach')) && (!a.flag('goal') || t.goalOf(x.id) === a.flag('goal')) && (!a.flag('milestone') || x.milestone === a.flag('milestone')) && (!a.flag('kind') || x.kind === a.flag('kind')) && (!a.flag('status') || x.status === a.flag('status')));
      c.out(['# ID  parent  kind  status  SP  milestone  detailed  name', ...xs.map((x) => `${x.id}  ${(x.approach ?? x.problem ?? x.goal ?? '-').padEnd(5)} ${x.kind.padEnd(6)} ${x.status.padEnd(8)} ${x.sp ?? '-'}  ${(x.milestone ?? '-').padEnd(7)} ${x.doc ? 'yes ' : '    '}${x.name}`)].join('\n'), xs.map(({ id, problem, approach, goal, kind, origin, status, name, also, sp, milestone, doc }) => ({ id, problem: problemOfAction(m.approaches, { problem, approach }), approach, goal, kind, origin, status, name, also, sp, milestone, detailed: !!doc })));
    },
  },
  'action set': setCmd('action', ['chiken action set A012 status doing', 'chiken action set A012 sp 2', 'chiken action set A012 approach AP01', 'chiken action set A012 tickets INF-5768 --add', 'chiken action set A012 until "The echo service keeps a stream open for 10 minutes"']),
  'action rename': renameCmd('action'),
  'action promote': writeCmd({
    usage: '<action> [--name <new name of the action>]',
    about: 'Turn an action into an approach so that it can be split into PBIs (ADR-0029). The new approach takes over the name, the "why" section, the basis, the problems and the groups; it is made by AI (origin ai), so it can be renamed without --force while the first PBI keeps the name the owner gave. The action keeps its ID, status, links and records and becomes the first PBI under the approach; --name renames it (an owner-named action needs --force). Add the other PBIs with action add --approach. Only an action directly under a problem can be promoted',
    flags: ['name'],
    max: 1,
    examples: ['chiken action promote A024 --name "Decide the rules for routing DDL"'],
    write: (a) => {
      const id = a.arg(0, 'action');
      const name = a.flag('name');
      return { op: (e, s) => operations.promote(e, s, ofKind(s, id, 'action'), name, a.has('force')), human: (r) => `promoted: ${r.approach} ${r.approachFile}; ${r.id} is now under it (${r.file})${r.relinked.length ? ` (relinked: ${r.relinked.join(', ')})` : ''}` };
    },
  }),
  'action split': writeCmd({
    usage: '<action> --name <name of the first step> [--kind study|try|change] [--sp 1|2|3] [--reason …]',
    about: 'Split the first step off an action that is too big (ADR-0029): add an action (origin ai) under the same parent and in the same milestone, and make it needed first by the action (a pre link, with --reason or a note that it was split off). The action keeps its name, ID, status and origin, so an action named by its owner can be split without --force. Give the action a smaller SP afterwards if the step took part of it',
    flags: ['name', 'kind', 'sp', 'reason'],
    max: 1,
    examples: ['chiken action split A024 --name "List the DDL kinds seen in the last quarter" --sp 1'],
    write: (a) => {
      const id = a.arg(0, 'action');
      const x = { name: a.need('name', 'name of the first step'), kind: a.flag('kind'), sp: a.flag('sp'), reason: a.flag('reason') };
      return { op: (e, s) => operations.split(e, s, ofKind(s, id, 'action'), x), human: (r) => `created: ${r.id} ${r.file}; ${r.from} needs it first` };
    },
  }),
  'action fold': writeCmd({
    usage: '<action> --into <action>',
    about: 'Fold an action into the steps of another one and delete it (ADR-0029). Its body goes to the end of the "steps" section of the other action (created if missing) under a sub-heading with its name; its basis and needs move over, and its problems are added to also of the other action when they differ; what points at it (other actions\' needs, record notes, wiki links) is moved to the other action, and links that would then point at itself are removed. An owner\'s action (origin: self) needs --force',
    flags: ['into'],
    max: 1,
    examples: ['chiken action fold A010 --into A007'],
    write: (a) => {
      const id = a.arg(0, 'action');
      const into = a.need('into', 'action to fold into');
      return { op: (e, s) => operations.fold(e, s, ofKind(s, id, 'action'), ofKind(s, into, 'action'), a.has('force')), human: (r) => `folded: ${r.id} → ${r.into}${r.touched.length > 1 ? ` (updated: ${r.touched.slice(1).join(' ')})` : ''}${r.relinked.length ? ` (relinked: ${r.relinked.join(', ')})` : ''}` };
    },
  }),
  'action rm': rmCmd('action'),
};
