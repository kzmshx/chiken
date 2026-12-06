// The shooting times of venue photos are kept in thumbs/shots.json and not read again unless the file changes.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { coverThumb, SHOTS, shotTimes } from '../src/export/photos';

test('shooting times come from shots.json, and only photos whose size or modified time changed are read again', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-photos-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const files = ['IMG_0001.jpg', 'IMG_0002.jpg'].map((n) => path.join(dir, n));
  for (const f of files) await sharp({ create: { width: 8, height: 8, channels: 3, background: '#888' } }).jpeg().toFile(f);
  const cacheFile = path.join(dir, 'thumbs', SHOTS);

  const first = await shotTimes(files, cacheFile);
  assert.equal(first.size, 2);
  const cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  assert.deepEqual(Object.keys(cache).sort(), ['IMG_0001.jpg', 'IMG_0002.jpg']);

  // After rewriting a kept time, that time is returned while the file is unchanged (not read again)
  const marked = '2001-02-03T04:05:06.000Z';
  cache['IMG_0001.jpg'].at = marked;
  fs.writeFileSync(cacheFile, JSON.stringify(cache));
  assert.equal((await shotTimes(files, cacheFile)).get(files[0])?.toISOString(), marked);

  // Rewriting the file makes it read again
  await sharp({ create: { width: 16, height: 16, channels: 3, background: '#111' } }).jpeg().toFile(files[0] + '.tmp');
  fs.renameSync(files[0] + '.tmp', files[0]);
  assert.notEqual((await shotTimes(files, cacheFile)).get(files[0])?.toISOString(), marked);

  // Removed photos are dropped
  await shotTimes(files.slice(1), cacheFile);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(cacheFile, 'utf8'))), ['IMG_0002.jpg']);
});

test('a thumbnail is made again when the image is replaced, so an image painted over does not go out as the old one', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-thumbs-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'cover.png');
  const mean = async (f: string) => (await sharp(fs.readFileSync(f)).stats()).channels[0].mean;
  await sharp({ create: { width: 8, height: 8, channels: 3, background: '#ffffff' } }).png().toFile(file);
  const thumb = await coverThumb(file);
  assert.ok((await mean(thumb)) > 200);
  // Replaced in place a moment later, as an editor saves it
  await new Promise((ok) => setTimeout(ok, 20));
  await sharp({ create: { width: 8, height: 8, channels: 3, background: '#000000' } }).png().toFile(file + '.tmp');
  fs.renameSync(file + '.tmp', file);
  assert.equal(await coverThumb(file), thumb);
  assert.ok((await mean(thumb)) < 50);
});
