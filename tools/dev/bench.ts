// Measures the weight. Makes a fictional synthetic data folder and times reading, checking, the data for the screen, and one operation in edit mode.
// A tool to run the same measurement before and after reorganizing the layers (layered-core). It never fails on a time limit, since speed differs by OS on CI.
//
//   pnpm bench                     measure scale 1 (33 problems, 97 actions, 113 sources, 678 insights) and 10
//   pnpm bench --scale 1,10,30 --runs 7 --json
//   pnpm bench --scale 3 --keep      keep the synthetic folders and print where they are (to compare output before and after a change)
//
// The synthetic data comes from a seeded random generator, so the same scale gives the same folder every time. The check runs first and stops on errors.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { format } from 'node:util';
import { main } from '../../src/cli/main';
import { makePayload } from '../../src/export/payload';
import { flowLayouts } from '../../src/export/flow';
import { runCheck } from '../../src/store/markdown-folder/file-check';
import { readDataFolder, type ExportConf } from '../../src/store/markdown-folder/read';
import { en } from '../../src/i18n/en';
import { CURRENT_FORMAT } from '../../src/store/markdown-folder/format';

const argv = process.argv.slice(2);
const flag = (k: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
const scales = (flag('scale') ?? '1,10').split(',').map(Number);
const runs = Number(flag('runs') ?? 5);
const asJson = argv.includes('--json');
const keep = argv.includes('--keep');

// Counts at scale 1, matching a copy of a real data folder (2026-12-02)
const BASE = { goals: 4, problems: 33, approaches: 5, actions: 97, sources: 113, insightsPerSource: 6 };

// Seeded random numbers (mulberry32)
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
// Bulk of the body. The real copy had 621 KB in 249 notes, with long points and bodies. This gives about the same bulk
// (the copy was Japanese, 3 bytes a character, so the English sentence is about as many bytes as the Japanese one it replaced)
const prose = (n: number) => 'Fictional text about Acme, written to give the measurement bulk. '.repeat(n);
const H = en.sections;
const md = (fm: string[], body: string) => `---\n${fm.join('\n')}\n---\n\n${body}\n`;

// Makes the synthetic data folder. Names and text are fictional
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

  write('chiken.yaml', [`format: ${CURRENT_FORMAT}`, 'writtenIn: en', 'name: bench', 'title: Synthetic data for the bench', 'lead: Fictional problems of Acme.', 'lang: en', 'milestones:', '  - {id: 2027Q1, start: 2027-01-01, end: 2027-03-31}', 'exports:', '  - {name: all, title: bench, problems: all, out: exports/all.html}', ''].join('\n'));
  write('areas.md', md(['contexts:', '  - {id: acme, name: Acme}', 'areas:', ...areas.map((a) => `  - {id: ${a}, name: Area ${a}, context: acme, sum: A fictional area.}`)], '# Areas'));
  G.forEach((id, i) => write(`goals/${id} Goal ${i + 1}.md`, md([`id: ${id}`, 'kind: improve', 'origin: self', 'budget: {2027Q1: 6}', 'updated: 2026-01-10'], `# Goal ${i + 1}\n\n## ${H.goal.state}\n\nAcme releases never stop.`)));
  // One open question under each goal (ADR-0053)
  G.forEach((id, i) => write(`questions/Q${String(i + 1).padStart(2, '0')} How much can be automated ${i + 1}.md`, md([`id: Q${String(i + 1).padStart(2, '0')}`, 'origin: self', `goal: ${id}`, 'updated: 2026-01-10'], `# How much of goal ${i + 1} can be automated?`)));
  // Problems: two in three are bundled into a goal, and half follow an earlier problem
  P.forEach((id, i) => {
    const fm = [`id: ${id}`, `area: ${pick(areas)}`, `origin: ${r() < 0.5 ? 'self' : 'ai'}`];
    if (r() < 0.67) fm.push('goals:', `  - {id: ${pick(G)}, reason: Fictional reason ${i + 1}}`);
    if (i > 0 && r() < 0.5) fm.push('before:', `  - {id: ${P[Math.floor(r() * i)]}, kind: ease, reason: Easier once the earlier problem is solved}`);
    fm.push('updated: 2026-01-10');
    write(`problems/${id} Problem ${i + 1}.md`, md(fm, `# Problem ${i + 1}\n\n## ${H.problem.now}\n\n- A fictional state of Acme ${i + 1}\n\n## ${H.problem.concern}\n\n${prose(20)}`));
  });
  AP.forEach((id, i) => write(`approaches/${id} Approach ${i + 1}.md`, md([`id: ${id}`, 'origin: ai', `problem: ${pick(P)}`, 'updated: 2026-01-10'], `# Approach ${i + 1}\n\n## ${H.approach.why}\n\nA fictional reason.`)));
  // Actions: under a problem, and one in four needs an earlier action
  A.forEach((id, i) => {
    const kind = pick(['study', 'try', 'change'] as const);
    const fm = [`id: ${id}`, `kind: ${kind}`, `origin: ${r() < 0.5 ? 'self' : 'ai'}`, `problem: ${pick(P)}`];
    if (r() < 0.5) fm.push(`sp: ${pick([1, 2, 3])}`, 'milestone: 2027Q1');
    if (r() < 0.3) fm.push(`status: ${pick(['doing', 'done'])}`);
    if (i > 0 && r() < 0.25) fm.push('needs:', `  - {id: ${A[Math.floor(r() * i)]}, kind: pre, reason: Decide this first}`);
    fm.push('updated: 2026-01-10');
    write(`actions/${id} Action ${i + 1}.md`, md(fm, `# Action ${i + 1}\n\n## ${kind === 'change' ? H.action.change : H.action.verify}\n\nSomething fictional to verify.\n\n## ${H.action.until}\n\nA fictional condition.\n\n## ${H.action.why}\n\n${prose(25)}`));
  });
  // Sources: articles with six insights each. Insights link to problems and actions, and half of the links have a reason
  for (let i = 0; i < n.sources; i++) {
    const ins = Array.from({ length: BASE.insightsPerSource }, (_, k) => {
      const to = [r() < 0.5 ? `{id: ${pick(P)}, reason: Grounds for it}` : pick(P)];
      if (r() < 0.4) to.push(pick(A));
      return `  - {n: ${k + 1}, text: "Fictional insight ${i + 1}-${k + 1}. ${prose(2)}", kind: ${pick(['fact', 'impression'])}, author: ${pick(['external', 'self'])}, to: [${to.join(', ')}]}`;
    });
    write(`sources/items/2026/Article ${pad(i + 1, 4)}.md`, md([`id: item${pad(i + 1, 4)}`, 'medium: article', 'taken: read', `title: Fictional article ${i + 1} (Example Blog)`, 'org: Example', `at: 2026-${pad((i % 12) + 1, 2)}-05`, 'url: https://example.com/', 'points: [A fictional point]', 'insights:', ...ins], `# Fictional article ${i + 1}\n\n${prose(40)}`));
  }
  return root;
}

