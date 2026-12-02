// CLI の約束: 名詞と動詞の形、JSON の封筒、終了コード、使い方の誤り、ヘルプ、読む命令。CLI のプロセスとして確かめるため、実際に起動する。

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, runner } from './helpers';

test('一覧と中身が読める', (t) => {
  const { json } = runner(fixture(t));
  assert.equal(json('problem', 'ls').length, 3);
  assert.equal(json('insight', 'ls').length, 6);
  assert.deepEqual(json('show', 'P02').before.map((l: { from: string }) => l.from), ['P01']);
});

test('CLI は名詞と動詞の形で、JSON の封筒と終了コードを約束どおりに返す（0.1 の書き方は受け付けない）', (t) => {
  const { cli, exec } = runner(fixture(t));
  const env = JSON.parse(exec('--json', 'problem', 'ls').out);
  assert.equal(env.version, 1);
  assert.equal(env.ok, true);
  assert.ok(Array.isArray(env.data));
  const nf = exec('--json', 'show', 'P99');
  assert.equal(nf.status, 2);
  assert.equal(JSON.parse(nf.out).error.code, 'not_found');
  const bad = exec('--json', 'problem', 'add', '--name', 'x', '--area', 'db', '--now', 'y');
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.out).error.code, 'usage'); // --origin を省けない
  const old = exec('link', 'P02', 'P01', '--kind', 'pre', '--reason', 'x');
  assert.equal(old.status, 1);
  assert.match(old.err, /--from/);
  const cyc = exec('--json', 'link', '--from', 'P02', '--to', 'P01', '--kind', 'pre', '--reason', '輪');
  assert.equal(cyc.status, 3);
  const ce = JSON.parse(cyc.out);
  assert.equal(ce.error.code, 'rolled_back');
  assert.ok(ce.check.findings.some((f: { code: string }) => f.code === 'cycle'));
  for (const old of [['ls', 'problems'], ['new', 'problem'], ['set', 'P01', 'status', 'parked'], ['merge', 'conf/talk1#1', 'conf/talk1#2']]) assert.equal(exec(...old).status, 1, old.join(' '));
  assert.match(exec('problem', 'add', '--help').out, /Examples:/);
  assert.equal(JSON.parse(exec('--json', 'problem', 'set', 'P02', 'groups', 'draft').out).data.changed, true);
  assert.equal(JSON.parse(exec('--json', 'problem', 'set', 'P02', 'groups', 'draft').out).data.changed, false);
  assert.ok(cli('problem', 'set', 'P02', 'groups', '').ok);
  assert.equal(exec('action', 'set', 'P02', 'kind', 'try').status, 1); // 種類の違う ID
  // 値はファイルの定義（schema/files.ts）で確かめ、書く前に止める
  const bo = exec('problem', 'set', 'P02', 'origin', 'someone');
  assert.equal(bo.status, 1);
  assert.match(bo.err, /origin must be one of: self, ai/);
  assert.match(exec('source', 'set', 'article1', 'at', '2026/01/01').err, /at has a wrong value: 2026\/01\/01 \(YYYY-MM-DD/);
  assert.match(exec('insight', 'set', 'article1#1', 'kind', 'rumor').err, /kind must be one of: fact, impression/);
});

test('誤りを黙って受け流さない', (t) => {
  const { cli } = runner(fixture(t));
  assert.equal(cli('insight', 'merge', 'conf/talk1#1', 'conf/talk1#1').ok, false);
  assert.equal(cli('problem', 'set', 'P01', 'kind', 'try').ok, false);
  assert.equal(cli('problem', 'rm', 'P01', 'P02').ok, false);
  assert.equal(cli('nosuchcommand').ok, false);
  assert.equal(cli('source', 'add', 'article', '--id', 'Bad Id', '--title', 't', '--taken', 'read').ok, false);
  assert.equal(cli('source', 'add', 'article', '--id', 'ok', '--title', 't', '--taken', 'read', '--at', '2026-13-45').ok, false);
  assert.match(cli('--version').out, /^\d+\.\d+\.\d+/);
});
