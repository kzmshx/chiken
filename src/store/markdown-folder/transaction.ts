// The edit transaction. The CLI (src/cli/bin.ts) and edit mode (src/server/server.ts) share it.
// Backs up files to <data folder>/.chiken/history/<datetime>/ before editing, checks after editing, and rolls back on errors
// and on links dropped as a side effect (links that items still there held to an item now gone, ADR-0066).
// Edits mostly touch frontmatter; the body is touched only when creating a file, renaming (heading and wiki links) or removing.

import fs from 'node:fs';
import path from 'node:path';
import { check, type CheckResult } from './file-check';
import { droppedLinks } from '../../domain/lost-links';
import { readDataFolder, type DataFolder } from './read';
import { ChikenError } from '../../runtime/errors';
import { forgetNote } from './note-cache';

export class Tx {
  readonly stamp = new Date().toISOString().replace(/[:.]/g, '-');
  private created: string[] = []; // Newly created files (removed on rollback)
  private saved: { file: string; copy: string }[] = []; // Backups of files before editing (copied back on rollback)
  touched = false;
  // For dry-run the CLI really runs on a copy of the data folder (src/cli/main.ts). This only handles commit or rollback
  constructor(readonly root: string) {}
  // Edits reach the files immediately, so the next step reads what the previous one wrote
  read(file: string): string {
    return fs.readFileSync(file, 'utf8');
  }
  get historyDir() { return path.join(this.root, '.chiken', 'history', this.stamp); }

