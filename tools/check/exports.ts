// Stops exports of src/ that nothing reads: no other file imports them and their own file does not use them (a leftover).
// A name exported and read only in its own file (the type of a parameter, a schema another schema is made of) is let be.
// Reads the import and export statements as text (no type checker): named imports, namespace imports read as <name>.<export>, re-exports and dynamic imports.
// Imports from src/, test/, tools/ and architecture/ count. In pnpm lint.

import fs from 'node:fs';
import path from 'node:path';
import { REPO } from '../../src/runtime/paths';

const ROOTS = ['src', 'test', 'tools', 'architecture'];
const EXT = ['.ts', '.tsx'];

function files(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? (e.name === 'node_modules' ? [] : files(p)) : EXT.some((x) => p.endsWith(x)) && !p.endsWith('.d.ts') ? [p] : [];
  });
}

// The file a relative module specifier points to, or undefined for a package
function resolve(from: string, spec: string): string | undefined {
  if (!spec.startsWith('.')) return undefined;
  const base = path.resolve(path.dirname(from), spec);
  for (const c of [base, ...EXT.map((x) => base + x), ...EXT.map((x) => path.join(base, `index${x}`))]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return undefined;
}

// The names in braces, without type and without the local name after as
const names = (list: string) => list.split(',').map((x) => x.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()).filter(Boolean);
// Comments are dropped so that an example in a comment is not read as code
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

const all = ROOTS.flatMap((r) => files(path.join(REPO, r)));
const exported = new Map<string, Map<string, number>>();
const texts = new Map<string, string>();
const used = new Map<string, Set<string>>();
const use = (file: string, name: string) => (used.get(file) ?? used.set(file, new Set()).get(file)!).add(name);

for (const f of all) {
  const text = code(fs.readFileSync(f, 'utf8'));
  const lineOf = (i: number) => text.slice(0, i).split('\n').length;
  const mine = new Map<string, number>();
  if (f.startsWith(path.join(REPO, 'src'))) {
    for (const m of text.matchAll(/^export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:const|let|function\*?|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm)) mine.set(m[1], lineOf(m.index));
    for (const m of text.matchAll(/^export\s+(?:type\s+)?\{([^}]*)\}(?!\s*from)/gm)) for (const n of names(m[1])) mine.set(n, lineOf(m.index));
  }
  for (const m of text.matchAll(/(?:^|\n)\s*(import|export)\s+(?:type\s+)?([\s\S]*?)\s+from\s+'([^']+)'/g)) {
    const target = resolve(f, m[3]);
    if (!target) continue;
    const clause = m[2];
    const braces = /\{([^}]*)\}/.exec(clause);
    if (braces) for (const n of names(braces[1])) use(target, n);
    const ns = /\*\s+as\s+([A-Za-z_$][\w$]*)/.exec(clause);
    if (ns) for (const x of text.matchAll(new RegExp(`\\b${ns[1]}\\.([A-Za-z_$][\\w$]*)`, 'g'))) use(target, x[1]);
    if (m[1] === 'export' && /^\*\s*$/.test(clause)) use(target, '*');
    const def = /^([A-Za-z_$][\w$]*)\s*(?:,|$)/.exec(clause.trim());
    if (m[1] === 'import' && def) use(target, 'default');
    // A re-export makes the name an export of this file too
    if (m[1] === 'export' && braces && f.startsWith(path.join(REPO, 'src'))) for (const n of braces[1].split(',').map((x) => x.trim().replace(/^type\s+/, '')).filter(Boolean)) mine.set(n.split(/\s+as\s+/).at(-1)!.trim(), lineOf(m.index));
  }
  for (const m of text.matchAll(/import\(\s*'([^']+)'\s*\)/g)) { const t = resolve(f, m[1]); if (t) use(t, '*'); }
  if (mine.size) { exported.set(f, mine); texts.set(f, text); }
}

const unused: string[] = [];
for (const [f, mine] of exported) {
  const u = used.get(f) ?? new Set();
  if (u.has('*')) continue;
  // Read in its own file: written more than once (the export itself is one)
  const local = (n: string) => (texts.get(f)!.match(new RegExp(`(?<![\\w$.])${n.replace(/\$/g, '\\$')}(?![\\w$])`, 'g'))?.length ?? 0) > 1;
  for (const [n, line] of mine) if (!u.has(n) && !local(n)) unused.push(`${path.relative(REPO, f)}:${line}  ${n}`);
}
if (unused.length) {
  console.error(`exports: ${unused.length} exported names nothing reads (remove them):\n${unused.map((x) => `  ${x}`).join('\n')}`);
  process.exit(1);
}
console.log(`exports: ok (${[...exported.values()].reduce((n, m) => n + m.size, 0)} exports)`);
