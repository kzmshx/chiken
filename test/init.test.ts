// 雛形（chiken init）: 新しいデータフォルダと、前からあるデータフォルダへの足し方。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { runner, tempDir } from './helpers';

test('init で作った雛形は点検を通り、AI が手順へ辿れる AGENTS.md と CLAUDE.md を置く。前からあるデータフォルダには、ないものだけを置く', (t) => {
  const dir = tempDir(t, 'init');
  const { run } = runner(null);
  const { run: inDir } = runner(dir);
  run('init', dir);
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /`chiken agents`/);
  assert.equal(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8').trim(), '@AGENTS.md');
  inDir('check');
  // 前からあるデータフォルダでは、ないものだけを置き、あるものは書き換えない。AGENTS.md に導線がなければ末尾に足す
  const initJson = () => JSON.parse(run('--json', 'init', dir)).data;
  const y = fs.readFileSync(path.join(dir, 'chiken.yaml'), 'utf8');
  fs.rmSync(path.join(dir, 'CLAUDE.md'));
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# 自分の決まり\n\n- 引用は原文のまま\n');
  assert.match(inDir('check'), /AGENTS\.md does not point to chiken/);
  const r = initJson();
  assert.equal(r.created, false);
  assert.deepEqual(r.files, ['CLAUDE.md']);
  assert.deepEqual(r.appended, ['AGENTS.md']);
  assert.equal(fs.readFileSync(path.join(dir, 'chiken.yaml'), 'utf8'), y);
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /^# 自分の決まり\n\n- 引用は原文のまま\n\n.*`chiken agents`/);
  assert.doesNotMatch(inDir('check'), /AGENTS\.md/);
  // もう一度流しても何も変えない
  assert.deepEqual([initJson().files, initJson().appended], [[], []]);
});
