// エクスポート（chiken build・release）: グループと規則での除外、資料だけのインプットの知見（firsthand）、本文（body）、配る zip。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { unzipSync } from 'fflate';
import { fixture, runner } from './helpers';

test('エクスポートができ、規則とグループを当てたエクスポートは、資料だけのインプットの知見と private のものを外す', (t) => {
  const { root, cli } = runner(fixture(t));
  assert.ok(cli('build').ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const org = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  assert.match(self, /資料だけ読んだ知見/);
  assert.doesNotMatch(org, /資料だけ読んだ知見/);
  assert.match(org, /Example Conf/);
  assert.match(org, /rel="icon"/);
  for (const s of ['個人の課題', '個人の道具で試す話']) {
    assert.match(self, new RegExp(s));
    assert.doesNotMatch(org, new RegExp(s));
  }
});

test('インプットの本文を地図に入れ、ほかのインプットへのリンクを ID に解く。URL だけの本文は入れない。書き出しの body と規則で本文を絞る', (t) => {
  const { root, cli } = runner(fixture(t));
  assert.ok(cli('build').ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const team = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  const nobody = fs.readFileSync(path.join(root, 'exports', 'conf-nobody.html'), 'utf8');
  // vault の中から書いたパスも、データフォルダからの相対パスも解く。名前のないリンクには、リンク先の題を添える
  assert.match(self, /\[\[src:conf\/talk1\|Talk One の講演\]\]/);
  assert.match(self, /\[\[src:conf\/talk2\|[^\]]+\]\]/);
  assert.match(self, /\[\[daily\/2026-01-10\]\]/);
  assert.doesNotMatch(self, /https:\/\/example\.com\/schema-change/);
  // 規則を当てた書き出しは、言い換え、外す語の行を外し、ほかの wiki リンクを名前だけにする。インプットへのリンクは残す
  assert.match(team, /参加者が気になった切り出しの事例/);
  assert.doesNotMatch(team, /自分の会社に近い事例/);
  assert.doesNotMatch(team, /daily\/2026-01-10/);
  assert.doesNotMatch(team, /file:\/\/\/tmp/);
  assert.match(team, /A 社/);
  assert.match(team, /\[\[src:conf\/talk1\|Talk One の講演\]\]/);
  assert.match(nobody, /切り出しの他社事例/);
  assert.doesNotMatch(nobody, /A 社/);
  // グループで絞るのに body を書いていない書き出しは知らせる
  const yml = path.join(root, 'chiken.yaml');
  assert.doesNotMatch(cli('--json', 'check').out, /export_body/);
  fs.writeFileSync(yml, fs.readFileSync(yml, 'utf8').replace('    body: false\n', ''));
  assert.match(cli('--json', 'check').out, /export_body/);
});

test('release は配る zip を作り、中身を <名前>-site/ の下に置く。build --json の標準出力は JSON だけ', (t) => {
  const { root, cli, exec } = runner(fixture(t));
  // 書き出す前の release は、終了コード not_found で止まる
  fs.rmSync(path.join(root, '.chiken', 'release'), { recursive: true, force: true });
  assert.equal(exec('release').status, 2);
  const b = exec('--json', 'build');
  assert.equal(b.status, 0, b.err);
  assert.ok(JSON.parse(b.out).data.exports.length > 0);
  // zip の中身はデータフォルダの .chiken/ の下で組み立てる
  assert.ok(fs.existsSync(path.join(root, '.chiken', 'release', 'conf-team', 'index.html')));
  const r = cli('release');
  assert.ok(r.ok, r.out);
  const zip = path.join(root, 'exports', 'example-conf-site.zip');
  const names = Object.keys(unzipSync(fs.readFileSync(zip)));
  assert.ok(names.includes('example-conf-site/index.html'), names.join(', '));
  assert.ok(names.every((f) => f.startsWith('example-conf-site/') && !f.includes('\\') && !f.endsWith('release.json')));
});
