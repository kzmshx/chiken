// Where an item came from (ADR-0084): splitting and merging problems, and the lineage that split, merge, fold and promote write.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { check } from '../src/store/markdown-folder/file-check';
import { fixture, inproc } from './helpers';

const fileOf = (d: string, dir: string, id: string) => {
  const f = fs.readdirSync(path.join(d, dir)).find((x) => x.startsWith(`${id} `));
  return f ? path.join(d, dir, f) : undefined;
};
const errors = (d: string) => check(readDataFolder(d)).filter((f) => f.level === 'error');

test('problem split moves the named items, goals, problem links and insight links to a new problem that keeps where it came from', async (t) => {
  const d = fixture(t);
  const { json, cli } = inproc(d);
  const r = await json('problem', 'split', 'P02', '--name', 'Retries are not designed', '--now', 'Each team retries in its own way', '--origin', 'ai', '--approaches', 'AP01', '--links', 'P01', '--insight-links', 'conf/talk2#1');
  const m = readDataFolder(d).map;
  const np = m.problems.find((p) => p.id === r.id)!;
  assert.equal(np.area, 'db');
  assert.deepEqual(np.lineage?.map(({ id, how }) => ({ id, how })), [{ id: 'P02', how: 'split' }]);
  // The approach moves with its actions; the rest stays
  assert.equal(m.approaches.find((x) => x.id === 'AP01')!.problem, r.id);
  assert.equal(m.actions.find((x) => x.id === 'A002')!.problem, 'P02');
  // It takes the goal with its reason, the link written on P02 and the named insight link
  assert.deepEqual(m.goalLinks.filter((l) => l.problem === r.id).map((l) => [l.goal, l.reason]), m.goalLinks.filter((l) => l.problem === 'P02').map((l) => [l.goal, l.reason]));
  assert.ok(m.problemLinks.some((l) => l.up === 'P01' && l.down === r.id));
  assert.ok(!m.problemLinks.some((l) => l.up === 'P01' && l.down === 'P02'));
  assert.ok(m.insightLinks.some((l) => l.insight === 'conf/talk2#1' && l.to === r.id));
  assert.ok(!m.insightLinks.some((l) => l.insight === 'conf/talk2#1' && l.to === 'P02'));
  assert.ok(m.insightLinks.some((l) => l.insight === 'article1#1' && l.to === 'P02'));
  // show tells the history both ways
  assert.match((await cli('show', r.id)).out, /history split off P02 \(\d{4}-\d{2}-\d{2}\)/);
  assert.match((await cli('show', 'P02')).out, new RegExp(`history ${r.id} split off it`));
  assert.deepEqual(errors(d), []);
});

test('problem split binds no goal with --goals "", and stops on what is not under the problem or when nothing moves', async (t) => {
  const d = fixture(t);
  const { json, exec } = inproc(d);
  const base = ['problem', 'split', 'P02', '--name', 'X', '--now', 'Y', '--origin', 'ai'];
  const noMove = await exec(...base);
  assert.notEqual(noMove.status, 0);
  const notUnder = await exec(...base, '--actions', 'A003');
  assert.notEqual(notUnder.status, 0);
  assert.match(`${notUnder.out}${notUnder.err}`, /A003 is not an action directly under P02/);
  const r = await json(...base, '--actions', 'A002', '--goals', '');
  const m = readDataFolder(d).map;
  assert.ok(!m.goalLinks.some((l) => l.problem === r.id));
  assert.equal(m.actions.find((x) => x.id === 'A002')!.problem, r.id);
});

test('problem merge moves what is under and around a problem, appends its body, keeps the merge in lineage and removes it; an owner\'s problem needs --force', async (t) => {
  const d = fixture(t);
  const { json, run, exec } = inproc(d);
  const p = (await json('problem', 'add', '--name', 'Locks are found late', '--area', 'db', '--now', 'Locks show up only in production', '--origin', 'ai', '--goal', 'G02', '--reason', 'Late locks break the tools')).id as string;
  const a = (await json('action', 'add', '--name', 'Watch lock waits in staging', '--problem', p, '--kind', 'try', '--origin', 'ai')).id as string;
  await run('link', '--from', p, '--to', 'P03', '--kind', 'pre', '--reason', 'Seeing locks early comes first');
  await run('tag', 'conf/talk2#1', p, '--reason', 'Slides show the late locks');
  await run('problem', 'merge', p, '--into', 'P02');
  assert.equal(fileOf(d, 'problems', p), undefined);
  const m = readDataFolder(d).map;
  const t2 = m.problems.find((x) => x.id === 'P02')!;
  assert.ok(t2.now.includes('Locks show up only in production'));
  assert.deepEqual(t2.lineage?.map(({ id, how }) => ({ id, how })), [{ id: p, how: 'merge' }]);
  assert.equal(m.actions.find((x) => x.id === a)!.problem, 'P02');
  assert.ok(m.goalLinks.some((l) => l.problem === 'P02' && l.goal === 'G02'));
  assert.ok(m.problemLinks.some((l) => l.up === 'P02' && l.down === 'P03'));
  assert.ok(m.insightLinks.some((l) => l.insight === 'conf/talk2#1' && l.to === 'P02' && l.reason));
  assert.deepEqual(errors(d), []);
  // P01 is the owner's
  const own = await exec('problem', 'merge', 'P01', '--into', 'P02');
  assert.notEqual(own.status, 0);
  assert.match(`${own.out}${own.err}`, /origin: self.*force/);
});

test('action split, fold and promote write where the new or remaining item came from', async (t) => {
  const d = fixture(t);
  const { json, run } = inproc(d);
  const step = (await json('action', 'split', 'A004', '--name', 'List the tables to retry on')).id as string;
  const pr = await json('action', 'promote', 'A001');
  await run('action', 'fold', step, '--into', 'A003');
  const m = readDataFolder(d).map;
  const how = (xs?: { id: string; how: string }[]) => xs?.map(({ id, how: h }) => `${h} ${id}`);
  assert.deepEqual(how(m.approaches.find((x) => x.id === pr.approach)!.lineage), ['promote A001']);
  assert.deepEqual(how(m.actions.find((x) => x.id === 'A003')!.lineage), [`fold ${step}`]);
  // The folded step had come from A004; its own lineage goes with it, and A003 keeps the fold
  assert.equal(m.actions.find((x) => x.id === step), undefined);
  assert.deepEqual(errors(d), []);
});
