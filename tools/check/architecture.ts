// Checks the structure model (architecture/components.ts) and the stories (src/domain/stories.ts) against the actual code and the domain model,
// and writes the diagrams, tables, the ADR index and the story tables (ADR-0001, ADR-0033).
//
//   pnpm arch                 check, and rewrite docs/architecture.md, docs/adr/README.md and docs/stories.md
//   pnpm arch why <file>      show the component the file belongs to and the decisions (ADRs) about it
//
// Collects the actual code (which file belongs to which component, what it imports, which components the ADRs point to)
// and checks it with the rules in violations below.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { components, externals } from '../../architecture/components';
import { ADR_STATUS, type Adr, type Component, type External } from '../../architecture/types';
import { stories, SYNONYMS, type Entity, type Ref, type Story } from '../../src/domain/stories';
import { ENTITIES } from '../../src/domain/model';
import { en } from '../../src/i18n/en';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCAN = ['src', 'tools', 'test', 'architecture'];
const EXT = /\.(tsx?|mjs|css)$/;


function walk(dir: string): string[] {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) return walk(rel);
    return EXT.test(e.name) ? [rel] : [];
  });
}

function readAdrs(): Adr[] {
  const dir = path.join(ROOT, 'docs', 'adr');
  return fs.readdirSync(dir).filter((f) => /^\d{4}-.+\.md$/.test(f)).sort().map((file) => {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8');
    const fm = raw.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
    const scalar = (k: string) => fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1].trim();
    const list = (k: string) => {
      const m = fm.match(new RegExp(`^${k}:\\s*\\n((?:\\s+-\\s+.+\\n?)+)`, 'm'));
      return m ? m[1].split('\n').map((l) => l.replace(/^\s+-\s+/, '').trim()).filter(Boolean) : [];
    };
    return {
      id: `ADR-${file.slice(0, 4)}`, file, title: raw.match(/^# (.+)$/m)?.[1] ?? file,
      status: scalar('status') ?? '', date: scalar('date') ?? '', components: list('components'), stories: list('stories'), commits: list('commits'),
      supersededBy: scalar('superseded-by'), amendedBy: list('amended-by'),
    };
  });
}

function resolveImport(from: string, spec: string, files: Set<string>): string | null {
  const base = path.normalize(path.join(path.dirname(from), spec));
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) if (files.has(c)) return c;
  return null;
}

function load() {
  const byId = new Map<string, Component>(components.map((c) => [c.id, c]));
  const files = SCAN.flatMap(walk).sort();
  const fileSet = new Set(files);
  const owners = (f: string) => components.filter((c) => c.paths.some((g) => path.matchesGlob(f, g))).map((c) => c.id);
  const ownerOf = new Map(files.map((f) => [f, owners(f)]));
  const imports: { from: string; to: string; file: string }[] = [];
  const pkgImports: { file: string; pkg: string }[] = [];
  const seen = new Set<string>();
  for (const f of files.filter((x) => /\.tsx?$/.test(x))) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)'([^.'][^']*)'/g)) pkgImports.push({ file: f, pkg: m[1].startsWith('@') ? m[1].split('/').slice(0, 2).join('/') : m[1].split('/')[0] });
    for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)'(\.[^']+)'/g)) {
      const target = resolveImport(f, m[1], fileSet);
      const a = ownerOf.get(f)?.[0];
      const b = target ? ownerOf.get(target)?.[0] : undefined;
      if (!a || !b || a === b) continue;
      const key = `${f}|${b}`;
      if (seen.has(key)) continue;
      seen.add(key);
      imports.push({ from: a, to: b, file: f });
    }
  }
  const adrs = readAdrs();
  return { components: components as Component[], externals: externals as External[], byId, files, ownerOf, imports, pkgImports, adrs };
}

// A component and its ancestors (an ADR that points to a container also applies to its children)
function lineage(byId: Map<string, Component>, id: string): string[] {
  const out: string[] = [];
  for (let c = byId.get(id); c; c = c.parent ? byId.get(c.parent) : undefined) out.push(c.id);
  return out;
}

