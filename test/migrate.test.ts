// 古い形式のデータフォルダ（test/fixtures/legacy）を chiken migrate で今の形式に移す。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fixture, inproc } from './helpers';

test('古い形式（版なし、share、org、audience、day・time・date、session、平らな sections、taken_at、notes、parked）を migrate で移せ、dry-run は書かない', async (t) => {
  const old = fixture(t, 'legacy');
  const y = path.join(old, 'chiken.yaml');
  fs.writeFileSync(y, [
    'name: chiken', 'title: 古い形式', 'lead: 古い形式の設定。',
    'org:', '  title: 古い', '  replace:', '    - [(?i)(?<!日)本人, 参加者]', '  forbid: [private/]',
    'exports:',
    '  - {name: all-self, audience: self, title: chiken, problems: all, out: exports/all-self.html}',
    '  - {name: conf-team, audience: org, title: 組織向け, sources: [conf], problems: all, firsthand: true, out: exports/conf-team.html}',
    'sections:', '  now: 今の状態', '  check: 確かめること', '  reason: 効きそうな理由', '',
  ].join('\n'));
  const t1 = path.join(old, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md');
  fs.writeFileSync(t1, fs.readFileSync(t1, 'utf8').replace('take: ', 'taken_at: 2026-01-20\nnotes: [会場で聞いて腹落ちした]\ntake: '));
  const p = path.join(old, 'problems', fs.readdirSync(path.join(old, 'problems')).find((f) => f.startsWith('P03'))!);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('groups: [private]', 'share: self\nstatus: parked'));
  // 形式 5 までの priority.md は、前後の課題（up・down）を持っていた（ADR-0035 で文章だけにした）
  const prio = path.join(old, 'priority.md');
  fs.writeFileSync(prio, '---\ntext: [P01 から手を付ける]\nup: [P01]\ndown: [P02]\n---\n');
  const { cli, run } = inproc(old);
  const before = fs.readFileSync(y, 'utf8');
  await run('migrate', '--dry-run');
  assert.equal(fs.readFileSync(y, 'utf8'), before);
  assert.equal((await cli('build')).ok, false); // 古い形式のままでは書き出さない
  await run('migrate', '--offset', '+09:00');
  const after = fs.readFileSync(y, 'utf8');
  assert.match(after, /^format: 7/);
  assert.match(fs.readFileSync(prio, 'utf8'), /text: \[P01 から手を付ける\]/);
  assert.doesNotMatch(fs.readFileSync(prio, 'utf8'), /^(up|down):/m);
  assert.match(after, /sections:\n  problem:\n    now: 今の状態\n  action:\n    verify: 確かめること\n    why: 効きそうな理由/);
  const t1After = fs.readFileSync(t1, 'utf8');
  assert.match(t1After, /\ntakenAt: 2026-01-20\n/);
  assert.doesNotMatch(t1After, /^(taken_at|notes):/m);
  assert.match(t1After, /\{n: 4, text: 会場で聞いて腹落ちした, kind: impression, author: self\}/);
  assert.match(after, /rules:\n  team:/);
  assert.match(after, /exclude:/);
  assert.doesNotMatch(after, /audience|^org:/m);
  assert.match(fs.readFileSync(p, 'utf8'), /groups: \[private\]/);
  assert.doesNotMatch(fs.readFileSync(p, 'utf8'), /^status:/m); // 寝かせている課題は、向き合っている（書かない）にする
  const conf = path.join(old, 'sources', 'events', '2026-01 Example Conf');
  assert.match(fs.readFileSync(path.join(conf, 'D2-1100 Talk Two.md'), 'utf8'), /\nat: 2026-01-09T11:00\+09:00\n/);
  assert.doesNotMatch(fs.readFileSync(path.join(conf, 'D2-1100 Talk Two.md'), 'utf8'), /^(day|time|date):/m);
  assert.doesNotMatch(fs.readFileSync(path.join(conf, '_index.md'), 'utf8'), /^days:/m);
  const p1 = path.join(old, 'problems', fs.readdirSync(path.join(old, 'problems')).find((f) => f.startsWith('P01'))!);
  assert.match(fs.readFileSync(p1, 'utf8'), /\nfound: conf\/talk1\n/);
  await run('check');
  assert.match(await run('migrate'), /format is current/);
  // 値の一覧（vocab）: 足した媒体は核の値の振る舞いを継ぎ、値の一覧にない媒体は警告にとどめる
  fs.appendFileSync(y, 'vocab:\n  medium:\n    - {id: workshop, label: ワークショップ, icon: wrench, base: talk}\n');
  assert.equal((await cli('source', 'add', 'workshop', '--id', 'ws', '--title', '手を動かす', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-08T15:00+09:00')).ok, true);
  assert.equal((await cli('source', 'add', 'zine', '--id', 'z', '--title', 'x', '--taken', 'read')).ok, false);
  const ws = JSON.parse(await run('--json', 'show', 'conf/ws'));
  assert.ok(ws, 'show conf/ws');
  const n = path.join(conf, 'notes', '調べたこと.md');
  fs.writeFileSync(n, fs.readFileSync(n, 'utf8').replace('medium: note', 'medium: zine'));
  assert.match(await run('check'), /medium zine is not in the list of values/);
  await run('build');
  const html = fs.readFileSync(path.join(old, 'exports', 'all-self.html'), 'utf8');
  assert.match(html, /ワークショップ/);
  assert.match(html, /"at":"2026-01-08T15:00\+09:00"/);
});
