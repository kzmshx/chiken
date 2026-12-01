// データフォルダ（docs/data-layout.md）を読んで、画面とレポートが使う形（MapData とまとめ）に組み立てる。
// データフォルダは Markdown だけで、ここで組み立てたものは派生物である。

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { KEYS } from '../../schema/files';
import { COLLECTION, COLLECTION_ICON, ICONS, MEDIUM, MEDIUM_ICON, OTHER_ICON, SECTIONS, type Icon, type SectionKey } from '../../schema/vocab';
import { CURRENT_FORMAT, formatOf } from './format';
import type { Action, ActionLink, Insight, InsightSource, MapData, Problem, ProblemArea, ProblemLink, Session, SourceLink, Summary, Vocab, VocabEntry } from '../../src/types';

export interface RootConfig {
  name: string;
  title: string;
  lead: string;
  linkBase?: string; // wiki リンクのパスの起点（データフォルダからの相対）。既定は ..

  rules?: Record<string, Rules>; // 名前を付けた書き換えの規則。エクスポートの rules で指す
  vocab?: { medium?: VocabEntry[]; collection?: VocabEntry[] }; // 媒体とまとまりの種類に足す値（ADR-0016）
  sections?: Partial<Record<SectionKey, string>>; // 本文の見出しの言葉（ADR-0013）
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
  body?: boolean; // インプットの本文を出すか（ADR-0021）。既定は出す。規則があれば、言い換えを当て、外す語を含む行を外す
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
  kind: string; // まとまりの種類（event・series・book か、vocab で足した値）
  base?: string; // 振る舞いを継ぐ核の種類。値の一覧にない種類は持たない
  type?: string; // イベントの種別（conference・meetup など）
  dates?: string[]; // 開かれた日（イベント）。セッションの何日目は、この並びとセッションの日時から数える
  dir: string; // データフォルダからの相対
  name: string;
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
export interface Issue { level: 'error' | 'warn'; code: string; msg: string }

// ファイルの種類ごとの項目名は schema/files.ts が持つ。ここにない項目は点検で知らせる。
// 見せる範囲に関わる項目の綴りの誤り（group など）は、隠したいものが出てしまうのでエラーにする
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
    if (KEYS[kind].includes(k)) continue;
    if (NOTE_KINDS.includes(kind) && PASSTHROUGH.includes(k)) continue;
    const near = nearSensitive(k);
    if (near || kind === 'export' || kind === 'rules') issues.push({ level: 'error', code: 'unknown_key', msg: `${where}: 知らない項目 ${k}${near ? `（${near} の綴りの誤りなら、隠すつもりのものが出てしまう）` : ''}` });
    else issues.push({ level: 'warn', code: 'unknown_key', msg: `${where}: 知らない項目 ${k}（chiken は読まない）` });
  }
}

