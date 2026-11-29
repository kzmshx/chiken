// 構造のモデル（architecture/*.cue）とコードの実際の姿を突き合わせ、図・表・ADR の索引を書き出す。
//
//   pnpm arch                 検査して、docs/architecture.md と docs/adr/README.md を書き直す
//   pnpm arch why <ファイル>   そのファイルが入る構成要素と、そこに関わる判断（ADR）を出す
//
// コードの実際の姿（どのファイルがどの構成要素に入るか、どこを import しているか、ADR がどの構成要素を指すか）を
// facts に集め、architecture/check.cue の規則で検査する。規則は CUE の側にだけ書く。

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCAN = ['src', 'node', 'tools', 'test', 'schema', 'architecture'];
const EXT = /\.(tsx?|mjs|cue|css)$/;

interface Flow { to: string; label: string; dir: 'in' | 'out' }
interface Component { id: string; kind: 'system' | 'container' | 'component'; name: string; sum: string; parent?: string; paths: string[]; dependsOn: string[]; flows?: Flow[] }
interface External { id: string; name: string; sum: string; links?: { to: string; label: string }[] }
interface Adr { id: string; file: string; title: string; status: string; date: string; components: string[]; commits: string[]; supersededBy?: string }

function cue(args: string[]): string {
  try { return execFileSync('cue', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) {
    const err = e as { code?: string; stderr?: string };
    if (err.code === 'ENOENT') return execFileSync('mise', ['exec', '--', 'cue', ...args], { cwd: ROOT, encoding: 'utf8' });
    throw new Error(`cue が止まった:\n${err.stderr ?? e}`);
  }
}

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
      status: scalar('status') ?? '', date: scalar('date') ?? '', components: list('components'), commits: list('commits'),
      supersededBy: scalar('superseded-by'),
    };
  });
}

function resolveImport(from: string, spec: string, files: Set<string>): string | null {
  const base = path.normalize(path.join(path.dirname(from), spec));
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) if (files.has(c)) return c;
  return null;
}

function load() {
  const components = JSON.parse(cue(['export', './architecture/', '-e', 'components', '--out', 'json'])) as Component[];
  const externals = JSON.parse(cue(['export', './architecture/', '-e', 'externals', '--out', 'json'])) as External[];
  const byId = new Map(components.map((c) => [c.id, c]));
  const files = SCAN.flatMap(walk).sort();
  const fileSet = new Set(files);
  const owners = (f: string) => components.filter((c) => c.paths.some((g) => path.matchesGlob(f, g))).map((c) => c.id);
  const ownerOf = new Map(files.map((f) => [f, owners(f)]));
  const imports: { from: string; to: string; file: string }[] = [];
  const seen = new Set<string>();
  for (const f of files.filter((x) => /\.tsx?$/.test(x))) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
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
  return { components, externals, byId, files, ownerOf, imports, adrs };
}

// 構成要素と、その先祖（ADR はコンテナを指せば子にも効く）
function lineage(byId: Map<string, Component>, id: string): string[] {
  const out: string[] = [];
  for (let c = byId.get(id); c; c = c.parent ? byId.get(c.parent) : undefined) out.push(c.id);
  return out;
}

function check() {
  const s = load();
  const facts = {
    files: s.files.map((f) => ({ path: f, components: s.ownerOf.get(f) ?? [] })),
    imports: s.imports,
    adrs: s.adrs.map(({ id, title, status, date, components, supersededBy }) => ({ id, title, status, date, components, ...(supersededBy ? { supersededBy } : {}) })),
  };
  const tmp = path.join(ROOT, '.cache', 'arch-facts.cue');
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, `package arch\n\nfacts: ${JSON.stringify(facts, null, 1)}\n`);
  const cueFiles = ['./architecture/model.cue', './architecture/chiken.cue', './architecture/check.cue', tmp];
  cue(['vet', '-c', ...cueFiles]);
  const violations = JSON.parse(cue(['export', ...cueFiles, '-e', 'violations', '--out', 'json'])) as string[];
  for (const a of s.adrs) {
    for (const h of a.commits) {
      try { execFileSync('git', ['cat-file', '-e', `${h}^{commit}`], { cwd: ROOT, stdio: 'ignore' }); }
      catch { violations.push(`${a.id}: コミット ${h} がない`); }
    }
  }
  if (violations.length) {
    console.error(`構造のモデルとコードがずれている（${violations.length}）:\n${violations.map((v) => `- ${v}`).join('\n')}`);
    process.exit(1);
  }
  writeDocs(s);
  console.log(`構成要素 ${s.components.length}、ファイル ${s.files.length}、構成要素をまたぐ import ${s.imports.length}、ADR ${s.adrs.length}。ずれはない。図と索引を書き直した`);
}

