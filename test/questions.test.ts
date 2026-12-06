// Questions (ADR-0053): reading them, where their options stand, SP and the now scene, the check, and the commands that edit them.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { buildTree, nowOf } from '../src/domain/levels';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { fixture, inproc, checkCodes, fileOf } from './helpers';


test('a settled question takes its chosen options; the others are not chosen, add no SP and are not offered to start, while an open question holds its options back', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  const read = () => readDataFolder(d).map;
  let m = read();
  assert.deepEqual(m.questions.map((q) => `${q.id} ${q.status} ${q.goal ?? q.problem}`), ['Q01 open G01', 'Q02 settled P02']);
  assert.equal(m.questions[1].criteria, '- Runs without anyone watching on release day\n- Needs no new tool to operate');
  assert.deepEqual(m.questionLinks, [{ from: 'A003', to: 'Q01', kind: 'pre', reason: 'The study sets the longest wait the screens can bear' }]);
  let tree = buildTree(m);
  assert.deepEqual(tree.optionsOf('Q02'), ['AP01', 'A002']);
  assert.deepEqual(['AP01', 'A003', 'A002', 'A001'].map((x) => tree.optionState(x)), ['chosen', 'chosen', 'notChosen', undefined]);
  assert.deepEqual(tree.questionsOf('G01').map((q) => q.id), ['Q01']);
  // SP of an option not chosen does not add up; its hours still do
  await run('action', 'set', 'A002', 'sp', '2');
  m = read();
  tree = buildTree(m);
  assert.equal(tree.spOf('P02'), 3);
  // Opening the question again clears chosen: both options add up, and the actions under its options wait on the now scene
  assert.match(await run('question', 'set', 'Q02', 'status', 'open'), /Q02\.status = open/);
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'questions', 'Q02'), 'utf8'), /^chosen:/m);
  m = read();
  tree = buildTree(m);
  assert.equal(tree.spOf('P02'), 5);
  const now = nowOf(m, '2027-01-10', tree);
  assert.deepEqual(now.ready.map((a) => a.id), ['A005']);
  assert.deepEqual(now.blocked.map((a) => a.id), ['A003']);
  // Choosing settles the question
  await run('question', 'set', 'Q02', 'chosen', 'A002');
  m = read();
  assert.equal(m.questions[1].status, 'settled');
  tree = buildTree(m);
  assert.deepEqual(['AP01', 'A003', 'A004', 'A002'].map((x) => tree.optionState(x)), ['notChosen', 'notChosen', 'notChosen', 'chosen']);
  assert.equal(tree.spOf('P02'), 2);
  assert.deepEqual(nowOf(m, '2027-01-10', tree).blocked.map((a) => a.id), []);
});

test('a question can be decided when what it waits for is done, or when one of its options is in the current milestone', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  const settleable = () => { const m = readDataFolder(d).map; return nowOf(m, '2027-01-10').settleable.map((q) => q.id); };
  assert.deepEqual(settleable(), []);
  await run('action', 'set', 'A003', 'status', 'done');
  assert.deepEqual(settleable(), ['Q01']);
  // A question with no needs shows only when an option is in the milestone
  await run('question', 'set', 'Q02', 'status', 'open');
  assert.deepEqual(settleable(), ['Q01', 'Q02']);
});

