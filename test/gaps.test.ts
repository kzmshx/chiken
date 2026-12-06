// What is missing around one goal (show --gaps, src/domain/gaps.ts): the same things the check warns about, said for one goal.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkCodes, fixture, inproc } from './helpers';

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

test('the check warns about end conditions nothing moves, and gaps lists the actions that move none, as the check does', async (t) => {
  const d = fixture(t);
  const { json, run } = inproc(d);
  // In the fixture, AP01 moves G01#1 and nothing moves G01#2
  assert.ok(checkCodes(d).includes('end_unmoved G01'));
  const a = (await json('action', 'add', '--name', 'Count the changes that waited for a person', '--problem', 'P02', '--kind', 'study', '--origin', 'ai')).id as string;
  const gaps = ((await json('show', 'G01', '--gaps')) as { gaps: { noEndMoved: string[]; endsUnmoved: string[] } }).gaps;
  assert.deepEqual(gaps.noEndMoved, [a]);
  assert.deepEqual(gaps.endsUnmoved, ['G01#2']);
  await run('link', '--from', a, '--to', 'G01#2');
  assert.ok(!checkCodes(d).includes('end_unmoved G01'));
});
