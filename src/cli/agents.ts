// Instructions for AI (chiken agents) and the entry skills placed in AI tools (chiken skill. ADR-0023, ADR-0025).
// Instructions live in agents/<topic>.md and are printed with the running CLI version filled in. They ship in the CLI package so they never drift from the CLI version.
// The source of each entry skill is agents/skills/<name>/SKILL.md. chiken skill install --to <target> writes it into that tool's skill folder as chiken-<name>/SKILL.md.
// SKILL.md is a format shared across tools, so the content is the same for every target.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPO } from '../runtime/paths';
import { ChikenError } from '../runtime/errors';
import { splitMd } from '../store/markdown-folder/frontmatter';

const GUIDES = path.join(REPO, 'agents');
const ENTRIES = path.join(GUIDES, 'skills');
// Mark of an entry written by install. A skill without it belongs to the user or another tool and is never overwritten or removed.
// Its text must not change, or installed entries stop being recognized. It says, in Japanese: "this entry can be removed with chiken skill uninstall"
const MARK = '<!-- chiken skill install: \u3053\u306e\u5165\u53e3\u306f chiken skill uninstall \u3067\u6d88\u305b\u308b -->';
// Targets. The home folder comes from os.homedir() (USERPROFILE on Windows)
export const TARGETS = {
  claude: { about: 'Claude Code', dir: () => path.join(os.homedir(), '.claude', 'skills') },
  agents: { about: 'Codex, GitHub Copilot, Cursor, Gemini CLI and others', dir: () => path.join(os.homedir(), '.agents', 'skills') },
} as const;
export type Target = keyof typeof TARGETS;
const NAMES = Object.keys(TARGETS) as Target[];

export function parseTargets(v: string | undefined): Target[] {
  const list = NAMES.map((t) => `${t} (${TARGETS[t].about})`).join(', ');
  if (!v) throw new ChikenError('usage', `choose where to install with --to: ${list}`);
  const ts = v.split(',').map((x) => x.trim()).filter(Boolean);
  const bad = ts.filter((t) => !NAMES.includes(t as Target));
  if (bad.length) throw new ChikenError('usage', `unknown target: ${bad.join(', ')} (${list})`);
  return [...new Set(ts)] as Target[];
}
const version = () => (JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')) as { version: string }).version;
const split = (md: string) => {
  const { fm, body } = splitMd(md);
  return { fm: fm ?? '', body: body.replace(/^\n+/, '') };
};

export function topics(): { name: string; about: string }[] {
  const names = fs.readdirSync(GUIDES).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
  // In order of use; topics not listed here follow in name order
  const order = ['overview', 'write', 'init', 'ingest', 'record', 'share', 'goal', 'review', 'size', 'tend', 'feedback'];
  return [...order, ...names.filter((n) => !order.includes(n)).sort()].filter((n) => names.includes(n)).map((name) => {
    const { fm } = split(fs.readFileSync(path.join(GUIDES, `${name}.md`), 'utf8'));
    return { name, about: /^about:\s*(.*)$/m.exec(fm)?.[1] ?? '' };
  });
}

export function guide(topic = 'overview'): string {
  const all = topics();
  if (!all.some((t) => t.name === topic)) throw new ChikenError('usage', `unknown topic: ${topic} (${all.map((t) => t.name).join(', ')})`);
  const list = all.filter((t) => t.name !== 'overview').map((t) => `- \`${t.name}\` : ${t.about}`).join('\n');
  const { body } = split(fs.readFileSync(path.join(GUIDES, `${topic}.md`), 'utf8'));
  return body.replaceAll('{{version}}', version()).replace('{{topics}}', list);
}

// Entry skills. Named chiken-<name>, with the mark at the end of the body
export function entries(): { name: string; text: string }[] {
  return fs.readdirSync(ENTRIES).sort().map((d) => {
    const md = fs.readFileSync(path.join(ENTRIES, d, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const name = `chiken-${d}`;
    return { name, text: `${md.replace(/^name:\s*.*$/m, `name: ${name}`).replace(/\s*$/, '\n')}\n${MARK}\n` };
  });
}

const file = (dir: string, name: string) => path.join(dir, name, 'SKILL.md');
const ours = (f: string) => fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes(MARK);
const installed = (dir: string) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => d.startsWith('chiken-') && ours(file(dir, d))).sort() : []);

export function install(to: Target): { to: Target; dir: string; written: string[]; unchanged: string[]; alsoIn: Target[] } {
  const dir = TARGETS[to].dir();
  const all = entries();
  // If any skill with the same name lacks the mark, stop without writing anything
  const foreign = all.filter((e) => fs.existsSync(file(dir, e.name)) && !ours(file(dir, e.name)));
  if (foreign.length) throw new ChikenError('exists', `skills with the same name already exist and were not written by chiken skill install: ${foreign.map((e) => path.join(dir, e.name)).join(', ')} (remove or move them, then run again)`);
  const written: string[] = [];
  const unchanged: string[] = [];
  for (const e of all) {
    const f = file(dir, e.name);
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === e.text) { unchanged.push(e.name); continue; }
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, e.text);
    written.push(e.name);
  }
  // Tell if it is also installed in another target (a tool that reads both may see two entries)
  const alsoIn = NAMES.filter((t) => t !== to && installed(TARGETS[t].dir()).length);
  return { to, dir, written, unchanged, alsoIn };
}

export function uninstall(to: Target): { to: Target; dir: string; removed: string[] } {
  const dir = TARGETS[to].dir();
  const removed = installed(dir);
  for (const d of removed) fs.rmSync(path.join(dir, d), { recursive: true });
  return { to, dir, removed };
}

// Per target: the installed entries, and those whose content differs from this version
export function list(): { to: Target; about: string; dir: string; installed: string[]; stale: string[] }[] {
  const text = new Map(entries().map((e) => [e.name, e.text]));
  return NAMES.map((to) => {
    const dir = TARGETS[to].dir();
    const ins = installed(dir);
    return { to, about: TARGETS[to].about, dir, installed: ins, stale: ins.filter((n) => fs.readFileSync(file(dir, n), 'utf8') !== text.get(n)) };
  });
}
