// AI 向けの手順（chiken agents）と、AI の道具に置く入口のスキル（chiken skill。ADR-0023・ADR-0025）。
// 手順は agents/<主題>.md に置き、動いている CLI の版を埋めて出す。手順と CLI の版がずれないよう、手順は CLI のパッケージに入れて配る。
// 入口のスキルは agents/skills/<名前>/SKILL.md が正本で、chiken skill install --to <書く先> が、その道具の置き場所に chiken-<名前>/SKILL.md として書く。
// SKILL.md は道具をまたぐ共通の形なので、書く先によって中身は変えない。

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPO } from './lib/paths';
import { ChikenError } from './root/errors';

const GUIDES = path.join(REPO, 'agents');
const ENTRIES = path.join(GUIDES, 'skills');
// install で書いた入口の印。印のないスキルは利用者か別の道具のもので、上書きも削除もしない。0.3.0 の chiken agents install が書いた印も、自分のものとして扱う
const MARK = '<!-- chiken skill install: この入口は chiken skill uninstall で消せる -->';
const OLD_MARKS = ['<!-- chiken agents install: この入口は chiken agents uninstall で消せる -->'];
// 書く先。ホームは os.homedir() で決まる（Windows では USERPROFILE）
export const TARGETS = {
  claude: { about: 'Claude Code', dir: () => path.join(os.homedir(), '.claude', 'skills') },
  agents: { about: 'Codex・GitHub Copilot・Cursor・Gemini CLI など', dir: () => path.join(os.homedir(), '.agents', 'skills') },
} as const;
export type Target = keyof typeof TARGETS;
const NAMES = Object.keys(TARGETS) as Target[];

export function parseTargets(v: string | undefined): Target[] {
  const list = NAMES.map((t) => `${t}（${TARGETS[t].about}）`).join('、');
  if (!v) throw new ChikenError('usage', `--to で書く先を選ぶ: ${list}`);
  const ts = v.split(',').map((x) => x.trim()).filter(Boolean);
  const bad = ts.filter((t) => !NAMES.includes(t as Target));
  if (bad.length) throw new ChikenError('usage', `知らない書く先: ${bad.join('、')}（${list}）`);
  return [...new Set(ts)] as Target[];
}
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

const file = (dir: string, name: string) => path.join(dir, name, 'SKILL.md');
const ours = (f: string) => fs.existsSync(f) && [MARK, ...OLD_MARKS].some((m) => fs.readFileSync(f, 'utf8').includes(m));
const installed = (dir: string) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => d.startsWith('chiken-') && ours(file(dir, d))).sort() : []);

export function install(to: Target): { to: Target; dir: string; written: string[]; unchanged: string[]; alsoIn: Target[] } {
  const dir = TARGETS[to].dir();
  const all = entries();
  // 1 つでも印のない同じ名前のスキルがあれば、何も書かずに止める
  const foreign = all.filter((e) => fs.existsSync(file(dir, e.name)) && !ours(file(dir, e.name)));
  if (foreign.length) throw new ChikenError('exists', `同じ名前のスキルがすでにある（chiken skill install が書いたものではない）: ${foreign.map((e) => path.join(dir, e.name)).join('、')}。消すか移してから流し直す`);
  const written: string[] = [];
  const unchanged: string[] = [];
  for (const e of all) {
    const f = file(dir, e.name);
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === e.text) { unchanged.push(e.name); continue; }
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, e.text);
    written.push(e.name);
  }
  // ほかの書く先にも入っていれば知らせる（両方を読む道具では、入口が 2 つ見えうる）
  const alsoIn = NAMES.filter((t) => t !== to && installed(TARGETS[t].dir()).length);
  return { to, dir, written, unchanged, alsoIn };
}

export function uninstall(to: Target): { to: Target; dir: string; removed: string[] } {
  const dir = TARGETS[to].dir();
  const removed = installed(dir);
  for (const d of removed) fs.rmSync(path.join(dir, d), { recursive: true });
  return { to, dir, removed };
}

// 書く先ごとの、入っている入口と、この版の入口と中身が違うもの
export function list(): { to: Target; about: string; dir: string; installed: string[]; stale: string[] }[] {
  const text = new Map(entries().map((e) => [e.name, e.text]));
  return NAMES.map((to) => {
    const dir = TARGETS[to].dir();
    const ins = installed(dir);
    return { to, about: TARGETS[to].about, dir, installed: ins, stale: ins.filter((n) => fs.readFileSync(file(dir, n), 'utf8') !== text.get(n)) };
  });
}
