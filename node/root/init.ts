// 新しいデータフォルダの雛形を作る（chiken init）。中身は docs/data-layout.md の最小の形と、AI 向けの AGENTS.md・CLAUDE.md

import fs from 'node:fs';
import path from 'node:path';
import { LAYOUT } from './read';
import { CURRENT_FORMAT } from './format';

export function initRoot(dir: string, title = 'chiken'): string[] {
  if (fs.existsSync(path.join(dir, LAYOUT.config))) throw new Error(`すでに chiken のデータフォルダがある: ${dir}`);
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
    // AI の道具がデータフォルダを開いたときに、手順（chiken agents）へ辿れるように（ADR-0023）。Claude Code は CLAUDE.md を読むので、そこから AGENTS.md を読み込ませる
    'AGENTS.md': `# AGENTS.md

このフォルダは chiken のデータフォルダ。読み書きする前に \`chiken agents\` を流し、出てきた手順に従う。

このデータフォルダに固有の決まり（CLI の呼び方、メモの引き方、見せたくないものの扱いなど）は、この下に書く。
`,
    'CLAUDE.md': '@AGENTS.md\n',
  };
  const made: string[] = [];
  for (const d of [LAYOUT.problems, LAYOUT.actions, path.join(LAYOUT.sources, 'items')]) {
    fs.mkdirSync(path.join(dir, d), { recursive: true });
    fs.writeFileSync(path.join(dir, d, '.gitkeep'), '');
    made.push(`${d}/`);
  }
  for (const [f, body] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, f), body);
    made.push(f);
  }
  return made;
}
