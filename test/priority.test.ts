// Priority inputs for problems (ADR-0035): earlier and later problems followed through indirect ones but not through similar structure, only insights of strategy sources counted, SP and unestimated count of actions not done yet.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { weighProblems, type WeighInput } from '../src/domain/priority-inputs';
import { fixture, inproc } from './helpers';

const map = (x: Partial<WeighInput>): WeighInput => ({ goals: [], goalLinks: [], problems: [], problemLinks: [], approaches: [], actions: [], sources: [], insights: [], insightLinks: [], ...x }) as WeighInput;
const P = (id: string) => ({ id }) as WeighInput['problems'][number];

test('earlier and later problems are followed through indirect ones, not through similar structure, and stop at cycles', () => {
  const m = map({
    problems: ['P01', 'P02', 'P03', 'P04', 'P05'].map(P),
    problemLinks: [
      { up: 'P01', down: 'P02', kind: 'pre' },
      { up: 'P02', down: 'P03', kind: 'ease' },
      { up: 'P01', down: 'P04', kind: 'same' },
      { up: 'P03', down: 'P05', kind: 'pre' },
      { up: 'P05', down: 'P02', kind: 'pre' }, // a cycle (the check rejects it, but the walk still ends)
    ] as WeighInput['problemLinks'],
  });
  const w = weighProblems(m);
  assert.deepEqual(w.get('P01')!.downstream, ['P02', 'P03', 'P05']);
  assert.deepEqual(w.get('P01')!.upstream, []);
  assert.deepEqual(w.get('P04')!.upstream, []);
  assert.deepEqual(w.get('P03')!.upstream, ['P01', 'P02', 'P05']);
});

test('only insights of strategy sources are counted, and SP add up only for actions not done yet', () => {
  const m = map({
    goals: [{ id: 'G01' }] as WeighInput['goals'],
    goalLinks: [{ goal: 'G01', problem: 'P01', main: true }] as WeighInput['goalLinks'],
    problems: ['P01', 'P02'].map(P),
    approaches: [{ id: 'AP01', problem: 'P01' }] as WeighInput['approaches'],
    actions: [
      { id: 'A001', problem: 'P01', status: 'idea', sp: 2 },
      { id: 'A002', approach: 'AP01', status: 'doing', sp: 3 },
      { id: 'A003', approach: 'AP01', status: 'idea' },
      { id: 'A004', problem: 'P01', status: 'done', sp: 5 },
      { id: 'A005', problem: 'P01', status: 'dropped' },
    ] as WeighInput['actions'],
    sources: [{ id: 'plan', role: 'strategy' }, { id: 'talk' }] as WeighInput['sources'],
    insights: [{ id: 'plan#1', source: 'plan' }, { id: 'talk#1', source: 'talk' }] as WeighInput['insights'],
    insightLinks: [
      { insight: 'plan#1', to: 'P01', toEntity: 'Problem', reason: 'Helps the target state of the policy' },
      { insight: 'talk#1', to: 'P01', toEntity: 'Problem' },
      { insight: 'plan#1', to: 'G01', toEntity: 'Goal' },
    ],
  });
  const p1 = weighProblems(m).get('P01')!;
  assert.deepEqual(p1.strategy.map((l) => l.insight), ['plan#1']);
  assert.deepEqual(p1.goals, ['G01']);
  assert.equal(p1.sp, 5);
  assert.equal(p1.unsized, 1);
  assert.deepEqual(weighProblems(m).get('P02'), { id: 'P02', downstream: [], upstream: [], strategy: [], goals: [], sp: 0, unsized: 0 });
});

test('problem ls: marking a strategy source shows in the counts and can be sorted; in a shared export excluded strategy insights do not remain in the map', async (t) => {
  const d = fixture(t);
  const { root, cli, json, run } = inproc(d);
  assert.equal((await cli('source', 'set', 'article1', 'role', 'plan')).ok, false);
  assert.ok((await cli('source', 'set', 'article1', 'role', 'strategy')).ok);
  type Row = { id: string; strategy: string[]; downstream: string[]; upstream: string[]; sp: number; unsized: number };
  const rows = await json('problem', 'ls', '--sort', 'strategy') as Row[];
  assert.equal(rows[0].id, 'P02');
  assert.deepEqual(rows[0].strategy, ['article1#1']);
  assert.deepEqual(rows.find((r) => r.id === 'P01')!.downstream, ['P02']);
  assert.equal((await cli('problem', 'ls', '--sort', 'name')).ok, false);
  assert.match((await cli('check')).out, /^0 errors/m);
  // A shared export counts from the map after narrowing. When a strategy source is excluded, the links of its insights go away and are not counted
  const payloadOf = (name: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(root, 'exports', `${name}.html`), 'utf8'))![1]).map;
  const strategyOf = (m: WeighInput) => [...weighProblems(m).values()].flatMap((w) => w.strategy.map((l) => l.insight));
  await run('source', 'set', 'conf/talk1', 'role', 'strategy');
  assert.ok((await cli('build')).ok);
  assert.equal(payloadOf('all-self').sources.find((s: { id: string }) => s.id === 'conf/talk1').role, 'strategy');
  assert.ok(strategyOf(payloadOf('conf-team')).some((i) => i.startsWith('conf/talk1#')));
  await run('source', 'set', 'conf/talk1', 'groups', 'private');
  assert.ok((await cli('build')).ok);
  assert.ok(strategyOf(payloadOf('all-self')).some((i) => i.startsWith('conf/talk1#')));
  assert.deepEqual(strategyOf(payloadOf('conf-team')).filter((i) => i.startsWith('conf/talk1#')), []);
});
