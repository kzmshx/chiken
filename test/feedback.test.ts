// chiken 自体へのフィードバック（ADR-0030）: 下書き、データフォルダの語の検出、出せないときの URL。
// 本当の issue を作らないよう、--submit を流すテストは PATH を空のフォルダにして gh を見えなくする

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fixture, inproc, tempDir } from './helpers';

test('フィードバックは --submit がなければ下書きを出すだけで、版と環境を本文に足す', async (t) => {
  const { json } = inproc(fixture(t));
  const d = await json('feedback', '--kind', 'request', '--title', 'Show the capacity in goal ls', '--body', 'It would help to see what remains of the capacity next to each goal.');
  assert.equal(d.submitted, false);
  assert.deepEqual(d.labels, ['feedback', 'enhancement']);
  assert.equal(d.repo, 'kzmshx/chiken');
  assert.match(d.body, /^- chiken: \d+\.\d+\.\d+$/m);
  assert.match(d.body, /^- data folder format: 7 \(this chiken reads 7\)$/m);
  assert.deepEqual(d.leaks, []);
});

test('データフォルダの名前や止める語やパスを含む下書きは、--submit でも出さない', async (t) => {
  const root = fixture(t);
  const empty = tempDir(t, 'nogh');
  const { json, exec } = inproc(root, { PATH: empty });
  const body = 'Folding failed for the action "Try retries in the test environment" in private/notes.';
  const d = await json('feedback', '--title', 'fold fails', '--body', body);
  assert.ok(d.leaks.includes('Try retries in the test environment'));
  assert.ok(d.leaks.includes('private/'));
  const r = await exec('--json', 'feedback', '--title', 'fold fails', '--body', body, '--submit');
  assert.equal(r.status, 1);
  assert.equal(JSON.parse(r.out).error.code, 'invalid');
  const f = path.join(empty, 'draft.md');
  fs.writeFileSync(f, `It broke under ${root}.`);
  assert.ok((await json('feedback', '--title', 'path', '--body-file', f)).leaks.includes(root));
});

test('gh で出せないときは、中身を埋めた issue の URL を返す', async (t) => {
  const empty = tempDir(t, 'nogh');
  const { json, exec } = inproc(fixture(t), { PATH: empty });
  const d = await json('feedback', '--kind', 'docs', '--title', 'Typo in data-layout', '--body', 'The milestones example misses a comma.', '--submit');
  assert.equal(d.submitted, false);
  assert.equal(d.via, 'url');
  const u = new URL(d.url);
  assert.equal(`${u.origin}${u.pathname}`, 'https://github.com/kzmshx/chiken/issues/new');
  assert.equal(u.searchParams.get('title'), 'Typo in data-layout');
  assert.equal(u.searchParams.get('labels'), 'feedback,documentation');
  assert.equal((await exec('feedback', '--title', 'x', '--body', 'y', '--kind', 'rant')).status, 1);
  assert.equal((await exec('feedback', '--title', 'x')).status, 1);
});
