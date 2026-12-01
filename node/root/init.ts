// データフォルダの雛形を置く（chiken init）。中身は docs/data-layout.md の最小の形と、AI 向けの AGENTS.md・CLAUDE.md。
// 前からあるデータフォルダに流すと、雛形のうちないものだけを置き、あるものは書き換えない。
// ただし AGENTS.md と CLAUDE.md がもとからあって chiken への導線がなければ、末尾に足す（ADR-0023）

import fs from 'node:fs';
import path from 'node:path';
import { LAYOUT } from './read';
import { CURRENT_FORMAT } from './format';

// AI の道具がデータフォルダを開いたときに、手順（chiken agents）へ辿れるように置く。Claude Code は CLAUDE.md を読むので、そこから AGENTS.md を読み込ませる
const AGENTS_LEAD = 'This folder is a chiken data folder. Before reading or writing it, run `chiken agents` and follow the guide it prints.';
const AI_FILES: Record<string, { text: string; has: RegExp; add: string }> = {
  'AGENTS.md': {
    text: `# AGENTS.md

${AGENTS_LEAD}

Write rules specific to this data folder below (how to call the CLI, how to quote notes, how to handle what should not be shown, and so on).
`,
    has: /`chiken agents`/,
    add: AGENTS_LEAD,
  },
  'CLAUDE.md': { text: '@AGENTS.md\n', has: /^@AGENTS\.md\s*$/m, add: '@AGENTS.md' },
};
// AGENTS.md に chiken への導線があるか（点検が使う）
export const hasAgentsLead = (dir: string) => {
  const f = path.join(dir, 'AGENTS.md');
  return fs.existsSync(f) && AI_FILES['AGENTS.md'].has.test(fs.readFileSync(f, 'utf8'));
};

export function initRoot(dir: string, title = 'chiken'): { created: boolean; made: string[]; appended: string[] } {
  const created = !fs.existsSync(path.join(dir, LAYOUT.config));
  const files: Record<string, string> = {
    [LAYOUT.config]: `format: ${CURRENT_FORMAT}
name: chiken
title: ${title}
lead: 拾った知見と、向き合っている課題、次にやるアクションをつないだ地図。
exports:
  - name: all
    title: ${title}
    problems: all
    out: exports/all.html
`,
    [LAYOUT.areas]: `---
contexts:
  - id: main
    name: 自分の仕事
areas:
  - id: general
    name: 全般
    context: main
    sum: まだ分けていない課題。
---

# 領域

コンテキスト（課題が属する組織やプロジェクト）と、課題を分ける領域を frontmatter に書く。
`,
    '.gitignore': 'exports/\n.chiken/\n',
    ...Object.fromEntries(Object.entries(AI_FILES).map(([f, a]) => [f, a.text])),
  };
  const made: string[] = [];
  const appended: string[] = [];
  for (const d of [LAYOUT.problems, LAYOUT.actions, path.join(LAYOUT.sources, 'items')]) {
    if (fs.existsSync(path.join(dir, d))) continue;
    fs.mkdirSync(path.join(dir, d), { recursive: true });
    fs.writeFileSync(path.join(dir, d, '.gitkeep'), '');
    made.push(`${d}/`);
  }
  for (const [f, body] of Object.entries(files)) {
    const file = path.join(dir, f);
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, body);
      made.push(f);
      continue;
    }
    // もとからあるファイルは書き換えない。AI 向けのファイルに chiken への導線がないときだけ、末尾に足す
    const ai = AI_FILES[f];
    const cur = fs.readFileSync(file, 'utf8');
    if (!ai || ai.has.test(cur)) continue;
    const nl = cur.includes('\r\n') ? '\r\n' : '\n';
    fs.writeFileSync(file, `${cur.replace(/\s*$/, nl)}${nl}${ai.add}${nl}`);
    appended.push(f);
  }
  return { created, made, appended };
}
