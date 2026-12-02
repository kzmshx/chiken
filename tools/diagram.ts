// データの定義（schema/model.ts・schema/files.ts）から、ドメインモデルの図と用語の表（docs/domain-model.md の生成部分）と、
// JSON Schema（schema/json/）を書き出す。ADR-0014
//
//   pnpm diagram

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import * as F from '../schema/files';
import { ENTITIES, MapData } from '../schema/model';
import { TERMS, TERM_GROUPS, type Term } from '../schema/i18n/terms';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOC = path.join(ROOT, 'docs', 'domain-model.md');
const GLOSSARY = path.join(ROOT, 'docs', 'glossary.md');
const START = '<!-- generated:start（pnpm diagram が書く。手で直さない） -->';
const END = '<!-- generated:end -->';

interface Meta { title?: string; description?: string; ref?: string }
type Def = { type: string; innerType?: z.ZodType; element?: z.ZodType; entries?: Record<string, string> };
const def = (s: z.ZodType) => (s as unknown as { _zod: { def: Def } })._zod.def;
const meta = (s: z.ZodType) => (s.meta() ?? {}) as Meta;

// 項目の形を、任意か・一覧か・値の一覧と、指すもの（ref）に分ける
function shapeOf(s: z.ZodType): { optional: boolean; many: boolean; values?: string[]; kind: string; ref?: string } {
  let cur = s;
  let optional = false;
  let many = false;
  let ref = meta(s).ref;
  for (;;) {
    const d = def(cur);
    if (d.type === 'optional') { optional = true; cur = d.innerType!; ref ??= meta(cur).ref; continue; }
    if (d.type === 'array') { many = true; cur = d.element!; ref ??= meta(cur).ref; continue; }
    return { optional, many, ref, kind: d.type, values: d.type === 'enum' ? Object.values(d.entries!) : undefined };
  }
}

function main() {
  const lines: string[] = ['```mermaid', 'classDiagram', '  direction LR'];
  const rels: string[] = [];
  const enums: string[] = [];
  for (const [name, o] of Object.entries(ENTITIES)) {
    const em = meta(o);
    const attrs: string[] = [];
    for (const [f, fs_] of Object.entries(o.shape)) {
      if (f === 'id') continue;
      const field = fs_ as z.ZodType;
      const sh = shapeOf(field);
      const title = meta(field).title ?? f;
      if (sh.ref && sh.ref !== name && sh.ref in ENTITIES) {
        rels.push(`  ${name} "*" --> "${sh.many ? '*' : sh.optional ? '0..1' : '1'}" ${sh.ref} : ${title}`);
        continue;
      }
      const kind = sh.values ? sh.values.join(' / ') : sh.many ? '一覧' : sh.kind === 'boolean' ? 'はい / いいえ' : '';
      attrs.push(`    ${title}${sh.optional ? '?' : ''}${kind ? ` : ${kind}` : ''}`);
      if (sh.values) {
        const inner = (() => { let c = field; for (;;) { const d = def(c); if (d.type === 'optional' || d.type === 'array') c = (d.innerType ?? d.element)!; else return c; } })();
        enums.push(`| ${em.title} | ${title} | ${sh.values.map((v) => `\`${v}\``).join(' / ')} | ${meta(inner).description ?? ''} |`);
      }
    }
    lines.push(`  class ${name}["${em.title}"] {`, ...attrs, '  }');
  }
  lines.push(...rels, '```');
  const glossary = ['| もの | 意味 |', '| :- | :- |', ...Object.values(ENTITIES).map((o) => `| ${meta(o).title} | ${meta(o).description ?? ''} |`)];
  const body = [START, '', '## 図', '', ...lines, '', '## 用語', '', ...glossary, '', '## 値の決まり', '', '| もの | 項目 | 値 | 意味 |', '| :- | :- | :- | :- |', ...enums, '', END].join('\n');
  const doc = fs.existsSync(DOC) ? fs.readFileSync(DOC, 'utf8') : '';
  fs.writeFileSync(DOC, doc.includes(START) ? doc.slice(0, doc.indexOf(START)) + body + doc.slice(doc.indexOf(END) + END.length) : `${doc.trimEnd()}\n\n${body}\n`);

  // JSON Schema。エディタで frontmatter と chiken.yaml に補完と警告を効かせ、ほかの道具とスキルが読む
  const out = path.join(ROOT, 'schema', 'json');
  fs.mkdirSync(out, { recursive: true });
  const schemas: Record<string, z.ZodType> = {
    'map.schema.json': MapData, 'chiken.yaml.schema.json': F.ConfigFile, 'areas.schema.json': F.AreasFile, 'goal.schema.json': F.GoalFile, 'problem.schema.json': F.ProblemFile, 'approach.schema.json': F.ApproachFile,
    'action.schema.json': F.ActionFile, 'collection.schema.json': F.CollectionFile, 'source.schema.json': F.SourceFile,
  };
  for (const [f, s] of Object.entries(schemas)) fs.writeFileSync(path.join(out, f), `${JSON.stringify(z.toJSONSchema(s, { unrepresentable: 'any' }), null, 2)}\n`);
  console.log(`${path.relative(ROOT, DOC)} と schema/json/ を書き換えた（もの ${Object.keys(ENTITIES).length}、参照 ${rels.length}、JSON Schema ${Object.keys(schemas).length}）`);
}

// docs/glossary.md, written whole from the term table (schema/i18n/terms.ts, ADR-0041)
function writeGlossary() {
  const cell = (x?: string) => (x ?? '').replaceAll('|', '\\|');
  const table = (terms: Record<string, Term>) => ['| Term | Japanese | Data and code | Meaning |', '| :- | :- | :- | :- |', ...Object.values(terms).map((t) => `| ${cell(t.en)} | ${cell(t.ja)} | ${cell(t.code)} | ${cell(t.means)} |`)];
  const doc = [
    '# Glossary',
    '',
    '<!-- Written by pnpm diagram from schema/i18n/terms.ts. Do not edit by hand -->',
    '',
    'The words chiken uses in its docs, on its screen and in its data, with their Japanese words and where they live. The source of the types is [schema/model.ts](../schema/model.ts) and [schema/files.ts](../schema/files.ts) (JSON Schema in [schema/json/](../schema/json)), and how to write the files is in [data-layout.md](data-layout.md). To change a word, change [schema/i18n/terms.ts](../schema/i18n/terms.ts) and run `pnpm diagram`.',
    ...Object.entries(TERM_GROUPS).flatMap(([k, title]) => ['', `## ${title}`, '', ...table(TERMS[k as keyof typeof TERMS])]),
    '',
  ].join('\n');
  fs.writeFileSync(GLOSSARY, doc);
}

main();
writeGlossary();
