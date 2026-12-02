// データフォルダ（docs/data-layout.md）を読んで、画面とレポートが使う形（MapData とまとめ）に組み立てる。
// データフォルダは Markdown だけで、ここで組み立てたものは派生物である。

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { KEYS, type Config, type ExportConf, type Rules } from '../../schema/files';
import { COLLECTION_ICON, ICONS, MEDIUM_ICON, OTHER_ICON, firsthand, type Headings, type Icon } from '../../schema/vocab';
import { LANGS, catalogOf, isLang } from '../../schema/i18n';
import { CURRENT_FORMAT, formatOf } from './format';
import { parseMd, type Fm } from './md';
import type { Action, ActionLink, Approach, ApproachLink, Goal, GoalLink, Insight, InsightLink, Milestone, Source, MapData, Problem, Area, ProblemLink, Session, SourceLink, Summary, Vocab, VocabEntry } from '../../schema/types';

// 設定の型は、ファイルの定義（schema/files.ts）から作る
export type RootConfig = Config;
export type { ExportConf, Rules };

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
  goals: 'goals',
  problems: 'problems',
  approaches: 'approaches',
  actions: 'actions',
  sources: 'sources',
  exports: 'exports',
} as const;

export interface Issue { level: 'error' | 'warn'; code: string; msg: string }

// ファイルの種類ごとの項目名は schema/files.ts が持つ。ここにない項目は点検で知らせる。
// 見せる範囲に関わる項目の綴りの誤り（group など）は、隠したいものが出てしまうのでエラーにする
const SENSITIVE = ['groups', 'include', 'exclude', 'rules'];
// ノートを書くほかの道具（Obsidian など）がよく使う項目。chiken は読まずにそのまま残し、知らせもしない
const PASSTHROUGH = ['tags', 'aliases', 'summary', 'date', 'created', 'cssclasses', 'publish'];
const NOTE_KINDS = ['goal', 'problem', 'approach', 'action', 'collection', 'source'];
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
    if (near || kind === 'export' || kind === 'rules') issues.push({ level: 'error', code: 'unknown_key', msg: `${where}: unknown field ${k}${near ? ` (if it is a misspelling of ${near}, what you meant to hide will be shown)` : ''}` });
    else issues.push({ level: 'warn', code: 'unknown_key', msg: `${where}: unknown field ${k} (chiken does not read it)` });
  }
}

