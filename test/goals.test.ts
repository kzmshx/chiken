// Inputs for setting goals (ADR-0036): goals and unbundled problems per strategy insight, the order of unbundled problems, CLI flags, the instructions for AI.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { strategyAims, unboundProblems, type AimInput } from '../src/domain/goal-inputs';
import { weighProblems, type WeighInput } from '../src/domain/priority-inputs';
import { fixture, inproc } from './helpers';

const map = (x: Partial<WeighInput>): WeighInput => ({ goals: [], goalLinks: [], problems: [], problemLinks: [], approaches: [], actions: [], sources: [], insights: [], insightLinks: [], ...x }) as WeighInput;

test('for each strategy insight, list the linked goals and the problems not bundled into a goal; insights of non-strategy sources are left out', () => {
  const m = map({
    goals: [{ id: 'G01' }] as WeighInput['goals'],
    goalLinks: [{ goal: 'G01', problem: 'P01', main: true }] as WeighInput['goalLinks'],
    problems: [{ id: 'P01', status: 'open' }, { id: 'P02', status: 'open' }, { id: 'P03', status: 'resolved' }, { id: 'P04', status: 'open' }] as WeighInput['problems'],
    problemLinks: [{ up: 'P02', down: 'P04', kind: 'pre' }] as WeighInput['problemLinks'],
    sources: [{ id: 'plan', role: 'strategy' }, { id: 'talk' }] as WeighInput['sources'],
    insights: [{ id: 'plan#1', source: 'plan' }, { id: 'plan#2', source: 'plan' }, { id: 'talk#1', source: 'talk' }] as WeighInput['insights'],
    insightLinks: [
      { insight: 'plan#1', to: 'G01', toEntity: 'Goal', reason: 'The state we want to be in' },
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
  // Open problems not bundled into a goal, those with more strategy insights and more later problems first
  assert.deepEqual(unboundProblems(m as AimInput, weighProblems(m)), ['P02', 'P04']);
});

test('CLI: insight ls --strategy, problem ls --unbound, the reasons count of goal ls, agents goal', async (t) => {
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

test('goal add --grounds links the new goal to an insight in the same write, and creates no goal for a missing insight (ADR-0037)', async (t) => {
  const { cli, json } = inproc(fixture(t));
  const before = (await json('goal', 'ls') as unknown[]).length;
  const r = await cli('goal', 'add', '--name', 'Ship on the day we choose', '--kind', 'improve', '--origin', 'self', '--grounds', 'conf/talk1#1');
  assert.ok(r.ok, r.out);
  const id = /created: (G\d+)/.exec(r.out)![1];
  assert.ok(((await json('show', 'conf/talk1#1')).to as { id: string }[]).some((x) => x.id === id));
  assert.equal((await cli('goal', 'add', '--name', 'Cannot be linked', '--kind', 'improve', '--origin', 'self', '--grounds', 'conf/talk1#99')).ok, false);
  assert.equal((await json('goal', 'ls') as unknown[]).length, before + 1);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('--grounds takes a reason with each insight, so the links add no warning of links without a reason, and the old form still works', async (t) => {
  const { cli, json } = inproc(fixture(t));
  const to = async (ref: string, id: string) => ((await json('show', ref)).to as { id: string; reason?: string; by?: string }[]).find((x) => x.id === id);
  const a = await json('action', 'add', '--name', 'Move the order screen to the API', '--problem', 'P01', '--kind', 'try', '--origin', 'ai', '--why', 'One screen is small',
    '--grounds', 'conf/talk1#1=The talk moved one screen at a time, and it held,conf/r1#1');
  assert.deepEqual(await to('conf/talk1#1', a.id), { id: a.id, reason: 'The talk moved one screen at a time, and it held', by: 'ai' });
  assert.deepEqual(await to('conf/r1#1', a.id), { id: a.id });
  const env = JSON.parse((await cli('--json', 'goal', 'add', '--name', 'Screens move one at a time', '--kind', 'improve', '--origin', 'self', '--grounds', 'conf/talk1#1=The talk shows the state')).out);
  assert.ok(!(env.check?.findings ?? []).some((x: { code: string }) => x.code === 'link_without_reason'));
  assert.deepEqual(await to('conf/talk1#1', env.data.id), { id: env.data.id, reason: 'The talk shows the state' });
  assert.equal((await cli('goal', 'add', '--name', 'Bad', '--kind', 'improve', '--origin', 'self', '--grounds', 'not an insight')).ok, false);
});

test('build: a goal that bundles no problem yet is in both the personal and the shared export', async (t) => {
  const d = fixture(t);
  const { root, cli } = inproc(d);
  const made = await cli('goal', 'add', '--name', 'Just set', '--kind', 'improve', '--origin', 'self', '--grounds', 'conf/talk1#1');
  const id = /created: (G\d+)/.exec(made.out)![1];
  assert.ok((await cli('build')).ok);
  const payloadOf = (name: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(root, 'exports', `${name}.html`), 'utf8'))![1]);
  const goals = (name: string) => (payloadOf(name).map.goals as { id: string }[]).map((g) => g.id);
  assert.ok(goals('all-self').includes(id));
  assert.ok(goals('conf-team').includes(id));
});

test('build: a goal whose problems are all left out of a shared export is left out too, and stays in the personal export', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const made = await cli('goal', 'add', '--name', 'Only for me', '--kind', 'improve', '--origin', 'self', '--grounds', 'conf/talk1#1');
  const id = /created: (G\d+)/.exec(made.out)![1];
  // P03 is private, and conf-team excludes private
  assert.ok((await cli('link', '--from', id, '--to', 'P03', '--reason', 'It is the only problem in the way', '--main')).ok);
  assert.ok((await cli('build')).ok);
  const payloadOf = (name: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(root, 'exports', `${name}.html`), 'utf8'))![1]);
  const goals = (name: string) => (payloadOf(name).map.goals as { id: string }[]).map((g) => g.id);
  assert.ok(goals('all-self').includes(id));
  assert.ok(!goals('conf-team').includes(id));
});

test('problem add --goal bundles the new problem into a goal in the same write, and creates nothing without a reason or for a missing goal (ADR-0037)', async (t) => {
  const { cli, json } = inproc(fixture(t));
  const area = (await json('area', 'ls') as { areas: { id: string }[] }).areas[0].id;
  const before = (await json('problem', 'ls') as unknown[]).length;
  const add = (...xs: string[]) => cli('problem', 'add', '--name', 'Reasons for decisions are not kept', '--area', area, '--now', 'Discussions get lost in chat', '--origin', 'self', ...xs);
  assert.equal((await add('--goal', 'G01')).ok, false);
  assert.equal((await add('--goal', 'G99', '--reason', 'a reason')).ok, false);
  const r = await add('--goal', 'G01', '--reason', 'Without the reasons we cannot choose a release day');
  assert.ok(r.ok, r.out);
  const id = /created: (P\d+)/.exec(r.out)![1];
  assert.deepEqual((await json('show', 'G01')).problems.find((x: { id: string }) => x.id === id)?.reason, 'Without the reasons we cannot choose a release day');
  assert.equal((await json('problem', 'ls') as unknown[]).length, before + 1);
  assert.match((await cli('check')).out, /^0 errors/m);
});
