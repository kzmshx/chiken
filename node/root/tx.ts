// 書き換えのトランザクション。CLI（node/cli.ts）と編集モード（node/serve.ts）が同じものを使う。
// 書き換える前のファイルを <データフォルダ>/.chiken/history/<日時>/ にバックアップし、書き換えた後に点検し、エラーがあれば書き換えを戻す。
// 書き換えるのは主に frontmatter で、本文に触るのは、新しいファイルを作るとき、名前を変えるとき（見出しと wiki リンク）、消すときだけ。

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { runCheck, type CheckResult } from './check';
import { readRoot, type Root } from './read';
import { ChikenError } from './errors';

// 短い文字列や数だけの並びは 1 行に書く
export function toYaml(o: unknown): string {
  const doc = new YAML.Document(o);
  YAML.visit(doc, { Seq(_, node) { if (node.items.every((x) => YAML.isScalar(x) && String(x.value).length <= 32)) node.flow = true; } });
  return doc.toString({ lineWidth: 0, flowCollectionPadding: false });
}

export class Tx {
  readonly stamp = new Date().toISOString().replace(/[:.]/g, '-');
  private created: string[] = []; // 新しく作ったファイル（戻すときは消す）
  private saved: { file: string; copy: string }[] = []; // 書き換える前のファイルのバックアップ（戻すときに写し戻す）
  touched = false;
  // dry-run では書かずに、変わるファイルと前後の中身を集める
  readonly planned: { file: string; before: string | null; after: string | null }[] = [];
  constructor(readonly root: string, readonly dryRun = false) {}
  private plan(file: string, after: string | null) {
    const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    const i = this.planned.findIndex((p) => p.file === file);
    if (i >= 0) this.planned[i].after = after;
    else this.planned.push({ file, before, after });
    this.touched = true;
  }
  // このトランザクションで書いた後の中身を読む（dry-run でも、前の手順の書き換えを次の手順が見られるように）
  read(file: string): string {
    const p = this.planned.find((x) => x.file === file);
    if (p?.after != null) return p.after;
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
  writeMd(file: string, fm: Record<string, unknown>, body: string) {
    const clean = Object.fromEntries(Object.entries(fm).filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length)));
    this.writeRaw(file, `---\n${toYaml(clean)}---\n\n${body.replace(/^\n+/, '').replace(/\s*$/, '\n')}`);
  }
  // 中身をそのまま書く（名前を変えたときの wiki リンクの張り替え、chiken.yaml の書き換え、writeMd の下）
  writeRaw(file: string, text: string) {
    const cur = fs.existsSync(file) ? this.read(file) : null;
    // 今のファイルの改行が CRLF なら CRLF で書く。Windows で git が改行を CRLF にして取り出したファイルの、全行の改行を変えないため
    if (cur?.includes('\r\n')) text = text.replace(/\r?\n/g, '\r\n');
    // 中身が変わらない書き換えは書かない（同じ命令を繰り返しても changed: false になる）
    if (cur === text) return;
    if (this.dryRun) return this.plan(file, text);
    this.backup(file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    this.touched = true;
  }
  remove(file: string) {
    if (this.dryRun) return this.plan(file, null);
    this.backup(file);
    fs.rmSync(file);
    this.touched = true;
  }
  rollback() {
    for (const { file, copy } of this.saved) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.copyFileSync(copy, file); }
    for (const f of this.created) fs.rmSync(f, { force: true });
  }
}

// データフォルダの書き換えは 1 つずつ流す。同時に流すと、同じノートに知見を足すときなどに片方が消える。
// .chiken/lock を作れたら自分の番。60 秒より古い lock は、止まったプロセスの残りとみなして消す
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
      if (Date.now() > until) throw new ChikenError('conflict', `ほかの書き換えが終わらない（${path.relative(root, file)}）。止まったプロセスの残りなら消す`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
}

const key = (f: CheckResult['findings'][number]) => f.msg;

// 書き換えを 1 回のトランザクションとして流す。書き換えで増えたエラーがあれば戻す（force なら残す）。
// 書き換える前からあったエラー（手で直したファイルの誤りなど）では、関係のない書き換えを止めない
export function transact<R>(root: string, fn: (tx: Tx, v: Root) => R, opts: { force?: boolean; dryRun?: boolean } = {}): { result: R; check: CheckResult | null; rolledBack: boolean; changed: boolean; history: string; introduced: CheckResult['findings']; warned: CheckResult['findings']; planned: Tx['planned'] } {
  const release = lock(root);
  try {
    const tx = new Tx(root, !!opts.dryRun);
    if (opts.dryRun) {
      const result = fn(tx, readRoot(root));
      return { result, check: null, rolledBack: false, changed: tx.planned.length > 0, history: '', introduced: [], warned: [], planned: tx.planned };
    }
    const before = runCheck(root);
    const had = new Set(before.findings.filter((f) => f.level === 'error').map(key));
    const hadWarn = new Set(before.findings.filter((f) => f.level === 'warn').map(key));
    let result: R;
    try { result = fn(tx, readRoot(root)); } catch (e) { tx.rollback(); throw e; }
    if (!tx.touched) return { result, check: null, rolledBack: false, changed: false, history: tx.historyDir, introduced: [], warned: [], planned: [] };
    let c: CheckResult;
    // 点検そのものが投げたとき（書き換えでデータフォルダが読めなくなったときなど）も戻す
    try { c = runCheck(root); } catch (e) { tx.rollback(); throw e; }
    const introduced = c.findings.filter((f) => f.level === 'error' && !had.has(key(f)));
    // この書き換えで増えた警告（件数を含む警告は、件数が変わると新しい警告として数える）。戻す理由にはしないが、命令の結果で知らせる
    const warned = c.findings.filter((f) => f.level === 'warn' && !hadWarn.has(key(f)));
    const bad = introduced.length > 0;
    const rolledBack = bad && !opts.force;
    if (rolledBack) tx.rollback();
    return { result, check: bad ? c : null, rolledBack, changed: !rolledBack, history: tx.historyDir, introduced, warned: rolledBack ? [] : warned, planned: [] };
  } finally {
    release();
  }
}
