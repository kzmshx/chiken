// Reading a milestone with what it returns, what it keeps back and whose hands do the work (ADR-0071): cost of problems, reserve and draft of milestones,
// hand of actions, and carry-over from earlier milestones.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { check } from '../src/store/markdown-folder/file-check';
import { ledgerOf, nowOf, planningOn } from '../src/domain/levels';
import { fixture, inproc } from './helpers';

type Row = { id: string; sp: number; returns?: { min: number; max: number }; noCost: string[]; overlap: boolean; payback?: { min: number; max: number } };
const ledger = async (d: string, id: string) => ((await inproc(d).json('milestone', 'ls')) as { id: string; goals: Row[] }[]).find((x) => x.id === id)!;

test('a problem holds the hours a week it loses as a number or a range, and a goal returns their sum with the weeks to pay back its SP; problems without cost are named, not read as 0', async (t) => {
  const d = fixture(t);
  const { run, exec } = inproc(d);
  await run('problem', 'set', 'P02', 'cost', '8-20');
  assert.match(fs.readFileSync(path.join(d, 'problems', fs.readdirSync(path.join(d, 'problems')).find((f) => f.startsWith('P02'))!), 'utf8'), /^cost:\n {2}- 8\n {2}- 20$|^cost: \[ ?8, 20 ?\]$/m);
  let g = (await ledger(d, '2027Q1')).goals.find((x) => x.id === 'G01')!;
  // A004 (2 SP, about 8 hours) and A003 (1 SP, about 4 hours) over 8 to 20 hours a week
  assert.deepEqual([g.returns, g.overlap, g.noCost, g.payback], [{ min: 8, max: 20 }, false, [], { min: 0.6, max: 1.5 }]);
  await run('link', '--from', 'G01', '--to', 'P01', '--reason', 'Ownership blocks the release too');
  g = (await ledger(d, '2027Q1')).goals.find((x) => x.id === 'G01')!;
  assert.deepEqual(g.noCost, ['P01']);
  await run('problem', 'set', 'P01', 'cost', '4');
  g = (await ledger(d, '2027Q1')).goals.find((x) => x.id === 'G01')!;
  assert.deepEqual([g.returns, g.overlap, g.noCost], [{ min: 12, max: 24 }, true, []]);
  assert.match(await run('milestone', 'ls'), /G01 {2}SP 3 \(done 0\) \/ budget 6 \(3 unused\) {2}returns 12-24 team h\/week \(problems may overlap\) {2}pays back in 0\.5-1 weeks/);
  // A resolved problem loses no time any more
  await run('problem', 'set', 'P01', 'status', 'resolved');
  assert.deepEqual((await ledger(d, '2027Q1')).goals.find((x) => x.id === 'G01')!.returns, { min: 8, max: 20 });
  // The lower estimate comes first
  assert.notEqual((await exec('problem', 'set', 'P02', 'cost', '20-8')).status, 0);
  assert.match(await run('dump'), /P02 \[[^\]]*cost 8-20h\/w\]/);
});

test('a milestone keeps SP back for interrupts, and team work goes in it without using the capacity', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  await run('milestone', 'set', '2027Q1', 'capacity', '10');
  await run('milestone', 'set', '2027Q1', 'reserve', '3');
  let l = (await json('milestone', 'ls'))[0];
  // 10 less 3 kept back, the budget of 6 for G01 (above its 3 SP) and the 1 SP of G02, which has no budget
  assert.deepEqual([l.reserve, l.budgets, l.used, l.remaining, l.sp], [3, 6, 7, 0, 4]);
  await run('action', 'set', 'A005', 'hand', 'team');
  l = (await json('milestone', 'ls'))[0];
  assert.deepEqual([l.sp, l.team, l.actions.includes('A005')], [3, { sp: 1, actions: ['A005'] }, false]);
  assert.match(await run('milestone', 'ls'), /team \(not in the capacity\) {2}SP 1 {2}A005/);
  // shape reads the team's work apart from the user's
  const s = await json('shape', '--milestone', '2027Q1');
  assert.deepEqual([s.team, s.unsized.includes('A005'), s.big.includes('A005')], [['A005'], false, false]);
  await run('milestone', 'set', '2027Q1', 'capacity', '8');
  assert.ok(check(readDataFolder(d)).some((f) => f.code === 'over_capacity' && /less the 3 SP kept back/.test(f.msg)));
  assert.match(await run('dump'), /A005 \[[^\]]*team/);
  await run('action', 'set', 'A005', 'hand', 'self');
  assert.equal((await json('milestone', 'ls'))[0].team.actions.length, 0);
});

