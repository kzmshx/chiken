// chiken の CLI の本体。引数を命令の表（commands/index.ts）で命令に読み替え、書き換えはトランザクションに流し、結果を出す。
// --json はすべての命令で同じ封筒 {version, ok, data, error, check} を返す。封筒の version が変わらない限り形を壊さない（ADR-0017）。

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPO } from '../lib/paths';
import type { CheckResult, Finding } from '../root/check';
import { ChikenError, EXIT, type ErrorCode } from '../root/errors';
import { LAYOUT, readRoot } from '../root/read';
import { transact } from '../root/tx';
import { Args, GLOBAL, parseWords, usage, type Flags } from './args';
import { isWrite, type Change, type Cmd, type Ctx, type Executed, type Planned } from './command';
import { CMDS, HELP, NOUNS, helpOf, resolve, verbsOf } from './commands';

// JSON の封筒の版。形を壊すときだけ上げる（2: show のアクションのつながりを、課題と同じ before・after にした。ADR-0027）
const VERSION = 2;

// ---- データフォルダ ----

function findRoot(given?: string): string {
  const g = given ?? process.env.CHIKEN_ROOT;
  if (g) {
    const dir = path.resolve(g);
    if (!fs.existsSync(dir)) throw new ChikenError('not_found', `no such data folder: ${dir}`);
    if (!fs.existsSync(path.join(dir, LAYOUT.config))) throw new ChikenError('not_found', `no ${LAYOUT.config} in ${dir}; check that it is a chiken data folder (chiken init creates one)`);
    return dir;
  }
  let dir = process.cwd();
  while (true) {
    if (fs.existsSync(path.join(dir, LAYOUT.config))) return dir;
    if (fs.existsSync(path.join(dir, 'chiken', LAYOUT.config))) return path.join(dir, 'chiken');
    const up = path.dirname(dir);
    if (up === dir) throw new ChikenError('not_found', 'no chiken data folder found; pass --root or set CHIKEN_ROOT');
    dir = up;
  }
}

// ---- 書き換えを流す ----

// 命令の引数とオプションを確かめる
function validate(key: string, c: Cmd, a: Args) {
  if (a.args.length > (c.max ?? 0)) usage(`too many arguments for ${key}: ${a.args.slice(c.max ?? 0).join(' ')} (see chiken ${key} --help)`);
  const known = new Set([...GLOBAL, ...(c.flags ?? [])]);
  const unknown = [...a.flags.keys()].filter((k) => !known.has(k));
  if (unknown.length) usage(`unknown option: ${unknown.map((k) => `--${k}`).join(' ')} (see chiken ${key} --help)`);
}

// 引数の並びを書き換えの計画にする（apply の 1 件、編集モードの 1 件）
function plan(words: string[]): Planned {
  const { pos, flags } = parseWords(words);
  const r = resolve(pos);
  const c = CMDS[r.key];
  if (!isWrite(c)) return usage(`${r.key} does not write`);
  const a = new Args(r.args, flags);
  validate(r.key, c, a);
  return { key: r.key, op: c.write(a) };
}

// データフォルダの Markdown と設定だけを写す（写真は写さない）。dry-run は写しで本当に流し、もとと比べて変わるものを見せる
const DATA_FILE = /\.(md|ya?ml)$/;
const dataFiles = (dir: string) => fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => DATA_FILE.test(f) && !f.split(path.sep).includes('.chiken'));
function copyData(from: string): string {
  const to = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-dry-'));
  for (const f of dataFiles(from)) { fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true }); fs.copyFileSync(path.join(from, f), path.join(to, f)); }
  return to;
}
function diffData(real: string, work: string): Change[] {
  const files = [...new Set([...dataFiles(real), ...dataFiles(work)])].sort();
  const read = (d: string, f: string) => (fs.existsSync(path.join(d, f)) ? fs.readFileSync(path.join(d, f), 'utf8') : null);
  return files.map((f) => ({ file: path.join(real, f), before: read(real, f), after: read(work, f) })).filter((p) => p.before !== p.after);
}

