// 構造のモデル（architecture/chiken.ts）とストーリー（architecture/stories.ts）を、コードの実際の姿とドメインモデルに突き合わせ、
// 図・表・ADR の索引・ストーリーの表を書き出す（ADR-0001、ADR-0033）。
//
//   pnpm arch                 検査して、docs/architecture.md・docs/adr/README.md・docs/stories.md を書き直す
//   pnpm arch why <ファイル>   そのファイルが入る構成要素と、そこに関わる判断（ADR）を出す
//
// コードの実際の姿（どのファイルがどの構成要素に入るか、どこを import しているか、ADR がどの構成要素を指すか）を集め、
// 下の violations の決まりで検査する。

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { components, externals } from '../architecture/chiken';
import { ADR_STATUS, type Adr, type Component, type External } from '../architecture/model';
import { stories, SYNONYMS, type Entity, type Ref, type Story } from '../architecture/stories';
import { ENTITIES } from '../schema/model';
import { ja } from '../schema/i18n/ja';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCAN = ['src', 'node', 'tools', 'test', 'schema', 'architecture'];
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

// 構成要素と、その先祖（ADR はコンテナを指せば子にも効く）
function lineage(byId: Map<string, Component>, id: string): string[] {
  const out: string[] = [];
  for (let c = byId.get(id); c; c = c.parent ? byId.get(c.parent) : undefined) out.push(c.id);
  return out;
}

// 構造のモデルとコードの実際の姿の、ずれの一覧。空でなければ検査は止まる
function violations(s: ReturnType<typeof load>): string[] {
  const { components, externals, byId, files, ownerOf, imports, pkgImports, adrs } = s;
  const ids = new Set(components.map((c) => c.id));
  const out: string[] = [];
  // 構成要素: ID が重ならない。親と依存先が実在する
  for (const [i, c] of components.entries()) if (components.findIndex((x) => x.id === c.id) !== i) out.push(`構成要素 ${c.id}: 2 回書かれている`);
  for (const c of components) if (c.parent && !ids.has(c.parent)) out.push(`構成要素 ${c.id}: 親 ${c.parent} がない`);
  for (const c of components) for (const d of c.dependsOn) if (!ids.has(d)) out.push(`構成要素 ${c.id}: 依存先 ${d} がない`);
  // 構成要素: 範囲を持つのはコンポーネントか、子を持たないコンテナ
  for (const c of components) if (c.paths.length) for (const k of components) if (k.parent === c.id) out.push(`構成要素 ${c.id}: 子（${k.id}）を持つのに範囲を持っている`);
  // ファイル: どのファイルも、ちょうど 1 つの構成要素に入る
  for (const f of files) {
    const own = ownerOf.get(f) ?? [];
    if (!own.length) out.push(`${f}: どの構成要素にも入っていない`);
    if (own.length > 1) out.push(`${f}: ${own.length} 個の構成要素に入っている（${own.join(', ')}）`);
  }
  // import: 構成要素をまたぐ import は、依存してよい先に限る
  for (const i of imports) if (!byId.get(i.from)?.dependsOn.includes(i.to)) out.push(`${i.file}: ${i.from} から ${i.to} を import しているが、${i.from} の依存してよい先にない`);
  // npm のパッケージ: 構成要素の packages に書いたものは、その構成要素だけが import してよい（ADR-0040）
  for (const i of pkgImports) {
    const owner = components.find((c) => c.packages?.includes(i.pkg));
    if (owner && ownerOf.get(i.file)?.[0] !== owner.id) out.push(`${i.file}: ${i.pkg} を import しているが、${i.pkg} を読んでよいのは ${owner.id} だけ`);
  }
  // やりとり: 相手の外部が実在する
  const ext = new Set(externals.map((e) => e.id));
  for (const c of components) for (const f of c.flows ?? []) if (!ext.has(f.to)) out.push(`構成要素 ${c.id}: 外部 ${f.to} がない`);
  // ADR: frontmatter の値の形と、指す構成要素・ストーリーが実在する
  const storyIds = new Set(stories.map((x) => x.id));
  for (const a of adrs) {
    if (!(ADR_STATUS as readonly string[]).includes(a.status)) out.push(`${a.id}: status が ${ADR_STATUS.join(' / ')} のどれでもない（${a.status || 'ない'}）`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) out.push(`${a.id}: date が YYYY-MM-DD でない（${a.date || 'ない'}）`);
    if (a.supersededBy && !/^ADR-\d{4}$/.test(a.supersededBy)) out.push(`${a.id}: superseded-by が ADR-NNNN でない（${a.supersededBy}）`);
    for (const c of a.components) if (!ids.has(c)) out.push(`${a.id}: 構成要素 ${c} がない`);
    for (const x of a.stories) if (!storyIds.has(x)) out.push(`${a.id}: ストーリー ${x} がない`);
  }
  return [...out, ...storyViolations()];
}

// ---- ストーリー ----

const titleOf = (e: Entity) => (ENTITIES[e].meta()?.title as string | undefined) ?? e;
const entityOf = (r: Ref) => r.split('.')[0] as Entity;
const refsOf = (x: Story): Ref[] => [...x.sees, ...(x.groupBy ? [x.groupBy] : []), ...x.weighs, ...x.avoid];
const EMBED = /\{([^{}]*)\}/g;