  private backup(file: string) {
    if (!fs.existsSync(file)) { if (!this.created.includes(file)) this.created.push(file); return; }
    const to = path.join(this.historyDir, path.relative(this.root, file));
    if (fs.existsSync(to)) return;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(file, to);
    this.saved.push({ file, copy: to });
  }
  // Writes content as is. frontmatter.ts builds a note's frontmatter and it is written here
  writeRaw(file: string, text: string) {
    const cur = fs.existsSync(file) ? this.read(file) : null;
    // Write CRLF if the current file uses CRLF, so files git checked out with CRLF on Windows do not get every line ending changed
    if (cur?.includes('\r\n')) text = text.replace(/\r?\n/g, '\r\n');
    // Skip writes that change nothing (repeating a command gives changed: false)
    if (cur === text) return;
    this.backup(file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    forgetNote(file);
    this.touched = true;
  }
  // Writes a file that is not text (the picture of a source)
  writeBytes(file: string, data: Uint8Array) {
    if (fs.existsSync(file) && Buffer.from(data).equals(fs.readFileSync(file))) return;
    this.backup(file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
    this.touched = true;
  }
  remove(file: string) {
    this.backup(file);
    fs.rmSync(file);
    forgetNote(file);
    this.touched = true;
  }
  rollback() {
    for (const { file, copy } of this.saved) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.copyFileSync(copy, file); forgetNote(file); }
    for (const f of this.created) { fs.rmSync(f, { force: true }); forgetNote(f); }
  }
}

// Edits of a data folder run one at a time. Running them at once can lose one, e.g. when both add insights to the same note.
// Whoever creates .chiken/lock has the turn. A lock older than 60 seconds is taken as left by a dead process and removed
function lock(root: string): () => void {
  const dir = path.join(root, '.chiken');
  const file = path.join(dir, 'lock');
  fs.mkdirSync(dir, { recursive: true });
  const until = Date.now() + 30_000;
  for (;;) {
    try {
      fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
      return () => fs.rmSync(file, { force: true });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      try { if (Date.now() - fs.statSync(file).mtimeMs > 60_000) { fs.rmSync(file, { force: true }); continue; } } catch { continue; }
      if (Date.now() > until) throw new ChikenError('conflict', `another change has not finished (${path.relative(root, file)}); if it is left over from a stopped process, remove it`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
}

const key = (f: CheckResult['findings'][number]) => f.msg;

// Backups are kept for going back, not for ever: every write adds one, so they are cleared once they are both older than HISTORY_KEEP.days
// and outside the HISTORY_KEEP.last newest. Either alone keeps them (a burst of edits in one day, or a quiet month)
export const HISTORY_KEEP = { days: 30, last: 200 };
export function pruneHistory(root: string, now = Date.now()) {
  const dir = path.join(root, '.chiken', 'history');
  if (!fs.existsSync(dir)) return;
  const stamps = fs.readdirSync(dir).sort().reverse();
  for (const s of stamps.slice(HISTORY_KEEP.last)) {
    const f = path.join(dir, s);
    if (now - fs.statSync(f).mtimeMs > HISTORY_KEEP.days * 86_400_000) fs.rmSync(f, { recursive: true, force: true });
  }
}

// Runs edits as one transaction. Rolls back if they add errors or drop links as a side effect (keeps them with force).
// Errors that existed before (such as mistakes in hand-edited files) do not stop unrelated edits
export function transact<R>(root: string, fn: (tx: Tx, v: DataFolder) => R, opts: { force?: boolean } = {}): { result: R; check: CheckResult | null; rolledBack: boolean; changed: boolean; history: string; introduced: CheckResult['findings']; warned: CheckResult['findings'] } {
  const release = lock(root);
  try {
    const tx = new Tx(root);
    // Read once before the edit: the check before it and the knowledge base the dropped links are compared with
    const v = readDataFolder(root);
    const before = check(v);
    const had = new Set(before.filter((f) => f.level === 'error').map(key));
    const hadWarn = new Set(before.filter((f) => f.level === 'warn').map(key));
    const hadTally = new Map(before.flatMap((f) => (f.level === 'warn' && f.tally ? [[f.tally.of, f.tally.n] as const] : [])));
    let result: R;
    try { result = fn(tx, v); } catch (e) { tx.rollback(); throw e; }
    if (!tx.touched) return { result, check: null, rolledBack: false, changed: false, history: tx.historyDir, introduced: [], warned: [] };
    let c: CheckResult;
    // Also roll back when the check itself throws (e.g. the edit made the data folder unreadable)
    let dropped: CheckResult['findings'];
    try {
      const after = readDataFolder(root);
      const findings = check(after);
      c = { ok: !findings.some((x) => x.level === 'error'), findings };
      // An edit that put one item into another says so in its result ({id, into}; several commands give a list), so the links that moved with it are not reported
      const moved = (Array.isArray(result) ? result : [result]).flatMap((r: unknown) => {
        const x = r as { id?: unknown; into?: unknown } | null;
        return x && typeof x === 'object' && typeof x.id === 'string' && typeof x.into === 'string' ? [{ from: x.id, into: x.into }] : [];
      });
      dropped = droppedLinks(v.map, after.map, moved).map((l) => ({ level: 'error' as const, code: 'link_dropped', id: l.owner, msg: `${l.owner} loses its ${l.kind} link to ${l.other}, which is gone${l.reason ? ` (reason: ${l.reason})` : ''}` }));
    } catch (e) { tx.rollback(); throw e; }
    const introduced = [...dropped, ...c.findings.filter((f) => f.level === 'error' && !had.has(key(f)))];
    // Warnings added by this edit. Not a reason to roll back, but reported in the result. A warning that counts (tally) and was there before is reported only
    // when its count rose, with how much (more); one whose count stayed or fell was already there and is not news
    const warned = c.findings.flatMap((f) => {
      if (f.level !== 'warn') return [];
      const had = f.tally ? hadTally.get(f.tally.of) : undefined;
      if (f.tally && had !== undefined) return f.tally.n > had ? [{ ...f, more: f.tally.n - had }] : [];
      return hadWarn.has(key(f)) ? [] : [f];
    });
    const bad = introduced.length > 0;
    const rolledBack = bad && !opts.force;
    if (rolledBack) tx.rollback();
    pruneHistory(root);
    return { result, check: bad ? c : null, rolledBack, changed: !rolledBack, history: tx.historyDir, introduced, warned: rolledBack ? [] : warned };
  } finally {
    release();
  }
}