export const readMd = (file: string) => parseMd(fs.readFileSync(file, 'utf8'), file);
// 中身から frontmatter と本文を分ける。書き換えの途中の中身（Tx.read）を読むときにも使う
export function parseMd(raw: string, file: string): { fm: Fm; body: string } {
  const text = raw.replace(/\r\n/g, '\n');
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
  const m = new RegExp(`^## ${esc(h)}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(body);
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

// 値の一覧（ADR-0016）。核の値を先に、chiken.yaml の vocab で足した値を書いた順に並べる。
// 核の値と同じ id を書くと、表示名とアイコンだけを差し替える。足した値は base で核の値の振る舞いを継ぐ
function resolveVocab(conf: RootConfig['vocab'], issues: Issue[]): Vocab {
  const one = (what: 'medium' | 'collection', core: Record<string, string>, icons: Record<string, Icon>): VocabEntry[] => {
    const out: VocabEntry[] = Object.entries(core).map(([id, label]) => ({ id, label, icon: icons[id], base: id }));
    const where = `${LAYOUT.config} の vocab.${what}`;
    for (const e of conf?.[what] ?? []) {
      unknownKeys(e, 'vocabEntry', `${where} の ${e.id}`, issues);
      if (!e.id || !/^[a-z][a-z0-9-]*$/.test(String(e.id))) { issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where}: id は英小文字で始まる英小文字・数字・ハイフン: ${e.id}` }); continue; }
      if (!e.label) issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where} の ${e.id}: label（表示名）がない` });
      if (e.icon && !(ICONS as readonly string[]).includes(e.icon)) issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where} の ${e.id}: icon の値が違う: ${e.icon}（${ICONS.join(' / ')}）` });
      const icon = e.icon && (ICONS as readonly string[]).includes(e.icon) ? e.icon : undefined;
      const coreHit = out.find((x) => x.id === e.id && x.base === e.id);
      if (coreHit) {
        if (e.base && e.base !== e.id) issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where} の ${e.id}: 核の値は base を持てない` });
        if (e.label) coreHit.label = String(e.label);
        if (icon) coreHit.icon = icon;
        continue;
      }
      if (out.some((x) => x.id === e.id)) { issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where}: id の重なり: ${e.id}` }); continue; }
      if (e.base && !(e.base in core)) issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where} の ${e.id}: base は核の値: ${e.base}（${Object.keys(core).join(' / ')}）` });
      const base = e.base && e.base in core ? e.base : undefined;
      out.push({ id: String(e.id), label: String(e.label ?? e.id), icon: icon ?? (base ? icons[base] : OTHER_ICON), ...(base ? { base } : {}) });
    }
    return out;
  };
  if (conf) unknownKeys(conf, 'vocab', `${LAYOUT.config} の vocab`, issues);
  return { medium: one('medium', MEDIUM, MEDIUM_ICON), collection: one('collection', COLLECTION, COLLECTION_ICON) };
}
// 本文の見出しの言葉。書かなかった項目は既定（日本語）
export const headingsOf = (config: Pick<RootConfig, 'sections'>): Record<SectionKey, string> => ({ ...SECTIONS, ...(config.sections ?? {}) });
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const headings = (body: string) => [...body.replace(/<!--[\s\S]*?-->/g, '').matchAll(/^## (.+?)\s*$/gm)].map((x) => x[1]);

export const baseOf = (entries: VocabEntry[], id: string | undefined) => entries.find((e) => e.id === id)?.base;

export function readRoot(root: string): Root {
  const config = YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')) as RootConfig;
  if (formatOf(config) > CURRENT_FORMAT) throw new Error(`このデータフォルダの形式（${formatOf(config)}）は、この chiken（形式 ${CURRENT_FORMAT}）より新しい。chiken を上げる（npm install -g @kzmshx/chiken@latest）`);
  const legacyShare: string[] = [];
  const issues: Issue[] = [];
  const rel = (f: string) => path.relative(root, f);
  unknownKeys(config, 'config', LAYOUT.config, issues);
  for (const e of config.exports ?? []) unknownKeys(e, 'export', `${LAYOUT.config} の exports の ${e.name}`, issues);
  for (const [n, r] of Object.entries(config.rules ?? {})) unknownKeys(r, 'rules', `${LAYOUT.config} の rules の ${n}`, issues);
  const files = new Map<string, string>();
  const vocab = resolveVocab(config.vocab, issues);
  if (config.sections) unknownKeys(config.sections, 'sections', `${LAYOUT.config} の sections`, issues);
  const H = headingsOf(config);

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
    const p: Problem = { id, area: String(fm.area), origin: fm.origin as Problem['origin'], status: (fm.status ?? 'open') as Problem['status'], name: title(body), now: bullets(section(body, H.now)) ?? [] };
    const pg = arr(fm.groups);
    if (pg?.length) p.groups = pg;
    const concern = bullets(section(body, H.concern));
    const own = bullets(section(body, H.own));
    const why = section(body, H.why);
    // chiken が読まない見出しの中身は画面に出ないので、黙って消えないように知らせる
    for (const h of headings(body)) if (![H.now, H.concern, H.own, H.why].includes(h)) issues.push({ level: 'warn', code: 'unread_heading', msg: `${rel(f)}: 見出し「${h}」は chiken が読まない（画面に出ない。読む見出しは ${[H.now, H.concern, H.own, H.why].join('・')}。言葉を変えるなら chiken.yaml の sections）` });
    if (concern) p.concern = concern;
    if (own) p.own = own;
    if (why) p.why = why;
    if (fm.found) p.found = String(fm.found);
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
    const detailed = new RegExp(`^## ${esc(H.steps)}`, 'm').test(body);
    const a: Action = { id, kind: fm.kind as Action['kind'], origin: fm.origin as Action['origin'], status: (fm.status ?? 'idea') as Action['status'], name: title(body), problem: String(fm.problem) };
    const also = arr(fm.also);
    const basis = arr(fm.basis);
    if (also) a.also = also;
    if (basis) a.basis = basis;
    const check = section(body, H.check);
    const done = section(body, H.done);
    const why = section(body, H.reason);
    // 詳細のあるアクションは本文全体を出すので、見出しを問わない
    if (!detailed) for (const h of headings(body)) if (![H.check, H.done, H.reason].includes(h)) issues.push({ level: 'warn', code: 'unread_heading', msg: `${rel(f)}: 見出し「${h}」は chiken が読まない（画面に出ない。読む見出しは ${[H.check, H.done, H.reason].join('・')}。「${H.steps}」を書くと本文全体を出す。試した結果は記録のメモに書く）` });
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
  const sourceLinks: SourceLink[] = [];
  const sourceOf = new Map<string, string>();
  const indexFiles = mdFiles(path.join(root, LAYOUT.sources)).filter((f) => path.basename(f) === '_index.md');
  const collectionDirs = new Map(indexFiles.map((f) => [path.dirname(f), readMd(f).fm]));
  for (const [dir, fm] of collectionDirs) {
    const idx = path.join(dir, '_index.md');
    if (!fm.id) { issues.push({ level: 'error', code: 'missing_id', msg: `${rel(idx)}: id がない（まとまりとして読まない）` }); continue; }
    if (collections.some((c) => c.id === String(fm.id))) issues.push({ level: 'error', code: 'duplicate_id', msg: `まとまりの ID の重なり: ${fm.id}（${rel(idx)}）` });
    unknownKeys(fm, 'collection', rel(idx), issues);
    files.set(String(fm.id), idx);
    const kind = String(fm.kind ?? 'event');
    const base = baseOf(vocab.collection, kind);
    if (!vocab.collection.some((e) => e.id === kind)) issues.push({ level: 'warn', code: 'unknown_collection_kind', msg: `${rel(idx)}: まとまりの種類 ${kind} は値の一覧にない（その他として出す。足すなら chiken.yaml の vocab.collection）` });
    collections.push({ id: String(fm.id), kind, ...(base ? { base } : {}), type: str(fm.type), dates: arr(fm.dates), dir: path.relative(root, dir), name: String(fm.name), sessionMinutes: fm.sessionMinutes as number, photos: str(fm.photos), summary: fm.summary as Summary });
  }
  const collectionOf = (f: string) => [...collectionDirs.entries()].find(([dir]) => f.startsWith(dir + path.sep));
  for (const f of mdFiles(path.join(root, LAYOUT.sources)).filter((x) => path.basename(x) !== '_index.md').sort()) {
    const { fm, body } = readMd(f);
    if (!fm.id) {
      // frontmatter のない Markdown（ただのメモ）は読まない。frontmatter があって id がないものは誤り
      if (Object.keys(fm).length) issues.push({ level: 'error', code: 'missing_id', msg: `${rel(f)}: id がない（インプットとして読まない）` });
      continue;
    }
    const sid = String(fm.id);
    if (fm.share !== undefined) legacyShare.push(sid);
    unknownKeys(Object.fromEntries(Object.entries(fm).filter(([k]) => k !== 'share')), 'source', rel(f), issues);
    files.set(sid, f);
    // イベントのまとまりの中で、時刻のある日時を持つインプット（メモを除く）を、セッションとして扱う（ADR-0016）。
    // セッションの ID はインプットの ID と同じ（まとまりをまたいでも重ならない）。何日目は、あとでまとまりの dates から数える
    if (fm.medium === undefined) issues.push({ level: 'warn', code: 'missing_medium', msg: `${rel(f)}: medium がない（article とみなした）` });
    const medium = String(fm.medium ?? 'article');
    if (!vocab.medium.some((e) => e.id === medium)) issues.push({ level: 'warn', code: 'unknown_medium', msg: `${rel(f)}: 媒体 ${medium} は値の一覧にない（その他として出す。足すなら chiken.yaml の vocab.medium）` });
    const mBase = baseOf(vocab.medium, medium);
    const b = collectionOf(f);
    const coll = b ? collections.find((c) => c.id === String(b[1].id)) : undefined;
    const at = str(fm.at);
    const isSession = coll?.base === 'event' && !!at && at.includes('T') && mBase !== 'note';
    sourceOf.set(sid, b ? String(b[1].id) : sid);
    const short = sid.split('/').pop()!;
    if (isSession) {
      const s: Session = { id: sid, at: at!, day: 0, time: at!.slice(11, 16), name: String(fm.org ?? short), attended: fm.taken === 'live' || fm.taken === 'watched' };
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
    if (mBase === 'note' && fm.type) src.noteType = String(fm.type) as InsightSource['noteType'];
    if (fm.taken) src.taken = String(fm.taken) as InsightSource['taken'];
    if (at) src.at = at;
    if (fm.taken_at) src.takenAt = String(fm.taken_at);
    if (!isSession) {
      if (fm.title) src.title = String(fm.title);
      if (fm.sum) src.sum = String(fm.sum);
      const points = arr(fm.points);
      if (points) src.points = points;
      if (Array.isArray(fm.slides) && fm.slides.length) src.links = fm.slides as Session['slides'];
    }
    if (fm.url) src.url = String(fm.url);
    // 本文（題の行と HTML のコメントを除く）。URL だけの本文（記事を取り込んだばかりのノート）は、本文がないものとして扱う（ADR-0021）
    const text = body.replace(/<!--[\s\S]*?-->/g, '').replace(/^#\s.*\n*/m, '').trim();
    if (text.split('\n').some((l) => l.trim() && !/^<?https?:\/\/\S+>?$/.test(l.trim()))) src.body = text;
    if (fm.action) src.action = String(fm.action);
    for (const r of (fm.refs as { id: string; kind: SourceLink['kind']; reason?: string }[] | undefined) ?? []) sourceLinks.push({ from: sid, to: String(r.id), kind: r.kind, ...(r.reason ? { reason: String(r.reason) } : {}) });
    const sg = arr(fm.groups);
    if (sg?.length) src.groups = sg;
    // 知見がまだないインプットも入れる（取り込んだばかりの記事も、インプットに出す）
    insightSources.push(src);
    const list = (fm.insights as Fm[] | undefined) ?? [];
    for (const i of list) {
      if (i.n === undefined || i.n === null || !/^\d+$/.test(String(i.n))) { issues.push({ level: 'error', code: 'missing_n', msg: `${rel(f)}: 番号 n のない知見がある（${String(i.text ?? '').slice(0, 30)}…）` }); continue; }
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

  // 本文の wiki リンクのうち、ほかのインプットのノートを指すものを [[src:<ID>|名前]] に解く。
  // リンク先はデータフォルダの外から書いたパス（vault の中の chiken/sources/… など）でもよいので、データフォルダからの相対パスで後ろを合わせる
  const byPath = new Map(insightSources.filter((x) => files.has(x.id)).map((x) => [path.relative(root, files.get(x.id)!).replace(/\.md$/, '').split(path.sep).join('/'), x.id]));
  const resolve = (t: string) => {
    const p = t.split('#')[0].replace(/\.md$/, '');
    for (const [rp, sid] of byPath) if (p === rp || p.endsWith('/' + rp)) return sid;
    return undefined;
  };
  for (const x of insightSources) {
    if (x.body) x.body = x.body.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, (all, t: string, l?: string) => { const sid = resolve(t); return sid ? `[[src:${sid}|${l ? l.slice(1) : (() => { const o = insightSources.find((y) => y.id === sid)!; return o.title ?? o.label; })()}]]` : all; });
  }

  // セッションの何日目: まとまりの dates の何番目の日か。dates にない日は、dates とセッションの日を合わせて並べた順で数え、点検で知らせる
  for (const c of collections) {
    const ss = sessions.filter((s) => sourceOf.get(s.id) === c.id);
    if (!ss.length) continue;
    const days = [...new Set([...(c.dates ?? []), ...ss.map((s) => s.at.slice(0, 10))])].sort();
    for (const s of ss) {
      s.day = days.indexOf(s.at.slice(0, 10)) + 1;
      if (!c.dates?.includes(s.at.slice(0, 10))) issues.push({ level: 'warn', code: 'date_outside_collection', msg: `${rel(files.get(s.id)!)}: 日時 ${s.at} の日が、まとまり ${c.id} の dates にない（何日目が dates とずれる）` });
    }
  }

  const prio = fs.existsSync(path.join(root, LAYOUT.priority)) ? readMd(path.join(root, LAYOUT.priority)).fm : undefined;
  const map: MapData = {
    title: config.title,
    lead: config.lead,
    priorityNote: prio ? { up: arr(prio.up) ?? [], down: arr(prio.down) ?? [], text: arr(prio.text) ?? [] } : undefined,
    contexts, problemAreas, problems, problemLinks, sessions, insightSources, insights, actions, actionLinks, sourceLinks, vocab,
  };
  return { root, config, collections, map, legacyShare, issues, sourceOf, files };
}
