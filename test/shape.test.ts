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
