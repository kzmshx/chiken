// Splits an argument list into positional arguments and options. The CLI argv, one apply entry and one command from the edit mode screen are all read the same way.

import { ChikenError } from '../runtime/errors';

// Flags that take no value. The next argument is not read as their value
export const BOOL = new Set(['json', 'force', 'view', 'help', 'version', 'dry-run', 'add', 'remove', 'insights', 'main', 'submit', 'unbound', 'strategy', 'unreasoned', 'watch']);
// Options every command accepts
export const GLOBAL = ['folder', 'json', 'force', 'dry-run', 'help', 'version'];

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
// Lines of text given in one option (the current state of a problem): one per line when the value has line breaks, else split at commas,
// leaving a comma between digits that groups thousands (1,929) inside its line
export const lines = (v?: string) => (v ? v.split(v.includes('\n') ? '\n' : /,(?!\d{3}(?!\d))/).map((x) => x.trim()).filter(Boolean) : []);

// Positional arguments and options passed to one command
export class Args {
  constructor(readonly args: string[], readonly flags: Flags) {}
  flag(k: string) { const v = this.flags.get(k); return typeof v === 'string' ? v : undefined; }
  has(k: string) { return this.flags.has(k); }
  need(k: string, what: string) { return this.flag(k) ?? usage(`--${k} is required (${what})`); }
  arg(i: number, what: string) { return this.args[i] ?? usage(`${what} is required`); }
  // Reads the arguments from index i on as one text joined with spaces
  rest(i: number) { return this.args.slice(i).join(' '); }
}
