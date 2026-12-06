// Levels (ADR-0029): goals, approaches, estimates and milestones. Reading the tree, commands, the check, exports.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { buildTree, derivedStatus, milestoneOn, plannedIn, suggestMilestone, ledgerOf, localDate, nowOf } from '../src/domain/levels';
import { levelOf } from '../src/domain/ids';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { check } from '../src/store/markdown-folder/file-check';
import { fixture, inproc } from './helpers';

const codes = (root: string) => check(readDataFolder(root)).map((f) => `${f.code} ${f.id ?? ''}`.trim());

test('tree: the level comes from the ID, main parents are followed, and SP and hours add up along the tree of main parents', (t) => {
  assert.deepEqual(['G01', 'P02', 'AP01', 'A001', 'A1', 'conf/talk1'].map(levelOf), ['goal', 'problem', 'approach', 'action', undefined, undefined]);
  const m = readDataFolder(fixture(t)).map;
  const tree = buildTree(m);
  assert.equal(tree.parentOf('A003'), 'AP01');
  assert.equal(tree.parentOf('AP01'), 'P02');
  assert.equal(tree.parentOf('P02'), 'G01');
  assert.equal(tree.parentOf('G01'), undefined);
  assert.equal(tree.goalOf('A004'), 'G01');
  assert.equal(tree.problemOf(m.actions.find((a) => a.id === 'A004')!), 'P02');
  assert.equal(tree.problemOf(m.actions.find((a) => a.id === 'A005')!), undefined); // directly under a keep goal
  // Under G01: A002 (directly under P02, no SP), A003 (1), A004 (2)
  assert.deepEqual(tree.actionsUnder('G01').map((a) => a.id).sort(), ['A002', 'A003', 'A004']);
  assert.equal(tree.spOf('G01'), 3);
  assert.equal(tree.spOf('G01', '2027Q1'), 3);
  assert.equal(tree.spOf('G01', '2027Q2'), 0);
  assert.equal(tree.approachStatus('AP01'), 'doing');
});

test('the status of an approach comes from the actions under it, and the current milestone comes from the date', () => {
  const s = (...xs: string[]) => derivedStatus(xs.map((status) => ({ status: status as 'idea' })));
  assert.equal(s(), 'idea');
  assert.equal(s('dropped', 'dropped'), 'dropped');
  assert.equal(s('done', 'doing'), 'doing');
  assert.equal(s('done', 'dropped'), 'done');
  assert.equal(s('done', 'idea'), 'idea');
  const ms = [{ id: 'q1', start: '2027-01-01', end: '2027-03-31' }, { id: 'q2', start: '2027-04-01', end: '2027-06-30' }];
  assert.deepEqual(milestoneOn(ms, '2027-02-10'), { milestone: ms[0], when: 'now' });
  assert.deepEqual(milestoneOn(ms, '2026-12-01'), { milestone: ms[0], when: 'next' }); // before any starts, the next one to start, told apart from the current one
  assert.deepEqual(milestoneOn(ms, '2027-03-31'), { milestone: ms[0], when: 'now' });
  assert.equal(milestoneOn(ms, '2027-07-01'), undefined);
  // With what is planned (ADR-0052): a current milestone with nothing in it is passed over for the earliest upcoming one that has something
  const qs = [{ id: '2026Q4', start: '2026-10-01', end: '2026-12-31' }, { id: '2027Q1', start: '2027-01-01', end: '2027-03-31' }, { id: '2027Q2', start: '2027-04-01', end: '2027-06-30' }];
  assert.deepEqual(milestoneOn(qs, '2026-12-03', (id) => id === '2027Q2'), { milestone: qs[2], when: 'next' });
  assert.deepEqual(milestoneOn(qs, '2026-12-03', (id) => id === '2026Q4' || id === '2027Q1'), { milestone: qs[0], when: 'now' });
  assert.deepEqual(milestoneOn(qs, '2026-12-03', () => false), { milestone: qs[0], when: 'now' }); // nothing planned anywhere: as before
  assert.deepEqual(milestoneOn(qs, '2027-07-01', () => true), undefined);
  const planned = plannedIn({ actions: [{ milestone: '2027Q1' }] as never, goals: [{ budget: { '2027Q2': 3, '2026Q4': 0 } }] as never });
  assert.deepEqual(['2026Q4', '2027Q1', '2027Q2'].map(planned), [false, true, true]); // a budget of 0 is nothing planned
  // What to fill in when adding one: the next quarter, the quarter of today when there are none, or only the day after the last one
  assert.deepEqual(suggestMilestone([{ id: '2027Q1', start: '2027-01-01', end: '2027-03-31' }, { id: '2027Q2', start: '2027-04-01', end: '2027-06-30' }], '2027-02-10'), { id: '2027Q3', start: '2027-07-01', end: '2027-09-30' });
  assert.deepEqual(suggestMilestone(ms, '2027-02-10'), { id: '', start: '2027-07-01', end: '' }); // IDs not in the form of a quarter
  assert.deepEqual(suggestMilestone([{ id: '2027Q4', start: '2027-10-01', end: '2027-12-31' }], '2027-11-01'), { id: '2028Q1', start: '2028-01-01', end: '2028-03-31' });
  assert.deepEqual(suggestMilestone([], '2026-12-03'), { id: '2026Q4', start: '2026-10-01', end: '2026-12-31' });
  assert.deepEqual(suggestMilestone([{ id: 'sprint-1', start: '2027-01-01', end: '2027-01-14' }], '2027-01-05'), { id: '', start: '2027-01-15', end: '' });
  assert.deepEqual(suggestMilestone([{ id: '2027Q1', start: '2027-01-01', end: '2027-02-28' }], '2027-01-05'), { id: '', start: '2027-03-01', end: '' });
});

