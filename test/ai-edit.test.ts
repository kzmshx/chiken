// Writing and reading with the CLI alone, for an AI that edits the data folder (0.32.0): the points and body of a source, reasons per target when adding an insight,
// splitting the first step off an action, promoting an action named by its owner, and the gaps around one goal.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fixture, inproc } from './helpers';

const fileOf = async (d: string, id: string) => path.join(d, ((await inproc(d).json('show', id)) as { file: string }).file);

test('source points and source body rewrite the points and the body of a source from a file, keeping its insights', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.writeFileSync(path.join(tmp, 'p.txt'), '- one\n\ntwo\n');
  fs.writeFileSync(path.join(tmp, 'b.md'), '# Notes\n\nNew text\n');
  assert.match(await run('source', 'points', 'conf/talk1', '--file', path.join(tmp, 'p.txt')), /2 points/);
  await run('source', 'body', 'conf/talk1', '--file', path.join(tmp, 'b.md'));
  const text = fs.readFileSync(await fileOf(d, 'conf/talk1'), 'utf8');
  assert.match(text, /points: \[one, two\]|points:\n {2}- one\n {2}- two/);
  assert.match(text, /---\n# Notes\n\nNew text\n$/);
  assert.match(text, /insights:/);
});

test('insight add --to takes a reason per target, marked as by AI on an insight by AI or with --by ai; a reason may hold commas', async (t) => {
  const d = fixture(t);
  const { run, json, exec } = inproc(d);
  const r = await run('insight', 'add', 'conf/talk1', '--text', 'A new finding', '--kind', 'fact', '--author', 'ai', '--to', 'P01=It is the risk, in short,G01=It shows the release can be small');
  const id = r.match(/added: (\S+)/)![1];
  const to = ((await json('insight', 'ls', '--source', 'conf/talk1')) as { id: string; to: { id: string; reason?: string; by?: string }[] }[]).find((x) => x.id === id)!.to;
  assert.deepEqual(to, [{ id: 'P01', reason: 'It is the risk, in short', by: 'ai' }, { id: 'G01', reason: 'It shows the release can be small', by: 'ai' }]);
  // On an insight by a speaker, the reasons are AI's only with --by ai, and --by is not stored on the insight
  const x = (await run('insight', 'add', 'conf/talk1', '--text', 'Another finding', '--kind', 'fact', '--author', 'external', '--to', 'P01=It names the risk', '--by', 'ai')).match(/added: (\S+)/)![1];
  const y = (await run('insight', 'add', 'conf/talk1', '--text', 'A third finding', '--kind', 'fact', '--author', 'external', '--to', 'P01=The user said so')).match(/added: (\S+)/)![1];
  const ls = (await json('insight', 'ls', '--source', 'conf/talk1')) as { id: string; by?: string; to: { id: string; reason?: string; by?: string }[] }[];
  assert.deepEqual(ls.find((i) => i.id === x)!.to, [{ id: 'P01', reason: 'It names the risk', by: 'ai' }]);
  assert.equal(ls.find((i) => i.id === x)!.by, undefined);
  assert.deepEqual(ls.find((i) => i.id === y)!.to, [{ id: 'P01', reason: 'The user said so' }]);
  assert.equal((await exec('insight', 'add', 'conf/talk1', '--text', 'x', '--kind', 'fact', '--author', 'external', '--by', 'me')).status, 1);
});

test('action split adds the first step as AI\'s, under the same parent and milestone, needed first by the action, which keeps its name', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  const was = (await json('show', 'A004')) as { name: string; approach?: string; problem?: string; milestone?: string };
  assert.match(await run('action', 'split', 'A004', '--name', 'The first step', '--sp', '1'), /created: (A\d+).*A004 needs it first/);
  const now = (await json('show', 'A004')) as { name: string; before: { from: string; to: string }[] };
  assert.equal(now.name, was.name);
  const first = now.before.at(-1)!.from;
  const x = (await json('show', first)) as { origin: string; approach?: string; problem?: string; milestone?: string; sp?: number };
  assert.deepEqual([x.origin, x.approach ?? x.problem, x.milestone, x.sp], ['ai', was.approach ?? was.problem, was.milestone, 1]);
});

test('promoting an action named by its owner makes the approach AI\'s, so it can be renamed without force while the PBI keeps the owner\'s name', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  const own = ((await json('action', 'ls')) as { id: string; origin: string; problem?: string; approach?: string }[]).find((a) => a.origin === 'self' && a.problem && !a.approach);
  if (!own) return t.skip('no owner-named action directly under a problem in the fixture');
  const r = (await json('action', 'promote', own.id)) as { approach: string };
  assert.equal(((await json('show', r.approach)) as { origin: string }).origin, 'ai');
  await run('approach', 'rename', r.approach, 'A new name for the approach');
});

test('show <goal> --gaps lists what is missing around one goal', async (t) => {
  const d = fixture(t);
  const { json } = inproc(d);
  const g = (await json('show', 'G01', '--gaps')) as { gaps: Record<string, string[]> };
  assert.deepEqual(Object.keys(g.gaps), ['noAction', 'noGrounds', 'noGroundsWithWhy', 'noSp', 'noMilestone', 'deadEnds', 'openQuestions', 'endsUnmoved', 'noEndMoved', 'noEnds']);
  assert.ok(g.gaps.openQuestions.includes('Q01'));
});

test('show <goal> --gaps counts the actions of a problem bound with also wherever they sit (ADR-0083)', async (t) => {
  const { run, json } = inproc(fixture(t));
  // P01 sits under G02 as its main goal and is bound to G01 with also; its action A001 is still to do
  await run('link', '--from', 'G02', '--to', 'P01', '--reason', 'The license covers the API tools');
  await run('link', '--from', 'G01', '--to', 'P01', '--reason', 'Owning tables needs the API split');
  const g = (await json('show', 'G01', '--gaps')) as { gaps: Record<string, string[]> };
  assert.ok(!g.gaps.noAction.includes('P01'));
});