// The mismatches between the structure model and the actual code. The check stops if there are any
function violations(s: ReturnType<typeof load>): string[] {
  const { components, externals, byId, files, ownerOf, imports, pkgImports, adrs } = s;
  const ids = new Set(components.map((c) => c.id));
  const out: string[] = [];
  // Components: IDs are unique. Parents and dependencies exist
  for (const [i, c] of components.entries()) if (components.findIndex((x) => x.id === c.id) !== i) out.push(`component ${c.id}: written twice`);
  for (const c of components) if (c.parent && !ids.has(c.parent)) out.push(`component ${c.id}: parent ${c.parent} does not exist`);
  for (const c of components) for (const d of c.dependsOn) if (!ids.has(d)) out.push(`component ${c.id}: dependency ${d} does not exist`);
  // Components: only components and containers without children have paths
  for (const c of components) if (c.paths.length) for (const k of components) if (k.parent === c.id) out.push(`component ${c.id}: has paths though it has a child (${k.id})`);
  // Files: every file belongs to exactly one component
  for (const f of files) {
    const own = ownerOf.get(f) ?? [];
    if (!own.length) out.push(`${f}: belongs to no component`);
    if (own.length > 1) out.push(`${f}: belongs to ${own.length} components (${own.join(', ')})`);
  }
  // Imports: an import across components must go to an allowed dependency
  for (const i of imports) if (!byId.get(i.from)?.dependsOn.includes(i.to)) out.push(`${i.file}: ${i.from} imports ${i.to}, which is not an allowed dependency of ${i.from}`);
  // npm packages: a package listed in packages of a component may be imported only by that component (ADR-0040)
  for (const i of pkgImports) {
    const owner = components.find((c) => c.packages?.includes(i.pkg));
    if (owner && ownerOf.get(i.file)?.[0] !== owner.id) out.push(`${i.file}: imports ${i.pkg}, but only ${owner.id} may import ${i.pkg}`);
  }
  // Flows: the external at the other end exists
  const ext = new Set(externals.map((e) => e.id));
  for (const c of components) for (const f of c.flows ?? []) if (!ext.has(f.to)) out.push(`component ${c.id}: external ${f.to} does not exist`);
  // ADRs: the frontmatter values have the right form, and the components and stories they point to exist
  const storyIds = new Set(stories.map((x) => x.id));
  for (const a of adrs) {
    if (!(ADR_STATUS as readonly string[]).includes(a.status)) out.push(`${a.id}: status is not one of ${ADR_STATUS.join(' / ')} (${a.status || 'missing'})`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) out.push(`${a.id}: date is not YYYY-MM-DD (${a.date || 'missing'})`);
    if (a.supersededBy && !/^ADR-\d{4}$/.test(a.supersededBy)) out.push(`${a.id}: superseded-by is not ADR-NNNN (${a.supersededBy})`);
    const known = new Set(adrs.map((x) => x.id));
    for (const x of a.amendedBy) if (!/^ADR-\d{4}$/.test(x) || !known.has(x) || x <= a.id) out.push(`${a.id}: amended-by is not a later ADR-NNNN (${x})`);
    for (const c of a.components) if (!ids.has(c)) out.push(`${a.id}: component ${c} does not exist`);
    for (const x of a.stories) if (!storyIds.has(x)) out.push(`${a.id}: story ${x} does not exist`);
  }
  return [...out, ...storyViolations()];
}

// ---- Stories ----

const titleOf = (e: Entity) => (ENTITIES[e].meta()?.title as string | undefined) ?? e;
const entityOf = (r: Ref) => r.split('.')[0] as Entity;
const refsOf = (x: Story): Ref[] => [...x.sees, ...(x.groupBy ? [x.groupBy] : []), ...x.weighs, ...x.avoid];
const EMBED = /\{([^{}]*)\}/g;

// Replaces {Problem} in the text with the title of the model
function prose(text: string): string {
  return text.replace(EMBED, (_, name: string) => titleOf(name as Entity));
}

