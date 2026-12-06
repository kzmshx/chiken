// Problem review (ADR-0038) and problem status (ADR-0039): links with a reason are read as grounds, those without as insights not checked yet. Setting and clearing the mark of an AI reason (by: ai), CLI flags, handling in shared exports, migration from format 6.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { reviewProblems, type ReviewInput } from '../src/domain/review-inputs';
import { fixture, inproc } from './helpers';

type To = { id: string; reason?: string; by?: 'ai' };
const toOf = async (json: (...a: string[]) => Promise<{ to: To[] }>, ins: string, target: string) => (await json('show', ins)).to.find((x) => x.id === target);

test('review inputs: links with a reason are grounds, with the reasons of the user first, and links without a reason are kept apart', () => {
  const m: ReviewInput = {
    problems: [{ id: 'P01', why: '  ' }, { id: 'P02', why: 'People leave when waits are long' }],
    goalLinks: [{ goal: 'G01', problem: 'P02', reason: 'It stands in the way', main: true }] as ReviewInput['goalLinks'],
    insightLinks: [
      { insight: 'a#1', to: 'P01', toEntity: 'Problem', reason: 'The view of AI', by: 'ai' },
      { insight: 'a#2', to: 'P01', toEntity: 'Problem' },
      { insight: 'a#3', to: 'P01', toEntity: 'Problem', reason: 'My own view' },
      { insight: 'a#4', to: 'G01', toEntity: 'Goal', reason: 'A different target' },
    ],
  };
  const r = reviewProblems(m);
  assert.deepEqual(r.get('P01')!.grounds.map((l) => l.insight), ['a#3', 'a#1']);
  assert.deepEqual(r.get('P01')!.loose.map((l) => l.insight), ['a#2']);
  assert.equal(r.get('P01')!.why, false);
  assert.deepEqual(r.get('P01')!.goals, []);
  assert.deepEqual(r.get('P02'), { id: 'P02', goals: m.goalLinks, why: true, grounds: [], loose: [] });
});

