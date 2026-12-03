// Writes the domain model diagram and term table (the generated part of docs/domain-model.md) from the data definitions
// (src/domain/model.ts, src/store/markdown-folder/layout.ts). ADR-0014. Also writes docs/glossary.md and the command table of docs/data-layout.md.
// The JSON Schema is written at packaging (tools/generate/json-schema.ts)
//
//   pnpm diagram

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { ENTITIES } from '../../src/domain/model';
import { TERMS, TERM_GROUPS, type Term } from '../../src/domain/glossary';
import { CMDS } from '../../src/cli/commands';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOC = path.join(ROOT, 'docs', 'domain-model.md');
const GLOSSARY = path.join(ROOT, 'docs', 'glossary.md');
const LAYOUT = path.join(ROOT, 'docs', 'data-layout.md');
const START = '<!-- generated:start (written by pnpm diagram. Do not edit by hand) -->';
const END = '<!-- generated:end -->';

interface Meta { title?: string; description?: string; ref?: string }
type Def = { type: string; innerType?: z.ZodType; element?: z.ZodType; entries?: Record<string, string> };
const def = (s: z.ZodType) => (s as unknown as { _zod: { def: Def } })._zod.def;
const meta = (s: z.ZodType) => (s.meta() ?? {}) as Meta;

// Splits the shape of a field into optional, list, enum values and what it points to (ref)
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
      const kind = sh.values ? sh.values.join(' / ') : sh.many ? 'list' : sh.kind === 'boolean' ? 'yes / no' : '';
      attrs.push(`    ${title}${sh.optional ? '?' : ''}${kind ? ` : ${kind}` : ''}`);
      if (sh.values) {
        const inner = (() => { let c = field; for (;;) { const d = def(c); if (d.type === 'optional' || d.type === 'array') c = (d.innerType ?? d.element)!; else return c; } })();
        enums.push(`| ${em.title} | ${title} | ${sh.values.map((v) => `\`${v}\``).join(' / ')} | ${meta(inner).description ?? ''} |`);
      }
    }
    lines.push(`  class ${name}["${em.title}"] {`, ...attrs, '  }');
  }
  lines.push(...rels, '```');
  const body = [START, '', '## Diagram', '', ...lines, '', '## Values', '', '| Entity | Field | Values | Meaning |', '| :- | :- | :- | :- |', ...enums, '', END].join('\n');
  const doc = fs.existsSync(DOC) ? fs.readFileSync(DOC, 'utf8') : '';
  fs.writeFileSync(DOC, doc.includes(START) ? doc.slice(0, doc.indexOf(START)) + body + doc.slice(doc.indexOf(END) + END.length) : `${doc.trimEnd()}\n\n${body}\n`);

  console.log(`Rewrote ${path.relative(ROOT, DOC)} (entities ${Object.keys(ENTITIES).length}, references ${rels.length})`);
}

// docs/glossary.md, written whole from the term table (src/domain/glossary.ts, ADR-0041)
function writeGlossary() {
  const cell = (x?: string) => (x ?? '').replaceAll('|', '\\|');
  const table = (terms: Record<string, Term>) => ['| Term | Japanese | Data and code | Meaning |', '| :- | :- | :- | :- |', ...Object.values(terms).map((t) => `| ${cell(t.en)} | ${cell(t.ja)} | ${cell(t.code)} | ${cell(t.means)} |`)];
  const doc = [
    '# Glossary',
    '',
    '<!-- Written by pnpm diagram from src/domain/glossary.ts. Do not edit by hand -->',
    '',
    'The words chiken uses in its docs, on its screen and in its data, with their Japanese words and where they live. The source of the types is [src/domain/model.ts](../src/domain/model.ts) and [src/store/markdown-folder/layout.ts](../src/store/markdown-folder/layout.ts) (JSON Schema in [schema/json/](../schema/json)), and how to write the files is in [data-layout.md](data-layout.md). To change a word, change [src/domain/glossary.ts](../src/domain/glossary.ts) and run `pnpm diagram`.',
    ...Object.entries(TERM_GROUPS).flatMap(([k, title]) => ['', `## ${title}`, '', ...table(TERMS[k as keyof typeof TERMS])]),
    '',
  ].join('\n');
  fs.writeFileSync(GLOSSARY, doc);
}

// The command table of "CLI" in docs/data-layout.md, written from the command table of the CLI (src/cli/commands/). The usage and the
// about of each command are the same words as chiken <noun> <verb> --help
function writeCommands() {
  const start = '<!-- commands:start (written by pnpm diagram from src/cli/commands/. Do not edit by hand) -->';
  const end = '<!-- commands:end -->';
  const cell = (x: string) => x.replace(/\|/g, '\\|');
  // Outside code, <ID> and the like would be read as HTML
  const text = (x: string) => cell(x).replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rows = Object.entries(CMDS).map(([k, c]) => `| \`${cell(`${k} ${c.usage}`.trim())}\` | ${text(c.about)} |`);
  const doc = fs.readFileSync(LAYOUT, 'utf8');
  if (!doc.includes(start) || !doc.includes(end)) throw new Error(`no command table markers in ${path.relative(ROOT, LAYOUT)}`);
  const body = [start, '', '| Command | What it does |', '| :- | :- |', ...rows, '', end].join('\n');
  fs.writeFileSync(LAYOUT, doc.slice(0, doc.indexOf(start)) + body + doc.slice(doc.indexOf(end) + end.length));
}

main();
writeGlossary();
writeCommands();
