// Insight links (ADR-0034): linking to any model with a reason, the migration keeps the number of links, handling in shared exports.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import YAML from 'yaml';
import { fixture, inproc } from './helpers';

type To = { id: string; reason?: string };
const mdFiles = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? mdFiles(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));
const fmOf = (f: string) => YAML.parse(/^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(f, 'utf8'))?.[1] ?? '') ?? {};

test('migration: problems of insights and basis of approaches and actions move to to of the insights, and the number of links stays the same', async (t) => {
  const d = fixture(t, 'legacy');
  // Count the links (insight -> target) before the migration
  const before = new Set<string>();
  for (const f of mdFiles(path.join(d, 'sources'))) {
    const fm = fmOf(f);
    for (const i of fm.insights ?? []) for (const p of i.problems ?? []) before.add(`${fm.id}#${i.n}>${p}`);
  }
  for (const f of [...mdFiles(path.join(d, 'actions')), ...(fs.existsSync(path.join(d, 'approaches')) ? mdFiles(path.join(d, 'approaches')) : [])]) {
    const fm = fmOf(f);
    for (const b of fm.basis ?? []) before.add(`${b}>${fm.id}`);
  }
  assert.ok(before.size > 0);
  const { run, json } = inproc(d);
  await run('migrate', '--offset', '+09:00');
  const after = new Set<string>();
  for (const i of await json('insight', 'ls') as { id: string; to: To[] }[]) for (const x of i.to) after.add(`${i.id}>${x.id}`);
  assert.deepEqual([...after].sort(), [...before].sort());
  for (const f of mdFiles(path.join(d, 'actions'))) assert.equal(fmOf(f).basis, undefined, f);
});

test('insights link to any model with a reason and can be unlinked; removing the target removes the link', async (t) => {
  const { cli, json } = inproc(fixture(t));
  const ins = 'conf/talk1#2';
  for (const [target, reason] of [['G01', 'Close to the target state'], ['P02', ''], ['AP01', 'Overlaps with keeping waits short'], ['A003', '']] as const) {
    assert.ok((await cli('tag', ins, target, ...(reason ? ['--reason', reason] : []))).ok, target);
  }
  const to = (await json('show', ins)).to as To[];
  assert.deepEqual(to.map((x) => x.id), ['P01', 'G01', 'P02', 'AP01', 'A003']);
  assert.equal(to.find((x) => x.id === 'G01')?.reason, 'Close to the target state');
  assert.equal(to.find((x) => x.id === 'P02')?.reason, undefined);
  // The link and its reason can be read from the target side
  assert.deepEqual((await json('show', 'AP01')).insights.find((x: To) => x.id === ins), { id: ins, reason: 'Overlaps with keeping waits short' });
  // Relinking without a reason keeps the reason, and --reason rewrites it
  assert.ok((await cli('tag', ins, 'G01')).ok);
  assert.equal(((await json('show', ins)).to as To[]).find((x) => x.id === 'G01')?.reason, 'Close to the target state');
  assert.ok((await cli('tag', ins, 'G01', '--reason', 'A rewritten reason')).ok);
  assert.equal(((await json('show', ins)).to as To[]).find((x) => x.id === 'G01')?.reason, 'A rewritten reason');
  // Cannot link to something that does not exist
  assert.equal((await cli('tag', ins, 'G99')).ok, false);
  // Unlink
  assert.ok((await cli('untag', ins, 'A003')).ok);
  assert.ok(!((await json('show', ins)).to as To[]).some((x) => x.id === 'A003'));
  // Removing the target removes the link (P03 is no one's main parent, so it can be removed)
  assert.ok((await cli('tag', ins, 'P03')).ok);
  assert.ok((await cli('problem', 'rm', 'P03', '--force')).ok);
  assert.ok(!((await json('show', ins)).to as To[]).some((x) => x.id === 'P03'));
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('shared export: links to excluded targets are left out, and reasons with dropped words are removed', async (t) => {
  const d = fixture(t);
  const { root, cli, run } = inproc(d);
  await run('tag', 'conf/talk1#1', 'G01', '--reason', 'I want to check it with my own hands');
  await run('action', 'set', 'A001', 'groups', 'private');
  assert.ok((await cli('build')).ok);
  const payloadOf = (name: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(root, 'exports', `${name}.html`), 'utf8'))![1]);
  type Link = { insight: string; to: string; toEntity: string; reason?: string };
  const self = payloadOf('all-self').map.insightLinks as Link[];
  const org = payloadOf('conf-team').map.insightLinks as Link[];
  assert.ok(self.some((l) => l.insight === 'conf/talk1#1' && l.to === 'A001'));
  assert.ok(!org.some((l) => l.to === 'A001'));
  // The model of the target is decided when reading and passed along
  assert.equal(self.find((l) => l.to === 'G01' && l.insight === 'conf/talk1#1')?.toEntity, 'Goal');
  const g = org.find((l) => l.insight === 'conf/talk1#1' && l.to === 'G01');
  assert.ok(g);
  assert.equal(g.reason, undefined);
  // An insight whose targets are all excluded is left out (talk1#1 stays because it is also linked to P01)
  assert.ok(org.every((l) => payloadOf('conf-team').map.insights.some((i: { id: string }) => i.id === l.insight)));
});
