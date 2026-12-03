// 知見のつながり（ADR-0034）: どのモデルにも理由つきで結べる、移し替えでつながりの数が変わらない、配るエクスポートでの扱い。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import YAML from 'yaml';
import { fixture, inproc } from './helpers';

type To = { id: string; reason?: string };
const mdFiles = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? mdFiles(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));
const fmOf = (f: string) => YAML.parse(/^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(f, 'utf8'))?.[1] ?? '') ?? {};

test('移し替え: 知見の problems とアプローチ・アクションの basis が、知見の to に移り、つながりの数は変わらない', async (t) => {
  const d = fixture(t, 'legacy');
  // 移す前のつながり（知見 → 行き先）を数える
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

test('どのモデルにも理由つきで結び、外せる。行き先を消すとつながりも外れる', async (t) => {
  const { cli, json } = inproc(fixture(t));
  const ins = 'conf/talk1#2';
  for (const [target, reason] of [['G01', 'Close to the target state'], ['P02', ''], ['AP01', 'Overlaps with keeping waits short'], ['A003', '']] as const) {
    assert.ok((await cli('tag', ins, target, ...(reason ? ['--reason', reason] : []))).ok, target);
  }
  const to = (await json('show', ins)).to as To[];
  assert.deepEqual(to.map((x) => x.id), ['P01', 'G01', 'P02', 'AP01', 'A003']);
  assert.equal(to.find((x) => x.id === 'G01')?.reason, 'Close to the target state');
  assert.equal(to.find((x) => x.id === 'P02')?.reason, undefined);
  // 行き先の側から、理由ごと引ける
  assert.deepEqual((await json('show', 'AP01')).insights.find((x: To) => x.id === ins), { id: ins, reason: 'Overlaps with keeping waits short' });
  // 理由なしで結び直しても理由は残り、--reason を渡すと書き換わる
  assert.ok((await cli('tag', ins, 'G01')).ok);
  assert.equal(((await json('show', ins)).to as To[]).find((x) => x.id === 'G01')?.reason, 'Close to the target state');
  assert.ok((await cli('tag', ins, 'G01', '--reason', 'A rewritten reason')).ok);
  assert.equal(((await json('show', ins)).to as To[]).find((x) => x.id === 'G01')?.reason, 'A rewritten reason');
  // ないものには結べない
  assert.equal((await cli('tag', ins, 'G99')).ok, false);
  // 外す
  assert.ok((await cli('untag', ins, 'A003')).ok);
  assert.ok(!((await json('show', ins)).to as To[]).some((x) => x.id === 'A003'));
  // 行き先を消すと、つながりも外れる（P03 は何の主の親でもないので消せる）
  assert.ok((await cli('tag', ins, 'P03')).ok);
  assert.ok((await cli('problem', 'rm', 'P03')).ok);
  assert.ok(!((await json('show', ins)).to as To[]).some((x) => x.id === 'P03'));
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('配るエクスポート: 外した行き先へのつながりは出さず、外す語を含む理由は外す', async (t) => {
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
  // 行き先のモデルは、読み込みのときに決めて渡す
  assert.equal(self.find((l) => l.to === 'G01' && l.insight === 'conf/talk1#1')?.toEntity, 'Goal');
  const g = org.find((l) => l.insight === 'conf/talk1#1' && l.to === 'G01');
  assert.ok(g);
  assert.equal(g.reason, undefined);
  // 結ぶ先がすべて外れた知見は外す（talk1#1 は P01 にも結ばれているので残る）
  assert.ok(org.every((l) => payloadOf('conf-team').map.insights.some((i: { id: string }) => i.id === l.insight)));
});