test('the check stops chosen on an unsettled question, chosen that is no option, broken references and cycles, and warns about options outside the tree and choices with one option', async (t) => {
  const d = fixture(t);
  assert.deepEqual(checkCodes(d).filter((c) => /chosen|option|parent_count|cycle/.test(c)), []);
  const edit = (dir: string, id: string, f: (s: string) => string) => { const p = fileOf(d, dir, id); fs.writeFileSync(p, f(fs.readFileSync(p, 'utf8'))); };
  edit('questions', 'Q02', (s) => s.replace('status: settled\n', '').replace('chosen: [AP01]', 'chosen: [AP01, A001]'));
  edit('questions', 'Q01', (s) => s.replace('goal: G01\n', 'goal: G01\nproblem: P01\n').replace('  - {id: A003', '  - {id: Q02, kind: pre, reason: x}\n  - {id: A003'));
  edit('actions', 'A001', (s) => s.replace('problem: P01\n', 'problem: P01\noption: Q09\n'));
  edit('actions', 'A005', (s) => s.replace('goal: G02\n', 'goal: G02\noption: Q01\n'));
  const got = checkCodes(d);
  for (const c of ['chosen_unsettled Q02', 'chosen_not_option Q02', 'parent_count Q01', 'missing_ref A001']) assert.ok(got.includes(c), `${c} in ${got.join(', ')}`);
  assert.ok(got.includes('option_outside Q01'), got.join(', '));
  assert.ok(got.includes('one_option Q01'), got.join(', '));
});

test('question commands add, link, settle, rename and remove questions, and removing or folding an option updates the questions that point to it', async (t) => {
  const d = fixture(t);
  const { run, cli, json } = inproc(d);
  const r = await json('question', 'add', '--name', 'Which screen goes first?', '--problem', 'P01', '--origin', 'self', '--criteria', 'Fewest callers', '--grounds', 'article1#1');
  assert.equal(r.id, 'Q03');
  const q3 = fs.readFileSync(fileOf(d, 'questions', 'Q03'), 'utf8');
  assert.match(q3, /^problem: P01$/m);
  assert.match(q3, /^## Criteria\n\nFewest callers$/m);
  assert.equal((await cli('question', 'add', '--name', 'x', '--problem', 'P01', '--goal', 'G01', '--origin', 'ai')).ok, false);
  // Options, and what it waits for
  await run('action', 'set', 'A001', 'option', 'Q03');
  assert.equal((await cli('action', 'set', 'A001', 'option', 'Q99')).ok, false);
  await run('link', '--from', 'Q01', '--to', 'Q03', '--reason', 'The bound decides the first screen');
  assert.equal((await cli('link', '--from', 'A001', '--to', 'A002', '--kind', 'alt', '--reason', 'x')).ok, false);
  const shown = await json('show', 'Q03');
  assert.deepEqual(shown.options, [{ id: 'A001', state: 'open' }]);
  assert.deepEqual(shown.needs.map((l: { from: string }) => l.from), ['Q01']);
  assert.deepEqual(shown.insights.map((x: { id: string }) => x.id), ['article1#1']);
  assert.deepEqual((await json('question', 'ls', '--problem', 'P01')).map((x: { id: string }) => x.id), ['Q03']);
  // An owner-named question is renamed only with --force
  assert.equal((await cli('question', 'rename', 'Q03', 'Which screen moves first?')).ok, false);
  await run('question', 'rename', 'Q03', 'Which screen moves first?', '--force');
  assert.match(fs.readFileSync(fileOf(d, 'questions', 'Q03'), 'utf8'), /^# Which screen moves first\?$/m);
  // A problem with questions under it cannot be removed while it holds them
  assert.match((await cli('problem', 'rm', 'P01')).out, /holds questions: Q03/);
  // Folding a chosen option into another action moves chosen and needs to it
  await run('question', 'set', 'Q02', 'chosen', 'AP01,A002');
  await run('link', '--from', 'A002', '--to', 'Q01', '--reason', 'The trial tells how short');
  await run('action', 'fold', 'A002', '--into', 'A004');
  const q2 = fs.readFileSync(fileOf(d, 'questions', 'Q02'), 'utf8');
  assert.match(q2, /^chosen: \[AP01, A004\]$/m);
  assert.match(fs.readFileSync(fileOf(d, 'questions', 'Q01'), 'utf8'), /id: A004/);
  // Removing an action drops it from needs and chosen; removing a question drops option from its options
  await run('action', 'rm', 'A003', '--force');
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'questions', 'Q01'), 'utf8'), /A003/);
  await run('question', 'rm', 'Q02', '--force');
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'approaches', 'AP01'), 'utf8'), /^option:/m);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('promoting an option moves it, and what chose it, to the new approach', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  await run('question', 'set', 'Q02', 'chosen', 'A002');
  const r = await json('action', 'promote', 'A002');
  assert.match(fs.readFileSync(fileOf(d, 'approaches', r.approach), 'utf8'), /^option: Q02$/m);
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'actions', 'A002'), 'utf8'), /^option:/m);
  assert.match(fs.readFileSync(fileOf(d, 'questions', 'Q02'), 'utf8'), new RegExp(`^chosen: \\[${r.approach}\\]$`, 'm'));
  const tree = buildTree(readDataFolder(d).map);
  assert.equal(tree.optionState('A002'), 'chosen');
});

