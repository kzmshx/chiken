// Creates the data folder scaffold (chiken init): the minimal shape of docs/data-layout.md, plus AGENTS.md and CLAUDE.md for AI.
// On an existing data folder it adds only the missing parts and does not rewrite existing ones.
// But if AGENTS.md and CLAUDE.md exist without a pointer to chiken, it appends one (ADR-0023)

import fs from 'node:fs';
import path from 'node:path';
import { LAYOUT } from './read';
import { CURRENT_FORMAT } from './format';
import { schemaLine } from './schema-line';
import { catalogOf, type Lang } from '../../i18n';

// Placed so AI tools opening the data folder can find the instructions (chiken agents). Claude Code reads CLAUDE.md, which pulls in AGENTS.md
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
// Whether AGENTS.md points to chiken (used by the check)
export const hasAgentsLead = (dir: string) => {
  const f = path.join(dir, 'AGENTS.md');
  return fs.existsSync(f) && AI_FILES['AGENTS.md'].has.test(fs.readFileSync(f, 'utf8'));
};

// writtenIn is the language the data folder is written in (ADR-0056). Written to chiken.yaml; the scaffold text uses it too, and the screen follows it
export function initRoot(dir: string, title = 'chiken', writtenIn: Lang = 'ja'): { created: boolean; made: string[]; appended: string[] } {
  const created = !fs.existsSync(path.join(dir, LAYOUT.config));
  const t = catalogOf(writtenIn).init;
  const files: Record<string, string> = {
    [LAYOUT.config]: `${schemaLine()}
format: ${CURRENT_FORMAT}
writtenIn: ${writtenIn}
name: chiken
title: ${title}
lead: ${t.lead}
exports:
  - name: all
    title: ${title}
    problems: all
    out: exports/all.html
`,
    [LAYOUT.areas]: `---
contexts:
  - id: main
    name: ${t.context}
areas:
  - id: general
    name: ${t.area}
    context: main
    sum: ${t.areaSum}
---

# ${t.areasTitle}

${t.areasText}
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
    // Existing files are not rewritten. Only when an AI file lacks a pointer to chiken is one appended
    const ai = AI_FILES[f];
    const cur = fs.readFileSync(file, 'utf8');
    if (!ai || ai.has.test(cur)) continue;
    const nl = cur.includes('\r\n') ? '\r\n' : '\n';
    fs.writeFileSync(file, `${cur.replace(/\s*$/, nl)}${nl}${ai.add}${nl}`);
    appended.push(f);
  }
  return { created, made, appended };
}
