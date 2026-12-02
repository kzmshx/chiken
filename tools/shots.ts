// 画面を撮る道具。例のデータフォルダ（か --root のデータフォルダ）を serve で開き、場面と詳細の欄を、ライトとダーク、幅 1000・1280・1600 で 1 回で撮る。
// 撮った画像は 1 枚ずつ残し、色と幅の組ごとに 1 枚の一覧（sheet-<色>-<幅>.png）にまとめる。見るのは一覧で、気になったところだけ 1 枚を開く。
// 時間では待たない。画面がデータを読んだ印（html の data-ready）と、書き戻し中の印（data-busy）がないことを待つ。
//
//   pnpm shots                                   例のデータの写しを、編集モードで撮る
//   pnpm shots --root <データフォルダ> --view      見るだけの画面で撮る（データフォルダは書き換えない）
//   pnpm shots --html <書き出した HTML>            書き出した 1 枚の HTML を撮る（ID は --root のデータフォルダから取る）
//   pnpm shots --only plist:P01,alist:A001 --widths 1280 --schemes light
//   pnpm shots --lang ja                         shoot the copy of the example data in another language (lang in its chiken.yaml)
//
// 画面のブラウザは、手元の Chrome を使う（なければ Playwright のブラウザ）。出力は --out（既定は .cache/shots）

import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright-core';
import sharp from 'sharp';
import { CACHE, REPO } from '../node/lib/paths';
import YAML from 'yaml';
import { catalogOf, isLang, LANGS } from '../schema/i18n';

const argv = process.argv.slice(2);
const flag = (k: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
const has = (k: string) => argv.includes(`--${k}`);
const list = (k: string, d: string[]) => flag(k)?.split(',').filter(Boolean) ?? d;

const out = path.resolve(flag('out') ?? path.join(CACHE, 'shots'));
const widths = list('widths', ['1000', '1280', '1600']).map(Number);
const schemes = list('schemes', ['light', 'dark']) as ('light' | 'dark')[];
const edit = !has('view');
const port = Number(flag('port') ?? 5290);
const html = flag('html');
const base = html ? pathToFileURL(path.resolve(html)).href : `http://127.0.0.1:${port}/`;

// データフォルダ。渡されなければ例のデータを写して使う（編集モードで書き換えても例は汚れない）
const temp = !flag('root');
const root = !temp ? path.resolve(flag('root')!) : (() => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-shots-'));
  fs.cpSync(path.join(REPO, 'test', 'fixtures', 'root'), d, { recursive: true });
  return d;
})();

// The language of the screen. Only for the copy of the example data, so that a data folder passed with --root is never rewritten
const lang = flag('lang');
if (lang) {
  if (!temp) {
    console.error('shots: --lang works only on the copy of the example data. Set lang in chiken.yaml of the data folder instead');
    process.exit(1);
  }
  if (!isLang(lang)) {
    console.error(`shots: --lang takes one of ${LANGS.join(', ')}`);
    process.exit(1);
  }
  // The body headings follow lang, so keep reading the headings the copy was written with (sections in chiken.yaml)
  const y = path.join(root, 'chiken.yaml');
  const doc = YAML.parseDocument(fs.readFileSync(y, 'utf8'));
  const written = catalogOf(doc.get('lang'));
  doc.set('lang', lang);
  if (!doc.has('sections')) doc.set('sections', written.sections);
  fs.writeFileSync(y, doc.toString());
}

const cli = (...a: string[]) => new Promise<string>((ok, ng) => {
  const p = spawn(process.execPath, ['--import', 'tsx', path.join(REPO, 'node', 'cli.ts'), '--root', root, ...a], { cwd: REPO });
  let s = '';
  p.stdout.on('data', (c) => { s += c; });
  p.on('close', (code) => (code === 0 ? ok(s) : ng(new Error(`chiken ${a.join(' ')} exited with ${code}`))));
});
const firstId = async (...a: string[]) => {
  const d = JSON.parse(await cli('--json', ...a)).data;
  const xs = (Array.isArray(d) ? d : Object.values(d).find(Array.isArray) ?? []) as { id: string }[];
  return xs[0]?.id;
};

