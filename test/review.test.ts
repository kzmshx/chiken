// 課題のレビュー（ADR-0038）と課題の状態（ADR-0039）: 理由のあるつながりを手がかり、ないものをまだ確かめていない知見と読む。AI の理由の印（by: ai）の付け外し、CLI の旗、配るエクスポートでの扱い、形式 6 からの移し替え。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { reviewProblems, type ReviewInput } from '../schema/review';
import { fixture, inproc } from './helpers';

type To = { id: string; reason?: string; by?: 'ai' };
const toOf = async (json: (...a: string[]) => Promise<{ to: To[] }>, ins: string, target: string) => (await json('show', ins)).to.find((x) => x.id === target);

test('材料: 理由のあるつながりを手がかりに、本人の理由を先に並べ、理由のないものは分ける', () => {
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

test('AI の理由の印: --by ai で付き、理由なしの結び直しでは残り、本人が理由を書くと外れる', async (t) => {
  const d = fixture(t);
  const { cli, json } = inproc(d);
  const ins = 'conf/talk1#2';
  assert.ok((await cli('tag', ins, 'P01', '--reason', 'A clue for measuring how long waits are', '--by', 'ai')).ok);
  assert.deepEqual(await toOf(json, ins, 'P01'), { id: 'P01', reason: 'A clue for measuring how long waits are', by: 'ai' });
  // ファイルにも by: ai と書く
  assert.match(fs.readFileSync(path.join(d, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md'), 'utf8'), /by: ai/);
  // 理由を渡さずに結び直すと、理由も印も残る
  assert.ok((await cli('tag', ins, 'P01')).ok);
  assert.equal((await toOf(json, ins, 'P01'))?.by, 'ai');
  // 行き先の側から引いても印が出る
  assert.equal(((await json('show', 'P01', '--insights')).insightList as { id: string; to: To[] }[]).find((x) => x.id === ins)?.to.find((x) => x.id === 'P01')?.by, 'ai');
  // 本人が理由を書くと、印は外れる
  assert.ok((await cli('tag', ins, 'P01', '--reason', 'I checked it myself')).ok);
  assert.deepEqual(await toOf(json, ins, 'P01'), { id: 'P01', reason: 'I checked it myself' });
  // --by だけ、ai 以外の --by は止める
  assert.equal((await cli('tag', ins, 'P01', '--by', 'ai')).ok, false);
  assert.equal((await cli('tag', ins, 'P01', '--reason', 'x', '--by', 'me')).ok, false);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('CLI: problem ls の grounds と --sort unreasoned、insight ls --unreasoned', async (t) => {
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
  // 理由のない知見の多い順
  for (let i = 1; i < after.length; i++) assert.ok(after[i - 1].unreasoned >= after[i].unreasoned);
  // 理由のない知見だけ。理由のあるものは出さない
  const loose = (await json('insight', 'ls', '--to', 'P01', '--unreasoned')) as { id: string }[];
  assert.ok(loose.length === p1.unreasoned - 1);
  assert.ok(!loose.some((i) => i.id === 'conf/talk1#2'));
  // --unreasoned は --to と一緒に使う
  assert.equal((await cli('insight', 'ls', '--unreasoned')).ok, false);
  assert.equal((await cli('problem', 'ls', '--sort', 'nope')).ok, false);
});

test('配るエクスポート: 外す語を含む理由を外すとき、AI の印も外す', async (t) => {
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

test('形式 6 から 7 への移し替えは、format を書き換えるだけ', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 7/m, 'format: 6'));
  const { cli, run } = inproc(d);
  const snapshot = () => Object.fromEntries(fs.readdirSync(d, { recursive: true }).map(String).filter((f) => f.endsWith('.md') && !f.startsWith('exports')).map((f) => [f, fs.readFileSync(path.join(d, f), 'utf8')]));
  const before = snapshot();
  await run('migrate');
  assert.match(fs.readFileSync(cfg, 'utf8'), /^format: 7/m);
  assert.deepEqual(snapshot(), before);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('課題の状態: アーカイブして戻せ、アーカイブした課題の下の進行中のアクションは点検が知らせる', async (t) => {
  const { cli, json, run } = inproc(fixture(t));
  type Row = { id: string; status: string };
  await run('problem', 'set', 'P01', 'status', 'archived');
  assert.deepEqual(((await json('problem', 'ls', '--status', 'archived')) as Row[]).map((r) => r.id), ['P01']);
  // P01 の下で進行中のアクションを作ると、点検が知らせる
  await run('action', 'set', 'A001', 'status', 'doing');
  assert.match((await cli('check')).out, /A001 is in progress under P01, which is archived/);
  // 戻す（状態を消すと向き合っている）
  await run('problem', 'set', 'P01', 'status', '');
  assert.equal(((await json('problem', 'ls')) as Row[]).find((r) => r.id === 'P01')?.status, 'open');
  assert.equal((await cli('problem', 'set', 'P01', 'status', 'parked')).ok, false);
});
