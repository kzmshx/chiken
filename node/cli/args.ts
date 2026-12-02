// 引数の並びを、位置引数とオプションに分ける。CLI の argv、apply の 1 件、編集モードの画面から届く 1 件が、同じ読み方を使う。

import { ChikenError } from '../root/errors';

// 値を取らないフラグ。後ろの引数を値として扱わない
export const BOOL = new Set(['json', 'force', 'edit', 'help', 'version', 'dry-run', 'add', 'remove', 'insights', 'main', 'submit', 'unbound', 'strategy', 'unreasoned', 'watch']);
// どの命令でも受け付けるオプション
export const GLOBAL = ['root', 'json', 'force', 'dry-run', 'help', 'version'];

export type Flags = Map<string, string | true>;

export function parseWords(words: string[]): { pos: string[]; flags: Flags } {
  const flags: Flags = new Map();
  const pos: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const a = words[i];
    if (a === '-h') { flags.set('help', true); continue; }
    if (a === '-V') { flags.set('version', true); continue; }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const k = eq < 0 ? a.slice(2) : a.slice(2, eq);
      if (eq >= 0) flags.set(k, a.slice(eq + 1));
      else if (!BOOL.has(k) && words[i + 1] !== undefined && !words[i + 1].startsWith('--')) flags.set(k, words[++i]);
      else flags.set(k, true);
    } else pos.push(a);
  }
  return { pos, flags };
}

export const usage = (msg: string): never => { throw new ChikenError('usage', msg); };
export const list = (v?: string) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : []);

// 1 つの命令に渡す位置引数とオプション
export class Args {
  constructor(readonly args: string[], readonly flags: Flags) {}
  flag(k: string) { const v = this.flags.get(k); return typeof v === 'string' ? v : undefined; }
  has(k: string) { return this.flags.has(k); }
  need(k: string, what: string) { return this.flag(k) ?? usage(`--${k} is required (${what})`); }
  arg(i: number, what: string) { return this.args[i] ?? usage(`${what} is required`); }
  // i 番目から後ろを、空白でつないだ 1 つの文として読む
  rest(i: number) { return this.args.slice(i).join(' '); }
}
