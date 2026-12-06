// An action or an approach waiting for a question (ADR-0081): reading it from needs of the action or approach, what holds the action back, the check, and the commands that write, show and remove it.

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
  await run('question', 'set', 'Q01', 'answer', 'Two seconds');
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

// An approach waiting for a question (ADR-0081). AP01 holds A003 (an idea in 2027Q1) and A004 (in progress in 2027Q1); Q01 needs A003, so a new question is used
const AP_REASON = 'Every retry depends on which vendor runs the DDL';
const addQ03 = (run: (...a: string[]) => Promise<unknown>) => run('question', 'add', '--name', 'Which vendor runs the DDL?', '--goal', 'G02', '--origin', 'ai');

test('a question in needs of an approach is read as a question wait, and holds every action under it back once while it is open', async (t) => {
  const d = fixture(t);
  const { run, cli } = inproc(d);
  await addQ03(run);
  await run('link', '--from', 'Q03', '--to', 'AP01', '--kind=pre', '--reason', AP_REASON);
  assert.match(fs.readFileSync(fileOf(d, 'approaches', 'AP01'), 'utf8'), /^needs:\n {2}- id: Q03\n {4}kind: pre\n {4}reason: Every retry depends on which vendor runs the DDL$/m);
  let m = readDataFolder(d).map;
  assert.deepEqual(m.questionWaits, [{ from: 'Q03', to: 'AP01', kind: 'pre', reason: AP_REASON }]);
  assert.deepEqual(m.approachLinks, []);
  assert.match((await cli('check')).out, /^0 errors/m);
  let tree = buildTree(m);
  const act = (id: string) => m.actions.find((a) => a.id === id)!;
  for (const id of ['A003', 'A004']) assert.deepEqual(heldBy(m, tree)(act(id)), [{ kind: 'question', id: 'Q03', via: 'needs' }], id);
  assert.ok(nowOf(m, '2027-01-10', tree).blocked.some((a) => a.id === 'A003'));
  // Waiting for it on the action too does not tell the same question twice
  await run('link', '--from', 'Q03', '--to', 'A003', '--reason', 'The study needs the vendor too');
  m = readDataFolder(d).map;
  tree = buildTree(m);
  assert.deepEqual(heldBy(m, tree)(act('A003')), [{ kind: 'question', id: 'Q03', via: 'needs' }]);
  // Settled, it holds nothing
  await run('question', 'set', 'Q03', 'answer', 'Yes');
  await run('question', 'set', 'Q03', 'status', 'settled');
  m = readDataFolder(d).map;
  tree = buildTree(m);
  assert.deepEqual(heldBy(m, tree)(act('A003')), []);
  assert.ok(nowOf(m, '2027-01-10', tree).ready.some((a) => a.id === 'A003'));
});

test('a question waited for by an approach with a live action in the current milestone can be decided now, and other questions are not made decidable by it', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await addQ03(run);
  await run('question', 'add', '--name', 'Who signs the renewal?', '--goal', 'G02', '--origin', 'ai');
  const settleable = () => nowOf(readDataFolder(d).map, '2027-01-10').settleable.map((q) => q.id);
  assert.deepEqual(settleable().filter((q) => q === 'Q03' || q === 'Q04'), []);
  await run('link', '--from', 'Q03', '--to', 'AP01', '--reason', AP_REASON);
  assert.ok(settleable().includes('Q03'));
  // Q04 is waited for by nothing, even with a wait from Q03 on an action in the milestone
  await run('link', '--from', 'Q03', '--to', 'A005', '--reason', REASON);
  assert.ok(!settleable().includes('Q04'));
  await run('unlink', '--from', 'Q03', '--to', 'A005');
  // With no live action under the approach, it is not offered
  await run('action', 'set', 'A003', 'status', 'dropped');
  await run('action', 'set', 'A004', 'status', 'done');
  assert.ok(!settleable().includes('Q03'));
});

test('an open question waited for by an approach passes on what it needs first to each action under it, and the goal of those actions lists it in its ledger', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await addQ03(run);
  await run('link', '--from', 'A001', '--to', 'Q03', '--kind=pre', '--reason', 'The split shows which vendor fits');
  await run('link', '--from', 'Q03', '--to', 'AP01', '--reason', AP_REASON);
  let m = readDataFolder(d).map;
  let tree = buildTree(m);
  let pre = prerequisites(m, tree);
  for (const id of ['A003', 'A004']) assert.deepEqual(pre.undone(id), ['A001'], id);
  assert.ok(!pre.redundant().length);
  // Q03 is under G02, the actions of AP01 under G01: G01 lists it only through the wait
  assert.ok(ledgerOf(m, '2027Q1', tree).goals.find((g) => g.id === 'G01')!.waitsOn.includes('Q03'));
  const got = codes(d);
  assert.ok(got.includes('pre_outside_milestone A003') && got.includes('pre_outside_milestone A004'), got.join(', '));
  await run('question', 'set', 'Q03', 'status', 'dropped');
  m = readDataFolder(d).map;
  tree = buildTree(m);
  pre = prerequisites(m, tree);
  assert.deepEqual(pre.direct('A003'), []);
  assert.ok(!ledgerOf(m, '2027Q1', tree).goals.find((g) => g.id === 'G01')!.waitsOn.includes('Q03'));
});