test('today is decided by local time (in UTC it would be the previous day between 0:00 and 9:00 in Japan)', () => {
  const tz = process.env.TZ;
  process.env.TZ = 'Asia/Tokyo';
  try {
    assert.equal(localDate(new Date('2026-12-02T16:00:00Z')), '2026-12-03');
    assert.equal(localDate(new Date('2026-12-02T14:59:59Z')), '2026-12-02');
  } finally {
    if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz;
  }
});

test('now: separates what can start now, what waits for something needed first, what is in progress, and what is done without a record', (t) => {
  const m = readDataFolder(fixture(t)).map;
  const ids = (xs: { id: string }[]) => xs.map((a) => a.id).sort();
  // The candidates for 2027Q1 are A003 (SP 1, under an approach) and A005 (SP 1, under a keep goal). A004 is in progress
  let n = nowOf(m, '2026-12-02');
  assert.deepEqual([n.milestone?.milestone.id, n.milestone?.when], ['2027Q1', 'next']);
  assert.deepEqual(ids(n.ready), ['A003', 'A005']);
  assert.deepEqual(ids(n.blocked), []);
  assert.deepEqual(ids(n.doing), ['A004']);
  assert.deepEqual(ids(n.unrecorded), []);
  // An action needed first that is not done, a missing SP, and an approach needed first that is not done all block the start
  const withA = { ...m, actionLinks: [...m.actionLinks, { from: 'A004', to: 'A003', kind: 'pre' as const, reason: 'r' }], actions: m.actions.map((a) => (a.id === 'A005' ? { ...a, sp: undefined } : a)) };
  n = nowOf(withA, '2026-12-02');
  assert.deepEqual(ids(n.ready), []);
  assert.deepEqual(ids(n.blocked), ['A003', 'A005']);
  const withAp = { ...m, approaches: [...m.approaches, { ...m.approaches[0], id: 'AP02' }], approachLinks: [{ from: 'AP02', to: 'AP01', kind: 'pre' as const, reason: 'r' }] };
  assert.deepEqual(ids(nowOf(withAp, '2026-12-02').blocked), ['A003']); // AP02 has no actions under it, so it stays an idea (not done)
  // Done but without a result record (action of a note)
  const done = { ...m, actions: m.actions.map((a) => (a.id === 'A001' || a.id === 'A002' ? { ...a, status: 'done' as const } : a)), sources: [...m.sources, { ...m.sources[0], id: 'memo', action: 'A001' }] };
  assert.deepEqual(ids(nowOf(done, '2026-12-02').unrecorded), ['A002']);
  // After all milestones have ended, nothing is listed as ready
  assert.deepEqual(ids(nowOf(m, '2027-07-01').ready), []);
});

