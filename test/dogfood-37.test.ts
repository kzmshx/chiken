// What tending one goal with 0.37.0 asked for (ADR-0088): gaps that say a goal has no end conditions and which actions without insights have a why,
// a split that takes questions directly under the goal and the cost of the new problem, and a ledger that lists only the questions its actions wait on.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { buildTree, ledgerOf } from '../src/domain/levels';
import { fixture, inproc } from './helpers';

type Gaps = { gaps: { noEnds: boolean; noGrounds: string[]; noGroundsWithWhy: string[] } };

test('gaps says a goal has no end conditions, and marks the actions with no insight that have a why', async (t) => {
  const d = fixture(t);
  const { json, cli } = inproc(d);
  assert.equal(((await json('show', 'G02', '--gaps')) as Gaps).gaps.noEnds, true);
  assert.match((await cli('show', 'G02', '--gaps')).out, /^## no end conditions$/m);
  assert.doesNotMatch((await cli('show', 'G02', '--gaps')).out, /end conditions nothing moves/);
  assert.equal(((await json('show', 'G01', '--gaps')) as Gaps).gaps.noEnds, false);
  const id = (await json('action', 'add', '--name', 'Count the changes that waited for a person', '--problem', 'P02', '--kind', 'study', '--origin', 'ai', '--why', 'The count tells how often a person is needed')).id as string;
  const gaps = ((await json('show', 'G01', '--gaps')) as Gaps).gaps;
  assert.ok(gaps.noGrounds.includes(id));
  assert.deepEqual(gaps.noGroundsWithWhy, [id]);
  assert.match((await cli('show', 'G01', '--gaps')).out, new RegExp(`^${id} .*\\(has why it may work\\)$`, 'm'));
});

test('problem split moves a question directly under a goal of the problem, and writes the cost and risk of the new problem', async (t) => {
  const d = fixture(t);
  const { json, exec } = inproc(d);
  const r = (await json('problem', 'split', 'P02', '--name', 'The longest lock wait is not known', '--now', 'No one has measured the waits', '--origin', 'ai', '--questions', 'Q01', '--cost', '4-8', '--risk', 'medium')) as { id: string };
  const m = readDataFolder(d).map;
  const q = m.questions.find((x) => x.id === 'Q01')!;
  assert.equal(q.problem, r.id);
  assert.equal(q.goal, undefined);
  const p = m.problems.find((x) => x.id === r.id)!;
  assert.deepEqual(p.cost, [4, 8]);
  assert.equal(p.risk, 'medium');
  // A question under another goal is refused, with the way to move it on its own
  const other = await exec('problem', 'split', 'P01', '--name', 'x', '--now', 'y', '--origin', 'ai', '--questions', 'Q02');
  assert.notEqual(other.status, 0);
  assert.match(`${other.out}${other.err}`, /chiken question set Q02 problem <problem>/);
});

test('the ledger lists only the open questions the actions in the milestone wait on, are options of or are an input to', async (t) => {
  const d = fixture(t);
  const { json } = inproc(d);
  const idle = (await json('question', 'add', '--name', 'Should the waits differ by table?', '--goal', 'G01', '--origin', 'ai')).id as string;
  const m = readDataFolder(d).map;
  const row = ledgerOf(m, '2027Q1', buildTree(m)).goals.find((g) => g.id === 'G01')!;
  // A003, in 2027Q1, is an input to Q01
  assert.ok(row.waitsOn.includes('Q01'));
  assert.ok(!row.waitsOn.includes(idle));
});
