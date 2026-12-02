// 点検（chiken check）の指摘: 例のデータフォルダが通ること、見せる範囲の綴りの誤り、読まない見出し。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { en } from '../schema/i18n/en';
import { fixture, REPO, inproc } from './helpers';

test('データフォルダが点検を通る', async (t) => {
  const { cli } = inproc(fixture(t));
  const r = await cli('check');
  assert.ok(r.ok, r.out);
});

test('README の例（examples/acme）は点検を通る', async () => {
  inproc(path.join(REPO, 'examples', 'acme')).run('check');
});

test('見せる範囲の綴りの誤りは、点検で止め、書き出さない', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const y = path.join(root, 'chiken.yaml');
  const orig = fs.readFileSync(y, 'utf8');
  fs.writeFileSync(y, orig.replace('exclude: [private]', 'exlude: [private]'));
  assert.equal((await cli('check')).ok, false);
  assert.equal((await cli('build')).ok, false);
  fs.writeFileSync(y, orig);
  const p = path.join(root, 'problems', fs.readdirSync(path.join(root, 'problems')).find((f) => f.startsWith('P03'))!);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('groups: [private]', 'group: [private]'));
  assert.equal((await cli('check')).ok, false);
  // もとからあるエラーでは、関係のない書き換えを止めない
  assert.ok((await cli('tag', 'conf/talk1#1', 'P02')).ok);
});

test('本文の見出しの言葉を chiken.yaml の sections で変えられ、読まない見出しは知らせる', async (t) => {
  const d = fixture(t);
  // The fixture is written with the default English headings (lang: en). Change them to words that are not the defaults
  fs.appendFileSync(path.join(d, 'chiken.yaml'), 'sections:\n  problem:\n    now: Today\n    why: Why\n  action:\n    verify: Verify\n    until: Until\n    why: Why it may work\n');
  for (const f of fs.readdirSync(path.join(d, 'problems'))) {
    const p = path.join(d, 'problems', f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(`## ${en.sections.problem.now}\n`, '## Today\n') + (f.startsWith('P01') ? '\n## Notes\n\n- not read\n' : ''));
  }
  const { run } = inproc(d);
  const out = await run('check');
  assert.match(out, /chiken does not read the heading "Notes"/);
  assert.doesNotMatch(out, /does not read the heading "Today"/);
  assert.match(out, /^0 errors/m);
  const made = JSON.parse(await run('--json', 'problem', 'add', '--name', 'A problem with custom headings', '--area', 'arch', '--now', 'a', '--why', 'b', '--origin', 'self')).data;
  assert.match(fs.readFileSync(path.join(d, made.file), 'utf8'), /## Today\n\n- a\n\n## Why\n\nb/);
  const act = JSON.parse(await run('--json', 'action', 'add', '--name', 'An action with custom headings', '--problem', made.id, '--kind', 'try', '--verify', 'v', '--until', 'u', '--why', 'w', '--origin', 'self')).data;
  assert.match(fs.readFileSync(path.join(d, act.file), 'utf8'), /## Verify\n\nv\n\n## Until\n\nu\n\n## Why it may work\n\nw/);
  const shown = JSON.parse(await run('--json', 'show', act.id));
  assert.equal(shown.version, 3);
  assert.equal(shown.data.verify, 'v');
  assert.deepEqual(shown.data.before, []);
});
