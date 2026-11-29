// 書き換えのトランザクション。CLI（node/cli.ts）と編集モード（node/serve.ts）が同じものを使う。
// 書き換える前のファイルを <データフォルダ>/.chiken/history/<日時>/ にバックアップし、書き換えた後に点検し、エラーがあれば書き換えを戻す。
// 書き換えるのは主に frontmatter で、本文に触るのは、新しいファイルを作るとき、名前を変えるとき（見出しと wiki リンク）、消すときだけ。

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { runCheck, type CheckResult } from './check';
import { readRoot, type Root } from './read';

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
  constructor(readonly root: string) {}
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
    this.backup(file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const clean = Object.fromEntries(Object.entries(fm).filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length)));
    fs.writeFileSync(file, `---\n${toYaml(clean)}---\n\n${body.replace(/^\n+/, '').replace(/\s*$/, '\n')}`);
    this.touched = true;
  }
  // 本文ごと書き換える（名前を変えたときの wiki リンクの張り替えだけに使う）
  writeRaw(file: string, text: string) {
    this.backup(file);
    fs.writeFileSync(file, text);
    this.touched = true;
  }
  remove(file: string) {
    this.backup(file);
    fs.rmSync(file);
    this.touched = true;
  }
  rollback() {
    for (const { file, copy } of this.saved) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.copyFileSync(copy, file); }
    for (const f of this.created) fs.rmSync(f, { force: true });
  }
}

// 書き換えを 1 回のトランザクションとして流す。点検でエラーがあれば戻す（force なら残す）
export function transact<R>(root: string, fn: (tx: Tx, v: Root) => R, opts: { force?: boolean } = {}): { result: R; check: CheckResult | null; rolledBack: boolean; history: string } {
  const tx = new Tx(root);
  let result: R;
  try { result = fn(tx, readRoot(root)); } catch (e) { tx.rollback(); throw e; }
  if (!tx.touched) return { result, check: null, rolledBack: false, history: tx.historyDir };
  let c: CheckResult;
  // 点検そのものが投げたとき（書き換えでデータフォルダが読めなくなったときなど）も戻す
  try { c = runCheck(root); } catch (e) { tx.rollback(); throw e; }
  const rolledBack = !c.ok && !opts.force;
  if (rolledBack) tx.rollback();
  return { result, check: c, rolledBack, history: tx.historyDir };
}