test('mark of an AI reason: set by --by ai, kept when relinking without a reason, cleared when the user writes a reason', async (t) => {
  const d = fixture(t);
  const { cli, json } = inproc(d);
  const ins = 'conf/talk1#2';
  assert.ok((await cli('tag', ins, 'P01', '--reason', 'A clue for measuring how long waits are', '--by', 'ai')).ok);
  assert.deepEqual(await toOf(json, ins, 'P01'), { id: 'P01', reason: 'A clue for measuring how long waits are', by: 'ai' });
  // by: ai is written to the file too
  assert.match(fs.readFileSync(path.join(d, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md'), 'utf8'), /by: ai/);
  // Relinking without a reason keeps both the reason and the mark
  assert.ok((await cli('tag', ins, 'P01')).ok);
  assert.equal((await toOf(json, ins, 'P01'))?.by, 'ai');
  // The mark also shows when read from the target side
  assert.equal(((await json('show', 'P01', '--insights')).insightList as { id: string; to: To[] }[]).find((x) => x.id === ins)?.to.find((x) => x.id === 'P01')?.by, 'ai');
  // When the user writes a reason, the mark is cleared
  assert.ok((await cli('tag', ins, 'P01', '--reason', 'I checked it myself')).ok);
  assert.deepEqual(await toOf(json, ins, 'P01'), { id: 'P01', reason: 'I checked it myself' });
  // --by alone and --by other than ai are rejected
  assert.equal((await cli('tag', ins, 'P01', '--by', 'ai')).ok, false);
  assert.equal((await cli('tag', ins, 'P01', '--reason', 'x', '--by', 'me')).ok, false);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('CLI: grounds and --sort unreasoned of problem ls, insight ls --unreasoned', async (t) => {
  const { cli, json, run } = inproc(fixture(t));
  type Row = { id: string; grounds: string[]; unreasoned: number };
  const before = (await json('problem', 'ls')) as Row[];
  const p1 = before.find((r) => r.id === 'P01')!;
  assert.deepEqual(p1.grounds, []);
  assert.ok(p1.unreasoned > 0);
  await run('tag', 'conf/talk1#2', 'P01', '--reason', 'A useful clue', '--by', 'ai');
  const after = (await json('problem', 'ls', '--sort', 'unreasoned')) as Row[];
  assert.deepEqual(after.find((r) => r.id === 'P01')!.grounds, ['conf/talk1#2']);
  assert.equal(after.find((r) => r.id === 'P01')!.unreasoned, p1.unreasoned - 1);
  // Most insights without a reason first
  for (let i = 1; i < after.length; i++) assert.ok(after[i - 1].unreasoned >= after[i].unreasoned);
  // Only insights without a reason; those with one are left out
  const loose = (await json('insight', 'ls', '--to', 'P01', '--unreasoned')) as { id: string }[];
  assert.ok(loose.length === p1.unreasoned - 1);
  assert.ok(!loose.some((i) => i.id === 'conf/talk1#2'));
  // --unreasoned is used together with --to
  assert.equal((await cli('insight', 'ls', '--unreasoned')).ok, false);
  assert.equal((await cli('problem', 'ls', '--sort', 'nope')).ok, false);
});

test('shared export: removing a reason with dropped words also removes the AI mark', async (t) => {
  const d = fixture(t);
  const { root, cli, run } = inproc(d);
  await run('tag', 'conf/talk1#2', 'P01', '--reason', 'I want to check it with my own hands', '--by', 'ai');
  await run('tag', 'conf/r1#1', 'P01', '--reason', 'A clue for measuring waits', '--by', 'ai');
  assert.ok((await cli('build')).ok);
  const linksOf = (name: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(root, 'exports', `${name}.html`), 'utf8'))![1]).map.insightLinks as { insight: string; to: string; reason?: string; by?: string }[];
  const self = linksOf('all-self');
  const org = linksOf('conf-team');
  assert.equal(self.find((l) => l.insight === 'conf/talk1#2' && l.to === 'P01')?.by, 'ai');
  const dropped = org.find((l) => l.insight === 'conf/talk1#2' && l.to === 'P01');
  assert.ok(dropped);
  assert.equal(dropped.reason, undefined);
  assert.equal(dropped.by, undefined);
  assert.equal(org.find((l) => l.insight === 'conf/r1#1' && l.to === 'P01')?.by, 'ai');
});

test('migration from format 6 to 7 only rewrites format', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  // Before format 10 the language of the data was lang (ADR-0056)
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 19/m, 'format: 6').replace(/^writtenIn: en$/m, 'lang: en'));
  const { cli, run } = inproc(d);
  const snapshot = () => Object.fromEntries(fs.readdirSync(d, { recursive: true }).map(String).filter((f) => f.endsWith('.md') && !f.startsWith('exports')).map((f) => [f, fs.readFileSync(path.join(d, f), 'utf8')]));
  const before = snapshot();
  await run('migrate'); // on to the current format; the goals already use the current headings and hold no uncertainties or either-one links, so 7 to 10 rewrites no notes either
  assert.match(fs.readFileSync(cfg, 'utf8'), /^format: 19\nwrittenIn: en$/m);
  assert.deepEqual(snapshot(), before);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('problem status: a problem can be archived and restored, and the check reports actions in progress under an archived problem', async (t) => {
  const { cli, json, run } = inproc(fixture(t));
  type Row = { id: string; status: string };
  await run('problem', 'set', 'P01', 'status', 'archived');
  assert.deepEqual(((await json('problem', 'ls', '--status', 'archived')) as Row[]).map((r) => r.id), ['P01']);
  // An action in progress under P01 is reported by the check
  await run('action', 'set', 'A001', 'status', 'doing');
  assert.match((await cli('check')).out, /A001 is in progress under P01, which is archived/);
  // Restore (clearing the status makes it open)
  await run('problem', 'set', 'P01', 'status', '');
  assert.equal(((await json('problem', 'ls')) as Row[]).find((r) => r.id === 'P01')?.status, 'open');
  assert.equal((await cli('problem', 'set', 'P01', 'status', 'parked')).ok, false);
});
