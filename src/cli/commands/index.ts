// The command table. The CLI, apply and the edit mode screen all use this one table.
// Commands are either "noun verb" (problem add, insight set) or commands across kinds (show, link, check, build) (ADR-0017).

import { usage } from '../args';
import type { Cmd } from '../command';
import { FOLDER } from './folder';
import { GOALS } from './goals';
import { PROBLEMS } from './problems';
import { APPROACHES } from './approaches';
import { ACTIONS } from './actions';
import { QUESTIONS } from './questions';
import { SOURCES } from './sources';
import { INSIGHTS } from './insights';
import { COLLECTIONS } from './collections';
import { MILESTONES } from './milestones';
import { AREAS } from './areas';
import { READ } from './read';
import { LINKS } from './links';

export const CMDS: Record<string, Cmd> = { ...GOALS, ...PROBLEMS, ...APPROACHES, ...ACTIONS, ...QUESTIONS, ...SOURCES, ...INSIGHTS, ...COLLECTIONS, ...MILESTONES, ...AREAS, ...READ, ...LINKS, ...FOLDER };
export const NOUNS = ['goal', 'problem', 'approach', 'action', 'question', 'milestone', 'source', 'insight', 'collection', 'area', 'skill'];
export const verbsOf = (n: string) => Object.keys(CMDS).filter((k) => k.startsWith(`${n} `));

// Finds the command from the positional arguments: noun and verb first, then commands across kinds
export function resolve(p: string[]): { key: string; args: string[] } {
  if (NOUNS.includes(p[0])) {
    const key = `${p[0]} ${p[1] ?? ''}`;
    if (!CMDS[key]) usage(`unknown command: ${key.trim()} (${verbsOf(p[0]).join(', ')})`);
    return { key, args: p.slice(2) };
  }
  if (CMDS[p[0]]) return { key: p[0], args: p.slice(1) };
  return usage(`unknown command: ${p[0] ?? ''} (see chiken help)`);
}

export const HELP = () => `chiken [--folder <data folder>] [--json] [--dry-run] [--force] <noun> <verb> …
chiken --version / chiken help / chiken <noun> <verb> --help (usage and examples)

The data folder is --folder, then the CHIKEN_FOLDER environment variable, then the nearest chiken.yaml above the current folder. When CHIKEN_FOLDER points at one data folder and the search from the current folder finds another, writing stops until --folder says which.
Writing commands take --dry-run to show the files and lines that would change. When they write, they back up the files to <data folder>/.chiken/history/ first, check the folder afterwards, and undo the change if it added errors (--force keeps it).

${NOUNS.map((n) => `${n.padEnd(11)} ${verbsOf(n).map((k) => k.split(' ')[1]).join(' | ')}`).join('\n')}
${Object.keys(CMDS).filter((k) => !k.includes(' ')).map((k) => `${k.padEnd(11)} ${CMDS[k].about.split('. ')[0].replace(/\.$/, '')}`).join('\n')}

--json returns {version, ok, data, error: {code, message}, check: {rolledBack, findings}} for every command.
Exit codes: 0 success, 1 wrong usage or value, 2 not found, 3 stopped by the check (writes are undone), 4 another write is running.
When working with an AI tool, start with chiken agents (the guide for AI tools).
See "CLI" in docs/data-layout.md for details.`;

// Help for the positional arguments: everything for no arguments or help, all verbs of a noun for a noun alone, otherwise one command. An unknown command is a usage error
export function helpFor(pos: string[]): string {
  if (!pos.length || pos[0] === 'help') return HELP();
  if (NOUNS.includes(pos[0]) && !pos[1]) return verbsOf(pos[0]).map(helpOf).join('\n\n');
  return helpOf(resolve(pos).key);
}

export const helpOf = (key: string) => {
  const c = CMDS[key];
  return [`chiken ${key} ${c.usage}`.trim(), '', c.about, ...(c.examples?.length ? ['', 'Examples:', ...c.examples.map((e) => `  ${e}`)] : [])].join('\n');
};