test('settling a question of fact stops without an answer, a question settled by hand with nothing under its answer warns answer_missing, and a choice settled with chosen does not', async (t) => {
  const d = fixture(t);
  const { json, exec, run } = inproc(d);
  assert.ok(!checkCodes(d).some((c) => c.startsWith('answer_missing')));
  const q = (await json('question', 'add', '--name', 'How long does the longest table take to copy?', '--problem', 'P02', '--origin', 'ai')).id as string;
  // Settling with nothing chosen and no answer stops, and says how to write the answer (ADR-0083)
  const r = await exec('question', 'set', q, 'status', 'settled');
  assert.notEqual(r.status, 0);
  assert.match(`${r.out}${r.err}`, new RegExp(`question set ${q} answer`));
  // Settled by hand in the file, the check tells
  const f = fileOf(d, 'questions', q);
  const src = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, /^status:/m.test(src) ? src.replace(/^status: .*$/m, 'status: settled') : src.replace(/^id: (Q\d+)$/m, 'id: $1\nstatus: settled'));
  assert.ok(checkCodes(d).includes(`answer_missing ${q}`));
  // Writing the answer with set settles it for the check, and settling it goes through
  await run('question', 'set', q, 'answer', 'About forty minutes, measured on a copy.');
  assert.ok(!checkCodes(d).includes(`answer_missing ${q}`));
  assert.match(fs.readFileSync(f, 'utf8'), /## Answer\n\nAbout forty minutes, measured on a copy\.\n/);
  // A choice says what was taken with chosen, so an empty answer is not told (Q02 without its answer)
  const p = fileOf(d, 'questions', 'Q02');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/## Answer[\s\S]*$/, ''));
  assert.equal(readDataFolder(d).map.questions.find((x) => x.id === 'Q02')!.answer, undefined);
  assert.ok(!checkCodes(d).includes('answer_missing Q02'));
});

test('a question settled while an action it needs is still to do warns settled_open_input, and show prints its answer without --text (ADR-0083)', async (t) => {
  const d = fixture(t);
  const { run, cli } = inproc(d);
  await run('question', 'set', 'Q01', 'answer', 'Two seconds: the screens retry once');
  await run('question', 'set', 'Q01', 'status', 'settled');
  assert.ok(checkCodes(d).includes('settled_open_input Q01'));
  assert.match((await cli('show', 'Q01')).out, /## Answer\n\nTwo seconds: the screens retry once/);
  // Decided without the study: unlinking it leaves nothing to tell
  await run('unlink', '--from', 'A003', '--to', 'Q01');
  assert.ok(!checkCodes(d).includes('settled_open_input Q01'));
});

test('the status quo of a question counts as an option', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  // Q02 keeps one option (AP01) once A002 is taken off; the status quo makes it a choice
  await run('question', 'set', 'Q02', 'status', 'open');
  await run('action', 'set', 'A002', 'option', '');
  assert.ok(checkCodes(d).includes('one_option Q02'));
  await run('question', 'set', 'Q02', 'statusQuo', 'Keep running DDL by hand');
  const m = readDataFolder(d).map;
  assert.equal(m.questions.find((q) => q.id === 'Q02')!.statusQuo, 'Keep running DDL by hand');
  assert.ok(!checkCodes(d).includes('one_option Q02'));
});