test('add goals and approaches to bundle problems and actions, change main parents, and see SP totals in ls and show', async (t) => {
  const { root, cli, json, run } = inproc(fixture(t));
  const g = await json('goal', 'add', '--name', 'Ship screens and the API separately', '--kind', 'improve', '--origin', 'self', '--state', 'Screens and the API can ship on different days');
  assert.equal(g.id, 'G03');
  assert.match(fs.readFileSync(path.join(root, g.file), 'utf8'), /## Target state\n\nScreens and the API can ship on different days/);
  // Link a problem to a goal. A reason is required. --main makes it the main goal
  assert.equal((await cli('link', '--from', 'G03', '--to', 'P02')).ok, false);
  await run('link', '--from', 'G03', '--to', 'P02', '--reason', 'Table changes limit how screens ship', '--main');
  const p2 = await json('show', 'P02');
  assert.deepEqual(p2.goals.map((x: { id: string; main: boolean }) => `${x.id}:${x.main}`), ['G03:true', 'G01:false']);
  await run('link', '--from', 'G01', '--to', 'P02', '--main');
  assert.deepEqual((await json('show', 'P02')).goals.map((x: { id: string }) => x.id), ['G01', 'G03']);
  await run('unlink', '--from', 'G03', '--to', 'P02');
  assert.deepEqual((await json('show', 'P02')).goals.map((x: { id: string }) => x.id), ['G01']);
  // Add an approach and move an action under it. There is one main parent, so problem is removed
  const ap = await json('approach', 'add', '--name', 'Split out one screen at a time', '--problem', 'P01', '--grounds', 'conf/talk1#1', '--origin', 'ai', '--why', 'Easy to roll back');
  assert.equal(ap.id, 'AP02');
  assert.deepEqual(((await json('show', 'AP02')).insights as { id: string }[]).map((x) => x.id), ['conf/talk1#1']);
  await run('action', 'set', 'A001', 'approach', 'AP02');
  const a1 = fs.readFileSync(path.join(root, 'actions', fs.readdirSync(path.join(root, 'actions')).find((f) => f.startsWith('A001'))!), 'utf8');
  assert.match(a1, /^approach: AP02$/m);
  assert.doesNotMatch(a1, /^problem:/m);
  // Estimates and milestones. Values over 3 SP and missing milestones are stopped before writing
  await run('action', 'set', 'A001', 'sp', '3');
  assert.equal((await cli('action', 'set', 'A001', 'sp', '5')).ok, false);
  // Hours spent are kept by the tracker, not here (ADR-0074)
  assert.match((await cli('action', 'set', 'A001', 'hours', '2.5')).out, /fields you can set on A001/);
  assert.equal((await cli('action', 'set', 'A001', 'milestone', '2030Q9')).ok, false); // the check stops it and rolls back
  await run('action', 'set', 'A001', 'milestone', '2027Q2');
  const sa = await json('show', 'A001');
  assert.equal(sa.sp, 3);
  assert.equal(sa.approach, 'AP02');
  // The budget of a goal
  await run('goal', 'set', 'G01', 'budget', '2027Q1:6,2027Q2:4');
  assert.match(fs.readFileSync(path.join(root, 'goals', fs.readdirSync(path.join(root, 'goals')).find((f) => f.startsWith('G01'))!), 'utf8'), /budget: \{ 2027Q1: 6, 2027Q2: 4 \}|budget:\n  2027Q1: 6\n  2027Q2: 4/);
  assert.equal((await cli('goal', 'set', 'G01', 'budget', '2027Q1:x')).ok, false);
  const gl = await json('goal', 'ls', '--milestone', '2027Q1');
  assert.deepEqual(gl.find((x: { id: string }) => x.id === 'G01').sp, 3);
  const apl = await json('approach', 'ls');
  assert.deepEqual(apl.map((x: { id: string; status: string; sp: number }) => `${x.id} ${x.status} ${x.sp}`), ['AP01 doing 3', 'AP02 idea 3']);
  assert.deepEqual((await json('action', 'ls', '--goal', 'G01')).map((x: { id: string }) => x.id), ['A002', 'A003', 'A004']);
  assert.deepEqual((await json('action', 'ls', '--problem', 'P02')).map((x: { id: string }) => x.id), ['A002', 'A003', 'A004']);
  // An approach with actions under it and a goal with direct actions or questions cannot be removed. Removing a goal also removes it from goals of problems
  assert.equal((await cli('approach', 'rm', 'AP01')).ok, false);
  assert.equal((await cli('goal', 'rm', 'G02')).ok, false);
  assert.match((await cli('goal', 'rm', 'G01')).out, /G01 holds questions: Q01/);
  await run('question', 'rm', 'Q01');
  await run('goal', 'rm', 'G01', '--force');
  assert.deepEqual((await json('show', 'P02')).goals, []);
  // An action without a problem in between can only be placed directly under a keep goal
  assert.equal((await cli('action', 'add', '--name', 'Placed directly', '--goal', 'G03', '--kind', 'try', '--origin', 'ai')).ok, false);
  assert.equal((await cli('action', 'add', '--name', 'Two parents', '--problem', 'P01', '--approach', 'AP01', '--kind', 'try', '--origin', 'ai')).ok, false);
  const kept = await json('action', 'add', '--name', 'Update the bastion host', '--goal', 'G02', '--kind', 'change', '--sp', '1', '--origin', 'self');
  assert.doesNotMatch(fs.readFileSync(path.join(root, kept.file), 'utf8'), /Why it may work/);
});

test('check: number of main parents, keep goals, milestones, budgets and capacity, number of actions under an approach, estimates, in progress under something closed', (t) => {
  const d = fixture(t);
  const file = (dir: string, id: string) => path.join(d, dir, fs.readdirSync(path.join(d, dir)).find((f) => f.startsWith(id))!);
  const edit = (dir: string, id: string, f: (s: string) => string) => fs.writeFileSync(file(dir, id), f(fs.readFileSync(file(dir, id), 'utf8')));
  // The fixture has links with and without reasons (the reason is optional, ADR-0034)
  assert.deepEqual(codes(d).filter((c) => !c.startsWith('isolated_problem') && c !== 'link_without_reason' && !c.startsWith('end_unmoved')), []);
  // Reasons and grounds are not required under an approach or directly under a keep goal (A003, A004 and A005 of the fixture have none)
  edit('actions', 'A003', (s) => s.replace('approach: AP01', 'approach: AP01\nproblem: P02').replace('milestone: 2027Q1', 'milestone: 2030Q9').replace('sp: 1\n', ''));
  edit('actions', 'A005', (s) => s.replace('goal: G02', 'goal: G01'));
  edit('actions', 'A004', (s) => s.replace('approach: AP01', 'problem: P02'));
  edit('goals', 'G01', (s) => s.replace('budget: {2027Q1: 6}', 'budget: {2027Q2: 6, 2031Q1: 1}'));
  edit('problems', 'P02', (s) => s.replace('origin: ai\n', 'origin: ai\nstatus: resolved\n'));
  const got = codes(d);
  for (const c of ['parent_count A003', 'missing_ref A003', 'no_sp A003', 'keep_only A005', 'missing_ref G01', 'approach_one_action AP01', 'active_under_closed A004']) assert.ok(got.includes(c), `${c} in ${got.join(', ')}`);
  // The budget is a plan, so neither a goal without a budget nor a goal whose SP exceed its budget is reported. Only allocating over the capacity is
  assert.ok(!got.some((c) => c.startsWith('no_budget') || c.startsWith('over_capacity')));
  const y = path.join(d, 'chiken.yaml');
  fs.writeFileSync(y, fs.readFileSync(y, 'utf8').replace('{id: 2027Q2, start: 2027-04-01, end: 2027-06-30}', '{id: 2027Q2, start: 2027-04-01, end: 2027-06-30, capacity: 5}'));
  assert.ok(codes(d).includes('over_capacity'));
  // When a goal is reached, actions in progress under it are reported
  edit('problems', 'P02', (s) => s.replace('status: resolved\n', ''));
  edit('goals', 'G01', (s) => s.replace('origin: self\n', 'origin: self\nstatus: done\n'));
  assert.ok(codes(d).includes('active_under_closed A004'));
});

test('the export for the organization leaves out private goals and approaches, and the report lists goals and approaches', async (t) => {
  const d = fixture(t);
  const { root, cli, run } = inproc(d);
  await run('goal', 'set', 'G02', 'groups', 'private');
  await run('approach', 'set', 'AP01', 'groups', 'private');
  assert.ok((await cli('build')).ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const org = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  for (const s of ['Keep using tools without a lapse in contract', 'Run DDL with short waits and retries', 'Renew the license', 'Decide the maximum lock wait']) {
    assert.match(self, new RegExp(s));
    assert.doesNotMatch(org, new RegExp(s));
  }
  assert.match(org, /No manual DDL at release/);
  const report = fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-team', 'report.md'), 'utf8');
  assert.match(report, /## Goals\n\n### G01 No manual DDL at release/);
  assert.match(report, /- Main goal: G01 No manual DDL at release: Someone has to watch/);
  assert.doesNotMatch(report, /AP01/);
  // The plan on the screen builds its ledger from the data after exclusion. Budgets of excluded goals are not allocated (ADR-0031)
  const payloadOf = (html: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)![1]);
  await run('goal', 'set', 'G02', 'budget', '2027Q1:4');
  assert.ok((await cli('build')).ok);
  const ps = payloadOf(fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8'));
  const po = payloadOf(fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8'));
  assert.equal(ps.front.home, 'summary');
  assert.equal(po.front.home, 'cover'); // the home of an export narrowed by sources is the cover of the collection
  assert.equal(ledgerOf(ps.map, '2027Q1').budgets, 10);
  assert.equal(ledgerOf(po.map, '2027Q1').budgets, 6);
  assert.deepEqual(ledgerOf(po.map, '2027Q1').goals.map((g) => g.id), ['G01']);
});

test('promote: promoting an action to an approach moves the reason, the problem and the supporting insight links to the approach; the ID, status and links stay on the action', async (t) => {
  const { root, cli, json, run } = inproc(fixture(t));
  const file = (dir: string, id: string) => path.join(root, dir, fs.readdirSync(path.join(root, dir)).find((f) => f.startsWith(`${id} `))!);
  await run('action', 'set', 'A002', 'status', 'doing');
  const r = await json('action', 'promote', 'A002', '--name', 'Count how locks happen');
  assert.equal(r.approach, 'AP02');
  const ap = fs.readFileSync(file('approaches', 'AP02'), 'utf8');
  assert.match(ap, /^problem: P02$/m);
  assert.deepEqual(((await json('show', 'AP02')).insights as { id: string }[]).map((x) => x.id), ['article1#1']);
  assert.deepEqual(((await json('show', 'A002')).insights as { id: string }[]).map((x) => x.id), []);
  assert.match(ap, /^# Try online schema changes$/m);
  const a2 = fs.readFileSync(file('actions', 'A002'), 'utf8');
  assert.match(a2, /^approach: AP02$/m);
  assert.doesNotMatch(a2, /^problem:/m);
  assert.doesNotMatch(a2, /## Why it may work/);
  assert.match(a2, /^# Count how locks happen$/m);
  assert.match(a2, /^status: doing$/m);
  assert.match(a2, /id: A001, kind: pre/);
  assert.equal((await json('show', 'AP02')).status, 'doing');
  // An action not directly under a problem cannot be promoted. Renaming one with origin self needs force
  assert.equal((await cli('action', 'promote', 'A003')).ok, false);
  assert.equal((await cli('action', 'promote', 'A001', '--name', 'Another name')).ok, false);
  // promote and add can run in one go with apply
  const plan = path.join(root, 'plan.json');
  fs.writeFileSync(plan, JSON.stringify([
    ['action', 'promote', 'A001', '--name', 'Decide the API of one screen', '--force'],
    ['action', 'add', '--name', 'Route one screen through the API', '--approach', 'AP03', '--kind', 'try', '--sp', '2', '--origin', 'ai'],
  ]));
  await run('apply', plan);
  assert.deepEqual((await json('approach', 'ls', '--problem', 'P01')).map((x: { id: string; actions: string[] }) => `${x.id}:${x.actions.join(',')}`), ['AP03:A001,A006']);
});

test('fold: folding an action into steps moves its body, grounds, links, records and wiki links to the target, and links pointing to itself are removed', async (t) => {
  const d = fixture(t);
  const { root, cli, json, run } = inproc(d);
  const file = (dir: string, id: string) => path.join(root, dir, fs.readdirSync(path.join(root, dir)).find((f) => f.startsWith(`${id} `))!);
  const a3 = file('actions', 'A003');
  // A001 needs A003 first, and a record and a wiki link point to A003
  await run('link', '--from', 'A003', '--to', 'A001', '--kind', 'pre', '--reason', 'Decide the maximum wait first');
  await run('source', 'add', 'note', '--id', 'wait1', '--title', 'Measured the waits', '--type', 'record', '--action', 'A003', '--at', '2026-01-20');
  const note = path.join(root, 'sources', 'items', '2026', 'Measured the waits.md');
  const refOf = (f: string) => path.relative(path.dirname(root), f).replace(/\.md$/, '').split(path.sep).join('/');
  const ref = refOf(a3);
  fs.appendFileSync(note, `\n[[${ref}|the limit]]\n`);
  const r = await json('action', 'fold', 'A003', '--into', 'A004');
  assert.deepEqual(r.relinked, [path.relative(root, note)]);
  assert.ok(!fs.existsSync(a3));
  const a4 = fs.readFileSync(file('actions', 'A004'), 'utf8');
  assert.match(a4, /## Steps\n\n### Decide the maximum lock wait \(was A003\)\n\n#### What to verify\n\nHow long a wait can be/);
  assert.equal((await json('show', 'A001')).before.map((l: { from: string }) => l.from).join(), 'A004');
  assert.equal((await json('show', 'wait1')).action, 'A004');
  assert.ok(fs.readFileSync(note, 'utf8').includes(`[[${refOf(file('actions', 'A004'))}|the limit]]`));
  // Folding an action of another problem adds that problem to also of the target and moves the supporting insight links. A link that needed the target first would point to itself, so it is removed
  await run('action', 'fold', 'A002', '--into', 'A001');
  const a1 = await json('show', 'A001');
  assert.deepEqual(a1.also, ['P02']);
  assert.deepEqual((a1.insights as { id: string }[]).map((x) => x.id), ['conf/talk1#1', 'article1#1']);
  assert.deepEqual(a1.after, []);
  assert.deepEqual(a1.before.map((l: { from: string }) => l.from), ['A004']);
  // An action cannot be folded into itself. Folding one with origin self needs force
  assert.equal((await cli('action', 'fold', 'A004', '--into', 'A004')).ok, false);
  assert.equal((await cli('action', 'fold', 'A001', '--into', 'A004')).ok, false);
  assert.ok((await cli('action', 'fold', 'A001', '--into', 'A004', '--force')).ok);
  assert.ok((await cli('check')).ok);
});

test('milestones: add, set and rm keep the formatting of chiken.yaml, milestones in use cannot be removed, and ls shows SP and budgets', async (t) => {
  const { root, cli, json, run } = inproc(fixture(t));
  const y = path.join(root, 'chiken.yaml');
  fs.writeFileSync(y, fs.readFileSync(y, 'utf8').replace(/^milestones:\n(  - .*\n)+/m, '').replace('name: chiken', 'name: chiken # the name'));
  // Without the key, it is created before checks, one milestone per line
  await run('milestone', 'add', '--id', '2027Q1', '--start', '2027-01-01', '--end', '2027-03-31');
  await run('milestone', 'add', '--id', '2027Q2', '--start', '2027-04-01', '--end', '2027-06-30');
  const text = fs.readFileSync(y, 'utf8');
  assert.match(text, /^name: chiken # the name$/m);
  assert.match(text, /milestones:\n  - \{id: 2027Q1, start: 2027-01-01, end: 2027-03-31\}\n  - \{id: 2027Q2, start: 2027-04-01, end: 2027-06-30\}\nchecks:/);
  // Bad IDs, dates, order and overlaps are stopped before writing
  for (const bad of [['--id', '2027 Q3', '--start', '2027-07-01', '--end', '2027-09-30'], ['--id', 'q3', '--start', '2027-07-01', '--end', '2027-06-30'], ['--id', 'q3', '--start', '2027/07/01', '--end', '2027-09-30'], ['--id', '2027Q1', '--start', '2027-01-01', '--end', '2027-03-31']]) assert.equal((await cli('milestone', 'add', ...bad)).ok, false, bad.join(' '));
  await run('milestone', 'set', '2027Q2', 'end', '2027-06-29');
  assert.match(fs.readFileSync(y, 'utf8'), /\{id: 2027Q2, start: 2027-04-01, end: 2027-06-29\}/);
  assert.equal((await cli('milestone', 'set', '2027Q2', 'start', '2027-07-01')).ok, false);
  // ls: SP of actions, and budgets and SP totals of goals
  const ls = await json('milestone', 'ls');
  const q1 = ls.find((x: { id: string }) => x.id === '2027Q1');
  assert.deepEqual([q1.actions.length, q1.sp, q1.doneSp, q1.budgets, q1.capacity], [3, 4, 0, 6, undefined]);
  assert.deepEqual(q1.goals.map((g: { id: string; sp: number; budget?: number }) => `${g.id} ${g.sp}/${g.budget ?? '-'}`), ['G01 3/6', 'G02 1/-']);
  // The current milestone (today is in it) is marked * and current: true; when none is, the next to start is marked > and next: true, never current
  const on = milestoneOn(ls, localDate());
  for (const x of ls as { id: string; current: boolean; next?: boolean }[]) {
    assert.equal(x.current, on?.when === 'now' && on.milestone.id === x.id, x.id);
    assert.equal(x.next === true, on?.when === 'next' && on.milestone.id === x.id, x.id);
  }
  const lsText = await run('milestone', 'ls');
  if (on) assert.match(lsText, new RegExp(`^${on.milestone.id}${on.when === 'now' ? '\\*' : '>'} `, 'm'));
  // With a capacity, what remains after allocation is shown. Done SP are shown separately
  await run('milestone', 'set', '2027Q1', 'capacity', '36');
  await run('action', 'set', 'A004', 'status', 'done');
  const q1b = (await json('milestone', 'ls')).find((x: { id: string }) => x.id === '2027Q1');
  assert.deepEqual([q1b.capacity, q1b.budgets, q1b.used, q1b.remaining, q1b.doneSp], [36, 6, 7, 29, 2]); // G01 counts its budget 6, G02 its SP 1 (ADR-0073)
  assert.match(fs.readFileSync(y, 'utf8'), /\{id: 2027Q1, start: 2027-01-01, end: 2027-03-31, capacity: 36\}/);
  assert.equal((await cli('milestone', 'set', '2027Q1', 'capacity', 'many')).ok, false);
  await run('milestone', 'set', '2027Q1', 'capacity', '');
  assert.match(fs.readFileSync(y, 'utf8'), /\{id: 2027Q1, start: 2027-01-01, end: 2027-03-31\}/);
  assert.match(await run('milestone', 'add', '--id', 'q9', '--start', '2028-01-01', '--end', '2028-03-31', '--capacity', '30'), /capacity 30/);
  await run('milestone', 'rm', 'q9');
  // A milestone in use cannot be removed. One not in use can, and removing the last one removes the key
  assert.equal((await cli('milestone', 'rm', '2027Q1')).ok, false);
  await run('milestone', 'rm', '2027Q2');
  assert.doesNotMatch(fs.readFileSync(y, 'utf8'), /2027Q2/);
  // The result line of setting a key-value field
  assert.match(await run('goal', 'set', 'G01', 'budget', '2027Q1:8'), /G01\.budget = 2027Q1:8/);
});

test('an open problem with 8 or more actions not dropped right under it warns problem_wide with the count; actions under an approach and dropped ones do not count', async (t) => {
  const d = fixture(t);
  const { json, run } = inproc(d);
  const add = async (n: number) => (await json('action', 'add', '--name', `Step ${n}`, '--problem', 'P01', '--kind', 'try', '--origin', 'ai')).id as string;
  // P01 holds A001; six more make seven
  const ids = [];
  for (let i = 0; i < 6; i++) ids.push(await add(i));
  assert.ok(!codes(d).includes('problem_wide P01'));
  ids.push(await add(6));
  const wide = check(readDataFolder(d)).find((f) => f.code === 'problem_wide');
  assert.equal(wide?.id, 'P01');
  assert.match(wide!.msg, /holds 8 actions/);
  assert.match(wide!.msg, /approach/);
  await run('action', 'set', ids[0], 'status', 'dropped');
  assert.ok(!codes(d).includes('problem_wide P01'));
  await run('action', 'set', ids[0], 'status', 'idea');
  // Grouping two of them under an approach takes them off the count
  const ap = (await json('approach', 'add', '--name', 'Move the screens one by one', '--problem', 'P01', '--origin', 'ai')).id as string;
  await run('action', 'set', ids[1], 'approach', ap);
  assert.ok(!codes(d).includes('problem_wide P01'));
  // A problem that is not open is not told
  await run('action', 'set', ids[1], 'problem', 'P01');
  assert.ok(codes(d).includes('problem_wide P01'));
  await run('problem', 'set', 'P01', 'status', 'archived');
  assert.ok(!codes(d).includes('problem_wide P01'));
});
