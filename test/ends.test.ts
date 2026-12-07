// End conditions of goals and approaches, and which of them actions and approaches move (ADR-0085).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEnds } from '../src/domain/ends';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { fixture, inproc, checkCodes } from './helpers';


test('the end conditions are the numbered items of "done when", read with the number as written and the lines under each', () => {
  assert.deepEqual(parseEnds('1. A release goes out\n   with no one watching\n3. A failed change rolls back\n\nNotes after the list'), [
    { n: 1, text: 'A release goes out with no one watching' },
    { n: 3, text: 'A failed change rolls back' },
  ]);
  // A paragraph between items is not read into the item above; an indented paragraph after a blank line still is
  assert.deepEqual(parseEnds('1. First\n\n   more of the first\n\nBeyond the first one:\n\n2. Second'), [
    { n: 1, text: 'First more of the first' },
    { n: 2, text: 'Second' },
  ]);
  assert.deepEqual(parseEnds('No list here'), []);
});

test('a goal shows its end conditions with what moves each, gaps lists the ones nothing moves, and link writes what an action moves', async (t) => {
  const d = fixture(t);
  const { cli, json, run, exec } = inproc(d);
  const g = readDataFolder(d).map.goals.find((x) => x.id === 'G01')!;
  assert.deepEqual(g.ends?.map((c) => c.n), [1, 2]);
  assert.match((await cli('show', 'G01')).out, /G01#1 {2}A release with a table change goes out with no one watching the database {2}← AP01/);
  assert.deepEqual(((await json('show', 'G01', '--gaps')) as { gaps: { endsUnmoved: string[] } }).gaps.endsUnmoved, ['G01#2']);
  await run('link', '--from', 'A003', '--to', 'G01#2', '--reason', 'The longest wait decides when to roll back');
  assert.match((await cli('show', 'A003')).out, /^moves G01#2$/m);
  assert.deepEqual(((await json('show', 'G01', '--gaps')) as { gaps: { endsUnmoved: string[] } }).gaps.endsUnmoved, []);
  // The reason is kept with the link; unlink removes it
  assert.equal(readDataFolder(d).map.serveLinks.find((l) => l.from === 'A003')!.reason, 'The longest wait decides when to roll back');
  await run('unlink', '--from', 'A003', '--to', 'G01#2');
  assert.ok(!readDataFolder(d).map.serveLinks.some((l) => l.from === 'A003'));
  // A condition the goal does not have, and a problem, are refused
  const missing = await exec('link', '--from', 'A003', '--to', 'G01#5');
  assert.notEqual(missing.status, 0);
  assert.match(`${missing.out}${missing.err}`, /G01 has no end condition 5 \(its conditions: 1, 2\)/);
  assert.notEqual((await exec('link', '--from', 'P02', '--to', 'G01#1')).status, 0);
});

test('the check stops serves to a missing condition, warns actions to do under a goal with end conditions that move none, and serves outside the goal', async (t) => {
  const d = fixture(t);
  const { run, json, exec } = inproc(d);
  assert.ok(!checkCodes(d).some((c) => c.startsWith('no_end_moved') || c.startsWith('missing_end')));
  // Rewriting the conditions so that 1 is gone stops while AP01 still moves it
  const gone = await exec('goal', 'set', 'G01', 'until', '2. A failed change is rolled back without a hand-run step');
  assert.notEqual(gone.status, 0);
  assert.match(`${gone.out}${gone.err}`, /AP01: serves G01#1, but G01 has no end condition 1/);
  // An action right under the problem moves nothing
  const a = (await json('action', 'add', '--name', 'Count the changes that waited for a person', '--problem', 'P02', '--kind', 'study', '--origin', 'ai')).id as string;
  assert.ok(checkCodes(d).includes('no_end_moved G01'));
  await run('link', '--from', a, '--to', 'G01#2');
  assert.ok(!checkCodes(d).includes('no_end_moved G01'));
  // A001 is under P01, which is not bound to G01
  await run('link', '--from', 'A001', '--to', 'G01#2');
  assert.ok(checkCodes(d).includes('serves_outside A001'));
});

test('an approach holds its own end conditions for the actions under it, and removing a goal drops what moved its conditions', async (t) => {
  const d = fixture(t);
  const { run, cli } = inproc(d);
  await run('approach', 'set', 'AP01', 'until', '1. Retries absorb a lock wait of up to five seconds');
  await run('link', '--from', 'A004', '--to', 'AP01#1');
  assert.match((await cli('show', 'AP01')).out, /AP01#1 {2}Retries absorb a lock wait of up to five seconds {2}← A004/);
  assert.match((await cli('show', 'AP01')).out, /^moves G01#1$/m);
  assert.ok(!checkCodes(d).some((c) => c.startsWith('serves_outside')));
  await run('question', 'rm', 'Q01', '--force');
  await run('goal', 'rm', 'G01', '--force');
  assert.ok(!readDataFolder(d).map.serveLinks.some((l) => l.to.startsWith('G01#')));
});

test('only the conditions of the goal or of an approach under it count as moving it, and a dropped action or an option not chosen moves nothing (ADR-0091)', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  await run('goal', 'set', 'G02', 'until', '1. No contract lapses');
  const a = (await json('action', 'add', '--name', 'Count the changes that waited for a person', '--problem', 'P02', '--kind', 'study', '--origin', 'ai')).id as string;
  // Moving another goal's condition does not move G01
  await run('link', '--from', a, '--to', 'G02#1');
  assert.ok(checkCodes(d).includes('no_end_moved G01'));
  assert.ok(checkCodes(d).includes('serves_outside ' + a));
  await run('unlink', '--from', a, '--to', 'G02#1');
  // A condition moved only by a dropped action is not moved
  await run('link', '--from', a, '--to', 'G01#2');
  assert.ok(!checkCodes(d).includes('end_unmoved G01'));
  await run('action', 'set', a, 'status', 'dropped');
  assert.ok(checkCodes(d).includes('end_unmoved G01'));
  assert.deepEqual(((await json('show', 'G01', '--gaps')) as { gaps: { endsUnmoved: string[] } }).gaps.endsUnmoved, ['G01#2']);
  // nor one moved only by an option not chosen (A002 is an option of Q02, which chose AP01)
  await run('link', '--from', 'A002', '--to', 'G01#2');
  assert.ok(checkCodes(d).includes('end_unmoved G01'));
});

test('a problem bound to another goal lets its actions move that goal, and an approach is told the conditions nothing moves (ADR-0091)', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await run('link', '--from', 'G01', '--to', 'P01', '--reason', 'A split API lets each table change ship alone');
  await run('link', '--from', 'A001', '--to', 'G01#2');
  assert.ok(!checkCodes(d).some((c) => c.startsWith('serves_outside')));
  await run('approach', 'set', 'AP01', 'until', '1. Retries absorb a lock wait of up to five seconds');
  assert.ok(checkCodes(d).includes('end_unmoved AP01'));
  await run('link', '--from', 'A004', '--to', 'AP01#1');
  assert.ok(!checkCodes(d).includes('end_unmoved AP01'));
});

test('grounds and why are asked of actions still to do directly under a problem, the same in the check and the gaps (ADR-0091)', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  const gaps = async () => ((await json('show', 'G01', '--gaps')) as { gaps: { noGrounds: string[] } }).gaps.noGrounds;
  const a = (await json('action', 'add', '--name', 'Count the changes that waited for a person', '--problem', 'P02', '--kind', 'study', '--origin', 'ai')).id as string;
  assert.ok(checkCodes(d).includes('no_basis ' + a) && checkCodes(d).includes('no_why ' + a));
  assert.deepEqual(await gaps(), [a]);
  // Under an approach the approach holds them: neither the check nor the gaps ask the action
  const b = (await json('action', 'add', '--name', 'Retry a failed change once', '--approach', 'AP01', '--kind', 'try', '--origin', 'ai')).id as string;
  assert.ok(!checkCodes(d).includes('no_basis ' + b));
  assert.ok(!(await gaps()).includes(b));
  // Done, it is not asked any more
  await run('action', 'set', a, 'status', 'done');
  assert.ok(!checkCodes(d).some((c) => c === 'no_basis ' + a || c === 'no_why ' + a));
});

test('an action in progress that was not chosen, or that waits for an open question, is told (ADR-0091)', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await run('action', 'set', 'A002', 'status', 'doing');
  assert.ok(checkCodes(d).includes('active_undecided A002'));
  await run('link', '--from', 'Q01', '--to', 'A005', '--reason', 'The wait to allow decides how the renewal runs');
  assert.ok(!checkCodes(d).includes('active_undecided A005'));
  await run('action', 'set', 'A005', 'status', 'doing');
  assert.ok(checkCodes(d).includes('active_undecided A005'));
});

test('an insight supports one end condition of a goal, counts among the goal\'s grounds, and a condition the goal does not have is stopped (ADR-0093)', async (t) => {
  const d = fixture(t);
  const { cli, json, run } = inproc(d);
  await run('tag', 'article1#1', 'G01#2', '--reason', 'A swap can be undone without a hand-run step');
  assert.match((await cli('show', 'G01')).out, /G01#2 {2}A failed change is rolled back without a hand-run step {2}← .*insights article1#1/);
  // The insight was already linked to G01: it counts once among the goal's insights, and is listed both ways
  assert.equal((await json('goal', 'ls')).find((g: { id: string }) => g.id === 'G01').insights.filter((x: string) => x === 'article1#1').length, 1);
  assert.match((await run('insight', 'ls', '--to', 'G01#2')), /article1#1 {2}\[P02,AP01,A002,G01,G01#2\]/);
  assert.match((await run('insight', 'ls', '--to', 'G01')), /article1#1/);
  assert.doesNotMatch((await run('insight', 'ls', '--to', 'G01#1')), /article1#1/);
  const edges = (await json('dump', '--insights')).links as { type: string; from: string; to: string; reason?: string }[];
  assert.ok(edges.some((x) => x.type === 'insight' && x.from === 'article1#1' && x.to === 'G01#2' && x.reason === 'A swap can be undone without a hand-run step'));
  assert.ok((await cli('check')).ok);
  // A condition the goal does not have is stopped when tagging, and an error of the check when written by hand
  const bad = await cli('tag', 'article1#1', 'G01#9');
  assert.equal(bad.ok, false);
  assert.match(bad.out, /G01 has no end condition 9 \(its conditions: 1, 2\)/);
  assert.match((await cli('insight', 'add', 'article1', '--text', 'Swaps are quick', '--kind', 'fact', '--author', 'external', '--to', 'G01#9=why')).out, /has no end condition 9/);
  // untag takes the condition as written
  await run('untag', 'article1#1', 'G01#2');
  assert.doesNotMatch((await cli('show', 'G01')).out, /insights article1#1/);
  assert.match((await run('insight', 'ls', '--to', 'G01')), /article1#1/);
});

test('tag --from moves a link of an insight from one target to others in one write, with its reason and mark', async (t) => {
  const d = fixture(t);
  const { cli, json, run } = inproc(d);
  await run('tag', 'article1#1', 'G01', '--reason', 'Shows the state the goal aims for', '--by', 'ai');
  await run('tag', 'article1#1', 'G01#2', '--from', 'G01');
  const edges = (await json('dump', '--insights')).links as { type: string; from: string; to: string; reason?: string; by?: string }[];
  const mine = edges.filter((x) => x.type === 'insight' && x.from === 'article1#1');
  assert.ok(!mine.some((x) => x.to === 'G01'), 'unlinked from G01');
  const moved = mine.find((x) => x.to === 'G01#2');
  assert.equal(moved?.reason, 'Shows the state the goal aims for', 'the reason moves with the link');
  assert.equal(moved?.by, 'ai', 'and so does the mark');
  // A reason given replaces the one carried
  await run('tag', 'article1#1', 'G01#1', '--from', 'G01#2', '--reason', 'A new reason');
  const again = ((await json('dump', '--insights')).links as typeof edges).filter((x) => x.type === 'insight' && x.from === 'article1#1');
  assert.ok(!again.some((x) => x.to === 'G01#2'));
  assert.equal(again.find((x) => x.to === 'G01#1')?.reason, 'A new reason');
  // Moving from a target it is not linked to is stopped, and nothing is written
  const bad = await cli('tag', 'article1#1', 'P01', '--from', 'G03');
  assert.equal(bad.ok, false);
  assert.match(bad.out, /article1#1 is not linked to G03/);
  assert.ok((await cli('check')).ok);
});
