// Body of the chiken CLI. Maps the arguments to a command with the command table (commands/index.ts), runs edits in a transaction, and prints the result.
// --json returns the same envelope {version, ok, data, error, check} for every command. Its shape does not break unless the envelope version changes (ADR-0017).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PACKAGE, REPO } from '../runtime/paths';
import { addCheck, type CheckResult, type Finding } from '../store/markdown-folder/file-check';
import { forbiddenWords } from '../export/forbid-check';
import { ChikenError, EXIT, notFound, type ErrorCode } from '../runtime/errors';
import { LAYOUT, readDataFolder } from '../store/markdown-folder/read';
import { transact } from '../store/markdown-folder/transaction';
import { FolderEdit } from '../store/markdown-folder/folder-edit';
import { Args, GLOBAL, parseWords, usage, type Flags } from './args';
import { isWrite, type Change, type Cmd, type Ctx, type Executed, type Planned } from './command';

// Every check run from the CLI (and edit mode, which it starts) also reports the words an export would stop on, before the build does
addCheck(forbiddenWords);
import { CMDS, NOUNS, helpFor, resolve } from './commands';

// Version of the JSON envelope. Bumped only when the shape breaks (2: show gives action links as before/after like problems. ADR-0027. 3: an action's problem is no longer required. ADR-0029)
const VERSION = 3;

// ---- Data folder ----

