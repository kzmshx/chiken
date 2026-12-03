// AI 向けの手順（chiken agents）と入口のスキル（chiken skill install・uninstall）。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { helpFor } from '../node/cli/commands';
import { fixture, REPO, inproc, tempDir } from './helpers';

// 手順と入口のスキルに書いた `chiken …` の命令とオプションが、CLI のヘルプにあるか。
// ヘルプは CLI と同じ関数で、プロセスを立ち上げずに引く（命令ごとに CLI を立ち上げると、このファイルだけで 30 秒かかっていた）
const global = new Set(['--json', '--root', '--help', '--version', '--dry-run', '--force']); // chiken help の先頭の行にある、どの命令にも使えるもの
const help = (words: string[]) => { try { return { ok: true, out: helpFor(words) }; } catch { return { ok: false, out: '' }; } };
const checkCommands = (name: string, md: string) => {
  for (const [, span] of md.matchAll(/`chiken ([^`]+)`/g)) {
    const tokens = span.replace(/^--root \S+ /, '').split(/\s+/);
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

test('AI 向けの手順は版を埋めて出し、手順と入口のスキルに書いた命令とオプションは CLI にある', async (t) => {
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
    // 入口は版を持たない（手順は動いている CLI が出す）。npx でも動かさない
    assert.doesNotMatch(md, /@kzmshx\/chiken@\d|`npx /, d);
    for (const [, topic] of md.matchAll(/`chiken agents ([a-z]+)`/g)) assert.ok(topics.includes(topic), `${d}: no topic ${topic}`);
    checkCommands(`agents/skills/${d}`, md);
  }
});

test('skill install は入口を --to の書く先に書き、自分で書いていない同じ名前のスキルは上書きしない。uninstall は自分で書いたものだけ消す', async (t) => {
  // ホームを一時フォルダにして流す（Windows では USERPROFILE がホーム）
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
  // ほかの書く先にも入れると知らせる
  assert.deepEqual((await run('skill', 'install', '--to', 'agents')).env.data[0].alsoIn, ['claude']);
  // 古い入口は、手順を出すときと skill ls で知らせる
  const f = path.join(claude, 'chiken-cli', 'SKILL.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('\n# ', '\n# Old '));
  assert.deepEqual((await run('agents')).env.data.stale, [{ to: 'claude', names: ['chiken-cli'] }]);
  assert.deepEqual((await run('skill', 'ls')).env.data.find((x: { to: string }) => x.to === 'claude').stale, ['chiken-cli']);
  // 古い入口は、install で書き直す
  assert.deepEqual((await run('skill', 'install', '--to', 'claude')).env.data[0].written, ['chiken-cli']);
  // 印のない同じ名前のスキルがあれば、何も書かずに止める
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