// 撮るもの。場面とページ、それから選んだ状態（詳細の欄）。ID はデータの最初のもの
async function targets(): Promise<[string, string][]> {
  const [g, p, a, ap, s] = await Promise.all([firstId('goal', 'ls'), firstId('problem', 'ls'), firstId('action', 'ls'), firstId('approach', 'ls'), firstId('source', 'ls')]);
  const pages: [string, string][] = ['home', 'goals', 'plan', 'now', 'plist', 'pboard', 'pmap', 'alist', 'aboard', 'amap', 'sources', 'insights'].map((m) => [m, m]);
  const picked: [string, string | undefined][] = [['goal', g && `goals:${g}`], ['problem', p && `plist:${p}`], ['approach', ap && `plist:${ap}`], ['action', a && `alist:${a}`], ['source', s && `sources:${s}`]];
  const all = [...pages, ...picked.filter((x): x is [string, string] => !!x[1])];
  const only = flag('only')?.split(',');
  return only ? only.map((h): [string, string] => [h.replace(':', '-'), h]) : all;
}

async function startServer(): Promise<ChildProcess> {
  const p = spawn(process.execPath, ['--import', 'tsx', path.join(REPO, 'node', 'cli.ts'), '--root', root, 'serve', '--port', String(port), ...(edit ? ['--edit'] : [])], { cwd: REPO });
  await new Promise<void>((ok, ng) => {
    const t = setTimeout(() => ng(new Error('the server did not start in 60 s')), 60_000);
    p.stdout.on('data', (c) => { if (String(c).includes('http://')) { clearTimeout(t); ok(); } });
    p.on('close', (code) => ng(new Error(`the server stopped (${code})`)));
  });
  return p;
}

// 画面が落ち着くのを待つ: データを読んだ、書き戻していない、2 回描いた
const settle = (page: Page) => page.waitForFunction(() => !!document.documentElement.dataset.ready && !document.documentElement.hasAttribute('data-busy'))
  .then(() => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))));

async function launch(): Promise<Browser> {
  try { return await chromium.launch({ channel: 'chrome' }); } catch { return chromium.launch(); }
}

// 一覧: 1 枚を幅 480 に縮め、4 列に並べ、上に名前を書く
async function sheet(files: [string, string][], file: string) {
  const W = 480, COLS = 4, LABEL = 28, GAP = 12;
  const tiles = await Promise.all(files.map(async ([name, f]) => {
    const img = sharp(f).resize({ width: W });
    const buf = await img.png().toBuffer();
    const { height = 0 } = await sharp(buf).metadata();
    return { name, buf, height };
  }));
  const rowH = Math.max(...tiles.map((t) => t.height)) + LABEL + GAP;
  const rows = Math.ceil(tiles.length / COLS);
  const width = COLS * (W + GAP) + GAP;
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const composite = tiles.flatMap((t, i) => {
    const x = GAP + (i % COLS) * (W + GAP);
    const y = GAP + Math.floor(i / COLS) * rowH;
    const label = Buffer.from(`<svg width="${W}" height="${LABEL}"><text x="0" y="19" font-family="sans-serif" font-size="16" fill="#333">${esc(t.name)}</text></svg>`);
    return [{ input: label, left: x, top: y }, { input: t.buf, left: x, top: y + LABEL }];
  });
  await sharp({ create: { width, height: rows * rowH + GAP, channels: 3, background: '#d8d8d4' } }).composite(composite).png().toFile(file);
}

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  const list = await targets();
  const server = html ? undefined : await startServer();
  const browser = await launch();
  const errors: string[] = [];
  const sheets: string[] = [];
  try {
    for (const scheme of schemes) {
      for (const width of widths) {
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
        const page = await ctx.newPage();
        page.on('console', (m) => { if (m.type() === 'error') errors.push(`${scheme} ${width} ${page.url()}: ${m.text()}`); });
        page.on('pageerror', (e) => errors.push(`${scheme} ${width} ${page.url()}: ${e.message}`));
        await page.goto(`${base}#${list[0][1]}`);
        await settle(page);
        const shots: [string, string][] = [];
        for (const [name, hash] of list) {
          await page.evaluate((h) => { location.hash = h; }, hash);
          await settle(page);
          const f = path.join(out, `${scheme}-${width}-${name}.png`);
          await page.screenshot({ path: f });
          shots.push([name, f]);
        }
        const s = path.join(out, `sheet-${scheme}-${width}.png`);
        await sheet(shots, s);
        sheets.push(s);
        console.error(`${scheme} ${width}: ${shots.length} shots (${Math.round((Date.now() - t0) / 1000)} s)`);
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    server?.kill();
    if (temp) fs.rmSync(root, { recursive: true, force: true });
  }
  console.log(JSON.stringify({ root: temp ? '(a copy of test/fixtures/root, removed)' : root, out, shots: list.length * schemes.length * widths.length, seconds: Math.round((Date.now() - t0) / 100) / 10, sheets, errors }, null, 2));
  if (errors.length) process.exitCode = 1;
}

void main();