// What types cannot check: the form and uniqueness of IDs, the names embedded in the text, synonyms, and whether the stories needed first exist and form no loop
function storyViolations(): string[] {
  const out: string[] = [];
  const ids = new Set(stories.map((x) => x.id));
  for (const [i, x] of stories.entries()) {
    if (!/^S\d{2}$/.test(x.id)) out.push(`story ${x.id}: the ID is not S and 2 digits`);
    if (stories.findIndex((y) => y.id === x.id) !== i) out.push(`story ${x.id}: written twice`);
    for (const [key, text] of [['name', x.name], ['when', x.when]] as const) {
      for (const m of text.matchAll(EMBED)) if (!(m[1] in ENTITIES)) out.push(`story ${x.id}, ${key}: {${m[1]}} is not in the domain model (src/domain/model.ts)`);
      const bare = text.replace(EMBED, '');
      for (const [e, words] of Object.entries(SYNONYMS)) for (const w of words ?? []) if (bare.includes(w)) out.push(`story ${x.id}, ${key}: write {${e}}, not "${w}"`);
    }
    for (const n of x.needs) if (!ids.has(n)) out.push(`story ${x.id}: the story needed first, ${n}, does not exist`);
  }
  const byId = new Map(stories.map((x) => [x.id, x]));
  const loops = (from: string, at: string, seen: Set<string>): boolean => (byId.get(at)?.needs ?? []).some((n) => n === from || (!seen.has(n) && (seen.add(n), loops(from, n, seen))));
  for (const x of stories) if (loops(x.id, x.id, new Set())) out.push(`story ${x.id}: following the stories needed first leads back to itself`);
  return out;
}

// What no story refers to (does not stop the check)
function unreferenced(): Entity[] {
  const used = new Set(stories.flatMap((x) => [...refsOf(x), ...[...`${x.name}${x.when}`.matchAll(EMBED)].map((m) => m[1] as Ref)]).map(entityOf));
  return (Object.keys(ENTITIES) as Entity[]).filter((e) => !used.has(e));
}

function check() {
  const s = load();
  const found = violations(s);
  for (const a of s.adrs) {
    for (const h of a.commits) {
      try { execFileSync('git', ['cat-file', '-e', `${h}^{commit}`], { cwd: ROOT, stdio: 'ignore' }); }
      catch { found.push(`${a.id}: commit ${h} does not exist`); }
    }
  }
  if (found.length) {
    console.error(`The structure model and the code do not match (${found.length}):\n${found.map((v) => `- ${v}`).join('\n')}`);
    process.exit(1);
  }
  writeDocs(s);
  writeStories(s);
  const loose = unreferenced();
  console.log(`Components ${s.components.length}, files ${s.files.length}, imports across components ${s.imports.length}, ADRs ${s.adrs.length}, stories ${stories.length}. No mismatches. Rewrote the diagrams and indexes`);
  if (loose.length) console.log(`Not referred to by any story: ${loose.join(', ')}`);
}

function why(target: string) {
  const s = load();
  const rel = path.relative(ROOT, path.resolve(process.cwd(), target));
  const own = s.ownerOf.get(rel) ?? s.components.filter((c) => c.paths.some((g) => path.matchesGlob(rel, g))).map((c) => c.id);
  if (!own.length) { console.log(`${rel} belongs to no component`); return; }
  for (const id of own) {
    const line = lineage(s.byId, id);
    const c = s.byId.get(id)!;
    console.log(`${rel} belongs to "${line.map((x) => s.byId.get(x)!.name).reverse().join(' › ')}"`);
    console.log(`  ${c.sum}`);
    const adrs = s.adrs.filter((a) => a.components.some((x) => line.includes(x)));
    if (!adrs.length) console.log('  No decisions about it');
    for (const a of adrs) console.log(`  - ${a.id} ${a.title} (${a.status}${a.supersededBy ? ` → ${a.supersededBy}` : ''}${a.amendedBy.length ? `, amended by ${a.amendedBy.join(', ')}` : ''}, ${a.date})\n    docs/adr/${a.file}${a.commits.length ? `\n    commits: ${a.commits.join(' ')}` : ''}`);
    if (c.dependsOn.length) console.log(`  Allowed dependencies: ${c.dependsOn.map((x) => s.byId.get(x)?.name ?? x).join(', ')}`);
  }
}

function replaceBetween(file: string, start: string, end: string, body: string, head: string) {
  const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : head;
  const block = `${start}\n\n${body}\n\n${end}`;
  fs.writeFileSync(file, cur.includes(start) ? cur.slice(0, cur.indexOf(start)) + block + cur.slice(cur.indexOf(end) + end.length) : `${cur.trimEnd()}\n\n${block}\n`);
}

