// Instructions for AI (chiken agents) and the entry skills (chiken skill install, uninstall).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { helpFor } from '../src/cli/commands';
import { SECTION_KEYS } from '../src/domain/fixed-values';
import { fieldHelp, SETTABLE, type SetKind } from '../src/store/markdown-folder/layout';
import { fixture, REPO, inproc, tempDir } from './helpers';

// Whether the `chiken …` commands and options written in the instructions and the entry skills are in the help of the CLI.
// The help comes from the same function as the CLI, without starting a process (starting the CLI per command took 30 seconds for this file alone)
const global = new Set(['--json', '--folder', '--help', '--version', '--dry-run', '--force']); // the options for every command, on the first line of chiken help
const help = (words: string[]) => { try { return { ok: true, out: helpFor(words) }; } catch { return { ok: false, out: '' }; } };
// The fields and sections set writes, and the values of the fields with fixed values (status (idea|doing|done|dropped) in the help)
const settable = (k: string, field: string) => (SETTABLE[k as SetKind] as readonly string[]).includes(field) || ((SECTION_KEYS as Record<string, readonly string[]>)[k] ?? []).includes(field);
const valuesOf = (k: string, field: string) => new RegExp(`(?:^|, )${field} \\(([a-z|]+)\\)`).exec(fieldHelp(k as SetKind))?.[1].split('|');
const placeholder = (w: string | undefined) => !w || /^[<"'…$]/.test(w);
// One command written as words (a backtick `chiken …`, or a line of an apply file): the command and its options are in the help,
// and a set names a field or section of that kind, with a value the field takes
const checkWords = (name: string, shown: string, tokens: string[], flags: string[]) => {
  const words: string[] = [];
  for (const w of tokens) { if (!/^[a-z]+$/.test(w) || words.length === 2) break; words.push(w); }
  if (!words.length) return;
  let h = help(words);
  if (!h.ok && words.length === 2) h = help([words[0]]);
  assert.ok(h.ok, `${name}: the command of ${shown} is not in the CLI`);
  for (const f of flags.filter((w) => !global.has(w))) assert.ok(h.out.includes(f), `${name}: ${f} of ${shown} is not in the help of ${words.join(' ')}`);
  if (words[1] !== 'set' || !(words[0] in SETTABLE)) return;
  const [field, value] = [tokens[3], tokens[4]];
  if (placeholder(field)) return;
  assert.ok(settable(words[0], field), `${name}: ${words[0]} has no field or section ${field} (${shown})`);
  const values = valuesOf(words[0], field);
  if (values && !placeholder(value)) assert.ok(values.includes(value), `${name}: ${value} is not a value of ${words[0]} ${field} (${values.join('|')}; ${shown})`);
};
const checkCommands = (name: string, md: string) => {
  for (const [, span] of md.matchAll(/`chiken ([^`]+)`/g)) {
    const tokens = span.replace(/^--folder \S+ /, '').split(/\s+/);
    checkWords(name, `\`chiken ${span}\``, tokens, tokens.map((w) => w.replace(/^\[+|\]+$/g, '')).filter((w) => /^--[a-z-]+$/.test(w)));
  }
  // Lines of an apply file: an argument list (`["action", "set", …]`) or {cmd, flags, as}
  for (const [, span] of md.matchAll(/`(\[".*?\]|\{"cmd".*?\})`/g)) {
    const strings = [...span.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
    if (span.startsWith('[')) checkWords(name, `\`${span}\``, strings, strings.filter((w) => /^--[a-z-]+$/.test(w)));
    else {
      const cmd = /"cmd": "([^"]+)"/.exec(span)?.[1] ?? '';
      const flags = [.../"flags": \{(.*?)\}/.exec(span)?.[1].matchAll(/"([a-z-]+)":/g) ?? []].map((m) => `--${m[1]}`);
      checkWords(name, `\`${span}\``, cmd.split(' '), flags);
    }
  }
};
// The codes the instructions name (`answer_missing`, `rolled_back`) are codes chiken gives: of a finding, or of an error
const sourceOf = (dir: string): string => fs.readdirSync(dir, { withFileTypes: true }).map((e) => (e.isDirectory() ? sourceOf(path.join(dir, e.name)) : e.name.endsWith('.ts') ? fs.readFileSync(path.join(dir, e.name), 'utf8') : '')).join('\n');
const CODES = (() => {
  const src = sourceOf(path.join(REPO, 'src'));
  const errors = /type ErrorCode = ([^;]+);/.exec(src)?.[1].match(/'[a-z_]+'/g) ?? [];
  return new Set([...src.matchAll(/(?:code: |warn\(|err\(|info\()'([a-z_]+)'/g)].map((m) => m[1]).concat(errors.map((x) => x.slice(1, -1))));
})();
const checkCodes = (name: string, md: string) => {
  for (const [, code] of md.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)) assert.ok(CODES.has(code), `${name}: chiken gives no code ${code}`);
};

test('instructions for AI carry the version, and the commands and options in the instructions and entry skills exist in the CLI', async (t) => {
  const { cli, exec } = inproc(fixture(t));
  const version = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')).version as string;
  const env = JSON.parse((await cli('--json', 'agents')).out).data;
  const topics = env.topics.map((x: { name: string }) => x.name) as string[];
  assert.deepEqual(topics.slice(0, 5), ['overview', 'write', 'init', 'ingest', 'record']);
  for (const topic of topics) {
    const text = JSON.parse((await cli('--json', 'agents', topic)).out).data.text as string;
    assert.ok(text.includes(`chiken ${version}`) && !text.includes('{{'), topic);
    checkCommands(`agents/${topic}.md`, text);
    checkCodes(`agents/${topic}.md`, text);
  }
  assert.equal((await exec('agents', 'nosuch')).status, 1);
  const skills = fs.readdirSync(path.join(REPO, 'agents', 'skills'));
  assert.deepEqual(skills.sort(), ['cli', 'ingest', 'init']);
  for (const d of skills) {
    const md = fs.readFileSync(path.join(REPO, 'agents', 'skills', d, 'SKILL.md'), 'utf8');
    // Entry skills carry no version (the running CLI gives the instructions) and do not run through npx
    assert.doesNotMatch(md, /@kzmshx\/chiken@\d|`npx /, d);
    for (const [, topic] of md.matchAll(/`chiken agents ([a-z]+)`/g)) assert.ok(topics.includes(topic), `${d}: no topic ${topic}`);
    checkCommands(`agents/skills/${d}`, md);
  }
});

test('skill install writes the entry skills to the --to target and does not overwrite a skill of the same name it did not write; uninstall removes only what it wrote', async (t) => {
  // Run with a temporary folder as home (USERPROFILE is home on Windows)
  const home = tempDir(t, 'home');
  const { exec } = inproc(fixture(t), { HOME: home, USERPROFILE: home });
  const run = async (...a: string[]) => {
    const r = await exec('--json', ...a);
    return { status: r.status, env: JSON.parse(r.out || '{}') };
  };
  const claude = path.join(home, '.claude', 'skills');
  const agentsDir = path.join(home, '.agents', 'skills');
  assert.equal((await run('skill', 'install')).status, 1);
  assert.equal((await run('skill', 'install', '--to', 'codex')).status, 1);
  const r = (await run('skill', 'install', '--to', 'claude')).env.data[0];
  assert.deepEqual(r.written, ['chiken-cli', 'chiken-ingest', 'chiken-init']);
  assert.deepEqual(r.alsoIn, []);
  assert.match(fs.readFileSync(path.join(claude, 'chiken-ingest', 'SKILL.md'), 'utf8'), /^name: chiken-ingest$/m);
  assert.ok(!fs.existsSync(agentsDir));
  assert.equal((await run('skill', 'install', '--to', 'claude')).env.data[0].unchanged.length, 3);
  // Installing to another target reports where they already are
  assert.deepEqual((await run('skill', 'install', '--to', 'agents')).env.data[0].alsoIn, ['claude']);
  // Stale entry skills are reported by agents and by skill ls
  const f = path.join(claude, 'chiken-cli', 'SKILL.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('\n# ', '\n# Old '));
  assert.deepEqual((await run('agents')).env.data.stale, [{ to: 'claude', names: ['chiken-cli'] }]);
  assert.deepEqual((await run('skill', 'ls')).env.data.find((x: { to: string }) => x.to === 'claude').stale, ['chiken-cli']);
  // install rewrites stale entry skills
  assert.deepEqual((await run('skill', 'install', '--to', 'claude')).env.data[0].written, ['chiken-cli']);
  // A skill of the same name without the mark stops the install before writing anything
  assert.deepEqual((await run('skill', 'uninstall', '--to', 'agents')).env.data[0].removed, ['chiken-cli', 'chiken-ingest', 'chiken-init']);
  fs.mkdirSync(path.join(agentsDir, 'chiken-ingest'), { recursive: true });
  fs.writeFileSync(path.join(agentsDir, 'chiken-ingest', 'SKILL.md'), '---\nname: chiken-ingest\n---\nWritten by hand\n');
  const x = await run('skill', 'install', '--to', 'agents');
  assert.equal(x.status, 1);
  assert.equal(x.env.error.code, 'exists');
  assert.ok(!fs.existsSync(path.join(agentsDir, 'chiken-cli')));
  assert.deepEqual((await run('skill', 'uninstall', '--to', 'agents')).env.data[0].removed, []);
  assert.ok(fs.existsSync(path.join(agentsDir, 'chiken-ingest', 'SKILL.md')));
  assert.deepEqual((await run('skill', 'uninstall', '--to', 'claude')).env.data[0].removed, ['chiken-cli', 'chiken-ingest', 'chiken-init']);
});
