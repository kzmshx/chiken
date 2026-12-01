// AI 向けの手順（chiken agents）と、AI の道具に置く入口のスキル（ADR-0023）。
// 手順は agents/<主題>.md に置き、動いている CLI の版を埋めて出す。手順と CLI の版がずれないよう、手順は CLI のパッケージに入れて配る。
// 入口のスキルは plugin/skills/<名前>/SKILL.md が正本で、Claude Code ではプラグインとして入る。
// ほかの AI の道具には、chiken agents install が共通の置き場所（~/.agents/skills/）に chiken-<名前>/SKILL.md として書く。

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPO } from './lib/paths';
import { ChikenError } from './root/errors';

const GUIDES = path.join(REPO, 'agents');
const ENTRIES = path.join(REPO, 'plugin', 'skills');
// install で書いた入口の印。印のないスキルは利用者か別の道具のもので、上書きも削除もしない
const MARK = '<!-- chiken agents install: この入口は chiken agents uninstall で消せる -->';
export const DEFAULT_SKILLS_DIR = path.join(os.homedir(), '.agents', 'skills');

const version = () => (JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')) as { version: string }).version;
const split = (md: string) => {
  const m = /^---\n([\s\S]*?)\n---\n+/.exec(md.replace(/\r\n/g, '\n'));
  return m ? { fm: m[1], body: md.replace(/\r\n/g, '\n').slice(m[0].length) } : { fm: '', body: md };
};

export function topics(): { name: string; about: string }[] {
  const names = fs.readdirSync(GUIDES).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
  // 使う順に並べ、ここにない主題は名前の順で後ろに置く
  const order = ['overview', 'init', 'ingest', 'record', 'share'];
  return [...order, ...names.filter((n) => !order.includes(n)).sort()].filter((n) => names.includes(n)).map((name) => {
    const { fm } = split(fs.readFileSync(path.join(GUIDES, `${name}.md`), 'utf8'));
    return { name, about: /^about:\s*(.*)$/m.exec(fm)?.[1] ?? '' };
  });
}

export function guide(topic = 'overview'): string {
  const all = topics();
  if (!all.some((t) => t.name === topic)) throw new ChikenError('usage', `知らない主題: ${topic}（${all.map((t) => t.name).join('、')}）`);
  const list = all.filter((t) => t.name !== 'overview').map((t) => `- \`${t.name}\` : ${t.about}`).join('\n');
  const { body } = split(fs.readFileSync(path.join(GUIDES, `${topic}.md`), 'utf8'));
  return body.replaceAll('{{version}}', version()).replace('{{topics}}', list);
}

// 入口のスキル。名前は chiken-<名前> にし、本文の末尾に印を付ける
export function entries(): { name: string; text: string }[] {
  return fs.readdirSync(ENTRIES).sort().map((d) => {
    const md = fs.readFileSync(path.join(ENTRIES, d, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const name = `chiken-${d}`;
    return { name, text: `${md.replace(/^name:\s*.*$/m, `name: ${name}`).replace(/\s*$/, '\n')}\n${MARK}\n` };
  });
}

const target = (dir: string, name: string) => path.join(dir, name, 'SKILL.md');
const ours = (file: string) => fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes(MARK);

export function install(dir = DEFAULT_SKILLS_DIR): { dir: string; written: string[]; unchanged: string[] } {
  const all = entries();
  // 1 つでも印のない同じ名前のスキルがあれば、何も書かずに止める（入口が 2 つ並ばないように）
  const foreign = all.filter((e) => fs.existsSync(target(dir, e.name)) && !ours(target(dir, e.name)));
  if (foreign.length) throw new ChikenError('exists', `同じ名前のスキルがすでにある（chiken agents install が書いたものではない）: ${foreign.map((e) => path.join(dir, e.name)).join('、')}。消すか移してから流し直す`);
  const written: string[] = [];
  const unchanged: string[] = [];
  for (const e of all) {
    const f = target(dir, e.name);
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === e.text) { unchanged.push(e.name); continue; }
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, e.text);
    written.push(e.name);
  }
  return { dir, written, unchanged };
}

export function uninstall(dir = DEFAULT_SKILLS_DIR): { dir: string; removed: string[] } {
  if (!fs.existsSync(dir)) return { dir, removed: [] };
  const removed = fs.readdirSync(dir).filter((d) => d.startsWith('chiken-') && ours(target(dir, d)));
  for (const d of removed) fs.rmSync(path.join(dir, d), { recursive: true });
  return { dir, removed };
}

// install で書いた入口のうち、この版の入口と中身が違うもの（入れ直しを知らせる）
export function stale(dir = DEFAULT_SKILLS_DIR): string[] {
  return entries().filter((e) => ours(target(dir, e.name)) && fs.readFileSync(target(dir, e.name), 'utf8') !== e.text).map((e) => e.name);
}