function writeDocs(s: ReturnType<typeof load>) {
  const nid = (id: string) => id.replace(/-/g, '_'); // no - in Mermaid ids
  const { components, externals, byId, adrs, files, imports } = s;
  const kids = (id: string) => components.filter((c) => c.parent === id);
  const live = adrs.filter((a) => a.status === 'accepted' || a.status === 'proposed');
  const adrsOf = (id: string) => live.filter((a) => a.components.some((x) => lineage(byId, id).includes(x)));
  const adrCell = (id: string) => adrsOf(id).map((a) => `[${a.id}](adr/${encodeURI(a.file)}) ${a.title}`).join('<br>') || '—';
  const pathCell = (c: Component) => c.paths.map((p) => `\`${p}\``).join('<br>') || '(see "Inside the screen" below)';
  const sys = components.find((c) => c.kind === 'system')!;
  const containers = kids(sys.id);
  const app = containers.find((c) => kids(c.id).length);

  // Overall: externals, containers and flows
  const overall = ['```mermaid', 'flowchart LR'];
  for (const e of externals) overall.push(`  ${nid(e.id)}(["${e.name}"])`);
  overall.push(`  subgraph ${sys.id}["${sys.name}"]`, ...containers.map((c) => `    ${nid(c.id)}["${c.name}"]`), '  end');
  for (const c of containers) for (const f of c.flows ?? []) overall.push(f.dir === 'in' ? `  ${nid(f.to)} -->|${f.label}| ${nid(c.id)}` : `  ${nid(c.id)} -->|${f.label}| ${nid(f.to)}`);
  for (const e of externals) for (const l of e.links ?? []) overall.push(`  ${nid(e.id)} -->|${l.label}| ${nid(l.to)}`);
  for (const c of containers) for (const d of c.dependsOn) overall.push(`  ${nid(c.id)} -.->|uses code| ${nid(byId.get(d)?.kind === 'component' ? byId.get(d)!.parent! : d)}`);
  overall.push('```');
  const containerTable = [
    '| Container | Role | Paths | Decisions |', '| :- | :- | :- | :- |',
    ...containers.map((c) => `| ${c.name} | ${c.sum} | ${pathCell(c)} | ${adrCell(c.id)} |`),
  ];

  // Inside the screen: components and the allowed directions of dependency
  const inner: string[] = [];
  if (app) {
    const comps = kids(app.id);
    inner.push('```mermaid', 'flowchart TB', ...comps.map((c) => `  ${nid(c.id)}["${c.name}"]`));
    // The diagram leaves out arrows that other arrows already reach (transitive reduction). The table lists every allowed dependency
    const ids = new Set(comps.map((c) => c.id));
    const deps = (id: string) => (byId.get(id)?.dependsOn ?? []).filter((d) => ids.has(d));
    const reach = (from: string, to: string, skip: string): boolean => {
      const seen = new Set<string>();
      const st = deps(from).filter((d) => d !== skip);
      while (st.length) { const x = st.pop()!; if (x === to) return true; if (seen.has(x)) continue; seen.add(x); st.push(...deps(x)); }
      return false;
    };
    for (const c of comps) for (const d of deps(c.id)) if (!reach(c.id, d, d)) inner.push(`  ${nid(c.id)} --> ${nid(d)}`);
    inner.push('```', '', '| Component | Role | Paths | Decisions | Allowed dependencies |', '| :- | :- | :- | :- | :- |',
      ...comps.map((c) => `| ${c.name} | ${c.sum} | ${pathCell(c)} | ${adrCell(c.id)} | ${c.dependsOn.map((x) => byId.get(x)?.name ?? x).join(', ') || '—'} |`));
  }
  const bare = components.filter((c) => c.kind !== 'system' && c.paths.length && !adrsOf(c.id).length);
  replaceBetween(
    path.join(ROOT, 'docs', 'architecture.md'),
    '<!-- arch:start (written by pnpm arch. Do not edit by hand) -->', '<!-- arch:end -->',
    [
      '## Overall', '', 'What chiken reads, what it writes and who it reaches. Solid lines are data flows, and dotted lines show a container using the code of another container.', '',
      ...overall, '', ...containerTable, '',
      ...(app ? ['## Inside the screen', '', `How the code of "${app.name}" is split. Imports may go only from top to bottom along the arrows (the check stops the other direction). The diagram leaves out arrows that other arrows already reach. The table has the direct allowed dependencies.`, '', ...inner, ''] : []),
      '## Components without decisions', '', 'Components that have code but no decision (ADR) about them yet. See whether to write one, or whether there is no decision worth writing.', '',
      ...(bare.length ? bare.map((c) => `- ${c.name} (${c.sum})`) : ['None']), '',
      '## Current numbers', '',
      `- Components ${components.length} (containers ${containers.length}, components ${app ? kids(app.id).length : 0}), externals ${externals.length}`,
      `- Files checked ${files.length}, imports across components ${imports.length}`,
      `- ADRs ${adrs.length} (in effect ${live.length})`,
    ].join('\n'),
    '',
  );
  replaceBetween(
    path.join(ROOT, 'docs', 'adr', 'README.md'),
    '<!-- adr-index:start (written by pnpm arch) -->', '<!-- adr-index:end -->',
    ['| Number | Decision | Status | Date | Components |', '| :- | :- | :- | :- | :- |',
      ...adrs.map((a) => `| [${a.id}](${encodeURI(a.file)}) | ${a.title} | ${a.status}${a.supersededBy ? ` (→ ${a.supersededBy})` : ''}${a.amendedBy.length ? ` (amended by ${a.amendedBy.join(', ')})` : ''} | ${a.date} | ${a.components.map((x) => byId.get(x)?.name ?? x).join(', ')} |`)].join('\n'),
    '# ADR\n',
  );
}

