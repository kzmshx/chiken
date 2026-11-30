// データフォルダ（docs/data-layout.md）を読んで、画面とレポートが使う形（MapData とまとめ）に組み立てる。
// データフォルダは Markdown だけで、ここで組み立てたものは派生物である。

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import type { Action, ActionLink, Insight, InsightSource, MapData, Problem, ProblemArea, ProblemLink, Session, Summary } from '../../src/types';

export interface RootConfig {
  name: string;
  title: string;
  lead: string;
  linkBase?: string; // wiki リンクのパスの起点（データフォルダからの相対）。既定は ..

  rules?: Record<string, Rules>; // 名前を付けた書き換えの規則。エクスポートの rules で指す
  exports: ExportConf[];
}

// 書き換えの規則（ADR-0011）。人に配るエクスポートで、言い換え、文を外す語、残っていたら止める語を当てる
export interface Rules {
  replace?: [string, string][]; // 言い換え。(?i) で始まると正規表現
  drop?: string[]; // 含む文（知見・セッションの文・要点）を外す語。止めはしない
  forbid?: string[]; // 含む文を外し、それでもエクスポートに残っていたら止める語
  lead?: string; // ホームの説明の差し替え
  areaSum?: Record<string, string>; // 領域の説明の差し替え
  priorityText?: string[]; // 「どこから手を付けるか」の文の差し替え
}

export interface ExportConf {
  name: string;
  title: string;
  subtitle?: string;
  sources?: string[];
  problems?: 'all' | 'linked';
  firsthand?: boolean; // 自分で聴いた・観た・読んだインプットだけにする（受け取り方が skimmed のものを外す）
  include?: string[]; // このグループのどれかを持つ課題・アクション・インプット・知見だけを残す
  exclude?: string[]; // このグループのどれかを持つものを外す
  rules?: string; // 当てる規則の名前（chiken.yaml の rules）
  out: string;
  release?: { name: string; title: string; version: string }; // zip にする（レポートと写真を添える）
  contexts?: string[]; // 課題をコンテキストで絞る（areas.md の contexts の ID）。省略はすべて
  start?: 'sources' | 'problems'; // どちらの側を先に開くか。既定は、sources を絞ったエクスポートが sources、絞らないものが problems
}

export interface Collection {
  id: string;
  kind: string; // まとまりの種類（event・series・book）
  type?: string; // イベントの種別（conference・meetup など）
  dates?: string[]; // 開かれた日（イベント）
  dir: string; // データフォルダからの相対
  name: string;
  days?: Record<string, string>;
  sessionMinutes?: number;
  photos?: string; // まとまりからの相対
  summary?: Summary;
}

export interface Root {
  root: string;
  config: RootConfig;
  collections: Collection[];
  map: MapData;
  legacyShare: string[]; // 今は使わない share を書いている ID（点検で groups への移し替えを促す）
  issues: Issue[]; // 読むときに見つけた誤り（知らない項目名、id のないノートなど）。点検（check.ts）が出す
  sourceOf: Map<string, string>; // インプットの id → まとまりの id（まとまりのないインプットは自分の id）
  files: Map<string, string>; // 課題・アクション・インプット・まとまりの id → ファイルの絶対パス
}