test('a draft milestone shows its actions as a draft and offers none to start until the draft is taken', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  const ready = () => nowOf(readDataFolder(d).map, '2027-02-01').ready.map((a) => a.id);
  const before = ready();
  assert.ok(before.length > 0);
  await run('milestone', 'set', '2027Q1', 'draft', 'true');
  assert.match(fs.readFileSync(path.join(d, 'chiken.yaml'), 'utf8'), /id: 2027Q1.*draft: true/);
  assert.deepEqual(ready(), []);
  assert.equal((await json('milestone', 'ls'))[0].draft, true);
  assert.equal((await json('shape', '--milestone', '2027Q1')).draft, true);
  assert.match(await run('milestone', 'ls'), /2027Q1.*\(draft\)/);
  await run('milestone', 'set', '2027Q1', 'draft', 'false');
  assert.doesNotMatch(fs.readFileSync(path.join(d, 'chiken.yaml'), 'utf8'), /draft/);
  assert.deepEqual(ready(), before);
  await run('milestone', 'add', '--id', '2027Q3', '--start', '2027-07-01', '--end', '2027-09-30', '--capacity', '40', '--reserve', '5', '--draft');
  assert.match(fs.readFileSync(path.join(d, 'chiken.yaml'), 'utf8'), /\{ ?id: 2027Q3, start: 2027-07-01, end: 2027-09-30, capacity: 40, reserve: 5, draft: true ?\}/);
});

test('the ledger of a milestone lists the actions left in milestones that start before it, whether or not those have ended', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  // Today is before 2027Q1 ends; its actions not done or dropped are still carry-over for 2027Q2
  const q2 = async () => (await json('milestone', 'ls'))[1];
  const left = (await q2()).carryOver.actions.sort();
  assert.ok(left.includes('A003') && left.includes('A004'));
  await run('action', 'set', 'A003', 'status', 'done');
  assert.ok(!(await q2()).carryOver.actions.includes('A003'));
  await run('action', 'set', 'A004', 'hand', 'team');
  assert.ok(!(await q2()).carryOver.actions.includes('A004'));
  assert.deepEqual((await json('milestone', 'ls'))[0].carryOver.actions, []);
  const s = await json('shape', '--milestone', '2027Q2');
  assert.deepEqual(s.carryOver, (await q2()).carryOver.actions);
  assert.match(await run('shape', '--milestone', '2027Q2'), /## carry-over from earlier milestones/);
});

test('add commands take cost and hand, and the check stops values of the wrong shape', async (t) => {
  const d = fixture(t);
  const { json, exec } = inproc(d);
  const p = (await json('problem', 'add', '--name', 'Reviews wait a day', '--area', 'arch', '--now', 'Reviews wait', '--origin', 'ai', '--cost', '3-10')).id;
  const a = (await json('action', 'add', '--name', 'Pair on reviews', '--problem', p, '--kind', 'try', '--origin', 'ai', '--hand', 'team')).id;
  const m = readDataFolder(d).map;
  assert.deepEqual(m.problems.find((x) => x.id === p)!.cost, [3, 10]);
  assert.equal(m.actions.find((x) => x.id === a)!.hand, 'team');
  assert.notEqual((await exec('action', 'set', a, 'hand', 'members')).status, 0);
  assert.notEqual((await exec('milestone', 'set', '2027Q1', 'draft', 'maybe')).status, 0);
  const file = path.join(d, 'actions', fs.readdirSync(path.join(d, 'actions')).find((f) => f.startsWith(a))!);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('hand: team', 'hand: members'));
  assert.ok(check(readDataFolder(d)).some((f) => f.level === 'error'));
});

