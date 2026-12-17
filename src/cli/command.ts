// Shape of a command. The CLI, apply and the edit mode screen share one command table (commands/index.ts) (ADR-0017).
// A command that edits only validates its arguments and returns the edit (op); the caller runs it in a transaction.
// A command that reads writes to its output (Ctx).

import path from 'node:path';
import type { DataFolder } from '../store/markdown-folder/read';
import type { Edit, Snapshot } from '../store/store';
import type { Finding, CheckResult } from '../store/markdown-folder/file-check';
import { ChikenError } from '../runtime/errors';
import { kindOf } from '../operations';
import { usage, type Args } from './args';
import { SAME, type Overlap } from '../domain/insight-links';
import type { ItemKind } from '../domain/ids';

// An edit. op runs inside the transaction and receives the edit and the knowledge base as it is at that point (s). human is the one-line result
export interface Op<R = unknown> { op: (e: Edit, s: Snapshot) => R; human: (r: R) => string }

interface Base {
  usage: string; // Usage (without the noun and verb)
  about: string;
  flags?: string[]; // Options this command accepts (besides those every command accepts)
  max?: number; // Maximum number of positional arguments (default 0). Infinity takes all the rest as one text
  examples?: string[];
}
export interface WriteCmd<R = unknown> extends Base { write: (a: Args) => Op<R> }
export interface ReadCmd extends Base { run: (a: Args, c: Ctx) => void | Promise<void> }
export type Cmd = WriteCmd | ReadCmd;
export const isWrite = (c: Cmd): c is WriteCmd => 'write' in c;
// Puts an editing command into the table while keeping its result type
export const writeCmd = <R>(c: WriteCmd<R>): WriteCmd => c as WriteCmd;

// The plan of one edit. apply and edit mode list these and run them in one transaction
export interface Planned { key: string; op: Op }
// A file that changes (shown by dry-run)
export interface Change { file: string; before: string | null; after: string | null }
export interface Executed {
  results: unknown[];
  rolledBack: boolean;
  check: CheckResult | null;
  changed: boolean;
  history: string;
  introduced: Finding[];
  warned: Finding[];
  planned: Change[] | null; // Only on dry-run
}

// What reading commands and commands that run other commands (apply, serve) receive
export interface Ctx {
  json: boolean;
  // The data folder. A command that writes to it passes 'write', which stops when CHIKEN_FOLDER and the current folder disagree. With --dry-run, a command that has it passes 'read'
  root(use?: 'read' | 'write'): string;
  v(): DataFolder;
  out(human: string, data: unknown): void;
  emit(ok: boolean, data: unknown): void;
  log(s: string): void;
  printCheck(c: CheckResult): void;
  // Turns an argument list into an edit plan (one apply entry, one edit mode command)
  plan(words: string[]): Planned;
  execute(root: string, plans: Planned[], opts: { dryRun?: boolean; force?: boolean }): Executed;
  report(root: string, x: Executed, human: string, data: unknown): void;
}

// ---- Checks shared by commands ----

export function ofKind(s: Pick<Snapshot, 'kb' | 'sourceIds'>, id: string, k: ItemKind): string {
  const got = kindOf(s, id);
  if (!got) throw new ChikenError('not_found', `not found: ${id}`, id);
  if (got !== k) usage(`${id} is ${got === 'insight' || got === 'action' || got === 'approach' ? 'an' : 'a'} ${got} (use chiken ${got} …)`);
  return id;
}
// add requires --origin (so what AI added is not mistaken for the user's own)
export function originOf(a: Args): 'self' | 'ai' {
  const x = a.flag('origin') ?? usage('--origin is required: self if you came up with it, ai if an AI suggested it');
  if (x !== 'self' && x !== 'ai') usage(`--origin must be self or ai: ${x}`);
  return x as 'self' | 'ai';
}
// Current value of a list field
export function currentList(s: Snapshot, k: Exclude<ItemKind, 'insight'>, id: string, field: string): string[] {
  const m = s.kb;
  const list = { goal: m.goals, problem: m.problems, approach: m.approaches, action: m.actions, question: m.questions, source: m.sources }[k] as { id: string }[];
  const o = list.find((x) => x.id === id) as Record<string, unknown> | undefined;
  return Array.isArray(o?.[field]) ? (o[field] as string[]) : [];
}
export const relOf = (v: DataFolder, id: string) => path.relative(v.root, v.files.get(id) ?? v.root);

// Insights that may say the same as one just added (insight add, apply). One line each, under the result
export const overlapLines = (xs: Overlap[] | undefined) => (xs ?? []).map((o) => `  may overlap: ${o.id} [${o.to.join(',')}] (${[o.similarity >= SAME ? `similarity ${o.similarity}` : '', o.words.length ? `shares ${o.words.slice(0, 4).join(', ')}` : ''].filter(Boolean).join('; ')})  ${o.text.slice(0, 60)}`);