// wiki リンク（[[パス]]）のパスの起点。chiken.yaml の linkBase（データフォルダからの相対）で決め、既定はデータフォルダの 1 つ上。
// エディタ固有の設定フォルダには頼らない
export function linkRoot(root: string, config?: Pick<RootConfig, 'linkBase'>): string {
  const c = config ?? (YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')) as RootConfig);
  return path.resolve(root, c.linkBase ?? '..');
}

// データフォルダの中の構造の名前。中身のファイル名は日本語でよいが、構造は英語にそろえる（データフォルダがどこに何個できても同じ形で読めるように）
export const LAYOUT = {
  config: 'chiken.yaml',
  areas: 'areas.md',
  priority: 'priority.md',
  problems: 'problems',
  actions: 'actions',
  sources: 'sources',
  exports: 'exports',
} as const;

type Fm = Record<string, unknown>;
export interface Issue { level: 'error' | 'warn'; msg: string }

// ファイルの種類ごとの項目名（docs/data-layout.md）。ここにない項目は点検で知らせる。
// 見せる範囲に関わる項目の綴りの誤り（group など）は、隠したいものが出てしまうのでエラーにする
export const KEYS = {
  config: ['name', 'title', 'lead', 'linkBase', 'rules', 'exports'],
  export: ['name', 'title', 'subtitle', 'sources', 'problems', 'firsthand', 'include', 'exclude', 'rules', 'out', 'release', 'contexts', 'start'],
  rules: ['replace', 'drop', 'forbid', 'lead', 'areaSum', 'priorityText'],
  areas: ['contexts', 'areas'],
  context: ['id', 'name', 'sum'],
  area: ['id', 'name', 'context', 'sum'],
  problem: ['id', 'area', 'origin', 'before', 'groups', 'session', 'updated'],
  action: ['id', 'kind', 'origin', 'problem', 'also', 'needs', 'basis', 'groups', 'updated'],
  collection: ['id', 'kind', 'type', 'name', 'dates', 'days', 'sessionMinutes', 'photos', 'summary', 'url'],
  source: ['id', 'medium', 'taken', 'type', 'title', 'org', 'who', 'date', 'day', 'time', 'url', 'slides', 'sum', 'take', 'notes', 'points', 'insights', 'groups'],
  insight: ['n', 'text', 'kind', 'author', 'who', 'problems', 'verify', 'groups'],
} as const;
const SENSITIVE = ['groups', 'include', 'exclude', 'rules'];
// ノートを書くほかの道具（Obsidian など）がよく使う項目。chiken は読まずにそのまま残し、知らせもしない
const PASSTHROUGH = ['tags', 'aliases', 'summary', 'date', 'created', 'cssclasses', 'publish'];
const NOTE_KINDS = ['problem', 'action', 'collection', 'source'];
// 見せる範囲に関わる項目に似た綴りか（1 文字の違い・抜け・入れ替え）
function nearSensitive(k: string): string | undefined {
  const d = (a: string, b: string) => {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  };
  return SENSITIVE.find((s) => d(k.toLowerCase(), s) <= 2);
}
export function unknownKeys(o: unknown, kind: keyof typeof KEYS, where: string, issues: Issue[]) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return;
  for (const k of Object.keys(o)) {
    if ((KEYS[kind] as readonly string[]).includes(k)) continue;
    if (NOTE_KINDS.includes(kind) && PASSTHROUGH.includes(k)) continue;
    const near = nearSensitive(k);
    if (near || kind === 'export' || kind === 'rules') issues.push({ level: 'error', msg: `${where}: 知らない項目 ${k}${near ? `（${near} の綴りの誤りなら、隠すつもりのものが出てしまう）` : ''}` });
    else issues.push({ level: 'warn', msg: `${where}: 知らない項目 ${k}（chiken は読まない）` });
  }
}