test('a range of cost may be written with a wave dash, a tilde or a dash, with or without spaces, and the lower estimate still comes first', async (t) => {
  const d = fixture(t);
  const { run, exec, json } = inproc(d);
  const cost = () => readDataFolder(d).map.problems.find((x) => x.id === 'P02')!.cost;
  for (const v of ['3\u301c9', '3\uff5e9', '3~9', '3 \u2013 9', '3\u20149', '3 - 9']) {
    await run('problem', 'set', 'P02', 'cost', '1');
    await run('problem', 'set', 'P02', 'cost', v);
    assert.deepEqual(cost(), [3, 9], v);
  }
  const back = await exec('problem', 'set', 'P02', 'cost', '9\u301c3');
  assert.notEqual(back.status, 0);
  assert.match(`${back.out}${back.err}`, /lower estimate comes first/);
  const p = (await json('problem', 'add', '--name', 'Builds wait for a runner', '--area', 'arch', '--now', 'Builds wait', '--origin', 'ai', '--cost', '2\uff5e6')).id;
  assert.deepEqual(readDataFolder(d).map.problems.find((x) => x.id === p)!.cost, [2, 6]);
});

test('a milestone cannot keep back more SP than its capacity, and a reserve without a capacity is told', async (t) => {
  const d = fixture(t);
  const { run, exec } = inproc(d);
  await run('milestone', 'set', '2027Q1', 'capacity', '10');
  const over = await exec('milestone', 'set', '2027Q1', 'reserve', '11');
  assert.notEqual(over.status, 0);
  assert.match(`${over.out}${over.err}`, /more than the capacity of 2027Q1/);
  await run('milestone', 'set', '2027Q1', 'reserve', '10');
  assert.notEqual((await exec('milestone', 'set', '2027Q1', 'capacity', '9')).status, 0);
  assert.notEqual((await exec('milestone', 'add', '--id', '2027Q3', '--start', '2027-07-01', '--end', '2027-09-30', '--capacity', '4', '--reserve', '5')).status, 0);
  // Written by hand, the check stops it as an error
  const yaml = path.join(d, 'chiken.yaml');
  fs.writeFileSync(yaml, fs.readFileSync(yaml, 'utf8').replace('reserve: 10', 'reserve: 12'));
  assert.ok(check(readDataFolder(d)).some((f) => f.level === 'error' && f.code === 'reserve_over_capacity'));
  fs.writeFileSync(yaml, fs.readFileSync(yaml, 'utf8').replace('reserve: 12', 'reserve: 2'));
  await run('milestone', 'set', '2027Q1', 'capacity', '');
  assert.ok(check(readDataFolder(d)).some((f) => f.level === 'warn' && f.code === 'reserve_without_capacity'));
});

test('the plan scene opens at the milestone being planned: a draft not ended, else the next one in the last month of the current one', () => {
  const ms = [
    { id: '2026Q4', start: '2026-10-01', end: '2026-12-31' },
    { id: '2027Q1', start: '2027-01-01', end: '2027-03-31' },
  ];
  assert.equal(planningOn(ms, '2026-11-15')?.id, '2026Q4');
  assert.equal(planningOn(ms, '2026-12-05')?.id, '2027Q1');
  assert.equal(planningOn([{ ...ms[0] }, { ...ms[1], draft: true }], '2026-10-02')?.id, '2027Q1');
  // A draft that has ended is not the one being planned
  assert.equal(planningOn([{ ...ms[0], draft: true }, ms[1]], '2027-02-01')?.id, '2027Q1');
});

test('the ledger reads the team row against the team room, keeps team actions on their goal and counts their SP in the payback (ADR-0073)', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  await run('problem', 'set', 'P02', 'cost', '8-20');
  await run('action', 'set', 'A004', 'hand', 'team');
  await run('action', 'set', 'A005', 'hand', 'team');
  let l = (await json('milestone', 'ls'))[0];
  const g = (id: string) => l.goals.find((x: { id: string }) => x.id === id);
  // A004 (2 SP) moved to the team stays on G01, and still counts in its payback
  assert.deepEqual([g('G01').sp, g('G01').teamSp, g('G01').payback, g('G01').waitsOn], [1, 2, { min: 0.6, max: 1.5 }, ['Q01', 'A004']]);
  // A goal with only team actions is still in the milestone
  assert.deepEqual([g('G02').sp, g('G02').teamSp], [0, 1]);
  await run('milestone', 'set', '2027Q1', 'teamCapacity', '2\u301c5');
  l = (await json('milestone', 'ls'))[0];
  assert.deepEqual([l.team.sp, l.team.capacity, l.team.tight, l.team.over], [3, { min: 2, max: 5 }, true, undefined]);
  assert.match(await run('milestone', 'ls'), /team \(not in the capacity\) {2}SP 3 \/ room 2-5 \(fits only near the upper end\)/);
  await run('milestone', 'set', '2027Q1', 'teamCapacity', '2');
  assert.ok(check(readDataFolder(d)).some((f) => f.code === 'over_team_capacity'));
  assert.match(fs.readFileSync(path.join(d, 'chiken.yaml'), 'utf8'), /id: 2027Q1.*teamCapacity: 2/);
});