// Calls the CLI in the same process and discards its output
async function cli(root: string, ...a: string[]) {
  const saved = { log: console.log, error: console.error, code: process.exitCode };
  const err: string[] = [];
  console.log = () => {};
  console.error = (...x: unknown[]) => { err.push(format(...x)); };
  try { await main(['--folder', root, ...a]); } finally { console.log = saved.log; console.error = saved.error; }
  const failed = Number(process.exitCode ?? 0) !== 0;
  process.exitCode = saved.code;
  if (failed) throw new Error(`chiken ${a.join(' ')} failed: ${err.join('\n')}`);
}

// The same assembly as the data the edit mode server gives the screen (payload in src/server/server.ts)
const editConf = (title: string): ExportConf => ({ name: 'edit', title, problems: 'all', out: '' } as ExportConf);
async function screen(root: string) {
  const v = readDataFolder(root);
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
    const v = readDataFolder(root);
    const target = [...v.files.keys()].find((id) => /^A\d+$/.test(id))!;
    let sp = 1;
    return {
      scale,
      notes: files.length,
      kb: Math.round(bytes / 1024),
      read: await measure(() => readDataFolder(root)),
      check: await measure(() => runCheck(root)),
      payload: await measure(async () => { await makePayload(v, editConf(v.config.title), new Map(), (x) => x, () => {}); }),
      // The coordinates of the diagrams (ELK), part of the data for the screen
      layout: await measure(async () => { await flowLayouts(v.map); }),
      // The write alone, through the CLI (read, change, check, write), without reloading the screen
      write: await measure(async () => { sp = sp === 1 ? 2 : 1; await cli(root, 'action', 'set', target, 'sp', String(sp)); }),
      // One operation: a write through the same command table and transaction as the CLI, then reloading the screen (read and assemble)
      edit: await measure(async () => { sp = sp === 1 ? 2 : 1; await cli(root, 'action', 'set', target, 'sp', String(sp)); await screen(root); }),
    };
  } finally {
    if (keep) console.error(`kept ${root}`);
    else fs.rmSync(root, { recursive: true, force: true });
  }
}

const results = [];
for (const s of scales) {
  if (!asJson) console.error(`scale ${s}…`);
  results.push(await bench(s));
}
if (asJson) console.log(JSON.stringify({ runs, results }, null, 2));
else {
  const ms = (x: { first: number; median: number }) => `${x.median} ms (first ${x.first})`;
  console.log(`Median of ${runs} runs, and the first run`);
  console.log('| Scale | Notes | Size (KB) | Read | Check | Data for the screen | of which coordinates | Write | One operation |');
  console.log('| -: | -: | -: | -: | -: | -: | -: | -: | -: |');
  for (const r of results) console.log(`| ${r.scale} | ${r.notes} | ${r.kb} | ${ms(r.read)} | ${ms(r.check)} | ${ms(r.payload)} | ${ms(r.layout)} | ${ms(r.write)} | ${ms(r.edit)} |`);
}
