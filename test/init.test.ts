// 雛形（chiken init）: 新しいデータフォルダと、前からあるデータフォルダへの足し方。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ja } from '../schema/i18n/ja';
import { inproc, tempDir } from './helpers';

test('init で作った雛形は点検を通り、AI が手順へ辿れる AGENTS.md と CLAUDE.md を置く。前からあるデータフォルダには、ないものだけを置く', async (t) => {
  const dir = tempDir(t, 'init');
  const { run } = inproc(null);
  const { run: inDir } = inproc(dir);
  await run('init', dir);
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /`chiken agents`/);
  assert.equal(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8').trim(), '@AGENTS.md');
  await inDir('check');
  // 前からあるデータフォルダでは、ないものだけを置き、あるものは書き換えない。AGENTS.md に導線がなければ末尾に足す
  const initJson = async () => JSON.parse(await run('--json', 'init', dir)).data;
  const y = fs.readFileSync(path.join(dir, 'chiken.yaml'), 'utf8');
  fs.rmSync(path.join(dir, 'CLAUDE.md'));
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# My rules\n\n- Quote the original as is\n');
  assert.match(await inDir('check'), /AGENTS\.md does not point to chiken/);
  const r = (await initJson());
  assert.equal(r.created, false);
  assert.deepEqual(r.files, ['CLAUDE.md']);
  assert.deepEqual(r.appended, ['AGENTS.md']);
  assert.equal(fs.readFileSync(path.join(dir, 'chiken.yaml'), 'utf8'), y);
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /^# My rules\n\n- Quote the original as is\n\n.*`chiken agents`/);
  assert.doesNotMatch(await inDir('check'), /AGENTS\.md/);
  // もう一度流しても何も変えない
  assert.deepEqual([(await initJson()).files, (await initJson()).appended], [[], []]);
});

test('init --lang en は chiken.yaml に lang: en を書き、雛形の文を英語で書く。英語のデータフォルダは英語の見出しで本文を書き、読む', async (t) => {
  const dir = tempDir(t, 'init-en');
  const { run, exec } = inproc(null);
  const { run: inDir, json } = inproc(dir);
  await run('init', dir, '--lang', 'en');
  const yml = fs.readFileSync(path.join(dir, 'chiken.yaml'), 'utf8');
  assert.match(yml, /^lang: en$/m);
  assert.match(yml, /^lead: A map that connects/m);
  const areas = fs.readFileSync(path.join(dir, 'areas.md'), 'utf8');
  assert.match(areas, /name: My work/);
  assert.match(areas, /name: General/);
  assert.match(areas, /^# Areas$/m);
  assert.doesNotMatch(yml + areas, /[\u3040-\u30ff\u4e00-\u9fff]/);
  assert.match(await inDir('check'), /^0 errors/m);
  // 本文の見出しの既定は、データフォルダの lang の言葉
  const p = await json('problem', 'add', '--name', 'Slow releases', '--area', 'general', '--now', 'a', '--why', 'b', '--origin', 'self');
  assert.match(fs.readFileSync(path.join(dir, p.file), 'utf8'), /## Now\n\n- a\n\n## Why it is a problem\n\nb/);
  const a = await json('action', 'add', '--name', 'Try a release train', '--problem', p.id, '--kind', 'try', '--verify', 'v', '--until', 'u', '--why', 'w', '--origin', 'self');
  assert.match(fs.readFileSync(path.join(dir, a.file), 'utf8'), /## What to verify\n\nv\n\n## Done when\n\nu\n\n## Why it may work\n\nw/);
  assert.equal((await json('show', a.id)).verify, 'v');
  assert.deepEqual((await json('show', p.id)).now, ['a']);
  assert.doesNotMatch(await inDir('check'), /does not read the heading/);
  // 日本語の雛形は、今までどおり日本語で書き、lang: ja を書く
  const jaDir = tempDir(t, 'init-ja');
  await run('init', jaDir);
  assert.match(fs.readFileSync(path.join(jaDir, 'chiken.yaml'), 'utf8'), /^lang: ja$/m);
  assert.match(fs.readFileSync(path.join(jaDir, 'areas.md'), 'utf8'), new RegExp(`name: ${ja.init.area}`));
  // 知らない言葉は止める
  const fr = await exec('init', tempDir(t, 'init-fr'), '--lang', 'fr');
  assert.equal(fr.status, 1);
  assert.match(fr.err, /--lang must be one of: ja, en/);
});
