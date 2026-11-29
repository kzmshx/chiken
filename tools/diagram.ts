// schema/model.cue からドメインモデルの図と用語の表を作り、docs/domain-model.md の生成部分を書き換える。
//
//   pnpm diagram
//
// 構造（もの・属性・参照・多重度）は `cue def --out openapi` の結果から、
// 各フィールドの説明は model.cue のコメントから取る（OpenAPI では参照のフィールドの説明が落ちるため）。

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODEL = path.join(ROOT, 'schema', 'model.cue');
const DOC = path.join(ROOT, 'docs', 'domain-model.md');
const START = '<!-- generated:start（pnpm diagram が書く。手で直さない） -->';
const END = '<!-- generated:end -->';

interface Prop { $ref?: string; type?: string; enum?: string[]; items?: Prop; description?: string }
interface Schema { description?: string; type?: string; enum?: string[]; pattern?: string; required?: string[]; properties?: Record<string, Prop> }

function cue(args: string[]): string {
  try {
    return execFileSync('cue', args, { cwd: ROOT, encoding: 'utf8' });
  } catch {
    return execFileSync('mise', ['exec', '--', 'cue', ...args], { cwd: ROOT, encoding: 'utf8' });
  }
}

// model.cue の #Name: { ... } ごとに、フィールドの直前のコメントと @ja(短い名前) を集める
const jaNames = new Map<string, Map<string, string>>();
function fieldComments(src: string): Map<string, Map<string, string>> {
  const out = new Map<string, Map<string, string>>();
  let cur: Map<string, string> | null = null;
  let curJa: Map<string, string> | null = null;
  let buf: string[] = [];
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    const def = line.match(/^#(\w+):\s*\{/);
    if (def) { cur = new Map(); out.set(def[1], cur); curJa = new Map(); jaNames.set(def[1], curJa); buf = []; continue; }
    if (line === '}') { cur = null; curJa = null; buf = []; continue; }
    if (!cur) continue;
    if (line.startsWith('//')) { buf.push(line.replace(/^\/\/\s?/, '')); continue; }
    const f = line.match(/^(\w+)\??:/);
    if (f) {
      if (buf.length) cur.set(f[1], buf.join(' '));
      const ja = line.match(/@ja\(([^)]*)\)/);
      if (ja) curJa!.set(f[1], ja[1]);
      buf = [];
    }
  }
  return out;
}

const refName = (r?: string) => r?.split('/').pop();
const head = (t?: string) => (t ?? '').split(/[:：]/)[0].trim();

function main() {
  const api = JSON.parse(cue(['def', './schema/model.cue', '--out', 'openapi'])) as { components: { schemas: Record<string, Schema> } };
  const S = api.components.schemas;
  const notes = fieldComments(fs.readFileSync(MODEL, 'utf8'));
  const order = [...notes.keys()];
  const entities = Object.entries(S).filter(([k, s]) => s.type === 'object' && k !== 'Map').sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
  const ja = (k: string, f: string) => jaNames.get(k)?.get(f) ?? f;
  const entityOf = (idName?: string) => (idName && idName.endsWith('Id') ? idName.slice(0, -2) : undefined);
  const label = (k: string) => head(S[k]?.description) || k;

  const lines: string[] = ['```mermaid', 'classDiagram', '  direction LR'];
  const rels: string[] = [];
  for (const [k, s] of entities) {
    const req = new Set(s.required ?? []);
    const attrs: string[] = [];
    for (const [f, p] of Object.entries(s.properties ?? {})) {
      if (f === 'id') continue;
      const target = entityOf(refName(p.$ref) ?? refName(p.items?.$ref));
      if (target && target !== k && S[target]) {
        const many = p.type === 'array';
        const mult = many ? '*' : req.has(f) ? '1' : '0..1';
        rels.push(`  ${k} "*" --> "${mult}" ${target} : ${ja(k, f)}`);
        continue;
      }
      const en = p.enum ?? (p.$ref ? S[refName(p.$ref)!]?.enum : undefined);
      const name = ja(k, f);
      const kind = en ? en.join(' / ') : p.type === 'array' ? '一覧' : p.type === 'boolean' ? 'はい / いいえ' : '';
      attrs.push(`    ${name}${req.has(f) ? '' : '?'}${kind ? ` : ${kind}` : ''}`);
    }
    lines.push(`  class ${k}["${label(k)}"] {`, ...attrs, '  }');
  }
  lines.push(...rels, '```');

  const glossary = ['| もの | 意味 |', '| :- | :- |', ...entities.map(([k, s]) => `| ${label(k)} | ${(s.description ?? '').split(/[:：]/).slice(1).join('：').trim()} |`)];
  const enums: string[] = [];
  for (const [k, s] of entities) {
    for (const [f, p] of Object.entries(s.properties ?? {})) {
      const en = p.enum ?? (p.$ref ? S[refName(p.$ref)!]?.enum : undefined);
      if (en) enums.push(`| ${label(k)} | ${ja(k, f)} | ${en.map((v) => `\`${v}\``).join(' / ')} | ${notes.get(k)?.get(f) ?? p.description ?? S[refName(p.$ref) ?? '']?.description ?? ''} |`);
    }
  }
  const body = [
    START,
    '',
    '## 図',
    '',
    ...lines,
    '',
    '## 用語',
    '',
    ...glossary,
    '',
    '## 値の決まり',
    '',
    '| もの | 項目 | 値 | 意味 |',
    '| :- | :- | :- | :- |',
    ...enums,
    '',
    END,
  ].join('\n');
  const doc = fs.existsSync(DOC) ? fs.readFileSync(DOC, 'utf8') : '';
  const next = doc.includes(START) ? doc.slice(0, doc.indexOf(START)) + body + doc.slice(doc.indexOf(END) + END.length) : `${doc.trimEnd()}\n\n${body}\n`;
  fs.writeFileSync(DOC, next);
  console.log(`${path.relative(ROOT, DOC)} を書き換えた（もの ${entities.length}、参照 ${rels.length}）`);
}

main();
