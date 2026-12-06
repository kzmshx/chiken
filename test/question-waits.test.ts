// An action waiting for a question (ADR-0081): reading it from needs of the action, what holds the action back, the check, and the commands that write, show and remove it.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { buildTree, heldBy, ledgerOf, nowOf, prerequisites } from '../src/domain/levels';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { check } from '../src/store/markdown-folder/file-check';
import { narrow } from '../src/export/scope';
import { fixture, inproc } from './helpers';

const codes = (root: string) => check(readDataFolder(root)).map((f) => `${f.code} ${f.id ?? ''}`.trim());
const fileOf = (d: string, dir: string, id: string) => path.join(d, dir, fs.readdirSync(path.join(d, dir)).find((f) => f.startsWith(`${id} `))!);
const REASON = 'The renewal terms depend on how short the waits can be';

test('a question in needs of an action is read as a question wait, apart from the action links, and holds the action back while it is open', async (t) => {
  const d = fixture(t);
  const { run, cli } = inproc(d);
  await run('link', '--from', 'Q01', '--to', 'A005', '--reason', REASON);
  assert.match(fs.readFileSync(fileOf(d, 'actions', 'A005'), 'utf8'), /^needs:\n {2}- id: Q01\n {4}kind: pre\n {4}reason: The renewal terms depend on how short the waits can be$/m);
  let m = readDataFolder(d).map;
  assert.deepEqual(m.questionWaits, [{ from: 'Q01', to: 'A005', kind: 'pre', reason: REASON }]);
  assert.ok(!m.actionLinks.some((l) => l.from === 'Q01' || l.to === 'A005'));
  assert.match((await cli('check')).out, /^0 errors/m);
  // Open: A005 waits on the now scene, with the question as its reason
  let tree = buildTree(m);
  const a5 = () => m.actions.find((a) => a.id === 'A005')!;
  assert.deepEqual(heldBy(m, tree)(a5()), [{ kind: 'question', id: 'Q01', via: 'needs' }]);
  let now = nowOf(m, '2027-01-10', tree);
  assert.ok(now.blocked.some((a) => a.id === 'A005'));
  assert.ok(!now.ready.some((a) => a.id === 'A005'));
  // Settled or dropped, the question no longer holds it
  for (const status of ['settled', 'dropped']) {
    await run('question', 'set', 'Q01', 'status', status);
    m = readDataFolder(d).map;
    tree = buildTree(m);
    assert.deepEqual(heldBy(m, tree)(a5()), [], status);
    now = nowOf(m, '2027-01-10', tree);
    assert.ok(now.ready.some((a) => a.id === 'A005'), status);
  }
});

test('a question waited for by an action in the current milestone can be decided now when it needs nothing first', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await run('question', 'add', '--name', 'Which vendor renews the license?', '--goal', 'G02', '--origin', 'ai');
  const settleable = () => nowOf(readDataFolder(d).map, '2027-01-10').settleable.map((q) => q.id);
  assert.ok(!settleable().includes('Q03'));
  await run('link', '--from', 'Q03', '--to', 'A005', '--reason', 'The renewal goes to the vendor chosen');
  assert.ok(settleable().includes('Q03'));
});

test('show, dump and the shape list the question an action waits for, and unlink removes it', async (t) => {
  const d = fixture(t);
  const { run, cli, json } = inproc(d);
  await run('link', '--from', 'Q01', '--to', 'A005', '--reason', REASON);
  const a = await json('show', 'A005');
  assert.deepEqual(a.before, [{ from: 'Q01', to: 'A005', kind: 'pre', reason: REASON }]);
  assert.match((await cli('show', 'A005')).out, /^before Q01\(pre\)$/m);
  const q = await json('show', 'Q01');
  assert.deepEqual(q.waiting.map((l: { to: string }) => l.to), ['A005']);
  assert.match((await cli('show', 'Q01')).out, /^waiting A005$/m);
  const dumped = await json('dump');
  assert.deepEqual(dumped.links.filter((l: { type: string }) => l.type === 'wait'), [{ type: 'wait', from: 'Q01', to: 'A005', kind: 'pre', reason: REASON }]);
  assert.deepEqual(dumped.items.questions.find((x: { id: string }) => x.id === 'Q01').waiting, [{ id: 'A005', reason: REASON }]);
  assert.match((await cli('dump')).out, /A005 .* needs=Q01/);
  const shape = await json('shape', '--milestone', '2027Q1');
  assert.deepEqual(shape.held.find((h: { id: string }) => h.id === 'A005').reasons, [{ kind: 'question', id: 'Q01', via: 'needs' }]);
  // Only pre goes from a question to an action; linking again rewrites the reason
  assert.equal((await cli('link', '--from', 'Q01', '--to', 'A005', '--kind', 'ease', '--reason', 'x')).ok, false);
  await run('link', '--from', 'Q01', '--to', 'A005', '--reason', 'Rewritten');
  assert.deepEqual(readDataFolder(d).map.questionWaits.map((l) => l.reason), ['Rewritten']);
  await run('unlink', '--from', 'Q01', '--to', 'A005');
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'actions', 'A005'), 'utf8'), /Q01/);
  assert.deepEqual(readDataFolder(d).map.questionWaits, []);
});