test('a problem holds the hours others lose apart from the team\'s, and its risk; a goal shows the highest risk of its problems (ADR-0073)', async (t) => {
  const d = fixture(t);
  const { run, json, exec } = inproc(d);
  await run('problem', 'set', 'P02', 'cost', '8');
  await run('problem', 'set', 'P02', 'outsideCost', '1-3');
  await run('problem', 'set', 'P02', 'risk', 'medium');
  await run('link', '--from', 'G01', '--to', 'P01', '--reason', 'Ownership blocks the release too');
  await run('problem', 'set', 'P01', 'risk', 'high');
  const g = (await json('milestone', 'ls'))[0].goals.find((x: { id: string }) => x.id === 'G01');
  assert.deepEqual([g.returns, g.outsideReturns, g.risk], [{ min: 8, max: 8 }, { min: 1, max: 3 }, 'high']);
  assert.match(await run('milestone', 'ls'), /returns 8 team h\/week {2}others lose 1-3 h\/week {2}risk high/);
  assert.notEqual((await exec('problem', 'set', 'P01', 'risk', 'severe')).status, 0);
  const p = (await json('problem', 'add', '--name', 'Locks stop the release', '--area', 'arch', '--now', 'Locks', '--origin', 'ai', '--outside-cost', '2', '--risk', 'low')).id;
  assert.deepEqual([readDataFolder(d).map.problems.find((x) => x.id === p)!.outsideCost, readDataFolder(d).map.problems.find((x) => x.id === p)!.risk], [2, 'low']);
});

test('carry-over the user expects done before a milestone starts is listed apart until the day passes, and the reserve says what it is for (ADR-0073)', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await run('action', 'set', 'A003', 'due', '2027-03-20');
  await run('milestone', 'set', '2027Q1', 'reserveNote', '5 new interrupts, 2 left over');
  const kb = () => readDataFolder(d).map;
  let l = ledgerOf(kb(), '2027Q2', undefined, '2027-03-01');
  assert.ok(l.ending.actions.includes('A003') && !l.carryOver.actions.includes('A003'));
  l = ledgerOf(kb(), '2027Q2', undefined, '2027-03-25');
  assert.ok(!l.ending.actions.includes('A003') && l.carryOver.actions.includes('A003'));
  assert.equal(ledgerOf(kb(), '2027Q1').reserveNote, '5 new interrupts, 2 left over');
  assert.match(await run('milestone', 'ls'), /kept back - \(5 new interrupts, 2 left over\)/);
});

test('a problem written as a risk or as others\' time is not counted as not filled in, a cost of 0 warns, and goal ls and shape keep the two hands and what ends before the milestone apart (ADR-0073)', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  await run('problem', 'set', 'P02', 'cost', '8-20');
  await run('link', '--from', 'G01', '--to', 'P01', '--reason', 'Ownership blocks the release too');
  let g = (await ledger(d, '2027Q1')).goals.find((x) => x.id === 'G01')!;
  assert.deepEqual(g.noCost, ['P01']);
  await run('problem', 'set', 'P01', 'risk', 'high');
  g = (await ledger(d, '2027Q1')).goals.find((x) => x.id === 'G01')!;
  assert.deepEqual(g.noCost, []);
  await run('problem', 'set', 'P01', 'cost', '0');
  assert.ok(check(readDataFolder(d)).some((f) => f.code === 'zero_cost' && f.id === 'P01'));
  await run('action', 'set', 'A004', 'hand', 'team');
  const goals = (await json('goal', 'ls', '--milestone', '2027Q1')) as { id: string; sp: number; teamSp: number }[];
  const g01 = goals.find((x) => x.id === 'G01')!;
  assert.deepEqual([g01.sp, g01.teamSp], [1, 2]);
  assert.match(await run('goal', 'ls', '--milestone', '2027Q1'), /G01 .* 1\+2\/6 /);
  assert.ok('ending' in (await json('shape', '--milestone', '2027Q1')));
});
