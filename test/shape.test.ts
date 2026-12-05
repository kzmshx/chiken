// chiken shape (ADR-0070): the answers asked when planning a milestone, and the check of prerequisites outside the milestone.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { check } from '../src/store/markdown-folder/file-check';
import { fixture, inproc } from './helpers';

const codes = (d: string) => check(readDataFolder(d)).map((f) => `${f.code} ${f.id ?? ''}`.trim());

// The example data folder with a chain A001 → A004 → A003, a pre link A001 → A003 that the chain already makes, and a budget G01 goes over
async function planned(d: string) {
  const { run } = inproc(d);
  await run('link', '--from', 'A004', '--to', 'A003', '--kind', 'pre', '--reason', 'Retries first');
  await run('link', '--from', 'A001', '--to', 'A004', '--kind', 'pre', '--reason', 'The API first');
  await run('link', '--from', 'A001', '--to', 'A003', '--kind', 'pre', '--reason', 'The API first, again');
  await run('goal', 'set', 'G01', 'budget', '2027Q1:2');
  await run('action', 'set', 'A004', 'sp', '3');
}

test('shape lists goals over budget, ideas held back with their reasons, actions without SP, problems with no goal and actions of 3 SP', async (t) => {
  const d = fixture(t);
  await planned(d);
  const s = await inproc(d).json('shape');
  assert.deepEqual(s.overBudget, [{ goal: 'G01', milestone: '2027Q1', budget: 2, sp: 4 }]);
  const held = Object.fromEntries(s.held.map((h: { id: string; reasons: unknown[] }) => [h.id, h.reasons]));
  assert.deepEqual(held.A003, [{ kind: 'pre', id: 'A004', status: 'doing' }, { kind: 'pre', id: 'A001', status: 'idea' }]);
  assert.deepEqual(held.A001, [{ kind: 'noSp' }]);
  // A002 is an option Q02 did not choose: left out
  assert.equal(held.A002, undefined);
  assert.deepEqual(s.unsized, ['A001']);
  assert.deepEqual(s.noGoal, ['P01', 'P03']);
  assert.deepEqual(s.big, ['A004']);
});

test('shape follows prerequisites not done through, gives the depth of the longest chain and the ones without SP, and finds pre links another chain already makes', async (t) => {
  const d = fixture(t);
  await planned(d);
  const s = await inproc(d).json('shape');
  assert.deepEqual(s.chains[0], { id: 'A003', depth: 2, prereqs: ['A004', 'A001'], unsized: 1 });
  assert.deepEqual(s.chains[1], { id: 'A004', depth: 1, prereqs: ['A001'], unsized: 1 });
  assert.deepEqual(s.redundant, [{ from: 'A001', to: 'A003', via: 'A004' }]);
});

test('an open question holds back the actions of its options, and --milestone narrows to what is put in the milestone', async (t) => {
  const d = fixture(t);
  await planned(d);
  const { run, json, exec } = inproc(d);
  await run('question', 'set', 'Q02', 'status', 'open');
  const s = await json('shape', '--milestone', '2027Q1');
  assert.equal(s.milestone, '2027Q1');
  const held = Object.fromEntries(s.held.map((h: { id: string; reasons: unknown[] }) => [h.id, h.reasons]));
  assert.deepEqual(held.A003.at(-1), { kind: 'question', id: 'Q02' });
  // A001 is in no milestone
  assert.equal(held.A001, undefined);
  assert.deepEqual(s.unsized, []);
  assert.equal((await exec('shape', '--milestone', '2030Q1')).status, 2);
});