// The story tables. In the order of deciding, with the scene that supports each now, and the gaps (no scene supports it)
function writeStories(s: ReturnType<typeof load>) {
  const ref = (r: Ref) => {
    const [e, f] = r.split('.') as [Entity, string | undefined];
    const field = f ? (ENTITIES[e].shape as Record<string, { meta(): { title?: string } | undefined }>)[f]?.meta()?.title ?? f : undefined;
    return `${field ? prose(`${field} of {${e}}`) : titleOf(e)} (\`${r}\`)`;
  };
  const refs = (rs: Ref[]) => rs.map(ref).join('<br>') || '—';
  const scene = (x: Story) => (x.scene ? en.nav[x.scene] : '**Gap**');
  const adrsOf = (x: Story) => s.adrs.filter((a) => a.stories.includes(x.id)).map((a) => `[${a.id}](adr/${encodeURI(a.file)})`).join('<br>') || '—';
  const gaps = stories.filter((x) => !x.scene);
  const loose = unreferenced();
  replaceBetween(
    path.join(ROOT, 'docs', 'stories.md'),
    '<!-- stories:start (written by pnpm arch. Do not edit by hand) -->', '<!-- stories:end -->',
    [
      '## List', '',
      '| ID | Deciding task | When | Needed first | Scene now | Decisions |', '| :- | :- | :- | :- | :- | :- |',
      ...stories.map((x) => `| ${x.id} | ${prose(x.name)} | ${prose(x.when)} | ${x.needs.join(', ') || '—'} | ${scene(x)} | ${adrsOf(x)} |`), '',
      '## What it sees and weighs', '',
      '| ID | Sees | Grouped by | Weighs | Hides |', '| :- | :- | :- | :- | :- |',
      ...stories.map((x) => `| ${x.id} | ${refs(x.sees)} | ${x.groupBy ? ref(x.groupBy) : '—'} | ${refs(x.weighs)} | ${refs(x.avoid)} |`), '',
      '## Gaps', '', 'Stories that no scene supports now.', '',
      ...(gaps.length ? gaps.map((x) => `- ${x.id} ${prose(x.name)}`) : ['None']), '',
      '## Not referred to by any story', '', 'In the domain model, but no story sees or weighs it. See whether a story is missing or the model has something it does not need.', '',
      ...(loose.length ? loose.map((e) => `- ${titleOf(e)} (\`${e}\`)`) : ['None']),
    ].join('\n'),
    '# Stories\n',
  );
}

if (process.argv[2] === 'why') why(process.argv[3] ?? '.');
else check();