test('the check stops a wait on a missing question and cycles through questions, and a link that makes one is rolled back', async (t) => {
  const d = fixture(t);
  const { run, cli } = inproc(d);
  // Q01 needs A003, so A003 waiting for Q01 closes a cycle
  const direct = await cli('link', '--from', 'Q01', '--to', 'A003', '--reason', 'x');
  assert.equal(direct.ok, false);
  assert.match(direct.out, /cycle in question order: Q01 → A003 → Q01/);
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'actions', 'A003'), 'utf8'), /Q01/);
  // A longer one: Q01 → A002 → A003 → Q01
  await run('link', '--from', 'A002', '--to', 'A003', '--reason', 'The bound comes from the trial');
  const longer = await cli('link', '--from', 'Q01', '--to', 'A002', '--reason', 'x');
  assert.equal(longer.ok, false);
  assert.match(longer.out, /cycle in question order: Q01 → A002 → A003 → Q01/);
  // A question that does not exist
  const p = fileOf(d, 'actions', 'A001');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('problem: P01\n', 'problem: P01\nneeds:\n  - {id: Q09, kind: pre, reason: x}\n'));
  const got = codes(d);
  assert.ok(got.includes('missing_ref A001'), got.join(', '));
  assert.ok(!got.some((c) => c.startsWith('cycle')), got.join(', '));
});

test('removing a question stops until forced, then drops it from the actions waiting for it; folding an action moves its waits', async (t) => {
  const d = fixture(t);
  const { run, cli } = inproc(d);
  await run('link', '--from', 'Q01', '--to', 'A005', '--reason', REASON);
  await run('action', 'fold', 'A005', '--into', 'A001', '--force');
  assert.deepEqual(readDataFolder(d).map.questionWaits, [{ from: 'Q01', to: 'A001', kind: 'pre', reason: REASON }]);
  const stopped = await cli('question', 'rm', 'Q01');
  assert.equal(stopped.ok, false);
  assert.match(stopped.out, /A001/);
  await run('question', 'rm', 'Q01', '--force');
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'actions', 'A001'), 'utf8'), /Q01/);
  assert.deepEqual(readDataFolder(d).map.questionWaits, []);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('an export keeps a question wait only when both the question and the action are kept', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await run('link', '--from', 'Q01', '--to', 'A005', '--reason', REASON);
  const waits = (exclude?: string[]) => narrow(readDataFolder(d), { name: 'x', title: 'x', out: 'x.html', ...(exclude ? { exclude } : {}) }, undefined, () => {}).questionWaits;
  assert.deepEqual(waits().map((l) => `${l.from}>${l.to}`), ['Q01>A005']);
  await run('question', 'set', 'Q01', 'groups', 'private');
  assert.deepEqual(waits(['private']), []);
});

test('an open question passes on what it needs first to the actions waiting for it, and the goal of a waiting action lists the question in its ledger', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  // Q01 (under G01) needs A003 first; A005 (under G02) waits for Q01
  await run('link', '--from', 'Q01', '--to', 'A005', '--reason', REASON);
  let m = readDataFolder(d).map;
  let tree = buildTree(m);
  let pre = prerequisites(m, tree);
  assert.deepEqual(pre.direct('A005'), ['A003']);
  assert.deepEqual(pre.undone('A005'), ['A003']);
  assert.equal(pre.depth('A005'), 1);
  assert.ok(ledgerOf(m, '2027Q1', tree).goals.find((g) => g.id === 'G02')!.waitsOn.includes('Q01'));
  // A prerequisite in no milestone, reached through the question, is outside the milestone of the waiting action
  await run('link', '--from', 'A001', '--to', 'Q01', '--kind=pre', '--reason', 'The split shows how long a screen can wait');
  assert.ok(codes(d).includes('pre_outside_milestone A005'));
  // Settled, the question passes nothing on
  await run('question', 'set', 'Q01', 'status', 'dropped');
  m = readDataFolder(d).map;
  tree = buildTree(m);
  pre = prerequisites(m, tree);
  assert.deepEqual(pre.direct('A005'), []);
  assert.ok(!ledgerOf(m, '2027Q1', tree).goals.find((g) => g.id === 'G02')!.waitsOn.includes('Q01'));
  assert.ok(!codes(d).includes('pre_outside_milestone A005'));
});

test('an order through an open question does not make a link redundant, and a dropped action waiting for a question does not make it decidable now', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  // A005 needs A001 by a link, and through Q01 it needs A003, which needs A001
  await run('link', '--from', 'A001', '--to', 'A005', '--kind=pre', '--reason', 'The split comes first');
  await run('link', '--from', 'A001', '--to', 'A003', '--kind=pre', '--reason', 'The split shows the screens');
  await run('link', '--from', 'Q01', '--to', 'A005', '--reason', REASON);
  const m = readDataFolder(d).map;
  const pre = prerequisites(m, buildTree(m));
  assert.ok(pre.undone('A005').includes('A003'));
  assert.ok(!pre.redundant().some((r) => r.from === 'A001' && r.to === 'A005'));
  // A question waited for only by a dropped action in the milestone is not offered to decide now
  await run('question', 'add', '--name', 'Which vendor renews the license?', '--goal', 'G02', '--origin', 'ai');
  await run('link', '--from', 'Q03', '--to', 'A005', '--reason', 'The renewal goes to the vendor chosen');
  await run('action', 'set', 'A005', 'status', 'dropped');
  assert.ok(!nowOf(readDataFolder(d).map, '2027-01-10').settleable.some((q) => q.id === 'Q03'));
});

test('a question is offered to decide now only for the actions waiting for it, not for waits on other questions', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await run('question', 'add', '--name', 'Which vendor renews the license?', '--goal', 'G02', '--origin', 'ai');
  await run('question', 'add', '--name', 'Who signs the renewal?', '--goal', 'G02', '--origin', 'ai');
  await run('link', '--from', 'Q03', '--to', 'A005', '--reason', 'The renewal goes to the vendor chosen');
  const settleable = nowOf(readDataFolder(d).map, '2027-01-10').settleable.map((q) => q.id);
  assert.ok(settleable.includes('Q03'));
  assert.ok(!settleable.includes('Q04'));
});