function why(target: string) {
  const s = load();
  const rel = path.relative(ROOT, path.resolve(process.cwd(), target));
  const own = s.ownerOf.get(rel) ?? s.components.filter((c) => c.paths.some((g) => path.matchesGlob(rel, g))).map((c) => c.id);
  if (!own.length) { console.log(`${rel} はどの構成要素にも入っていない`); return; }
  for (const id of own) {
    const line = lineage(s.byId, id);
    const c = s.byId.get(id)!;
    console.log(`${rel} は「${line.map((x) => s.byId.get(x)!.name).reverse().join(' › ')}」に入る`);
    console.log(`  ${c.sum}`);
    const adrs = s.adrs.filter((a) => a.components.some((x) => line.includes(x)));
    if (!adrs.length) console.log('  関わる判断はない');
    for (const a of adrs) console.log(`  - ${a.id} ${a.title}（${a.status}${a.supersededBy ? ` → ${a.supersededBy}` : ''}、${a.date}）\n    docs/adr/${a.file}${a.commits.length ? `\n    コミット: ${a.commits.join(' ')}` : ''}`);
    if (c.dependsOn.length) console.log(`  依存してよい先: ${c.dependsOn.map((x) => s.byId.get(x)?.name ?? x).join('、')}`);
  }
}

function replaceBetween(file: string, start: string, end: string, body: string, head: string) {
  const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : head;
  const block = `${start}\n\n${body}\n\n${end}`;
  fs.writeFileSync(file, cur.includes(start) ? cur.slice(0, cur.indexOf(start)) + block + cur.slice(cur.indexOf(end) + end.length) : `${cur.trimEnd()}\n\n${block}\n`);
}

