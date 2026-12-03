// Stops Japanese in the source and the docs (ADR-0041). The source and the docs are written in English, and Japanese lives only in the places listed in ALLOW.
//
//   pnpm lint (or tsx tools/check/lang.ts)
//
// It reads the files git tracks and reports each line with a Japanese character (kana, kanji, Japanese punctuation and full-width forms).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const JAPANESE = /[\u3000-\u303f\u3040-\u30ff\u4e00-\u9fff\uff00-\uffef]/;

// Where Japanese belongs, and why
const ALLOW: [RegExp, string][] = [
  [/^src\/i18n\/ja\.ts$/, 'the Japanese catalog'],
  [/^docs\/glossary\.md$/, 'written from the term table, with the Japanese words'],
  [/^schema\/json\//, 'written from the schema, quoting the Japanese default headings from the catalog'],
  [/^test\/fixtures\/legacy\//, 'data folders in old formats, kept as they were written'],
  [/^CHANGELOG\.md$/, 'the history of releases, written from past commits'],
];
// In the term table, only the Japanese words (ja: '…') may be Japanese
const JA_VALUE = /\bja: '[^']*'/g;
const LINE_RULES: Record<string, (line: string) => string> = {
  'src/domain/glossary.ts': (line) => line.replace(JA_VALUE, ''),
};

const BINARY = /\.(png|jpe?g|gif|webp|ico|woff2?|zip|pdf)$/i;

function main() {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter((f) => f && !BINARY.test(f));
  const found: string[] = [];
  for (const f of files) {
    if (ALLOW.some(([re]) => re.test(f))) continue;
    const full = path.join(ROOT, f);
    if (!fs.existsSync(full)) continue;
    const rule = LINE_RULES[f] ?? ((l: string) => l);
    const lines = fs.readFileSync(full, 'utf8').split('\n');
    const hits = [f, ...lines].map((l, i) => [i, i === 0 ? l : rule(l)] as const).filter(([, l]) => JAPANESE.test(l));
    if (hits.length === 0) continue;
    for (const [i, l] of hits) found.push(i === 0 ? `${f}: the file name` : `${f}:${i}: ${l.trim().slice(0, 120)}`);
  }
  if (found.length > 0) {
    console.error(`lang: Japanese outside the places that allow it (tools/check/lang.ts). Write it in English, or put the Japanese word in the term table (src/domain/glossary.ts) or the Japanese catalog (src/i18n/ja.ts):\n${found.map((x) => `  ${x}`).join('\n')}`);
    process.exit(1);
  }
  console.log('lang: ok');
}

main();