test('show, dump and the shape list the question an approach waits for, and only pre links a question to an approach', async (t) => {
  const d = fixture(t);
  const { run, cli, json } = inproc(d);
  await addQ03(run);
  await run('link', '--from', 'Q03', '--to', 'AP01', '--reason', AP_REASON);
  const ap = await json('show', 'AP01');
  assert.deepEqual(ap.before, [{ from: 'Q03', to: 'AP01', kind: 'pre', reason: AP_REASON }]);
  assert.match((await cli('show', 'AP01')).out, /^before Q03\(pre\)$/m);
  const q = await json('show', 'Q03');
  assert.deepEqual(q.waiting, [{ from: 'Q03', to: 'AP01', kind: 'pre', reason: AP_REASON }]);
  assert.match((await cli('show', 'Q03')).out, /^waiting AP01$/m);
  const dumped = await json('dump');
  assert.deepEqual(dumped.links.filter((l: { type: string }) => l.type === 'wait'), [{ type: 'wait', from: 'Q03', to: 'AP01', kind: 'pre', reason: AP_REASON }]);
  assert.deepEqual(dumped.items.questions.find((x: { id: string }) => x.id === 'Q03').waiting, [{ id: 'AP01', reason: AP_REASON }]);
  assert.match((await cli('dump')).out, /AP01 .* needs=Q03/);
  const shape = await json('shape', '--milestone', '2027Q1');
  assert.deepEqual(shape.held.find((h: { id: string }) => h.id === 'A003').reasons, [{ kind: 'question', id: 'Q03', via: 'needs' }]);
  const ease = await cli('link', '--from', 'Q03', '--to', 'AP01', '--kind', 'ease', '--reason', 'x');
  assert.equal(ease.ok, false);
  assert.match(ease.out, /between a question and an approach there is only pre/);
  await run('unlink', '--from', 'Q03', '--to', 'AP01');
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'approaches', 'AP01'), 'utf8'), /Q03/);
  assert.deepEqual(readDataFolder(d).map.questionWaits, []);
});

test('the check stops an approach waiting for a missing question and a cycle through an approach wait', async (t) => {
  const d = fixture(t);
  const { cli } = inproc(d);
  // Q01 needs A003, which is under AP01: AP01 waiting for Q01 closes a cycle
  const cyc = await cli('link', '--from', 'Q01', '--to', 'AP01', '--reason', 'x');
  assert.equal(cyc.ok, false);
  assert.match(cyc.out, /cycle in question order: Q01 → AP01 → A003 → Q01/);
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'approaches', 'AP01'), 'utf8'), /Q01/);
  const p = fileOf(d, 'approaches', 'AP01');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('problem: P02\n', 'problem: P02\nneeds:\n  - {id: Q09, kind: pre, reason: x}\n'));
  const got = codes(d);
  assert.ok(got.includes('missing_ref AP01'), got.join(', '));
  assert.ok(!got.some((c) => c.startsWith('cycle')), got.join(', '));
});

test('removing a question an approach waits for stops until forced, then drops it from the approach', async (t) => {
  const d = fixture(t);
  const { run, cli } = inproc(d);
  await addQ03(run);
  await run('link', '--from', 'Q03', '--to', 'AP01', '--reason', AP_REASON);
  const stopped = await cli('question', 'rm', 'Q03');
  assert.equal(stopped.ok, false);
  assert.match(stopped.out, /AP01/);
  await run('question', 'rm', 'Q03', '--force');
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'approaches', 'AP01'), 'utf8'), /Q03/);
  assert.deepEqual(readDataFolder(d).map.questionWaits, []);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('an export keeps an approach wait only when both the question and the approach are kept, and the report shows it on both', async (t) => {
  const d = fixture(t);
  const { root, run, cli } = inproc(d);
  await addQ03(run);
  await run('link', '--from', 'Q03', '--to', 'AP01', '--reason', AP_REASON);
  const waits = (exclude?: string[]) => narrow(readDataFolder(d), { name: 'x', title: 'x', out: 'x.html', ...(exclude ? { exclude } : {}) }, undefined, () => {}).questionWaits;
  assert.deepEqual(waits().map((l) => `${l.from}>${l.to}`), ['Q03>AP01']);
  assert.ok((await cli('build')).ok);
  const report = fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-team', 'report.md'), 'utf8');
  assert.match(report, /^- Waits for the question: Q03 Which vendor runs the DDL\? — Every retry depends on which vendor runs the DDL$/m);
  assert.match(report, /^ {2}- Actions and approaches waiting for it: AP01: Every retry depends on which vendor runs the DDL$/m);
  await run('approach', 'set', 'AP01', 'groups', 'private');
  assert.deepEqual(waits(['private']), []);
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