// 地の文の {Problem} を、モデルの表示名に置き換える。表示名が英字（Goal）なら、前後の日本語との間に半角スペースを入れる
function prose(text: string): string {
  return text.replace(EMBED, (_, name: string, at: number) => {
    const t = titleOf(name as Entity);
    if (!/^[\x20-\x7e]+$/.test(t)) return t;
    const before = at > 0 && !/[\s「（『]/.test(text[at - 1]) ? ' ' : '';
    const next = text[at + name.length + 2];
    const after = next !== undefined && !/[\s、。）」』・]/.test(next) ? ' ' : '';
    return `${before}${t}${after}`;
  });
}

// 型で確かめられないもの: ID の形と重なり、地の文に埋め込んだ語、言い換え、前に済んでいるストーリーの実在と輪
function storyViolations(): string[] {
  const out: string[] = [];
  const ids = new Set(stories.map((x) => x.id));
  for (const [i, x] of stories.entries()) {
    if (!/^S\d{2}$/.test(x.id)) out.push(`ストーリー ${x.id}: ID が S と 2 桁の数でない`);
    if (stories.findIndex((y) => y.id === x.id) !== i) out.push(`ストーリー ${x.id}: 2 回書かれている`);
    for (const [key, text] of [['name', x.name], ['when', x.when]] as const) {
      for (const m of text.matchAll(EMBED)) if (!(m[1] in ENTITIES)) out.push(`ストーリー ${x.id} の ${key}: {${m[1]}} はドメインモデル（schema/model.ts）にない`);
      const bare = text.replace(EMBED, '');
      for (const [e, words] of Object.entries(SYNONYMS)) for (const w of words ?? []) if (bare.includes(w)) out.push(`ストーリー ${x.id} の ${key}: 「${w}」でなく {${e}} と書く`);
    }
    for (const n of x.needs) if (!ids.has(n)) out.push(`ストーリー ${x.id}: 前に済んでいるストーリー ${n} がない`);
  }
  const byId = new Map(stories.map((x) => [x.id, x]));
  const loops = (from: string, at: string, seen: Set<string>): boolean => (byId.get(at)?.needs ?? []).some((n) => n === from || (!seen.has(n) && (seen.add(n), loops(from, n, seen))));
  for (const x of stories) if (loops(x.id, x.id, new Set())) out.push(`ストーリー ${x.id}: 前に済んでいるストーリーをたどると、自分に戻る`);
  return out;
}

// どのストーリーからも参照されないもの（止めはしない）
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
      catch { found.push(`${a.id}: コミット ${h} がない`); }
    }
  }
  if (found.length) {
    console.error(`構造のモデルとコードがずれている（${found.length}）:\n${found.map((v) => `- ${v}`).join('\n')}`);
    process.exit(1);
  }
  writeDocs(s);
  writeStories(s);
  const loose = unreferenced();
  console.log(`構成要素 ${s.components.length}、ファイル ${s.files.length}、構成要素をまたぐ import ${s.imports.length}、ADR ${s.adrs.length}、ストーリー ${stories.length}。ずれはない。図と索引を書き直した`);
  if (loose.length) console.log(`どのストーリーからも参照されないもの: ${loose.join(', ')}`);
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

// ストーリーの表。決める順に並べ、今それを支える場面と、空き（支える場面がない）を出す
function writeStories(s: ReturnType<typeof load>) {
  const ref = (r: Ref) => {
    const [e, f] = r.split('.') as [Entity, string | undefined];
    const field = f ? (ENTITIES[e].shape as Record<string, { meta(): { title?: string } | undefined }>)[f]?.meta()?.title ?? f : undefined;
    return `${field ? prose(`{${e}}の${field}`) : titleOf(e)}（\`${r}\`）`;
  };
  const refs = (rs: Ref[]) => rs.map(ref).join('<br>') || '—';
  const scene = (x: Story) => (x.scene ? ja.nav[x.scene] : '**空き**');
  const adrsOf = (x: Story) => s.adrs.filter((a) => a.stories.includes(x.id)).map((a) => `[${a.id}](adr/${encodeURI(a.file)})`).join('<br>') || '—';
  const gaps = stories.filter((x) => !x.scene);
  const loose = unreferenced();
  replaceBetween(
    path.join(ROOT, 'docs', 'stories.md'),
    '<!-- stories:start（pnpm arch が書く。手で直さない） -->', '<!-- stories:end -->',
    [
      '## 一覧', '',
      '| ID | 決める作業 | どんなとき | 前に済んでいるもの | 今の場面 | 関わる判断 |', '| :- | :- | :- | :- | :- | :- |',
      ...stories.map((x) => `| ${x.id} | ${prose(x.name)} | ${prose(x.when)} | ${x.needs.join('、') || '—'} | ${scene(x)} | ${adrsOf(x)} |`), '',
      '## 見るものと判断の材料', '',
      '| ID | 見るもの | まとめ方 | 判断の材料 | 見せないもの |', '| :- | :- | :- | :- | :- |',
      ...stories.map((x) => `| ${x.id} | ${refs(x.sees)} | ${x.groupBy ? ref(x.groupBy) : '—'} | ${refs(x.weighs)} | ${refs(x.avoid)} |`), '',
      '## 空き', '', '今それを支える場面がないストーリー。', '',
      ...(gaps.length ? gaps.map((x) => `- ${x.id} ${prose(x.name)}`) : ['なし']), '',
      '## どのストーリーからも参照されないもの', '', 'ドメインモデルにあるが、どのストーリーも見ない・材料にしないもの。ストーリーが足りないか、モデルに要らないものがあるかを見る。', '',
      ...(loose.length ? loose.map((e) => `- ${titleOf(e)}（\`${e}\`）`) : ['なし']),
    ].join('\n'),
    '# ストーリー\n',
  );
}

if (process.argv[2] === 'why') why(process.argv[3] ?? '.');
else check();
