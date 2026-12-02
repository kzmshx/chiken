// 命令の形。CLI・apply・編集モードの画面が、同じ命令の表（commands/index.ts）を使う（ADR-0017）。
// 書き換える命令は、引数を確かめて書き換え（op）を返すだけにし、トランザクションに流すのは呼ぶ側が行う。
// 読む命令は、出力の先（Ctx）に書く。

import path from 'node:path';
import type { Root } from '../root/read';
import type { Tx } from '../root/tx';
import type { Finding, CheckResult } from '../root/check';
import { ChikenError } from '../root/errors';
import { kindOf } from '../root/ops';
import { usage, type Args } from './args';

// 書き換え。op はトランザクションの中で、その時点のデータフォルダ（v）を受けて流れる。human は結果の 1 行
export interface Op<R = unknown> { op: (tx: Tx, v: Root) => R; human: (r: R) => string }

interface Base {
  usage: string; // 使い方（名詞と動詞を除く）
  about: string;
  flags?: string[]; // この命令が受け付けるオプション（どの命令でも受け付けるものを除く）
  max?: number; // 位置引数の数の上限（既定 0）。Infinity は文として後ろを全部使う
  examples?: string[];
}
export interface WriteCmd<R = unknown> extends Base { write: (a: Args) => Op<R> }
export interface ReadCmd extends Base { run: (a: Args, c: Ctx) => void | Promise<void> }
export type Cmd = WriteCmd | ReadCmd;
export const isWrite = (c: Cmd): c is WriteCmd => 'write' in c;
// 書き換える命令を、結果の型を保ったまま表に入れる
export const writeCmd = <R>(c: WriteCmd<R>): WriteCmd => c as WriteCmd;

// 1 件の書き換えの計画。apply と編集モードは、これを並べて 1 回のトランザクションに流す
export interface Planned { key: string; op: Op }
// 変わるファイル（dry-run で見せる）
export interface Change { file: string; before: string | null; after: string | null }
export interface Executed {
  results: unknown[];
  rolledBack: boolean;
  check: CheckResult | null;
  changed: boolean;
  history: string;
  introduced: Finding[];
  warned: Finding[];
  planned: Change[] | null; // dry-run のときだけ
}

// 読む命令と、命令をまとめて流す命令（apply・serve）に渡すもの
export interface Ctx {
  json: boolean;
  root(): string;
  v(): Root;
  out(human: string, data: unknown): void;
  emit(ok: boolean, data: unknown): void;
  log(s: string): void;
  printCheck(c: CheckResult): void;
  // 引数の並びを、書き換えの計画にする（apply の 1 件、編集モードの 1 件）
  plan(words: string[]): Planned;
  execute(root: string, plans: Planned[], opts: { dryRun?: boolean; force?: boolean }): Executed;
  report(root: string, x: Executed, human: string, data: unknown): void;
}

// ---- 命令が共通に使う確かめ ----

export type Kind = 'goal' | 'problem' | 'approach' | 'action' | 'source' | 'insight';
export function ofKind(v: Root, id: string, k: Kind): string {
  const got = kindOf(v, id);
  if (!got) throw new ChikenError('not_found', `not found: ${id}`, id);
  if (got !== k) usage(`${id} is ${got === 'insight' || got === 'action' || got === 'approach' ? 'an' : 'a'} ${got} (use chiken ${got} …)`);
  return id;
}
// add は --origin を省けない（AI が足したものを自分のものと取り違えないため）
export function originOf(a: Args): 'self' | 'ai' {
  const x = a.flag('origin') ?? usage('--origin is required: self if you came up with it, ai if an AI suggested it');
  if (x !== 'self' && x !== 'ai') usage(`--origin must be self or ai: ${x}`);
  return x as 'self' | 'ai';
}
// 並びの項目の今の値
export function currentList(v: Root, k: Exclude<Kind, 'insight'>, id: string, field: string): string[] {
  const m = v.map;
  const list = { goal: m.goals, problem: m.problems, approach: m.approaches, action: m.actions, source: m.sources }[k] as { id: string }[];
  const o = list.find((x) => x.id === id) as Record<string, unknown> | undefined;
  return Array.isArray(o?.[field]) ? (o[field] as string[]) : [];
}
export const relOf = (v: Root, id: string) => path.relative(v.root, v.files.get(id) ?? v.root);
