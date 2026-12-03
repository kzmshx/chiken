// Stops the examples in docs/data-layout.md from drifting from the file definitions (src/store/markdown-folder/layout.ts).
//
//   pnpm lint (or tsx tools/check/data-layout.ts)
//
// Takes the first code block after each heading listed in EXAMPLES, reads its frontmatter (or the whole block for chiken.yaml) as YAML,
// and reports values the definition does not accept and fields the definition does not have. The words "…" stand for any text,
// so they are accepted wherever a string is

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { z } from 'zod';
import * as F from '../../src/store/markdown-folder/layout';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOC = path.join(ROOT, 'docs', 'data-layout.md');

// The heading that holds the example, and the definition it follows. frontmatter: the example is a note, and only its frontmatter is read
const EXAMPLES: { heading: string; schema: z.ZodType; frontmatter: boolean }[] = [
  { heading: '### areas.md', schema: F.AreasFile, frontmatter: true },
  { heading: '### Goals (goals/)', schema: F.GoalFile, frontmatter: true },
  { heading: '### Problems (problems/)', schema: F.ProblemFile, frontmatter: true },
  { heading: '### Approaches (approaches/)', schema: F.ApproachFile, frontmatter: true },
  { heading: '### Actions (actions/)', schema: F.ActionFile, frontmatter: true },
  { heading: '### Collections (_index.md)', schema: F.CollectionFile, frontmatter: true },
  { heading: '### Source notes', schema: F.SourceFile, frontmatter: true },
  { heading: '## Settings (chiken.yaml)', schema: F.ConfigFile, frontmatter: false },
];

type Def = { type: string; innerType?: z.ZodType; element?: z.ZodType; shape?: Record<string, z.ZodType>; options?: z.ZodType[]; valueType?: z.ZodType };
const def = (s: z.ZodType) => (s as unknown as { _zod: { def: Def } })._zod.def;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

// Fields of value that schema does not have, at any depth
function extraKeys(schema: z.ZodType, value: unknown, at: string): string[] {
  const d = def(schema);
  if (d.innerType) return extraKeys(d.innerType, value, at);
  if (d.type === 'array' && d.element && Array.isArray(value)) return value.flatMap((v, i) => extraKeys(d.element!, v, `${at}[${i}]`));
  if (d.type === 'record' && d.valueType && isObj(value)) return Object.entries(value).flatMap(([k, v]) => extraKeys(d.valueType!, v, `${at}.${k}`));
  if (d.type === 'union' && d.options) {
    const fits = d.options.filter((o) => o.safeParse(value).success);
    const tries = (fits.length ? fits : d.options).map((o) => extraKeys(o, value, at));
    return tries.reduce((a, b) => (b.length < a.length ? b : a));
  }
  if (d.type === 'object' && d.shape && isObj(value)) {
    return Object.entries(value).flatMap(([k, v]) => (k in d.shape! ? extraKeys(d.shape![k], v, `${at}.${k}`) : [`${at}.${k}`]));
  }
  return [];
}

function exampleOf(doc: string, heading: string): string {
  const lines = doc.split('\n');
  const h = lines.findIndex((l) => l === heading);
  if (h < 0) throw new Error(`no heading: ${heading}`);
  const start = lines.findIndex((l, i) => i > h && l.startsWith('```'));
  const end = lines.findIndex((l, i) => i > start && l === '```');
  return lines.slice(start + 1, end).join('\n');
}

const doc = fs.readFileSync(DOC, 'utf8');
const found: string[] = [];
for (const x of EXAMPLES) {
  let text = exampleOf(doc, x.heading);
  if (x.frontmatter) text = text.split(/^---$/m)[1] ?? '';
  const value: unknown = YAML.parse(text);
  const r = x.schema.safeParse(value);
  if (!r.success) for (const i of r.error.issues) found.push(`${x.heading}: ${i.path.join('.') || '(top)'}: ${i.message}`);
  for (const k of extraKeys(x.schema, value, '')) found.push(`${x.heading}: ${k.slice(1)}: not in the definition`);
}

if (found.length) {
  console.error(`data-layout: the examples in docs/data-layout.md do not match the file definitions (src/store/markdown-folder/layout.ts):\n${found.map((f) => `- ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`data-layout: ok (${EXAMPLES.length} examples)`);
