// 重さの計測。架空の合成データフォルダを作り、読み込み・点検・画面に渡すデータ・編集モードの 1 回の操作の時間を測る。
// 層の組み直し（layered-core）の前後で同じ計測を流して比べるための道具で、時間の上限では落とさない（CI の OS ごとに速さが違うため）。
//
//   pnpm bench                     大きさ 1（課題 33・アクション 97・インプット 113・知見 678）と 10 で測る
//   pnpm bench --scale 1,10,30 --runs 7 --json
//
// 合成データは種を固定した乱数で作るので、同じ大きさなら毎回同じになる。測る前に点検を流し、エラーがあれば止める。

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { format } from 'node:util';
import { main } from '../node/cli/main';
import { makePayload } from '../node/export/payload';
import { runCheck } from '../node/root/check';
import { readRoot, type ExportConf } from '../node/root/read';

const argv = process.argv.slice(2);
const flag = (k: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
const scales = (flag('scale') ?? '1,10').split(',').map(Number);
const runs = Number(flag('runs') ?? 5);
const asJson = argv.includes('--json');

// 大きさ 1 の件数。vault の写し（2026-12-02）に合わせた
const BASE = { goals: 4, problems: 33, approaches: 5, actions: 97, sources: 113, insightsPerSource: 6 };

// 種を固定した乱数（mulberry32）
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number, w: number) => String(n).padStart(w, '0');
// 本文の嵩。vault の写しはノート 249 個で 621 KB あり、要点や本文が長い。同じくらいの嵩にする
const prose = (n: number) => 'Acme の架空の文章で、計測のための嵩を作る。'.repeat(n);
const md = (fm: string[], body: string) => `---\n${fm.join('\n')}\n---\n\n${body}\n`;

// 合成データフォルダを作る。名前と文章は架空のもの
function generate(scale: number): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `chiken-bench-${scale}-`));
  const r = rng(42 + scale);
  const pick = <T>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const n = { goals: BASE.goals * scale, problems: BASE.problems * scale, approaches: BASE.approaches * scale, actions: BASE.actions * scale, sources: BASE.sources * scale };
  const w = { g: Math.max(2, String(n.goals).length), p: Math.max(2, String(n.problems).length), ap: Math.max(2, String(n.approaches).length), a: Math.max(3, String(n.actions).length) };
  const G = Array.from({ length: n.goals }, (_, i) => `G${pad(i + 1, w.g)}`);
  const P = Array.from({ length: n.problems }, (_, i) => `P${pad(i + 1, w.p)}`);
  const AP = Array.from({ length: n.approaches }, (_, i) => `AP${pad(i + 1, w.ap)}`);
  const A = Array.from({ length: n.actions }, (_, i) => `A${pad(i + 1, w.a)}`);
  const areas = ['arch', 'db', 'ops', 'web', 'team', 'cost'];
  const write = (rel: string, s: string) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

  write('chiken.yaml', ['format: 7', 'name: bench', 'title: 計測用の合成データ', 'lead: Acme の架空の課題。', 'milestones:', '  - {id: 2027Q1, start: 2027-01-01, end: 2027-03-31}', 'exports:', '  - {name: all, title: bench, problems: all, out: exports/all.html}', ''].join('\n'));
  write('areas.md', md(['contexts:', '  - {id: acme, name: Acme}', 'areas:', ...areas.map((a) => `  - {id: ${a}, name: 領域 ${a}, context: acme, sum: 架空の領域。}`)], '# 領域'));
  G.forEach((id, i) => write(`goals/${id} 目標 ${i + 1}.md`, md([`id: ${id}`, 'kind: improve', 'origin: self', 'status: doing', 'budget: {2027Q1: 6}', 'updated: 2026-01-10'], `# 目標 ${i + 1}\n\n## 目指す姿\n\nAcme のリリースが止まらない。\n\n## まだ分からないこと\n\nどこまで自動にできるか。`)));
  // 課題: 3 つに 2 つは Goal に束ね、半分は前の課題に続く
  P.forEach((id, i) => {
    const fm = [`id: ${id}`, `area: ${pick(areas)}`, `origin: ${r() < 0.5 ? 'self' : 'ai'}`];
    if (r() < 0.67) fm.push('goals:', `  - {id: ${pick(G)}, reason: 架空の理由 ${i + 1}}`);
    if (i > 0 && r() < 0.5) fm.push('before:', `  - {id: ${P[Math.floor(r() * i)]}, kind: ease, reason: 前の課題が片付くと進めやすい}`);
    fm.push('updated: 2026-01-10');
    write(`problems/${id} 課題 ${i + 1}.md`, md(fm, `# 課題 ${i + 1}\n\n## 今の状態\n\n- Acme の架空の状態 ${i + 1}\n\n## 気にしていること\n\n${prose(20)}`));
  });
  AP.forEach((id, i) => write(`approaches/${id} 進め方 ${i + 1}.md`, md([`id: ${id}`, 'origin: ai', `problem: ${pick(P)}`, 'updated: 2026-01-10'], `# 進め方 ${i + 1}\n\n## 効きそうな理由\n\n架空の理由。`)));
  // アクション: 課題の下に置き、4 つに 1 つは前のアクションを要る
  A.forEach((id, i) => {
    const fm = [`id: ${id}`, `kind: ${pick(['study', 'try', 'change'])}`, `origin: ${r() < 0.5 ? 'self' : 'ai'}`, `problem: ${pick(P)}`];
    if (r() < 0.5) fm.push(`sp: ${pick([1, 2, 3])}`, 'milestone: 2027Q1');
    if (r() < 0.3) fm.push(`status: ${pick(['doing', 'done'])}`);
    if (i > 0 && r() < 0.25) fm.push('needs:', `  - {id: ${A[Math.floor(r() * i)]}, kind: pre, reason: 先に決めておく}`);
    fm.push('updated: 2026-01-10');
    write(`actions/${id} アクション ${i + 1}.md`, md(fm, `# アクション ${i + 1}\n\n## 確かめること\n\n架空の確かめること。\n\n## 終わりの条件\n\n架空の条件。\n\n## 効きそうな理由\n\n${prose(25)}`));
  });
  // インプット: 記事として置き、知見を 6 つずつ持たせる。知見の行き先は課題とアクションで、半分に理由を付ける
  for (let i = 0; i < n.sources; i++) {
    const ins = Array.from({ length: BASE.insightsPerSource }, (_, k) => {
      const to = [r() < 0.5 ? `{id: ${pick(P)}, reason: 手がかりになる}` : pick(P)];
      if (r() < 0.4) to.push(pick(A));
      return `  - {n: ${k + 1}, text: 架空の知見 ${i + 1}-${k + 1}。${prose(2)}, kind: ${pick(['fact', 'impression'])}, author: ${pick(['external', 'self'])}, to: [${to.join(', ')}]}`;
    });
    write(`sources/items/2026/記事 ${pad(i + 1, 4)}.md`, md([`id: item${pad(i + 1, 4)}`, 'medium: article', 'taken: read', `title: 架空の記事 ${i + 1}（Example Blog）`, 'org: Example', `at: 2026-${pad((i % 12) + 1, 2)}-05`, 'url: https://example.com/', 'points: [架空の要点]', 'insights:', ...ins], `# 架空の記事 ${i + 1}\n\n${prose(40)}`));
  }
  return root;
}

