// The picture of a source (ADR-0050): source cover takes it from a file, an image URL or the og:image of the page, keeps it in sources/covers/,
// and the export loads its thumbnail. The pages are served by a local server; nothing leaves the machine.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { metaImage } from '../src/cli/cover';
import { fixture, inproc } from './helpers';

const NOTE = path.join('sources', 'items', '2026', 'Online schema changes.md');
const png = (color: string) => sharp({ create: { width: 64, height: 40, channels: 3, background: color } }).png().toBuffer();

async function site(t: { after: (fn: () => void) => void }, pages: Record<string, { type: string; body: string | Buffer }>) {
  const server = http.createServer((req, res) => {
    const p = pages[req.url ?? ''];
    if (!p) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': p.type });
    res.end(p.body);
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

test('metaImage finds og:image, then twitter:image, in either attribute order, against the page URL', () => {
  assert.equal(metaImage('<meta content="/a.png" property="og:image">', 'https://example.com/post/1'), 'https://example.com/a.png');
  assert.equal(metaImage("<meta name='twitter:image' content='b.jpg'><meta property='og:title' content='x'>", 'https://example.com/post/'), 'https://example.com/post/b.jpg');
  assert.equal(metaImage('<meta property="og:image" content="https://cdn.example.com/c.jpg?w=1&amp;h=2"><meta name="twitter:image" content="d.jpg">', 'https://example.com/'), 'https://cdn.example.com/c.jpg?w=1&h=2');
  assert.equal(metaImage('<meta property="og:title" content="no picture">', 'https://example.com/'), undefined);
});

test('source cover takes the og:image of the url, replaces it from a file, and source rm removes it', async (t) => {
  const { root, cli, json, run } = inproc(fixture(t));
  // The example article already has a cover; start from none
  fs.rmSync(path.join(root, 'sources', 'covers'), { recursive: true, force: true });
  fs.writeFileSync(path.join(root, NOTE), fs.readFileSync(path.join(root, NOTE), 'utf8').replace(/^cover: .*\n/m, ''));
  const base = await site(t, {
    '/post': { type: 'text/html; charset=utf-8', body: '<html><head><meta property="og:image" content="/img/cover.jpg"></head></html>' },
    '/img/cover.jpg': { type: 'image/jpeg', body: await sharp(await png('#336699')).jpeg().toBuffer() },
    '/bare': { type: 'text/html', body: '<html><head><title>No picture</title></head></html>' },
  });
  await run('source', 'set', 'article1', 'url', `${base}/post`);
  const r = await json('source', 'cover', 'article1');
  assert.equal(r.cover, 'sources/covers/article1.jpg');
  assert.equal(r.changed, true);
  assert.ok(fs.existsSync(path.join(root, 'sources', 'covers', 'article1.jpg')));
  assert.match(fs.readFileSync(path.join(root, NOTE), 'utf8'), /^cover: sources\/covers\/article1\.jpg$/m);
  // A png from a file replaces the jpg
  const file = path.join(root, '..', 'cover.png');
  fs.writeFileSync(file, await png('#993366'));
  await run('source', 'cover', 'article1', '--image', file);
  assert.ok(!fs.existsSync(path.join(root, 'sources', 'covers', 'article1.jpg')));
  assert.match(fs.readFileSync(path.join(root, NOTE), 'utf8'), /^cover: sources\/covers\/article1\.png$/m);
  // A page without a picture, and a file that is not a picture, stop without writing
  await run('source', 'set', 'article1', 'url', `${base}/bare`);
  const bare = await cli('source', 'cover', 'article1');
  assert.equal(bare.ok, false);
  assert.match(bare.out, /no og:image or twitter:image/);
  const txt = path.join(root, '..', 'cover.txt');
  fs.writeFileSync(txt, 'not a picture');
  assert.equal((await cli('source', 'cover', 'article1', '--image', txt)).ok, false);
  assert.match(fs.readFileSync(path.join(root, NOTE), 'utf8'), /^cover: sources\/covers\/article1\.png$/m);
  // The check warns when the picture is gone
  fs.rmSync(path.join(root, 'sources', 'covers', 'article1.png'));
  assert.match(await run('check'), /the cover sources\/covers\/article1\.png does not exist/);
  await run('source', 'cover', 'article1', '--image', file);
  await run('source', 'rm', 'article1');
  assert.ok(!fs.existsSync(path.join(root, 'sources', 'covers', 'article1.png')));
});

test('the export loads the thumbnail of the cover, and leaves it out of the report', async (t) => {
  const { root, run } = inproc(fixture(t));
  // Give the export that shows everything a zip, so that the report and the zip cover the article
  const cfg = path.join(root, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace('    out: exports/all-self.html\n', '    out: exports/all-self.html\n    release: {name: all, title: All, version: 2026.01.10}\n'));
  await run('build');
  const html = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  assert.match(html, /"cover":"\.\.\/sources\/covers\/thumbs\/article1_t\.jpg"/);
  assert.ok(fs.existsSync(path.join(root, 'sources', 'covers', 'thumbs', 'article1_t.jpg')));
  const reports = fs.readdirSync(path.join(root, '.chiken', 'release'), { recursive: true }).map(String).filter((f) => f.endsWith('.md') || f.endsWith('.json'));
  assert.ok(fs.existsSync(path.join(root, '.chiken', 'release', 'all-self', 'assets', 'article1_t.jpg')));
  assert.match(fs.readFileSync(path.join(root, '.chiken', 'release', 'all-self', 'index.html'), 'utf8'), /"cover":"assets\/article1_t\.jpg"/);
  assert.ok(reports.length > 0);
  for (const f of reports) assert.doesNotMatch(fs.readFileSync(path.join(root, '.chiken', 'release', f), 'utf8'), /covers\//);
});