test('shape keeps team members\' actions out of the user\'s sections, lists the team actions that wait for the user\'s, and the budgets left over the user\'s SP', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  await run('action', 'set', 'A004', 'hand', 'team');
  await run('action', 'set', 'A004', 'sp', '3');
  await run('link', '--from', 'A003', '--to', 'A004', '--kind', 'pre', '--reason', 'The wait decides how retries run');
  const s = await json('shape', '--milestone', '2027Q1');
  assert.deepEqual(s.team, ['A004']);
  // A 3 SP team action is not the user's to split, and its prerequisite chain is not the user's
  assert.deepEqual(s.big, []);
  assert.ok(!s.chains.some((c: { id: string }) => c.id === 'A004'));
  assert.ok(!s.held.some((h: { id: string }) => h.id === 'A004'));
  assert.deepEqual(s.handoffs, [{ id: 'A004', self: ['A003'] }]);
  // G01 is budgeted 6 in 2027Q1; the user does A003 (1 SP) and the team A004 (3 SP)
  assert.deepEqual(s.budgetOverSp, [{ goal: 'G01', milestone: '2027Q1', budget: 6, sp: 1, teamSp: 3 }]);
  const out = await run('shape', '--milestone', '2027Q1');
  assert.match(out, /## team members' actions \(not in your sections above\) \(1\)\nA004 {2}SP 3/);
  assert.match(out, /## handoffs: team actions waiting for yours \(1\)\nA004 {2}after your A003/);
  assert.match(out, /## budget over your SP \(1\)\nG01 {2}2027Q1 {2}budget 6 \/ your SP 1 {2}\(team SP 3\)/);
  // Once the user's prerequisite is done, nothing waits
  await run('action', 'set', 'A003', 'status', 'done');
  assert.deepEqual((await json('shape', '--milestone', '2027Q1')).handoffs, []);
});

test('shape lists open questions with no input under goals that have SP in the milestone', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  const q = (await json('question', 'add', '--name', 'Which tables are busiest at release?', '--goal', 'G01', '--origin', 'ai')).id;
  // An open question under a problem of the goal counts too; one under a goal with no SP in the milestone does not
  const q2 = (await json('question', 'add', '--name', 'Can the lock wait be measured?', '--problem', 'P02', '--origin', 'ai')).id;
  const q3 = (await json('question', 'add', '--name', 'Which tool to renew?', '--goal', 'G02', '--origin', 'ai')).id;
  await run('action', 'set', 'A005', 'milestone', '2027Q2');
  let s = await json('shape', '--milestone', '2027Q1');
  assert.deepEqual(s.openQuestions, [{ id: q, goal: 'G01', milestones: ['2027Q1'] }, { id: q2, goal: 'G01', milestones: ['2027Q1'] }]);
  assert.ok(!s.openQuestions.some((x: { id: string }) => x.id === q3));
  assert.match(await run('shape', '--milestone', '2027Q1'), new RegExp(`## open questions with no input under planned goals \\(2\\)\\n${q} {2}G01 {2}SP in 2027Q1`));
  // Something needed first is input: the question is then on its way
  await run('link', '--from', 'A003', '--to', q, '--reason', 'The study shows the busy tables');
  s = await json('shape', '--milestone', '2027Q1');
  assert.deepEqual(s.openQuestions.map((x: { id: string }) => x.id), [q2]);
  // Without a milestone, every milestone with SP is named
  assert.deepEqual((await json('shape')).openQuestions.find((x: { id: string }) => x.id === q3), { id: q3, goal: 'G02', milestones: ['2027Q2'] });
});

test('the check warns of an action in a milestone whose prerequisite not done is in no milestone or a later one', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  assert.ok(!codes(d).some((c) => c.startsWith('pre_outside_milestone')));
  await run('link', '--from', 'A001', '--to', 'A003', '--kind', 'pre', '--reason', 'The API first');
  assert.ok(codes(d).includes('pre_outside_milestone A003'));
  await run('action', 'set', 'A001', 'milestone', '2027Q2');
  assert.ok(codes(d).includes('pre_outside_milestone A003'));
  await run('action', 'set', 'A001', 'milestone', '2027Q1');
  assert.ok(!codes(d).some((c) => c.startsWith('pre_outside_milestone')));
});
