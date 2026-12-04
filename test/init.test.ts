// The scaffold (chiken init): a new data folder, and what is added to an existing one.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ja } from '../src/i18n/ja';
import { inproc, tempDir } from './helpers';

test('the scaffold from init passes the check and has AGENTS.md and CLAUDE.md that lead AI to the instructions; in an existing data folder only missing files are added', async (t) => {
  const dir = tempDir(t, 'init');
  const { run } = inproc(null);
  const { run: inDir } = inproc(dir);
  await run('init', dir);
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /`chiken agents`/);
  assert.equal(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8').trim(), '@AGENTS.md');
  await inDir('check');
  // In an existing data folder, only missing files are added and existing ones are not rewritten. Without a pointer in AGENTS.md, one is appended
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
  // Running it again changes nothing
  assert.deepEqual([(await initJson()).files, (await initJson()).appended], [[], []]);
});

test('init --written-in en writes writtenIn: en to chiken.yaml and the scaffold text in English; an English data folder writes and reads bodies with English headings', async (t) => {
  const dir = tempDir(t, 'init-en');
  const { run, exec } = inproc(null);
  const { run: inDir, json } = inproc(dir);
  await run('init', dir, '--written-in', 'en');
  const yml = fs.readFileSync(path.join(dir, 'chiken.yaml'), 'utf8');
  assert.match(yml, /^writtenIn: en$/m);
  assert.doesNotMatch(yml, /^lang:/m); // the screen follows writtenIn
  assert.match(yml, /^lead: A map that connects/m);
  const areas = fs.readFileSync(path.join(dir, 'areas.md'), 'utf8');
  assert.match(areas, /name: My work/);
  assert.match(areas, /name: General/);
  assert.match(areas, /^# Areas$/m);
  assert.doesNotMatch(yml + areas, /[\u3040-\u30ff\u4e00-\u9fff]/);
  assert.match(await inDir('check'), /^0 errors/m);
  // The default body headings are in the language the data folder is written in
  const p = await json('problem', 'add', '--name', 'Slow releases', '--area', 'general', '--now', 'a', '--why', 'b', '--origin', 'self');
  assert.match(fs.readFileSync(path.join(dir, p.file), 'utf8'), /## Now\n\n- a\n\n## Why it is a problem\n\nb/);
  const a = await json('action', 'add', '--name', 'Try a release train', '--problem', p.id, '--kind', 'try', '--verify', 'v', '--until', 'u', '--why', 'w', '--origin', 'self');
  assert.match(fs.readFileSync(path.join(dir, a.file), 'utf8'), /## What to verify\n\nv\n\n## Done when\n\nu\n\n## Why it may work\n\nw/);
  assert.equal((await json('show', a.id)).verify, 'v');
  assert.deepEqual((await json('show', p.id)).now, ['a']);
  assert.doesNotMatch(await inDir('check'), /does not read the heading/);
  // The default scaffold is still written in Japanese, with writtenIn: ja
  const jaDir = tempDir(t, 'init-ja');
  await run('init', jaDir);
  assert.match(fs.readFileSync(path.join(jaDir, 'chiken.yaml'), 'utf8'), /^writtenIn: ja$/m);
  assert.match(fs.readFileSync(path.join(jaDir, 'areas.md'), 'utf8'), new RegExp(`name: ${ja.init.area}`));
  // An unknown language is rejected
  const fr = await exec('init', tempDir(t, 'init-fr'), '--written-in', 'fr');
  assert.equal(fr.status, 1);
  assert.match(fr.err, /--written-in must be one of: ja, en/);
});
