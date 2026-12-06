// What tending more goals with 0.37.0 still asked for (ADR-0090).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { check } from '../src/store/markdown-folder/file-check';
import { buildTree, ledgerOf } from '../src/domain/levels';
import { lines } from '../src/cli/args';
import { fixture, inproc } from './helpers';

const codes = (d: string) => check(readDataFolder(d)).map((f) => `${f.code} ${f.id ?? ''}`.trim());

test('the check warns about end conditions nothing moves, and gaps lists the actions that move none, as the check does', async (t) => {
  const d = fixture(t);
  const { json, run } = inproc(d);
  // In the fixture, AP01 moves G01#1 and nothing moves G01#2
  assert.ok(codes(d).includes('end_unmoved G01'));
  const a = (await json('action', 'add', '--name', 'Count the changes that waited for a person', '--problem', 'P02', '--kind', 'study', '--origin', 'ai')).id as string;
  const gaps = ((await json('show', 'G01', '--gaps')) as { gaps: { noEndMoved: string[]; endsUnmoved: string[] } }).gaps;
  assert.deepEqual(gaps.noEndMoved, [a]);
  assert.deepEqual(gaps.endsUnmoved, ['G01#2']);
  await run('link', '--from', a, '--to', 'G01#2');
  assert.ok(!codes(d).includes('end_unmoved G01'));
});

test('problem split gives the goal a reason of its own and another area', async (t) => {
  const d = fixture(t);
  const { json } = inproc(d);
  const area = readDataFolder(d).map.areas.find((x) => x.id !== readDataFolder(d).map.problems.find((p) => p.id === 'P02')!.area)!.id;
  const r = (await json('problem', 'split', 'P02', '--name', 'Releases wait for a person to watch', '--now', 'Someone stays up for each release', '--origin', 'ai', '--actions', 'A002', '--goals', 'G01=A person still has to watch each release', '--area', area)) as { id: string };
  const m = readDataFolder(d).map;
  assert.equal(m.goalLinks.find((l) => l.problem === r.id && l.goal === 'G01')!.reason, 'A person still has to watch each release');
  assert.equal(m.problems.find((p) => p.id === r.id)!.area, area);
});

test('cost none keeps a problem out of the list without cost and out of the returns, and the status quo counts as an option', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await run('problem', 'set', 'P02', 'cost', 'none');
  let m = readDataFolder(d).map;
  assert.equal(m.problems.find((p) => p.id === 'P02')!.cost, 'none');
  const row = ledgerOf(m, '2027Q1', buildTree(m)).goals.find((g) => g.id === 'G01')!;
  assert.ok(!row.noCost.includes('P02'));
  assert.equal(row.returns, undefined);
  // Q02 keeps one option (AP01) once A002 is taken off; the status quo makes it a choice
  await run('question', 'set', 'Q02', 'status', 'open');
  await run('action', 'set', 'A002', 'option', '');
  assert.ok(codes(d).includes('one_option Q02'));
  await run('question', 'set', 'Q02', 'statusQuo', 'Keep running DDL by hand');
  m = readDataFolder(d).map;
  assert.equal(m.questions.find((q) => q.id === 'Q02')!.statusQuo, 'Keep running DDL by hand');
  assert.ok(!codes(d).includes('one_option Q02'));
});

test('now keeps a comma inside a number, takes lines, and set turns lines into bullets', async (t) => {
  assert.deepEqual(lines('1,929/2,000 are used,the rest is free'), ['1,929/2,000 are used', 'the rest is free']);
  assert.deepEqual(lines('a, b\nc'), ['a, b', 'c']);
  const d = fixture(t);
  const { run } = inproc(d);
  await run('problem', 'set', 'P02', 'now', 'Every change locks\nSomeone watches each release');
  const f = path.join(d, 'problems', fs.readdirSync(path.join(d, 'problems')).find((x) => x.startsWith('P02 '))!);
  assert.match(fs.readFileSync(f, 'utf8'), /- Every change locks\n- Someone watches each release/);
  assert.ok(!codes(d).some((c) => c.startsWith('missing_section')));
});

test('apply names the action that action split makes, and a closed problem is not told it has no actions', async (t) => {
  const d = fixture(t);
  const { run, exec } = inproc(d);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-apply-')), 'x.ndjson');
  fs.writeFileSync(file, [
    JSON.stringify({ cmd: 'action split', args: ['A004'], flags: { name: 'Measure the lock waits of one release' }, as: '$first' }),
    JSON.stringify({ cmd: 'action set', args: ['$first', 'until', 'The longest wait is written down'] }),
  ].join('\n'));
  const r = await exec('apply', file);
  assert.equal(r.status, 0, `${r.out}${r.err}`);
  assert.ok(readDataFolder(d).map.actions.some((a) => a.name === 'Measure the lock waits of one release' && a.until === 'The longest wait is written down'));
  await run('problem', 'set', 'P03', 'status', 'archived');
  assert.ok(!codes(d).some((c) => c === 'no_action P03' || c === 'isolated_problem P03'));
});