export const readMd = (file: string) => parseMd(fs.readFileSync(file, 'utf8'), file);
export const mdFiles = (dir: string): string[] => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.md')).map((f) => path.join(dir, f)) : []);
const title = (body: string) => /^#\s+(.+)$/m.exec(body)?.[1].trim() ?? '';
// 本文の「## 見出し」の下を取る。箇条なら行の配列、文章ならそのまま
export function section(body: string, h: string): string | undefined {
  const m = new RegExp(`^## ${esc(h)}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(body);
  const t = m?.[1].trim();
  return t || undefined;
}
const bullets = (t?: string) => (t ? t.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim()) : undefined);
// 必須の項目。なければ、どのファイルの何が足りないかを出して止める
const need = (v: unknown, file: string, key: string): string => {
  if (v === undefined || v === null || v === '') throw new Error(`${file}: frontmatter has no ${key}`);
  return String(v);
};
const str = (v: unknown) => (v === undefined || v === null ? undefined : String(v));
const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : undefined);

// 値の一覧（ADR-0016）。核の値を先に、chiken.yaml の vocab で足した値を書いた順に並べる。
// 核の値と同じ id を書くと、表示名とアイコンだけを差し替える。足した値は base で核の値の振る舞いを継ぐ。
// 核の値の表示名は lang のカタログから引く（エクスポートは画面の言葉で引き直す。node/export/payload.ts）
export function resolveVocab(conf: RootConfig['vocab'], issues: Issue[], lang?: string): Vocab {
  const c = catalogOf(lang);
  const one = (what: 'medium' | 'collection', core: Record<string, string>, icons: Record<string, Icon>): VocabEntry[] => {
    const out: VocabEntry[] = Object.entries(core).map(([id, label]) => ({ id, label, icon: icons[id], base: id }));
    const where = `${LAYOUT.config} vocab.${what}`;
    for (const e of conf?.[what] ?? []) {
      unknownKeys(e, 'vocabEntry', `${where} ${e.id}`, issues);
      if (!e.id || !/^[a-z][a-z0-9-]*$/.test(String(e.id))) { issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where}: id must start with a lowercase letter and use lowercase letters, digits and hyphens: ${e.id}` }); continue; }
      if (!e.label) issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where} ${e.id}: no label (display name)` });
      if (e.icon && !(ICONS as readonly string[]).includes(e.icon)) issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where} ${e.id}: icon has a wrong value: ${e.icon} (${ICONS.join(' / ')})` });
      const icon = e.icon && (ICONS as readonly string[]).includes(e.icon) ? e.icon : undefined;
      const coreHit = out.find((x) => x.id === e.id && x.base === e.id);
      if (coreHit) {
        if (e.base && e.base !== e.id) issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where} ${e.id}: a core value cannot have base` });
        if (e.label) coreHit.label = String(e.label);
        if (icon) coreHit.icon = icon;
        continue;
      }
      if (out.some((x) => x.id === e.id)) { issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where}: duplicate id: ${e.id}` }); continue; }
      if (e.base && !(e.base in core)) issues.push({ level: 'error', code: 'invalid_vocab', msg: `${where} ${e.id}: base must be a core value: ${e.base} (${Object.keys(core).join(' / ')})` });
      const base = e.base && e.base in core ? e.base : undefined;
      out.push({ id: String(e.id), label: String(e.label ?? e.id), icon: icon ?? (base ? icons[base] : OTHER_ICON), ...(base ? { base } : {}) });
    }
    return out;
  };
  if (conf) unknownKeys(conf, 'vocab', `${LAYOUT.config} vocab`, issues);
  return { medium: one('medium', c.medium, MEDIUM_ICON), collection: one('collection', c.collection, COLLECTION_ICON) };
}
// 本文の見出しの言葉。書かなかった項目は、データフォルダの lang の既定（ADR-0028）
export const headingsOf = (config: Pick<RootConfig, 'sections' | 'lang'>): Headings => {
  const d = catalogOf(config.lang).sections;
  const s = config.sections;
  return { goal: { ...d.goal, ...s?.goal }, problem: { ...d.problem, ...s?.problem }, approach: { ...d.approach, ...s?.approach }, action: { ...d.action, ...s?.action } };
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const headings = (body: string) => [...body.replace(/<!--[\s\S]*?-->/g, '').matchAll(/^## (.+?)\s*$/gm)].map((x) => x[1]);

export const baseOf = (entries: VocabEntry[], id: string | undefined) => entries.find((e) => e.id === id)?.base;

export function readRoot(root: string): Root {
  const config = YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')) as RootConfig;
  if (formatOf(config) > CURRENT_FORMAT) throw new Error(`this data folder has format ${formatOf(config)}, newer than this chiken reads (format ${CURRENT_FORMAT}); upgrade chiken (npm install -g @kzmshx/chiken@latest)`);
  const issues: Issue[] = [];
  const rel = (f: string) => path.relative(root, f);
  unknownKeys(config, 'config', LAYOUT.config, issues);
  for (const e of config.exports ?? []) unknownKeys(e, 'export', `${LAYOUT.config} exports ${e.name}`, issues);
  for (const [n, r] of Object.entries(config.rules ?? {})) unknownKeys(r, 'rules', `${LAYOUT.config} rules ${n}`, issues);
  // 言葉（ADR-0028）。知らない値は既定（ja）で読むが、書き間違いなのでエラーにする
  const badLang = (v: unknown, where: string) => { if (v !== undefined && !isLang(v)) issues.push({ level: 'error', code: 'invalid_value', msg: `${where}: lang has a wrong value: ${String(v)} (${LANGS.join(' / ')})` }); };
  badLang(config.lang, LAYOUT.config);
  for (const e of config.exports ?? []) badLang(e.lang, `${LAYOUT.config} exports ${e.name}`);
  const files = new Map<string, string>();
  const vocab = resolveVocab(config.vocab, issues, config.lang);
  if (config.sections) {
    unknownKeys(config.sections, 'sections', `${LAYOUT.config} sections`, issues);
    unknownKeys(config.sections.goal, 'goalSections', `${LAYOUT.config} sections.goal`, issues);
    unknownKeys(config.sections.problem, 'problemSections', `${LAYOUT.config} sections.problem`, issues);
    unknownKeys(config.sections.approach, 'approachSections', `${LAYOUT.config} sections.approach`, issues);
    unknownKeys(config.sections.action, 'actionSections', `${LAYOUT.config} sections.action`, issues);
  }
  const { goal: HG, problem: HP, approach: HAp, action: HA } = headingsOf(config);
  // chiken が読まない見出しの中身は画面に出ないので、黙って消えないように知らせる
  const unread = (f: string, body: string, read: string[], more = '') => {
    for (const h of headings(body)) if (!read.includes(h)) issues.push({ level: 'warn', code: 'unread_heading', msg: `${rel(f)}: chiken does not read the heading "${h}" (it is not shown; the headings it reads are ${read.join(', ')}${more})` });
  };
  // マイルストーン（ADR-0029）。形は点検がデータの定義で確かめる
  if (Array.isArray(config.milestones)) for (const x of config.milestones) unknownKeys(x, 'milestone', `${LAYOUT.config} milestones ${x.id}`, issues);
  const milestones: Milestone[] = (Array.isArray(config.milestones) ? config.milestones : []).map((x) => ({ id: String(x.id), start: String(x.start), end: String(x.end), ...(x.capacity !== undefined && x.capacity !== null ? { capacity: x.capacity as number } : {}) }));

  const areasFm = readMd(path.join(root, LAYOUT.areas)).fm;
  // コンテキスト（課題が属する組織・プロジェクト）。領域はどれかのコンテキストに属する。コンテキストを書かなければ、コンテキストは 1 つとみなす
  const contexts = ((areasFm.contexts as Fm[] | undefined) ?? []).map((c) => ({ id: String(c.id), name: String(c.name), ...(c.sum ? { sum: String(c.sum) } : {}) }));
  if (!Array.isArray(areasFm.areas)) throw new Error(`${path.join(root, LAYOUT.areas)}: frontmatter has no areas`);
  unknownKeys(areasFm, 'areas', LAYOUT.areas, issues);
  for (const c of (areasFm.contexts as Fm[] | undefined) ?? []) unknownKeys(c, 'context', `${LAYOUT.areas} contexts ${c.id}`, issues);
  for (const a of areasFm.areas as Fm[]) unknownKeys(a, 'area', `${LAYOUT.areas} areas ${a.id}`, issues);
  const areas = (areasFm.areas as Area[]).map((a) => ({ id: a.id, name: a.name, sum: a.sum, ...(a.context ? { context: String(a.context) } : {}) }));

  // Goal（ADR-0029）
  const goals: Goal[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.goals)).sort()) {
    const { fm, body } = readMd(f);
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    unknownKeys(fm, 'goal', rel(f), issues);
    const g: Goal = { id, kind: fm.kind as Goal['kind'], origin: fm.origin as Goal['origin'], status: (fm.status ?? 'idea') as Goal['status'], name: title(body) };
    const state = section(body, HG.state);
    const unknown = section(body, HG.unknown);
    if (state) g.state = state;
    if (unknown) g.unknown = unknown;
    if (fm.budget && typeof fm.budget === 'object' && !Array.isArray(fm.budget)) g.budget = Object.fromEntries(Object.entries(fm.budget as Record<string, unknown>).map(([k, n]) => [k, Number(n)]));
    const gg = arr(fm.groups);
    if (gg?.length) g.groups = gg;
    unread(f, body, Object.values(HG), '; to change their words, use sections.goal in chiken.yaml');
    goals.push(g);
  }

  const problems: Problem[] = [];
  const problemLinks: ProblemLink[] = [];
  const goalLinks: GoalLink[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.problems)).sort()) {
    const { fm, body } = readMd(f);
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    unknownKeys(fm, 'problem', rel(f), issues);
    const p: Problem = { id, area: String(fm.area), origin: fm.origin as Problem['origin'], status: (fm.status ?? 'open') as Problem['status'], name: title(body), now: bullets(section(body, HP.now)) ?? [] };
    const pg = arr(fm.groups);
    if (pg?.length) p.groups = pg;
    const concern = bullets(section(body, HP.concern));
    const own = bullets(section(body, HP.own));
    const why = section(body, HP.why);
    unread(f, body, Object.values(HP), '; to change their words, use sections.problem in chiken.yaml');
    if (concern) p.concern = concern;
    if (own) p.own = own;
    if (why) p.why = why;
    if (fm.found) p.found = String(fm.found);
    problems.push(p);
    for (const l of (fm.before as { id: string; kind: ProblemLink['kind']; reason: string }[] | undefined) ?? []) problemLinks.push({ up: l.id, down: id, kind: l.kind, reason: l.reason });
    // Goal へのつながり。最初が主の Goal（ADR-0029）
    ((fm.goals as { id: string; reason: string }[] | undefined) ?? []).forEach((l, i) => goalLinks.push({ goal: String(l.id), problem: id, reason: l.reason, main: i === 0 }));
  }

  // アプローチ（ADR-0029）
  const approaches: Approach[] = [];
  const approachLinks: ApproachLink[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.approaches)).sort()) {
    const { fm, body } = readMd(f);
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    unknownKeys(fm, 'approach', rel(f), issues);
    const x: Approach = { id, origin: fm.origin as Approach['origin'], name: title(body), problem: String(fm.problem) };
    const why = section(body, HAp.why);
    if (why) x.why = why;
    const also = arr(fm.also);
    if (also) x.also = also;
    const xg = arr(fm.groups);
    if (xg?.length) x.groups = xg;
    unread(f, body, Object.values(HAp), '; to change their words, use sections.approach in chiken.yaml');
    approaches.push(x);
    for (const l of (fm.needs as { id: string; kind: ApproachLink['kind']; reason: string }[] | undefined) ?? []) approachLinks.push({ from: l.id, to: id, kind: l.kind, reason: l.reason });
  }

  const actions: Action[] = [];
  const actionLinks: ActionLink[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.actions)).sort()) {
    const { fm, body } = readMd(f);
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    // 詳細を書いたアクションかどうかは、「手順」の見出しがあるかで決める。ないものは見出し 3 つだけの短い形
    const detailed = new RegExp(`^## ${esc(HA.steps)}`, 'm').test(body);
    const a: Action = { id, kind: fm.kind as Action['kind'], origin: fm.origin as Action['origin'], status: (fm.status ?? 'idea') as Action['status'], name: title(body) };
    // 主の親（ADR-0029）。problem・approach・goal のどれか 1 つ。数は点検が確かめる
    if (fm.problem !== undefined) a.problem = String(fm.problem);
    if (fm.approach !== undefined) a.approach = String(fm.approach);
    if (fm.goal !== undefined) a.goal = String(fm.goal);
    if (fm.sp !== undefined) a.sp = fm.sp as Action['sp'];
    if (fm.hours !== undefined) a.hours = fm.hours as number;
    if (fm.milestone !== undefined) a.milestone = String(fm.milestone);
    const also = arr(fm.also);
    if (also) a.also = also;
    const verify = section(body, HA.verify);
    const until = section(body, HA.until);
    const why = section(body, HA.why);
    // 詳細のあるアクションは本文全体を出すので、見出しを問わない
    if (!detailed) unread(f, body, [HA.verify, HA.until, HA.why], `; with "${HA.steps}" the whole body is shown; write results of trials in a record note`);
    if (why) a.why = why;
    if (verify) a.verify = verify;
    if (until) a.until = until;
    unknownKeys(fm, 'action', rel(f), issues);
    const ag = arr(fm.groups);
    if (ag?.length) a.groups = ag;
    if (detailed) a.doc = body.replace(/<!--[\s\S]*?-->/g, '').trim().replace(/^#\s.*\n+/, '').trim();
    actions.push(a);
    for (const l of (fm.needs as { id: string; kind: ActionLink['kind']; reason: string }[] | undefined) ?? []) actionLinks.push({ from: l.id, to: id, kind: l.kind, reason: l.reason });
  }

  // インプット: まとまり（_index.md のあるフォルダ）と、その中のノート。まとまりのないインプットのノート
  const collections: Collection[] = [];
  const sessions: Session[] = [];
  const sources: Source[] = [];
  const insights: Insight[] = [];
  // 知見のつながりの行き先のモデルは、行き先の ID がどのモデルのものかで決める（ID の形からは読まない。ADR-0034）
  const insightLinks: InsightLink[] = [];
  const entityOf = new Map<string, InsightLink['toEntity']>([
    ...goals.map((x) => [x.id, 'Goal'] as const), ...problems.map((x) => [x.id, 'Problem'] as const),
    ...approaches.map((x) => [x.id, 'Approach'] as const), ...actions.map((x) => [x.id, 'Action'] as const),
  ]);
  const sourceLinks: SourceLink[] = [];
  const sourceOf = new Map<string, string>();
  const indexFiles = mdFiles(path.join(root, LAYOUT.sources)).filter((f) => path.basename(f) === '_index.md');
  const collectionDirs = new Map(indexFiles.map((f) => [path.dirname(f), readMd(f).fm]));
  for (const [dir, fm] of collectionDirs) {
    const idx = path.join(dir, '_index.md');
    if (!fm.id) { issues.push({ level: 'error', code: 'missing_id', msg: `${rel(idx)}: no id (not read as a collection)` }); continue; }
    if (collections.some((c) => c.id === String(fm.id))) issues.push({ level: 'error', code: 'duplicate_id', msg: `duplicate collection ID: ${fm.id} (${rel(idx)})` });
    unknownKeys(fm, 'collection', rel(idx), issues);
    files.set(String(fm.id), idx);
    const kind = String(fm.kind ?? 'event');
    const base = baseOf(vocab.collection, kind);
    if (!vocab.collection.some((e) => e.id === kind)) issues.push({ level: 'warn', code: 'unknown_collection_kind', msg: `${rel(idx)}: collection kind ${kind} is not in the list of values (shown as other; to add it, use vocab.collection in chiken.yaml)` });
    collections.push({ id: String(fm.id), kind, ...(base ? { base } : {}), type: str(fm.type), dates: arr(fm.dates), dir: path.relative(root, dir), name: String(fm.name), sessionMinutes: fm.sessionMinutes as number, photos: str(fm.photos), summary: fm.summary as Summary });
  }
  const collectionOf = (f: string) => [...collectionDirs.entries()].find(([dir]) => f.startsWith(dir + path.sep));
  for (const f of mdFiles(path.join(root, LAYOUT.sources)).filter((x) => path.basename(x) !== '_index.md').sort()) {
    const { fm, body } = readMd(f);
    if (!fm.id) {
      // frontmatter のない Markdown（ただのメモ）は読まない。frontmatter があって id がないものは誤り
      if (Object.keys(fm).length) issues.push({ level: 'error', code: 'missing_id', msg: `${rel(f)}: no id (not read as a source)` });
      continue;
    }
    const sid = String(fm.id);
    unknownKeys(fm, 'source', rel(f), issues);
    files.set(sid, f);
    // イベントのまとまりの中で、時刻のある日時を持つインプット（メモを除く）を、セッションとして扱う（ADR-0016）。
    // セッションの ID はインプットの ID と同じ（まとまりをまたいでも重ならない）。何日目は、あとでまとまりの dates から数える
    if (fm.medium === undefined) issues.push({ level: 'warn', code: 'missing_medium', msg: `${rel(f)}: no medium (read as article)` });
    const medium = String(fm.medium ?? 'article');
    if (!vocab.medium.some((e) => e.id === medium)) issues.push({ level: 'warn', code: 'unknown_medium', msg: `${rel(f)}: medium ${medium} is not in the list of values (shown as other; to add it, use vocab.medium in chiken.yaml)` });
    const mBase = baseOf(vocab.medium, medium);
    const b = collectionOf(f);
    const coll = b ? collections.find((c) => c.id === String(b[1].id)) : undefined;
    const at = str(fm.at);
    const isSession = coll?.base === 'event' && !!at && at.includes('T') && mBase !== 'note';
    sourceOf.set(sid, b ? String(b[1].id) : sid);
    const short = sid.split('/').pop()!;
    if (isSession) {
      const s: Session = { id: sid, at: at!, day: 0, time: at!.slice(11, 16), name: String(fm.org ?? short), firsthand: firsthand(str(fm.taken)) };
      if (fm.title) s.title = String(fm.title);
      if (fm.who) s.who = String(fm.who);
      if (fm.sum) s.sum = String(fm.sum);
      if (fm.take) s.take = String(fm.take);
      const points = arr(fm.points);
      if (points) s.points = points;
      if (Array.isArray(fm.slides) && fm.slides.length) s.slides = fm.slides as Session['slides'];
      sessions.push(s);
    }
    const src: Source = { id: sid, label: String(fm.org ?? (isSession ? short : fm.title ?? short)), medium: medium as Source['medium'] };
    if (isSession) src.session = sid;
    if (b) src.collection = String(b[1].id);
    if (mBase === 'note' && fm.type) src.noteType = String(fm.type) as Source['noteType'];
    if (fm.role) src.role = String(fm.role) as Source['role'];
    if (fm.taken) src.taken = String(fm.taken) as Source['taken'];
    if (at) src.at = at;
    if (fm.takenAt) src.takenAt = String(fm.takenAt);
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
    sources.push(src);
    const list = (fm.insights as Fm[] | undefined) ?? [];
    for (const i of list) {
      if (i.n === undefined || i.n === null || !/^\d+$/.test(String(i.n))) { issues.push({ level: 'error', code: 'missing_n', msg: `${rel(f)}: an insight has no number n (${String(i.text ?? '').slice(0, 30)}…)` }); continue; }
      unknownKeys(i, 'insight', `${rel(f)} insight ${i.n}`, issues);
      const ins: Insight = { id: `${sid}#${i.n}`, source: sid, text: String(i.text), kind: i.kind as Insight['kind'], author: i.author as Insight['author'] };
      if (i.who) ins.who = String(i.who);
      if (i.verify) ins.verify = String(i.verify);
      if (i.scope) ins.scope = String(i.scope);
      if (i.cite) ins.cite = String(i.cite);
      for (const t of Array.isArray(i.to) ? (i.to as unknown[]) : []) {
        const to = String(typeof t === 'object' && t ? (t as Fm).id : t);
        const reason = typeof t === 'object' && t && (t as Fm).reason ? String((t as Fm).reason) : undefined;
        const by = reason && (t as Fm).by === 'ai' ? 'ai' as const : undefined;
        const toEntity = entityOf.get(to);
        if (!toEntity) { issues.push({ level: 'error', code: 'missing_ref', msg: `${ins.id}: to points to a missing Goal, problem, approach or action: ${to}` }); continue; }
        insightLinks.push({ insight: ins.id, to, toEntity, ...(reason ? { reason } : {}), ...(by ? { by } : {}) });
      }
      const ig = arr(i.groups);
      if (ig?.length) ins.groups = ig;
      insights.push(ins);
    }
  }

  // 本文の wiki リンクのうち、ほかのインプットのノートを指すものを [[src:<ID>|名前]] に解く。
  // リンク先はデータフォルダの外から書いたパス（vault の中の chiken/sources/… など）でもよいので、データフォルダからの相対パスで後ろを合わせる
  const byPath = new Map(sources.filter((x) => files.has(x.id)).map((x) => [path.relative(root, files.get(x.id)!).replace(/\.md$/, '').split(path.sep).join('/'), x.id]));
  const resolve = (t: string) => {
    const p = t.split('#')[0].replace(/\.md$/, '');
    for (const [rp, sid] of byPath) if (p === rp || p.endsWith('/' + rp)) return sid;
    return undefined;
  };
  for (const x of sources) {
    if (x.body) x.body = x.body.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, (all, t: string, l?: string) => { const sid = resolve(t); return sid ? `[[src:${sid}|${l ? l.slice(1) : (() => { const o = sources.find((y) => y.id === sid)!; return o.title ?? o.label; })()}]]` : all; });
  }

  // セッションの何日目: まとまりの dates の何番目の日か。dates にない日は、dates とセッションの日を合わせて並べた順で数え、点検で知らせる
  for (const c of collections) {
    const ss = sessions.filter((s) => sourceOf.get(s.id) === c.id);
    if (!ss.length) continue;
    const days = [...new Set([...(c.dates ?? []), ...ss.map((s) => s.at.slice(0, 10))])].sort();
    for (const s of ss) {
      s.day = days.indexOf(s.at.slice(0, 10)) + 1;
      if (!c.dates?.includes(s.at.slice(0, 10))) issues.push({ level: 'warn', code: 'date_outside_collection', msg: `${rel(files.get(s.id)!)}: the date of ${s.at} is not in the dates of collection ${c.id} (its day number will not match dates)` });
    }
  }

  const prio = fs.existsSync(path.join(root, LAYOUT.priority)) ? readMd(path.join(root, LAYOUT.priority)).fm : undefined;
  const map: MapData = {
    title: config.title,
    lead: config.lead,
    priorityNote: prio ? { text: arr(prio.text) ?? [] } : undefined,
    contexts, areas, milestones, goals, goalLinks, problems, problemLinks, approaches, approachLinks, sessions, sources, insights, insightLinks, actions, actionLinks, sourceLinks, vocab,
  };
  return { root, config, collections, map, issues, sourceOf, files };
}