// 計画を 1 回のトランザクションで流す。後の命令は、前の命令が書いたものを読める。点検でエラーが増えたら戻す（force なら残す）
function execute(root: string, plans: Planned[], opts: { dryRun?: boolean; force?: boolean }): Executed {
  const work = opts.dryRun ? copyData(root) : root;
  try {
    const r = transact(work, (tx, v) => plans.map((p, i) => {
      try {
        return p.op.op(tx, i === 0 ? v : readRoot(tx.root));
      } catch (e) {
        if (plans.length > 1) (e as Error).message = `entry ${i + 1} (${p.key}): ${(e as Error).message}`;
        throw e;
      }
    }), { force: opts.force });
    return { results: r.result, rolledBack: r.rolledBack, check: r.check, changed: r.changed, history: r.history, introduced: r.introduced, warned: r.warned, planned: opts.dryRun ? diffData(root, work) : null };
  } finally {
    if (opts.dryRun) fs.rmSync(work, { recursive: true, force: true });
  }
}

// ---- 出力 ----

class Out {
  constructor(readonly json: boolean) {}
  finding = (f: Finding) => ({ code: f.code, level: f.level, ...(f.id ? { id: f.id } : {}), message: f.msg });
  emit = (ok: boolean, data: unknown, extra: { error?: { code: string; message: string; id?: string; file?: string }; check?: { rolledBack: boolean; findings: ReturnType<Out['finding']>[] } } = {}) => {
    console.log(JSON.stringify({ version: VERSION, ok, data: data ?? null, ...extra }, null, 2));
  };
  out = (human: string, data: unknown) => (this.json ? this.emit(true, data) : console.log(human));
  // 進みの表示。--json のときは標準出力を封筒だけにするため、標準エラーに書く
  log = (s: string) => (this.json ? console.error(s) : console.log(s));

  printCheck = (c: CheckResult) => {
    const errors = c.findings.filter((x) => x.level === 'error').length;
    if (this.json) this.emit(c.ok, { errors, warnings: c.findings.length - errors }, { ...(c.ok ? {} : { error: { code: 'check_failed', message: `the check found ${errors} errors` } }), check: { rolledBack: false, findings: c.findings.map(this.finding) } });
    else console.log([...c.findings.map((x) => `${x.level === 'error' ? 'error' : 'warn '} ${x.msg}`), `${errors} errors, ${c.findings.length - errors} warnings`].join('\n'));
    if (!c.ok) process.exitCode = EXIT.check_failed;
  };

  // 書き換えの結果。この書き換えで増えたエラーがあれば戻したことを、dry-run なら変わるファイルを、通ったら結果と増えた警告を出す
  report = (root: string, x: Executed, human: string, data: unknown) => {
    if (x.check) {
      const message = x.rolledBack ? 'the change added errors, so it was undone (--force keeps it)' : `the change added errors but was kept because of --force; the previous files are in ${x.history}`;
      if (this.json) this.emit(false, x.rolledBack ? null : data, { error: { code: x.rolledBack ? 'rolled_back' : 'check_failed', message }, check: { rolledBack: x.rolledBack, findings: x.introduced.map(this.finding) } });
      else console.error([...x.introduced.map((f) => `error ${f.msg}`), message].join('\n'));
      process.exitCode = EXIT.rolled_back;
      return;
    }
    if (x.planned) return this.showPlan(root, x.planned, human, data);
    if (this.json) return this.emit(true, { ...(data as object), changed: x.changed }, x.warned.length ? { check: { rolledBack: false, findings: x.warned.map(this.finding) } } : {});
    console.log([x.changed ? human : `${human} (nothing changed)`, ...x.warned.map((f) => `warn  ${f.msg} (added by this change)`)].join('\n'));
  };

