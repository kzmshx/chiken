// Instructions for AI (chiken agents) and the entry skills (chiken skill install, uninstall).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { helpFor } from '../node/cli/commands';
import { fixture, REPO, inproc, tempDir } from './helpers';

// Whether the `chiken …` commands and options written in the instructions and the entry skills are in the help of the CLI.
// The help comes from the same function as the CLI, without starting a process (starting the CLI per command took 30 seconds for this file alone)
const global = new Set(['--json', '--folder', '--help', '--version', '--dry-run', '--force']); // the options for every command, on the first line of chiken help
const help = (words: string[]) => { try { return { ok: true, out: helpFor(words) }; } catch { return { ok: false, out: '' }; } };
const checkCommands = (name: string, md: string) => {
  for (const [, span] of md.matchAll(/`chiken ([^`]+)`/g)) {
    const tokens = span.replace(/^--folder \S+ /, '').split(/\s+/);
    const words: string[] = [];
    for (const w of tokens) { if (!/^[a-z]+$/.test(w) || words.length === 2) break; words.push(w); }
    if (!words.length) continue;
    let h = help(words);
    if (!h.ok && words.length === 2) h = help([words[0]]);
    assert.ok(h.ok, `${name}: the command of \`chiken ${span}\` is not in the CLI`);
    for (const f of tokens.map((w) => w.replace(/^\[+|\]+$/g, '')).filter((w) => /^--[a-z-]+$/.test(w) && !global.has(w))) {
      assert.ok(h.out.includes(f), `${name}: ${f} of \`chiken ${span}\` is not in the help of ${words.join(' ')}`);
    }
  }
};

test('instructions for AI carry the version, and the commands and options in the instructions and entry skills exist in the CLI', async (t) => {
  const { cli, exec } = inproc(fixture(t));
  const version = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')).version as string;
  const env = JSON.parse((await cli('--json', 'agents')).out).data;
  const topics = env.topics.map((x: { name: string }) => x.name) as string[];
  assert.deepEqual(topics.slice(0, 5), ['overview', 'init', 'ingest', 'record', 'share']);
  for (const topic of topics) {
    const text = JSON.parse((await cli('--json', 'agents', topic)).out).data.text as string;
    assert.ok(text.includes(`chiken ${version}`) && !text.includes('{{'), topic);
    checkCommands(`agents/${topic}.md`, text);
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
