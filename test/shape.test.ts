// chiken shape (ADR-0070): the answers asked when planning a milestone, and the check of prerequisites outside the milestone.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, inproc, checkCodes } from './helpers';
import { check } from '../src/store/markdown-folder/file-check';
import { readDataFolder } from '../src/store/markdown-folder/read';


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
  assert.deepEqual(held.A003.at(-1), { kind: 'question', id: 'Q02', via: 'option' });
  // A001 is in no milestone
  assert.equal(held.A001, undefined);
  assert.deepEqual(s.unsized, []);
  assert.equal((await exec('shape', '--milestone', '2030Q1')).status, 2);
});

test('shape lists the budgets left over the SP of a goal (budgetOverSp)', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  await run('action', 'set', 'A004', 'milestone', '');
  const s = await json('shape', '--milestone', '2027Q1');
  // G01 is budgeted 6 in 2027Q1, and only A003 (1 SP) is left in it
  assert.deepEqual(s.budgetOverSp, [{ goal: 'G01', milestone: '2027Q1', budget: 6, sp: 1 }]);
  assert.match(await run('shape', '--milestone', '2027Q1'), /## budget over your SP \(1\)\nG01 {2}2027Q1 {2}budget 6 \/ your SP 1 {2}/);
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
  assert.ok(!checkCodes(d).some((c) => c.startsWith('pre_outside_milestone')));
  await run('link', '--from', 'A001', '--to', 'A003', '--kind', 'pre', '--reason', 'The API first');
  const msg = () => check(readDataFolder(d)).find((f) => f.code === 'pre_outside_milestone' && f.id === 'A003')?.msg ?? '';
  // A prerequisite in no milestone may be someone else's to do: the warning says so (the user's hands are what a milestone counts)
  assert.match(msg(), /someone else does stays in no milestone/);
  await run('action', 'set', 'A001', 'milestone', '2027Q2');
  assert.ok(checkCodes(d).includes('pre_outside_milestone A003'));
  assert.doesNotMatch(msg(), /someone else/);
  await run('action', 'set', 'A001', 'milestone', '2027Q1');
  assert.ok(!checkCodes(d).some((c) => c.startsWith('pre_outside_milestone')));
});
