// エクスポート（chiken build・release）: グループと規則での除外、資料だけのインプットの知見（firsthand）、本文（body）、配る zip。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { unzipSync } from 'fflate';
import { catalogOf, langOf } from '../schema/i18n';
import { ja } from '../schema/i18n/ja';
import { fixture, inproc } from './helpers';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('エクスポートができ、規則とグループを当てたエクスポートは、資料だけのインプットの知見と private のものを外す', async (t) => {
  const { root, cli } = inproc(fixture(t));
  assert.ok((await cli('build')).ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const org = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  assert.match(self, /An insight from reading the slides only/);
  assert.doesNotMatch(org, /An insight from reading the slides only/);
  assert.match(org, /Example Conf/);
  assert.match(org, /rel="icon"/);
  for (const s of ['A personal problem', 'Trying it with personal tools']) {
    assert.match(self, new RegExp(s));
    assert.doesNotMatch(org, new RegExp(s));
  }
});

test('止める語は、画面のコードの中の語（訳の表など）では止めず、データに入った語でだけ止める', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const y = path.join(root, 'chiken.yaml');
  // A word only in the Japanese catalog of the screen. The data and the report of this English data folder do not have it
  const word = ja.sections.action.why;
  fs.writeFileSync(y, fs.readFileSync(y, 'utf8').replace('forbid: [private/, file://]', `forbid: [private/, file://, ${word}]`));
  assert.ok((await cli('build', 'conf-team')).ok);
  assert.ok(fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8').includes(word));
  // データに入った語では、今までどおり止める
  fs.writeFileSync(y, fs.readFileSync(y, 'utf8').replace(`${word}]`, 'Example Conf]'));
  assert.equal((await cli('build', 'conf-team')).ok, false);
});

test('インプットの本文を地図に入れ、ほかのインプットへのリンクを ID に解く。URL だけの本文は入れない。書き出しの body と規則で本文を絞る', async (t) => {
  const { root, cli } = inproc(fixture(t));
  assert.ok((await cli('build')).ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const team = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  const nobody = fs.readFileSync(path.join(root, 'exports', 'conf-nobody.html'), 'utf8');
  // vault の中から書いたパスも、データフォルダからの相対パスも解く。名前のないリンクには、リンク先の題を添える
  assert.match(self, /\[\[src:conf\/talk1\|the Talk One talk\]\]/);
  assert.match(self, /\[\[src:conf\/talk2\|[^\]]+\]\]/);
  assert.match(self, /\[\[daily\/2026-01-10\]\]/);
  assert.doesNotMatch(self, /https:\/\/example\.com\/schema-change/);
  // 規則を当てた書き出しは、言い換え、外す語の行を外し、ほかの wiki リンクを名前だけにする。インプットへのリンクは残す
  assert.match(team, /Collected the splitting cases that interested an attendee/);
  assert.doesNotMatch(team, /close to my own company/);
  assert.doesNotMatch(team, /daily\/2026-01-10/);
  assert.doesNotMatch(team, /file:\/\/\/tmp/);
  assert.match(team, /Company A/);
  assert.match(team, /\[\[src:conf\/talk1\|the Talk One talk\]\]/);
  assert.match(nobody, /Splitting cases at other companies/);
  assert.doesNotMatch(nobody, /Company A/);
  // グループで絞るのに body を書いていない書き出しは知らせる
  const yml = path.join(root, 'chiken.yaml');
  assert.doesNotMatch((await cli('--json', 'check')).out, /export_body/);
  fs.writeFileSync(yml, fs.readFileSync(yml, 'utf8').replace('    body: false\n', ''));
  assert.match((await cli('--json', 'check')).out, /export_body/);
});

test('release は配る zip を作り、中身を <名前>-site/ の下に置く。build --json の標準出力は JSON だけ', async (t) => {
  const { root, cli, exec } = inproc(fixture(t));
  // 書き出す前の release は、終了コード not_found で止まる
  fs.rmSync(path.join(root, '.chiken', 'release'), { recursive: true, force: true });
  assert.equal((await exec('release')).status, 2);
  const b = await exec('--json', 'build');
  assert.equal(b.status, 0, b.err);
  assert.ok(JSON.parse(b.out).data.exports.length > 0);
  // zip の中身はデータフォルダの .chiken/ の下で組み立てる
  assert.ok(fs.existsSync(path.join(root, '.chiken', 'release', 'conf-team', 'index.html')));
  const r = await cli('release');
  assert.ok(r.ok, r.out);
  const zip = path.join(root, 'exports', 'example-conf-site.zip');
  const names = Object.keys(unzipSync(fs.readFileSync(zip)));
  assert.ok(names.includes('example-conf-site/index.html'), names.join(', '));
  assert.ok(names.every((f) => f.startsWith('example-conf-site/') && !f.includes('\\') && !f.endsWith('release.json')));
});

test('lang: en のエクスポートは、画面のデータとレポートを英語で書く。ほかのエクスポートは日本語のまま', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const yml = path.join(root, 'chiken.yaml');
  // The fixture is English (lang: en), so this export switches to Japanese and the others stay English. The Japanese words come from the catalog
  fs.appendFileSync(yml, '  - name: conf-ja\n    title: Example Conf\n    sources: [conf]\n    problems: all\n    lang: ja\n    out: exports/conf-ja.html\n    release: {name: conf-ja, title: Example Conf, version: 2026.01.10}\n');
  const b = await cli('build');
  assert.ok(b.ok, b.out);
  const payloadOf = (html: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)![1]);
  const jaHtml = fs.readFileSync(path.join(root, 'exports', 'conf-ja.html'), 'utf8');
  const p = payloadOf(jaHtml);
  assert.match(jaHtml, /<html lang="ja">/);
  assert.equal(p.lang, 'ja');
  // 決まった言葉（側の名前・核の値の表示名・まとまりの種別）は日本語、使う人が書いたもの（まとまりの名前・領域の名前）はそのまま
  assert.equal(p.front.map, ja.side.problemsOf('Acme'));
  assert.equal(p.collections[0].kindLabel, ja.eventType.conference);
  assert.equal(p.collections[0].name, 'Example Conf');
  assert.equal(p.map.vocab.medium.find((e: { id: string }) => e.id === 'talk').label, ja.medium.talk);
  assert.ok(p.map.areas.some((a: { name: string }) => a.name === 'Architecture'));
  const report = fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-ja', 'report.md'), 'utf8');
  assert.match(report, new RegExp(`^## ${esc(ja.report.howToRead)}$`, 'm'));
  assert.match(report, new RegExp(`^- ${esc(ja.report.who)}: `, 'm'));
  assert.doesNotMatch(report, /How to read this report|Company and speaker/);
  // lang を書いていないエクスポートは、データフォルダの既定（英語）
  const enHtml = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  assert.match(enHtml, /<html lang="en">/);
  assert.equal(payloadOf(enHtml).lang, 'en');
  assert.equal(payloadOf(enHtml).front.map, 'Problems in Acme');
  assert.equal(payloadOf(enHtml).front.library, 'Library');
  assert.match(fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-team', 'report.md'), 'utf8'), /^## How to read this report$/m);
  // 知らない言葉は点検で止める
  fs.writeFileSync(yml, fs.readFileSync(yml, 'utf8').replace('    lang: ja\n', '    lang: fr\n'));
  assert.match((await cli('check')).out, /lang has a wrong value: fr/);
});

test('a data folder without lang is Japanese (the default language, ADR-0041)', () => {
  assert.equal(langOf(undefined), 'ja');
  assert.equal(catalogOf(undefined), ja);
  assert.equal(catalogOf('fr'), ja);
});
