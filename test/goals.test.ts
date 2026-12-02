// Goal を立てる材料（ADR-0036）: 構想の知見ごとの Goal と束ねていない課題、束ねていない課題の並び、CLI の旗、AI の手順。

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strategyAims, unboundProblems, type AimInput } from '../schema/goals';
import { weighProblems, type WeighInput } from '../schema/priority';
import { fixture, inproc } from './helpers';

const map = (x: Partial<WeighInput>): WeighInput => ({ goals: [], goalLinks: [], problems: [], problemLinks: [], approaches: [], actions: [], sources: [], insights: [], insightLinks: [], ...x }) as WeighInput;

test('構想の知見ごとに、結ばれた Goal と、Goal に束ねていない課題を出す。構想でないインプットの知見は出さない', () => {
  const m = map({
    goals: [{ id: 'G01' }] as WeighInput['goals'],
    goalLinks: [{ goal: 'G01', problem: 'P01', main: true }] as WeighInput['goalLinks'],
    problems: [{ id: 'P01', status: 'open' }, { id: 'P02', status: 'open' }, { id: 'P03', status: 'resolved' }, { id: 'P04', status: 'open' }] as WeighInput['problems'],
    problemLinks: [{ up: 'P02', down: 'P04', kind: 'pre' }] as WeighInput['problemLinks'],
    sources: [{ id: 'plan', role: 'strategy' }, { id: 'talk' }] as WeighInput['sources'],
    insights: [{ id: 'plan#1', source: 'plan' }, { id: 'plan#2', source: 'plan' }, { id: 'talk#1', source: 'talk' }] as WeighInput['insights'],
    insightLinks: [
      { insight: 'plan#1', to: 'G01', toEntity: 'Goal', reason: 'なりたい姿そのもの' },
      { insight: 'plan#1', to: 'P01', toEntity: 'Problem' },
      { insight: 'plan#2', to: 'P02', toEntity: 'Problem' },
      { insight: 'talk#1', to: 'P04', toEntity: 'Problem' },
    ],
  });
  const aims = strategyAims(m as AimInput);
  assert.deepEqual(aims.map((a) => a.insight), ['plan#1', 'plan#2']);
  assert.deepEqual(aims[0].goals.map((l) => l.to), ['G01']);
  assert.deepEqual(aims[0].unbound, []);
  assert.deepEqual(aims[1].goals, []);
  assert.deepEqual(aims[1].unbound, ['P02']);
  // 束ねていない、向き合っている課題。構想の知見の多いもの、後ろに続く課題の多いものから
  assert.deepEqual(unboundProblems(m as AimInput, weighProblems(m)), ['P02', 'P04']);
});

test('CLI: insight ls --strategy・problem ls --unbound・goal ls の目指す理由の数、agents goal', async (t) => {
  const { cli, json, run } = inproc(fixture(t));
  assert.deepEqual(await json('insight', 'ls', '--strategy'), []);
  await run('source', 'set', 'article1', 'role', 'strategy');
  const ins = await json('insight', 'ls', '--strategy') as { id: string }[];
  assert.deepEqual(ins.map((i) => i.id), ['article1#1']);
  const bound = new Set((await json('goal', 'ls') as { problems: string[] }[]).flatMap((g) => g.problems));
  const unbound = await json('problem', 'ls', '--unbound') as { id: string }[];
  assert.ok(unbound.length > 0);
  assert.ok(unbound.every((p) => !bound.has(p.id)));
  const g1 = (await json('goal', 'ls') as { id: string; origin: string; insights: string[] }[]).find((g) => g.id === 'G01')!;
  assert.ok(g1.insights.includes('article1#1'));
  assert.ok(g1.origin);
  assert.match((await cli('agents', 'goal')).out, /goal add/);
});