function writeDocs(s: ReturnType<typeof load>) {
  const nid = (id: string) => id.replace(/-/g, '_'); // Mermaid の id に - を使わない
  const { components, externals, byId, adrs, files, imports } = s;
  const kids = (id: string) => components.filter((c) => c.parent === id);
  const live = adrs.filter((a) => a.status === 'accepted' || a.status === 'proposed');
  const adrsOf = (id: string) => live.filter((a) => a.components.some((x) => lineage(byId, id).includes(x)));
  const adrCell = (id: string) => adrsOf(id).map((a) => `[${a.id}](adr/${encodeURI(a.file)}) ${a.title}`).join('<br>') || '—';
  const pathCell = (c: Component) => c.paths.map((p) => `\`${p}\``).join('<br>') || '（下の「画面の中」）';
  const sys = components.find((c) => c.kind === 'system')!;
  const containers = kids(sys.id);
  const app = containers.find((c) => kids(c.id).length);

  // 全体: 外部とコンテナ、やりとり
  const overall = ['```mermaid', 'flowchart LR'];
  for (const e of externals) overall.push(`  ${nid(e.id)}(["${e.name}"])`);
  overall.push(`  subgraph ${sys.id}["${sys.name}"]`, ...containers.map((c) => `    ${nid(c.id)}["${c.name}"]`), '  end');
  for (const c of containers) for (const f of c.flows ?? []) overall.push(f.dir === 'in' ? `  ${nid(f.to)} -->|${f.label}| ${nid(c.id)}` : `  ${nid(c.id)} -->|${f.label}| ${nid(f.to)}`);
  for (const e of externals) for (const l of e.links ?? []) overall.push(`  ${nid(e.id)} -->|${l.label}| ${nid(l.to)}`);
  for (const c of containers) for (const d of c.dependsOn) overall.push(`  ${nid(c.id)} -.->|コードを使う| ${nid(byId.get(d)?.kind === 'component' ? byId.get(d)!.parent! : d)}`);
  overall.push('```');
  const containerTable = [
    '| コンテナ | 役割 | 範囲 | 関わる判断 |', '| :- | :- | :- | :- |',
    ...containers.map((c) => `| ${c.name} | ${c.sum} | ${pathCell(c)} | ${adrCell(c.id)} |`),
  ];

  // 画面の中: コンポーネントと、依存してよい向き
  const inner: string[] = [];
  if (app) {
    const comps = kids(app.id);
    inner.push('```mermaid', 'flowchart TB', ...comps.map((c) => `  ${nid(c.id)}["${c.name}"]`));
    // 図はほかの矢印でたどれる向きを省く（推移的な縮約）。表には依存してよい先をすべて出す
    const ids = new Set(comps.map((c) => c.id));
    const deps = (id: string) => (byId.get(id)?.dependsOn ?? []).filter((d) => ids.has(d));
    const reach = (from: string, to: string, skip: string): boolean => {
      const seen = new Set<string>();
      const st = deps(from).filter((d) => d !== skip);
      while (st.length) { const x = st.pop()!; if (x === to) return true; if (seen.has(x)) continue; seen.add(x); st.push(...deps(x)); }
      return false;
    };
    for (const c of comps) for (const d of deps(c.id)) if (!reach(c.id, d, d)) inner.push(`  ${nid(c.id)} --> ${nid(d)}`);
    inner.push('```', '', '| コンポーネント | 役割 | 範囲 | 関わる判断 | 依存してよい先 |', '| :- | :- | :- | :- | :- |',
      ...comps.map((c) => `| ${c.name} | ${c.sum} | ${pathCell(c)} | ${adrCell(c.id)} | ${c.dependsOn.map((x) => byId.get(x)?.name ?? x).join('、') || '—'} |`));
  }
  const bare = components.filter((c) => c.kind !== 'system' && c.paths.length && !adrsOf(c.id).length);
  replaceBetween(
    path.join(ROOT, 'docs', 'architecture.md'),
    '<!-- arch:start（pnpm arch が書く。手で直さない） -->', '<!-- arch:end -->',
    [
      '## 全体', '', 'chiken が何を読み、何を書き出し、誰に届くか。実線はデータの流れ、点線はコンテナが別のコンテナのコードを使う向き。', '',
      ...overall, '', ...containerTable, '',
      ...(app ? ['## 画面の中', '', `「${app.name}」のコードの分け方。上から下へ、矢印をたどれる向きにだけ import してよい（逆向きは検査で止まる）。図は、ほかの矢印でたどれる向きを省いている。直接の依存してよい先は表にある。`, '', ...inner, ''] : []),
      '## 判断のない構成要素', '', 'コードはあるが、関わる判断（ADR）がまだない構成要素。判断を書くか、書くほどの判断がないかを見る。', '',
      ...(bare.length ? bare.map((c) => `- ${c.name}（${c.sum}）`) : ['なし']), '',
      '## 今の数字', '',
      `- 構成要素 ${components.length}（コンテナ ${containers.length}、コンポーネント ${app ? kids(app.id).length : 0}）、外部 ${externals.length}`,
      `- 検査したファイル ${files.length}、構成要素をまたぐ import ${imports.length}`,
      `- ADR ${adrs.length}（有効 ${live.length}）`,
    ].join('\n'),
    '',
  );
  replaceBetween(
    path.join(ROOT, 'docs', 'adr', 'README.md'),
    '<!-- adr-index:start（pnpm arch が書く） -->', '<!-- adr-index:end -->',
    ['| 番号 | 判断 | 状態 | 日付 | 関わる構成要素 |', '| :- | :- | :- | :- | :- |',
      ...adrs.map((a) => `| [${a.id}](${encodeURI(a.file)}) | ${a.title} | ${a.status}${a.supersededBy ? `（→ ${a.supersededBy}）` : ''} | ${a.date} | ${a.components.map((x) => byId.get(x)?.name ?? x).join('、')} |`)].join('\n'),
    '# ADR\n',
  );
}

if (process.argv[2] === 'why') why(process.argv[3] ?? '.');
else check();
