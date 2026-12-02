// 命令の表。CLI・apply・編集モードの画面が、この 1 つの表を使う。
// 命令は「名詞 動詞」（problem add、insight set）と、種類をまたぐ命令（show、link、check、build）に分ける（ADR-0017）。

import { usage } from '../args';
import type { Cmd } from '../command';
import { FOLDER } from './folder';
import { ITEMS } from './items';
import { LINKS } from './links';

export const CMDS: Record<string, Cmd> = { ...ITEMS, ...LINKS, ...FOLDER };
export const NOUNS = ['goal', 'problem', 'approach', 'action', 'milestone', 'source', 'insight', 'collection', 'area', 'skill'];
export const verbsOf = (n: string) => Object.keys(CMDS).filter((k) => k.startsWith(`${n} `));

// 位置引数から命令を決める。名詞と動詞、種類をまたぐ命令の順に見る
export function resolve(p: string[]): { key: string; args: string[] } {
  if (NOUNS.includes(p[0])) {
    const key = `${p[0]} ${p[1] ?? ''}`;
    if (!CMDS[key]) usage(`unknown command: ${key.trim()} (${verbsOf(p[0]).join(', ')})`);
    return { key, args: p.slice(2) };
  }
  if (CMDS[p[0]]) return { key: p[0], args: p.slice(1) };
  return usage(`unknown command: ${p[0] ?? ''} (see chiken help)`);
}

export const HELP = () => `chiken [--root <data folder>] [--json] [--dry-run] [--force] <noun> <verb> …
chiken --version / chiken help / chiken <noun> <verb> --help (usage and examples)

The data folder is --root, then the CHIKEN_ROOT environment variable, then the nearest chiken.yaml above the current folder.
Writing commands take --dry-run to show the files and lines that would change. When they write, they back up the files to <data folder>/.chiken/history/ first, check the folder afterwards, and undo the change if it added errors (--force keeps it).

${NOUNS.map((n) => `${n.padEnd(11)} ${verbsOf(n).map((k) => k.split(' ')[1]).join(' | ')}`).join('\n')}
${Object.keys(CMDS).filter((k) => !k.includes(' ')).map((k) => `${k.padEnd(11)} ${CMDS[k].about.split('. ')[0].replace(/\.$/, '')}`).join('\n')}

--json returns {version, ok, data, error: {code, message}, check: {rolledBack, findings}} for every command.
Exit codes: 0 success, 1 wrong usage or value, 2 not found, 3 stopped by the check (writes are undone), 4 another write is running.
When working with an AI tool, start with chiken agents (the guide for AI tools).
See "CLI" in docs/data-layout.md for details.`;

// 位置引数に合うヘルプ。引数なしと help は全体、名詞だけならその名詞の動詞すべて、ほかは命令 1 つ。ない命令は使い方の誤りにする
export function helpFor(pos: string[]): string {
  if (!pos.length || pos[0] === 'help') return HELP();
  if (NOUNS.includes(pos[0]) && !pos[1]) return verbsOf(pos[0]).map(helpOf).join('\n\n');
  return helpOf(resolve(pos).key);
}

export const helpOf = (key: string) => {
  const c = CMDS[key];
  return [`chiken ${key} ${c.usage}`.trim(), '', c.about, ...(c.examples?.length ? ['', 'Examples:', ...c.examples.map((e) => `  ${e}`)] : [])].join('\n');
};