  // dry-run のときに、変わるファイルと変わる行を見せる
  showPlan = (root: string, planned: Change[], head: string, result: unknown) => {
    const files = planned.map((p) => ({ file: path.relative(root, p.file), before: p.before, after: p.after }));
    if (this.json) return this.emit(true, { result, changed: planned.length > 0, dryRun: true, planned: files });
    console.log(`dry-run: ${head}`);
    if (!planned.length) return console.log('no files would change');
    const lines: string[] = [];
    for (const p of planned) {
      const rel = path.relative(root, p.file);
      if (p.before === null) { lines.push(`+ ${rel} (create)`); continue; }
      if (p.after === null) { lines.push(`- ${rel} (delete)`); continue; }
      lines.push(`~ ${rel}`);
      const b = p.before.split('\n');
      const a = p.after.split('\n');
      const bs = new Set(b);
      const as = new Set(a);
      for (const l of b) if (!as.has(l)) lines.push(`    - ${l}`);
      for (const l of a) if (!bs.has(l)) lines.push(`    + ${l}`);
    }
    console.log([...lines, `(dry-run: ${planned.length} files; nothing was written)`].join('\n'));
  };

  fatal = (e: unknown) => {
    const err = e instanceof ChikenError ? e : null;
    const code: ErrorCode = err?.code ?? 'error';
    const message = (e as Error).message;
    if (this.json) this.emit(false, null, { error: { code, message, ...(err?.id ? { id: err.id } : {}), ...(err?.file ? { file: err.file } : {}) } });
    else console.error(message);
    process.exitCode = EXIT[code];
  };
}

// 書き換えの結果を、JSON の data に入れる形にする（オブジェクトはそのまま、ほかは result に包む）
const dataOf = (r: unknown) => (r && typeof r === 'object' && !Array.isArray(r) ? r : { result: r });

function cloneCommit(): { commit: string; dirty: boolean } | null {
  if (!fs.existsSync(path.join(REPO, '.git'))) return null;
  try {
    const git = (...a: string[]) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return { commit: git('rev-parse', '--short', 'HEAD'), dirty: git('status', '--porcelain').length > 0 };
  } catch {
    return null;
  }
}

function context(flags: Flags, o: Out): Ctx {
  const given = typeof flags.get('root') === 'string' ? (flags.get('root') as string) : undefined;
  const root = () => findRoot(given);
  return { json: o.json, root, v: () => readRoot(root()), out: o.out, emit: (ok, data) => o.emit(ok, data), log: o.log, printCheck: o.printCheck, plan, execute, report: o.report };
}

export async function main(argv: string[]) {
  const { pos, flags } = parseWords(argv);
  const o = new Out(flags.has('json'));
  try {
    if (flags.has('version')) {
      const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')) as { version: string };
      // clone から動いているときは、コミットと、手元の変更があるかも出す（どの版で動かしたかを記録に残せるように）
      const c = cloneCommit();
      return o.out(c ? `${pkg.version} (clone ${c.commit}${c.dirty ? ', with local changes' : ''})` : pkg.version, { version: pkg.version, ...(c ?? {}) });
    }
    if (!pos.length || pos[0] === 'help') return console.log(HELP());
    if (NOUNS.includes(pos[0]) && !pos[1]) return console.log(verbsOf(pos[0]).map(helpOf).join('\n\n'));
    const r = resolve(pos);
    const c = CMDS[r.key];
    if (flags.has('help')) return console.log(helpOf(r.key));
    const a = new Args(r.args, flags);
    validate(r.key, c, a);
    const ctx = context(flags, o);
    if (!isWrite(c)) return await c.run(a, ctx);
    const op = c.write(a);
    const root = ctx.root();
    const x = execute(root, [{ key: r.key, op }], { dryRun: flags.has('dry-run'), force: flags.has('force') });
    const result = x.results[0];
    o.report(root, x, x.check ? '' : op.human(result), x.planned ? result : dataOf(result));
  } catch (e) {
    o.fatal(e);
  }
}
