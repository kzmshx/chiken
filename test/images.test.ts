// The images of the material of a source (ADR-0054): source image keeps them in order in sources/images/, --remove drops one,
// source rm takes them with the note, the check warns about a missing one, and the export carries thumbnails and large views, not file paths

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { makePayload } from '../src/export/payload';
import { fixture, inproc } from './helpers';

const NOTE = path.join('sources', 'events', '2026-01 Example Conf', 'notes', 'Research.md');
const png = (color: string) => sharp({ create: { width: 64, height: 40, channels: 3, background: color } }).png().toBuffer();

test('source image adds images in order, numbers on from the largest kept, removes one by number or path, and source rm takes the rest', async (t) => {
  const { root, cli, json, run } = inproc(fixture(t));
  const note = () => fs.readFileSync(path.join(root, NOTE), 'utf8');
  const a = path.join(root, '..', 'a.png');
  const b = path.join(root, '..', 'b.jpg');
  fs.writeFileSync(a, await png('#336699'));
  fs.writeFileSync(b, await sharp(await png('#993366')).jpeg().toBuffer());
  const r = await json('source', 'image', 'conf/r1', a, b);
  assert.deepEqual(r.added, ['sources/images/conf-r1-03.png', 'sources/images/conf-r1-04.jpg']);
  assert.match(note(), /^images: \[sources\/images\/conf-r1-01\.png, sources\/images\/conf-r1-02\.png, sources\/images\/conf-r1-03\.png, sources\/images\/conf-r1-04\.jpg\]$/m);
  // Removing the second keeps the order and does not reuse its number
  await run('source', 'image', 'conf/r1', '--remove', '2');
  assert.ok(!fs.existsSync(path.join(root, 'sources', 'images', 'conf-r1-02.png')));
  await run('source', 'image', 'conf/r1', a);
  assert.deepEqual(readDataFolder(root).map.sources.find((s) => s.id === 'conf/r1')!.images!.map((f) => path.basename(f)), ['conf-r1-01.png', 'conf-r1-03.png', 'conf-r1-04.jpg', 'conf-r1-05.png']);
  await run('source', 'image', 'conf/r1', '--remove', 'sources/images/conf-r1-04.jpg');
  assert.doesNotMatch(note(), /conf-r1-04/);
  // Wrong uses stop without writing
  assert.equal((await cli('source', 'image', 'conf/r1', '--remove', '9')).ok, false);
  assert.equal((await cli('source', 'image', 'conf/r1', path.join(root, 'chiken.yaml'))).ok, false);
  assert.equal((await cli('source', 'image', 'conf/r1')).ok, false);
  // Removing the source takes its images
  await run('source', 'rm', 'conf/r1', '--force');
  assert.deepEqual(fs.readdirSync(path.join(root, 'sources', 'images')).filter((f) => f.startsWith('conf-r1')), []);
});

test('a missing image is a warning, and the export carries thumbnails and large views instead of the files', async (t) => {
  const root = fixture(t);
  const v = readDataFolder(root);
  const e = v.config.exports[0];
  const { payload, used } = await makePayload(v, e, new Map(), (abs) => path.relative(root, abs).split(path.sep).join('/'), () => {});
  const s = payload.map.sources.find((x) => x.id === 'conf/r1')!;
  assert.equal(s.images, undefined);
  assert.deepEqual(s.pictures, [
    { t: 'sources/images/thumbs/conf-r1-01_t.jpg', f: 'sources/images/thumbs/conf-r1-01_f.jpg' },
    { t: 'sources/images/thumbs/conf-r1-02_t.jpg', f: 'sources/images/thumbs/conf-r1-02_f.jpg' },
  ]);
  assert.ok(used.has(path.join(root, 'sources', 'images', 'thumbs', 'conf-r1-02_f.jpg')));
  fs.rmSync(path.join(root, 'sources', 'images', 'conf-r1-02.png'));
  const w = readDataFolder(root);
  assert.deepEqual(w.map.sources.find((x) => x.id === 'conf/r1')!.images!.map((f) => path.basename(f)), ['conf-r1-01.png']);
  assert.ok(w.issues.some((i) => i.code === 'missing_image'));
});
