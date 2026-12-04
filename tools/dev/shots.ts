// Takes screenshots of the screen. Opens the example data folder (or the data folder of --folder) with serve, and shoots the scenes and the detail panel in light and dark, at widths 1000, 1280 and 1600, in one run.
// Keeps each image, and puts them together into one contact sheet per color and width (sheet-<color>-<width>.png). Look at the sheets, and open single images only where needed.
// Does not wait on time. Waits for the mark that the screen has read the data (data-ready on html) and for no mark of writing back (data-busy).
//
//   pnpm shots                                   shoot a copy of the example data in edit mode
//   pnpm shots --folder <data folder> --view       shoot the view-only screen (does not write the data folder)
//   pnpm shots --html <exported HTML>            shoot one exported HTML file (IDs come from the data folder of --folder)
//   pnpm shots --only plist:P01,alist:A001 --widths 1280 --schemes light
//   pnpm shots --lang ja                         shoot the copy of the example data in another language (lang in its chiken.yaml)
//   pnpm shots --filters side                    shoot the map scene with the filters kept open as a column (ADR-0061)
//   pnpm shots --group-by area                   shoot the map scene grouped by area (ADR-0051)
//   pnpm shots --folder examples/acme --view --only pdiagram:P07 --widths 1200 --height 680 --scale 2 --schemes light --out .cache/readme
//                                                the image of the README (copy light-1200-pdiagram-P07.png to docs/images/map.png)
//
// Uses the local Chrome as the browser (the Playwright browser if there is none). Output goes to --out (default .cache/shots)

import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright-core';
import sharp from 'sharp';
import { CACHE, REPO } from '../../src/runtime/paths';
import YAML from 'yaml';
import { isLang, LANGS } from '../../src/i18n';

const argv = process.argv.slice(2);
const flag = (k: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
const has = (k: string) => argv.includes(`--${k}`);
const list = (k: string, d: string[]) => flag(k)?.split(',').filter(Boolean) ?? d;

const out = path.resolve(flag('out') ?? path.join(CACHE, 'shots'));
const widths = list('widths', ['1000', '1280', '1600']).map(Number);
const schemes = list('schemes', ['light', 'dark']) as ('light' | 'dark')[];
const height = Number(flag('height') ?? 900);
const scale = Number(flag('scale') ?? 1);
const edit = !has('view');
const port = Number(flag('port') ?? 5290);
const html = flag('html');
const base = html ? pathToFileURL(path.resolve(html)).href : `http://127.0.0.1:${port}/`;

// The data folder. Without one, a copy of the example data is used (so edit mode does not change the example)
const temp = !flag('folder');
const root = !temp ? path.resolve(flag('folder')!) : (() => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-shots-'));
  fs.cpSync(path.join(REPO, 'test', 'fixtures', 'root'), d, { recursive: true });
  return d;
})();

// The language of the screen. Only for the copy of the example data, so that a data folder passed with --folder is never rewritten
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
  // lang changes only the screen; the headings are read in writtenIn (ADR-0056)
  const y = path.join(root, 'chiken.yaml');
  const doc = YAML.parseDocument(fs.readFileSync(y, 'utf8'));
  doc.set('lang', lang);
  fs.writeFileSync(y, doc.toString());
}

const cli = (...a: string[]) => new Promise<string>((ok, ng) => {
  const p = spawn(process.execPath, ['--import', 'tsx', path.join(REPO, 'src', 'cli', 'bin.ts'), '--folder', root, ...a], { cwd: REPO });
  let s = '';
  p.stdout.on('data', (c) => { s += c; });
  p.on('close', (code) => (code === 0 ? ok(s) : ng(new Error(`chiken ${a.join(' ')} exited with ${code}`))));
});
const firstId = async (...a: string[]) => {
  const d = JSON.parse(await cli('--json', ...a)).data;
  const xs = (Array.isArray(d) ? d : Object.values(d).find(Array.isArray) ?? []) as { id: string }[];
  return xs[0]?.id;
};

// What to shoot: the scenes and pages, then selected states (the detail panel). IDs are the first ones in the data
async function targets(): Promise<[string, string][]> {
  const [g, p, a, ap, s, q] = await Promise.all([firstId('goal', 'ls'), firstId('problem', 'ls'), firstId('action', 'ls'), firstId('approach', 'ls'), firstId('source', 'ls'), firstId('question', 'ls')]);
  const pages: [string, string][] = ['home', 'goals', 'plan', 'now', 'plist', 'pdiagram', 'alist', 'aboard', 'adiagram', 'sources', 'insights'].map((m) => [m, m]);
  const picked: [string, string | undefined][] = [['goal', g && `goals:${g}`], ['problem', p && `plist:${p}`], ['approach', ap && `plist:${ap}`], ['action', a && `alist:${a}`], ['source', s && `sources:${s}`], ['question', q && `plist:${q}`]];
  const all = [...pages, ...picked.filter((x): x is [string, string] => !!x[1])];
  const only = flag('only')?.split(',');
  return only ? only.map((h): [string, string] => [h.replace(':', '-'), h]) : all;
}

async function startServer(): Promise<ChildProcess> {
  const p = spawn(process.execPath, ['--import', 'tsx', path.join(REPO, 'src', 'cli', 'bin.ts'), '--folder', root, 'serve', '--port', String(port), ...(edit ? [] : ['--view'])], { cwd: REPO });
  await new Promise<void>((ok, ng) => {
    const t = setTimeout(() => ng(new Error('the server did not start in 60 s')), 60_000);
    p.stdout.on('data', (c) => { if (String(c).includes('http://')) { clearTimeout(t); ok(); } });
    p.on('close', (code) => ng(new Error(`the server stopped (${code})`)));
  });
  return p;
}

// Wait for the screen to settle: data read, not writing back, painted twice
const settle = (page: Page) => page.waitForFunction(() => !!document.documentElement.dataset.ready && !document.documentElement.hasAttribute('data-busy'))
  .then(() => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))));

async function launch(): Promise<Browser> {
  try { return await chromium.launch({ channel: 'chrome' }); } catch { return chromium.launch(); }
}

// Contact sheet: shrink each image to width 480, lay them out in 4 columns, with the name above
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
        const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: scheme });
        // What the browser remembers, set before the screen reads it
        if (flag('filters') === 'side') await ctx.addInitScript(() => { localStorage.setItem('chiken.filterDock', 'side'); localStorage.setItem('chiken.filterOpen', '1'); });
        if (flag('group-by') === 'area') await ctx.addInitScript(() => { localStorage.setItem('chiken.groupBy', 'area'); });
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