// The nearest data folder from the current folder upward, or null
function nearestDataFolder(): string | null {
  let dir = process.cwd();
  while (true) {
    if (fs.existsSync(path.join(dir, LAYOUT.config))) return dir;
    if (fs.existsSync(path.join(dir, 'chiken', LAYOUT.config))) return path.join(dir, 'chiken');
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

function findDataFolder(given?: string): string {
  const g = given ?? process.env.CHIKEN_FOLDER;
  if (g) {
    const dir = path.resolve(g);
    if (!fs.existsSync(dir)) throw new ChikenError('not_found', `no such data folder: ${dir}`);
    if (!fs.existsSync(path.join(dir, LAYOUT.config))) throw new ChikenError('not_found', `no ${LAYOUT.config} in ${dir}; check that it is a chiken data folder (chiken init creates one)`);
    return dir;
  }
  return nearestDataFolder() ?? notFound('no chiken data folder found; pass --folder or set CHIKEN_FOLDER');
}

// Working in a copy of a data folder while CHIKEN_FOLDER points at the original would change the original without a word.
// Returns what to say when the two differ, or null. --folder names the folder on purpose, so it is never questioned
function otherFolder(root: string, given?: string): string | null {
  if (given || !process.env.CHIKEN_FOLDER) return null;
  let near: string | null;
  try { near = nearestDataFolder(); } catch { return null; } // The current folder was removed, so there is nothing to compare
  if (!near || fs.realpathSync.native(near) === fs.realpathSync.native(root)) return null;
  return `CHIKEN_FOLDER points at ${root}, but from the current folder chiken finds ${near}`;
}

// ---- Running edits ----

// Validates a command's arguments and options
function validate(key: string, c: Cmd, a: Args) {
  if (a.args.length > (c.max ?? 0)) usage(`too many arguments for ${key}: ${a.args.slice(c.max ?? 0).join(' ')} (see chiken ${key} --help)`);
  const known = new Set([...GLOBAL, ...(c.flags ?? [])]);
  const unknown = [...a.flags.keys()].filter((k) => !known.has(k));
  if (unknown.length) usage(`unknown option: ${unknown.map((k) => `--${k}`).join(' ')} (see chiken ${key} --help)`);
}

// Turns an argument list into an edit plan (one apply entry, one edit mode command)
function plan(words: string[]): Planned {
  const { pos, flags } = parseWords(words);
  const r = resolve(pos);
  const c = CMDS[r.key];
  if (!isWrite(c)) return usage(`${r.key} does not write`);
  const a = new Args(r.args, flags);
  validate(r.key, c, a);
  return { key: r.key, op: c.write(a) };
}

// Copies only the Markdown and settings of the data folder (not photos). dry-run really runs on the copy and shows what differs from the original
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

// Runs the plans in one transaction. Later commands can read what earlier ones wrote. Rolls back if the check finds new errors (keeps them with force)
function execute(root: string, plans: Planned[], opts: { dryRun?: boolean; force?: boolean }): Executed {
  const work = opts.dryRun ? copyData(root) : root;
  try {
    const r = transact(work, (tx, v) => {
      const edit = new FolderEdit(tx, v);
      return plans.map((p, i) => {
        try {
          return p.op.op(edit, i === 0 ? edit.current() : edit.read());
        } catch (e) {
          if (plans.length > 1) (e as Error).message = `entry ${i + 1} (${p.key}): ${(e as Error).message}`;
          throw e;
        }
      });
    }, { force: opts.force });
    return { results: r.result, rolledBack: r.rolledBack, check: r.check, changed: r.changed, history: r.history, introduced: r.introduced, warned: r.warned, planned: opts.dryRun ? diffData(root, work) : null };
  } finally {
    if (opts.dryRun) fs.rmSync(work, { recursive: true, force: true });
  }
}

// ---- Output ----

class Out {
  constructor(readonly json: boolean) {}
  finding = (f: Finding) => ({ code: f.code, level: f.level, ...(f.id ? { id: f.id } : {}), message: f.msg, ...(f.more ? { more: f.more } : {}) });
  emit = (ok: boolean, data: unknown, extra: { error?: { code: string; message: string; id?: string; file?: string }; check?: { rolledBack: boolean; findings: ReturnType<Out['finding']>[] } } = {}) => {
    console.log(JSON.stringify({ version: VERSION, ok, data: data ?? null, ...extra }, null, 2));
  };
  out = (human: string, data: unknown) => (this.json ? this.emit(true, data) : console.log(human));
  // Progress. With --json it goes to stderr, so stdout holds only the envelope
  log = (s: string) => (this.json ? console.error(s) : console.log(s));

  printCheck = (c: CheckResult) => {
    const errors = c.findings.filter((x) => x.level === 'error').length;
    if (this.json) this.emit(c.ok, { errors, warnings: c.findings.length - errors }, { ...(c.ok ? {} : { error: { code: 'check_failed', message: `the check found ${errors} errors` } }), check: { rolledBack: false, findings: c.findings.map(this.finding) } });
    else console.log([...c.findings.map((x) => `${x.level === 'error' ? 'error' : 'warn '} ${x.msg}`), `${errors} errors, ${c.findings.length - errors} warnings`].join('\n'));
    if (!c.ok) process.exitCode = EXIT.check_failed;
  };

  // Result of an edit: that it was rolled back if it added errors, the files that would change on dry-run, otherwise the result and any new warnings
  report = (root: string, x: Executed, human: string, data: unknown) => {
    // Links dropped with --force and nothing else: what was asked for. It goes through like a write with warnings, naming the links
    const forcedDrops = !!x.check && !x.rolledBack && x.introduced.every((f) => f.code === 'link_dropped');
    if (forcedDrops) x = { ...x, check: null, warned: [...x.introduced, ...x.warned] };
    if (x.check) {
      // Links dropped as a side effect (ADR-0066) are named apart from errors of the check, with the ways on
      const drops = x.introduced.some((f) => f.code === 'link_dropped');
      const what = drops ? (x.introduced.every((f) => f.code === 'link_dropped') ? 'dropped links that other items hold' : 'added errors and dropped links that other items hold') : 'added errors';
      const message = x.rolledBack
        ? `${x.planned ? 'dry-run: ' : ''}the change ${what}, so it ${x.planned ? 'would be' : 'was'} undone (--force keeps it${drops ? '; rm --into <ID> moves the insight links to another item instead' : ''})`
        : `the change ${what} but was kept because of --force; the previous files are in ${x.history}`;
      if (this.json) this.emit(false, x.rolledBack ? null : data, { error: { code: x.rolledBack ? 'rolled_back' : 'check_failed', message }, check: { rolledBack: x.rolledBack, findings: x.introduced.map(this.finding) } });
      else console.error([...x.introduced.map((f) => `error ${f.msg}`), message].join('\n'));
      process.exitCode = EXIT.rolled_back;
      return;
    }
    if (x.planned) return this.showPlan(root, x.planned, human, data);
    if (this.json) return this.emit(true, { ...(data as object), changed: x.changed }, x.warned.length ? { check: { rolledBack: false, findings: x.warned.map(this.finding) } } : {});
    console.log([x.changed ? human : `${human} (nothing changed)`, ...x.warned.map((f) => (f.code === 'link_dropped' ? `dropped ${f.msg}` : `warn  ${f.msg} (${f.more ? `${f.more} more by this change` : 'added by this change'})`))].join('\n'));
  };

  // On dry-run, show the files and lines that change
  showPlan = (root: string, planned: Change[], head: string, result: unknown) => {
    const files = planned.map((p) => ({ file: path.relative(root, p.file), before: p.before, after: p.after }));
    // The data has the same shape as a real run (the result spread, not wrapped), with what would change added
    if (this.json) return this.emit(true, { ...(dataOf(result) as object), changed: planned.length > 0, dryRun: true, planned: files });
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

// Shapes an edit result for data in the JSON (objects as they are, anything else wrapped in result)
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
  const given = typeof flags.get('folder') === 'string' ? (flags.get('folder') as string) : undefined;
  let told = false;
  const root = (use: 'read' | 'write' = 'read') => {
    const dir = findDataFolder(given);
    const other = otherFolder(dir, given);
    if (other && use === 'write') usage(`${other}; nothing was written. Pass --folder with the one to write to`);
    if (other && !told) { told = true; console.error(`warn  ${other}; using CHIKEN_FOLDER`); }
    return dir;
  };
  return { json: o.json, root, v: () => readDataFolder(root()), out: o.out, emit: (ok, data) => o.emit(ok, data), log: o.log, printCheck: o.printCheck, plan, execute, report: o.report };
}

export async function main(argv: string[]) {
  const { pos, flags } = parseWords(argv);
  const o = new Out(flags.has('json'));
  try {
    if (flags.has('version')) {
      const pkg = PACKAGE;
      // When running from a clone, also print the commit and whether there are local changes (so the version used can be recorded)
      const c = cloneCommit();
      return o.out(c ? `${pkg.version} (clone ${c.commit}${c.dirty ? ', with local changes' : ''})` : pkg.version, { version: pkg.version, ...(c ?? {}) });
    }
    if (!pos.length || pos[0] === 'help' || (NOUNS.includes(pos[0]) && !pos[1]) || flags.has('help')) return console.log(helpFor(pos));
    const r = resolve(pos);
    const c = CMDS[r.key];
    const a = new Args(r.args, flags);
    validate(r.key, c, a);
    const ctx = context(flags, o);
    if (!isWrite(c)) return await c.run(a, ctx);
    const op = c.write(a);
    const root = ctx.root(flags.has('dry-run') ? 'read' : 'write');
    const x = execute(root, [{ key: r.key, op }], { dryRun: flags.has('dry-run'), force: flags.has('force') });
    const result = x.results[0];
    o.report(root, x, x.check ? '' : op.human(result), dataOf(result));
  } catch (e) {
    o.fatal(e);
  }
}