export function readMd(file: string): { fm: Fm; body: string } {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!m) return { fm: {}, body: text };
  try {
    return { fm: (YAML.parse(m[1]) ?? {}) as Fm, body: text.slice(m[0].length) };
  } catch (e) {
    throw new Error(`${file}: frontmatter の YAML が読めない（git の競合の印が残っていないか）\n${(e as Error).message}`);
  }
}
export const mdFiles = (dir: string): string[] => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.md')).map((f) => path.join(dir, f)) : []);
const title = (body: string) => /^#\s+(.+)$/m.exec(body)?.[1].trim() ?? '';
// 本文の「## 見出し」の下を取る。箇条なら行の配列、文章ならそのまま
function section(body: string, h: string): string | undefined {
  const m = new RegExp(`^## ${h}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(body);
  const t = m?.[1].trim();
  return t || undefined;
}
const bullets = (t?: string) => (t ? t.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim()) : undefined);
// 必須の項目。なければ、どのファイルの何が足りないかを出して止める
const need = (v: unknown, file: string, key: string): string => {
  if (v === undefined || v === null || v === '') throw new Error(`${file}: frontmatter に ${key} がない`);
  return String(v);
};
const str = (v: unknown) => (v === undefined || v === null ? undefined : String(v));
const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : undefined);

export function readRoot(root: string): Root {
  const config = YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')) as RootConfig;
  const legacyShare: string[] = [];
  const issues: Issue[] = [];
  const rel = (f: string) => path.relative(root, f);
  unknownKeys(config, 'config', LAYOUT.config, issues);
  for (const e of config.exports ?? []) unknownKeys(e, 'export', `${LAYOUT.config} の exports の ${e.name}`, issues);
  for (const [n, r] of Object.entries(config.rules ?? {})) unknownKeys(r, 'rules', `${LAYOUT.config} の rules の ${n}`, issues);
  const files = new Map<string, string>();

  const areasFm = readMd(path.join(root, LAYOUT.areas)).fm;
  // コンテキスト（課題が属する組織・プロジェクト）。領域はどれかのコンテキストに属する。コンテキストを書かなければ、コンテキストは 1 つとみなす
  const contexts = ((areasFm.contexts as Fm[] | undefined) ?? []).map((c) => ({ id: String(c.id), name: String(c.name), ...(c.sum ? { sum: String(c.sum) } : {}) }));
  if (!Array.isArray(areasFm.areas)) throw new Error(`${path.join(root, LAYOUT.areas)}: frontmatter に areas がない`);
  unknownKeys(areasFm, 'areas', LAYOUT.areas, issues);
  for (const c of (areasFm.contexts as Fm[] | undefined) ?? []) unknownKeys(c, 'context', `${LAYOUT.areas} の contexts の ${c.id}`, issues);
  for (const a of areasFm.areas as Fm[]) unknownKeys(a, 'area', `${LAYOUT.areas} の areas の ${a.id}`, issues);
  const problemAreas = (areasFm.areas as ProblemArea[]).map((a) => ({ id: a.id, name: a.name, sum: a.sum, ...(a.context ? { context: String(a.context) } : {}) }));

  const problems: Problem[] = [];
  const problemLinks: ProblemLink[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.problems)).sort()) {
    const { fm, body } = readMd(f);
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    if (fm.share !== undefined) legacyShare.push(id);
    unknownKeys(Object.fromEntries(Object.entries(fm).filter(([k]) => k !== 'share')), 'problem', rel(f), issues);
    const p: Problem = { id, area: String(fm.area), origin: fm.origin as Problem['origin'], name: title(body), now: bullets(section(body, '今の状態')) ?? [] };
    const pg = arr(fm.groups);
    if (pg?.length) p.groups = pg;
    const concern = bullets(section(body, '気にしていること'));
    const own = bullets(section(body, '自分の見立て'));
    const why = section(body, 'なぜ課題と見たか');
    if (concern) p.concern = concern;
    if (own) p.own = own;
    if (why) p.why = why;
    if (fm.session) p.session = String(fm.session);
    problems.push(p);
    for (const l of (fm.before as { id: string; kind: ProblemLink['kind']; reason: string }[] | undefined) ?? []) problemLinks.push({ up: l.id, down: id, kind: l.kind, reason: l.reason });
  }

  const actions: Action[] = [];
  const actionLinks: ActionLink[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.actions)).sort()) {
    const { fm, body } = readMd(f);
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    // 詳細を書いたアクションかどうかは、「手順」の見出しがあるかで決める。ないものは見出し 3 つだけの短い形
    const detailed = /^## 手順/m.test(body);
    const a: Action = { id, kind: fm.kind as Action['kind'], origin: fm.origin as Action['origin'], name: title(body), problem: String(fm.problem) };
    const also = arr(fm.also);
    const basis = arr(fm.basis);
    if (also) a.also = also;
    if (basis) a.basis = basis;
    const check = section(body, '確かめること');
    const done = section(body, '終わりの条件');
    const why = section(body, '効きそうな理由');
    if (why) a.why = why;
    if (check) a.check = check;
    if (done) a.done = done;
    if (fm.share !== undefined) legacyShare.push(id);
    unknownKeys(Object.fromEntries(Object.entries(fm).filter(([k]) => k !== 'share')), 'action', rel(f), issues);
    const ag = arr(fm.groups);
    if (ag?.length) a.groups = ag;
    if (detailed) a.doc = body.replace(/<!--[\s\S]*?-->/g, '').trim().replace(/^#\s.*\n+/, '').trim();
    actions.push(a);
    for (const l of (fm.needs as { id: string; kind: ActionLink['kind']; reason: string }[] | undefined) ?? []) actionLinks.push({ from: l.id, to: id, kind: l.kind, reason: l.reason });
  }

  // インプット: まとまり（_index.md のあるフォルダ）と、その中のノート。まとまりのないインプットのノート
  const collections: Collection[] = [];
  const sessions: Session[] = [];
  const insightSources: InsightSource[] = [];
  const insights: Insight[] = [];
  const sourceOf = new Map<string, string>();
  const indexFiles = mdFiles(path.join(root, LAYOUT.sources)).filter((f) => path.basename(f) === '_index.md');
  const collectionDirs = new Map(indexFiles.map((f) => [path.dirname(f), readMd(f).fm]));
  for (const [dir, fm] of collectionDirs) {
    const idx = path.join(dir, '_index.md');
    if (!fm.id) { issues.push({ level: 'error', msg: `${rel(idx)}: id がない（まとまりとして読まない）` }); continue; }
    if (collections.some((c) => c.id === String(fm.id))) issues.push({ level: 'error', msg: `まとまりの ID の重なり: ${fm.id}（${rel(idx)}）` });
    unknownKeys(fm, 'collection', rel(idx), issues);
    files.set(String(fm.id), idx);
    collections.push({ id: String(fm.id), kind: String(fm.kind ?? 'event'), type: str(fm.type), dates: arr(fm.dates), dir: path.relative(root, dir), name: String(fm.name), days: fm.days as Record<string, string>, sessionMinutes: fm.sessionMinutes as number, photos: str(fm.photos), summary: fm.summary as Summary });
  }
  const collectionOf = (f: string) => [...collectionDirs.entries()].find(([dir]) => f.startsWith(dir + path.sep));
  for (const f of mdFiles(path.join(root, LAYOUT.sources)).filter((x) => path.basename(x) !== '_index.md').sort()) {
    const { fm } = readMd(f);
    if (!fm.id) {
      // frontmatter のない Markdown（ただのメモ）は読まない。frontmatter があって id がないものは誤り
      if (Object.keys(fm).length) issues.push({ level: 'error', msg: `${rel(f)}: id がない（インプットとして読まない）` });
      continue;
    }
    const sid = String(fm.id);
    if (fm.share !== undefined) legacyShare.push(sid);
    unknownKeys(Object.fromEntries(Object.entries(fm).filter(([k]) => k !== 'share')), 'source', rel(f), issues);
    files.set(sid, f);
    // まとまりの中で日と時刻を持つ登壇だけを、セッションとして扱う。セッションの ID はインプットの ID と同じ（まとまりをまたいでも重ならない）
    if (fm.medium === undefined) issues.push({ level: 'warn', msg: `${rel(f)}: medium がない（article とみなした）` });
    const medium = String(fm.medium ?? 'article');
    const b = collectionOf(f);
    const isSession = medium === 'talk' && !!b && fm.day !== undefined;
    sourceOf.set(sid, b ? String(b[1].id) : sid);
    const short = sid.split('/').pop()!;
    if (isSession) {
      const s: Session = { id: sid, day: Number(fm.day), time: String(fm.time), name: String(fm.org ?? short), attended: fm.taken === 'live' || fm.taken === 'watched' };
      if (fm.title) s.title = String(fm.title);
      if (fm.who) s.who = String(fm.who);
      if (fm.sum) s.sum = String(fm.sum);
      if (fm.take) s.take = String(fm.take);
      const notes = arr(fm.notes);
      const points = arr(fm.points);
      if (notes) s.notes = notes;
      if (points) s.points = points;
      if (Array.isArray(fm.slides) && fm.slides.length) s.slides = fm.slides as Session['slides'];
      sessions.push(s);
    }
    const src: InsightSource = { id: sid, label: String(fm.org ?? (isSession ? short : fm.title ?? short)), medium: medium as InsightSource['medium'] };
    if (isSession) src.session = sid;
    if (b) src.collection = String(b[1].id);
    if (medium === 'note' && fm.type) src.noteType = String(fm.type);
    if (fm.taken) src.taken = String(fm.taken) as InsightSource['taken'];
    if (fm.date) src.date = String(fm.date);
    if (!isSession) {
      if (fm.title) src.title = String(fm.title);
      const points = arr(fm.points);
      if (points) src.points = points;
      if (Array.isArray(fm.slides) && fm.slides.length) src.links = fm.slides as Session['slides'];
    }
    if (fm.url) src.url = String(fm.url);
    const sg = arr(fm.groups);
    if (sg?.length) src.groups = sg;
    // 知見がまだないインプットも入れる（取り込んだばかりの記事も、インプットに出す）
    insightSources.push(src);
    const list = (fm.insights as Fm[] | undefined) ?? [];
    for (const i of list) {
      if (i.n === undefined || i.n === null || !/^\d+$/.test(String(i.n))) { issues.push({ level: 'error', msg: `${rel(f)}: 番号 n のない知見がある（${String(i.text ?? '').slice(0, 30)}…）` }); continue; }
      unknownKeys(Object.fromEntries(Object.entries(i).filter(([k]) => k !== 'share')), 'insight', `${rel(f)} の知見 ${i.n}`, issues);
      const ins: Insight = { id: `${sid}#${i.n}`, source: sid, text: String(i.text), kind: i.kind as Insight['kind'], author: i.author as Insight['author'], problems: arr(i.problems) ?? [] };
      if (i.who) ins.who = String(i.who);
      if (i.verify) ins.verify = String(i.verify);
      if (i.share !== undefined) legacyShare.push(ins.id);
      const ig = arr(i.groups);
      if (ig?.length) ins.groups = ig;
      insights.push(ins);
    }
  }

  const prio = fs.existsSync(path.join(root, LAYOUT.priority)) ? readMd(path.join(root, LAYOUT.priority)).fm : undefined;
  const map: MapData = {
    title: config.title,
    lead: config.lead,
    priorityNote: prio ? { up: arr(prio.up) ?? [], down: arr(prio.down) ?? [], text: arr(prio.text) ?? [] } : undefined,
    contexts, problemAreas, problems, problemLinks, sessions, insightSources, insights, actions, actionLinks,
  };
  return { root, config, collections, map, legacyShare, issues, sourceOf, files };
}