// CLI を同じプロセスで呼ぶ。出力は捨てる
async function cli(root: string, ...a: string[]) {
  const saved = { log: console.log, error: console.error, code: process.exitCode };
  const err: string[] = [];
  console.log = () => {};
  console.error = (...x: unknown[]) => { err.push(format(...x)); };
  try { await main(['--root', root, ...a]); } finally { console.log = saved.log; console.error = saved.error; }
  const failed = Number(process.exitCode ?? 0) !== 0;
  process.exitCode = saved.code;
  if (failed) throw new Error(`chiken ${a.join(' ')} failed: ${err.join('\n')}`);
}

// 編集モードのサーバーが画面に渡すデータと同じ組み立て（node/serve.ts の payload）
const editConf = (title: string): ExportConf => ({ name: 'edit', title, problems: 'all', out: '' } as ExportConf);
async function screen(root: string) {
  const v = readRoot(root);
  await makePayload(v, editConf(v.config.title), new Map(), (x) => x, () => {});
}

async function time(f: () => unknown | Promise<unknown>) {
  const t0 = performance.now();
  await f();
  return performance.now() - t0;
}

async function measure(f: () => unknown | Promise<unknown>) {
  const first = await time(f);
  const xs: number[] = [];
  for (let i = 0; i < runs; i++) xs.push(await time(f));
  xs.sort((a, b) => a - b);
  return { first: Math.round(first), median: Math.round(xs[Math.floor(xs.length / 2)]) };
}

async function bench(scale: number) {
  const root = generate(scale);
  try {
    const files = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.md'));
    const bytes = files.reduce((s, f) => s + fs.statSync(path.join(root, f)).size, 0);
    const c = runCheck(root);
    const errors = c.findings.filter((f) => f.level === 'error');
    if (errors.length) throw new Error(`the generated folder (scale ${scale}) has ${errors.length} errors: ${errors.slice(0, 3).map((e) => e.msg).join('; ')}`);
    const v = readRoot(root);
    const target = [...v.files.keys()].find((id) => /^A\d+$/.test(id))!;
    let sp = 1;
    return {
      scale,
      notes: files.length,
      kb: Math.round(bytes / 1024),
      read: await measure(() => readRoot(root)),
      check: await measure(() => runCheck(root)),
      payload: await measure(async () => { await makePayload(v, editConf(v.config.title), new Map(), (x) => x, () => {}); }),
      // 1 回の操作: CLI と同じ命令の表とトランザクションで書き換え、画面の読み直し（読み込みと組み立て）まで
      edit: await measure(async () => { sp = sp === 1 ? 2 : 1; await cli(root, 'action', 'set', target, 'sp', String(sp)); await screen(root); }),
    };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

const results = [];
for (const s of scales) {
  if (!asJson) console.error(`scale ${s}…`);
  results.push(await bench(s));
}
if (asJson) console.log(JSON.stringify({ runs, results }, null, 2));
else {
  const ms = (x: { first: number; median: number }) => `${x.median} ms（初回 ${x.first}）`;
  console.log(`中央値（${runs} 回）と初回`);
  console.log('| 大きさ | ノート | 大きさ（KB） | 読み込み | 点検 | 画面に渡すデータ | 1 回の操作 |');
  console.log('| -: | -: | -: | -: | -: | -: | -: |');
  for (const r of results) console.log(`| ${r.scale} | ${r.notes} | ${r.kb} | ${ms(r.read)} | ${ms(r.check)} | ${ms(r.payload)} | ${ms(r.edit)} |`);
}
