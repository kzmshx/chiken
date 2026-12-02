// 会場の写真の撮影時刻を thumbs/shots.json に残し、ファイルが変わらなければ読み直さない。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { SHOTS, shotTimes } from '../node/export/photos';

test('撮影時刻は shots.json から引き、大きさか更新日時が変わった写真だけ読み直す', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-photos-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const files = ['IMG_0001.jpg', 'IMG_0002.jpg'].map((n) => path.join(dir, n));
  for (const f of files) await sharp({ create: { width: 8, height: 8, channels: 3, background: '#888' } }).jpeg().toFile(f);
  const cacheFile = path.join(dir, 'thumbs', SHOTS);

  const first = await shotTimes(files, cacheFile);
  assert.equal(first.size, 2);
  const cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  assert.deepEqual(Object.keys(cache).sort(), ['IMG_0001.jpg', 'IMG_0002.jpg']);

  // 残した時刻を書き換えると、ファイルが変わっていなければその時刻が返る（読み直していない）
  const marked = '2001-02-03T04:05:06.000Z';
  cache['IMG_0001.jpg'].at = marked;
  fs.writeFileSync(cacheFile, JSON.stringify(cache));
  assert.equal((await shotTimes(files, cacheFile)).get(files[0])?.toISOString(), marked);

  // ファイルを書き換えると読み直す
  await sharp({ create: { width: 16, height: 16, channels: 3, background: '#111' } }).jpeg().toFile(files[0] + '.tmp');
  fs.renameSync(files[0] + '.tmp', files[0]);
  assert.notEqual((await shotTimes(files, cacheFile)).get(files[0])?.toISOString(), marked);

  // 消えた写真は残さない
  await shotTimes(files.slice(1), cacheFile);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(cacheFile, 'utf8'))), ['IMG_0002.jpg']);
});
