// Reads the data folder (docs/data-layout.md) and builds the shape the screen and the report use (KnowledgeBase and summaries).
// The data folder is Markdown only; what is built here is derived.

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { KEYS, takeOutMisshaped, type Config, type ExportConf, type Checks } from './layout';
import { contentKey, COLLECTION_ICON, baseOf, ICONS, MEDIUM_ICON, OTHER_ICON, firsthand, type Headings, type Icon } from '../../domain/fixed-values';
import { LANGS, catalogOf, isLang, langOf, type Lang } from '../../i18n';
import { CURRENT_FORMAT, formatOf, tooNew } from './format';
import { type Fm } from './frontmatter';
import { readingAll, readNote } from './note-cache';
import { isQuestionId } from '../../domain/ids';
import { endOf, parseEnds } from '../../domain/ends';
import type { Action, ActionLink, Approach, ApproachLink, Goal, GoalLink, Insight, InsightLink, Lineage, Milestone, Source, KnowledgeBase, Problem, Area, ProblemLink, Question, QuestionLink, QuestionWait, ServeLink, Session, SourceLink, Summary, Vocab, VocabEntry } from '../../domain/types';

// Config types come from the file definitions (src/store/markdown-folder/layout.ts)
export type DataFolderConfig = Config;
export type { ExportConf, Checks };

export interface Collection {
  id: string;
  kind: string; // Collection kind (event, series, book, or a value added in vocab)
  base?: string; // Core kind whose behavior it inherits. Kinds not in the value list have none
  type?: string; // Event type (conference, meetup, and so on)
  dates?: string[]; // Days held (events). A session's day number is counted from this list and the session's date
  dir: string; // Relative to the data folder
  name: string;
  sessionMinutes?: number;
  photos?: string; // Relative to the collection
  summary?: Summary;
}

export interface DataFolder {
  root: string;
  config: DataFolderConfig;
  collections: Collection[];
  map: KnowledgeBase;
  issues: Issue[]; // Errors found while reading (unknown field names, notes without id, and so on). Reported by the check (file-check.ts)
  sourceOf: Map<string, string>; // Source id → collection id (its own id for a source without a collection)
  files: Map<string, string>; // id of a problem, action, source or collection → absolute file path
  textsFor: Record<string, TextsFor>; // Name of checks → the texts shown instead in exports for it (ADR-0060)
}

// The texts kept next to the usual ones for whom an export is for (ADR-0060): sumFor in areas.md
export interface TextsFor { areaSum: Record<string, string> }

// Base of wiki link ([[path]]) paths. Set by linkBase in chiken.yaml (relative to the data folder); defaults to the folder above the data folder.
// Does not depend on editor-specific settings folders
export function linkRoot(root: string, config?: Pick<DataFolderConfig, 'linkBase'>): string {
  const c = config ?? (YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')) as DataFolderConfig);
  return path.resolve(root, c.linkBase ?? '..');
}

// Names of the structure inside the data folder. File names inside may be in any language, but the structure is in English (so every data folder, wherever it is, reads the same way)
export const LAYOUT = {
  config: 'chiken.yaml',
  areas: 'areas.md',
  priority: 'priority.md',
  goals: 'goals',
  problems: 'problems',
  approaches: 'approaches',
  actions: 'actions',
  questions: 'questions',
  sources: 'sources',
  covers: 'sources/covers', // The pictures of sources (ADR-0050). Thumbnails are written to thumbs/ inside when building
  images: 'sources/images', // The images of the material of sources (ADR-0054). Thumbnails and large views are written to thumbs/ inside when building
  exports: 'exports',
} as const;

export interface Issue { level: 'error' | 'warn'; code: string; msg: string }

// Field names per file kind are in src/store/markdown-folder/layout.ts. Fields not listed there are reported by the check.
// Misspelled visibility fields (group and the like) are errors, since what should be hidden would show
const SENSITIVE = ['groups', 'include', 'exclude', 'checks'];
// Fields commonly used by other note tools (Obsidian and others). chiken leaves them untouched and does not report them
const PASSTHROUGH = ['tags', 'aliases', 'summary', 'date', 'created', 'cssclasses', 'publish'];
const NOTE_KINDS = ['goal', 'problem', 'approach', 'action', 'question', 'collection', 'source'];
// Whether a spelling is close to a visibility field (one character changed, missing or swapped)
function nearSensitive(k: string): string | undefined {
  const d = (a: string, b: string) => {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  };
  // The distance is at least the difference in length, so a spelling more than 2 longer or shorter is not compared
  return SENSITIVE.find((s) => Math.abs(k.length - s.length) <= 2 && d(k.toLowerCase(), s) <= 2);
}
export function unknownKeys(o: unknown, kind: keyof typeof KEYS, where: string, issues: Issue[]) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return;
  for (const k of Object.keys(o)) {
    if (KEYS[kind].includes(k)) continue;
    if (NOTE_KINDS.includes(kind) && PASSTHROUGH.includes(k)) continue;
    const near = nearSensitive(k);
    if (near || kind === 'export' || kind === 'checks') issues.push({ level: 'error', code: 'unknown_key', msg: `${where}: unknown field ${k}${near ? ` (if it is a misspelling of ${near}, what you meant to hide will be shown)` : ''}` });
    else issues.push({ level: 'warn', code: 'unknown_key', msg: `${where}: unknown field ${k} (chiken does not read it)` });
  }
}

export const readMd = readNote;
export const mdFiles = (dir: string): string[] => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.md')).map((f) => path.join(dir, f)) : []);
const title = (body: string) => /^#\s+(.+)$/m.exec(body)?.[1].trim() ?? '';
// Takes what is under a "## heading" of the body: an array of lines for a bullet list, otherwise the text as is.
// A comment after the heading (## Target state <!-- state -->, as docs/data-layout.md shows) is allowed, as the migration and the heading check allow it
export function section(body: string, h: string): string | undefined {
  const m = new RegExp(`^## ${esc(h)}[ \\t]*(?:<!--.*?-->)?\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(body);
  const t = m?.[1].trim();
  return t || undefined;
}
const bullets = (t?: string) => (t ? t.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim()) : undefined);
// A required field. If missing, stop and say which file lacks what
const need = (v: unknown, file: string, key: string): string => {
  if (v === undefined || v === null || v === '') throw new Error(`${file}: frontmatter has no ${key}`);
  return String(v);
};
const str = (v: unknown) => (v === undefined || v === null ? undefined : String(v));
const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : undefined);
// Which end conditions an action or approach moves (ADR-0085): serves holds the condition alone or {id, reason}
const servesOf = (from: string, v: unknown): ServeLink[] => (Array.isArray(v) ? v : []).map((x) => (x && typeof x === 'object' ? { from, to: String((x as { id: unknown }).id), ...((x as { reason?: unknown }).reason ? { reason: String((x as { reason: unknown }).reason) } : {}) } : { from, to: String(x) }));
// Where an item came from (ADR-0084). A date YAML read as a Date goes back to YYYY-MM-DD; the check validates the rest against the file definition
const lineageOf = (v: unknown): Lineage | undefined => {
  if (!Array.isArray(v) || !v.length) return undefined;
  return v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').map((x) => ({ id: String(x.id), how: String(x.how) as Lineage[number]['how'], date: x.date instanceof Date ? x.date.toISOString().slice(0, 10) : String(x.date) }));
};

// Value lists (ADR-0016). Core values first, then values added in vocab in chiken.yaml, in the order written.
// Writing the id of a core value replaces only its display name and icon. Added values inherit a core value's behavior through base.
// Display names of core values come from the lang catalog (exports look them up again in the screen language. src/export/payload.ts)
export function resolveVocab(conf: DataFolderConfig['vocab'], issues: Issue[], lang?: string): Vocab {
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
// Words of the body headings. Unset ones default to the language the data folder is written in (ADR-0028, ADR-0056)
export const headingsOf = (config: Pick<DataFolderConfig, 'sections' | 'writtenIn'>): Headings => {
  const d = catalogOf(config.writtenIn).sections;
  const s = config.sections;
  return { goal: { ...d.goal, ...s?.goal }, problem: { ...d.problem, ...s?.problem }, approach: { ...d.approach, ...s?.approach }, action: { ...d.action, ...s?.action }, question: { ...d.question, ...s?.question } };
};
// The language of the screen and the report (ADR-0056): the export's lang, else the data folder's lang, else the language it is written in
export const screenLangOf = (config: Pick<DataFolderConfig, 'lang' | 'writtenIn'>, e?: Pick<ExportConf, 'lang'>): Lang => langOf(e?.lang ?? config.lang ?? config.writtenIn);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const headings = (body: string) => [...body.replace(/<!--[\s\S]*?-->/g, '').matchAll(/^## (.+?)\s*$/gm)].map((x) => x[1]);

// Reads the whole data folder. The notes kept of files no longer there are forgotten (note-cache.ts)
export const readDataFolder = (root: string): DataFolder => readingAll(root, () => readWholeFolder(root));

function readWholeFolder(root: string): DataFolder {
  const config = YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')) as DataFolderConfig;
  if (formatOf(config) > CURRENT_FORMAT) throw new Error(tooNew(formatOf(config)));
  const issues: Issue[] = [];
  const rel = (f: string) => path.relative(root, f);
  // What does not have the shape of its field is taken out before reading, so one note written wrong does not stop every command
  const shaped = (kind: Parameters<typeof takeOutMisshaped>[0], fm: Fm, where: string) => { for (const msg of takeOutMisshaped(kind, fm, where)) issues.push({ level: 'error', code: 'invalid_value', msg }); };
  unknownKeys(config, 'config', LAYOUT.config, issues);
  for (const e of config.exports ?? []) unknownKeys(e, 'export', `${LAYOUT.config} exports ${e.name}`, issues);
  for (const [n, r] of Object.entries(config.checks ?? {})) unknownKeys(r, 'checks', `${LAYOUT.config} checks ${n}`, issues);
  // Language (ADR-0028). An unknown value is read as the default (ja), but it is a typo, so it is an error
  const badLang = (v: unknown, where: string) => { if (v !== undefined && !isLang(v)) issues.push({ level: 'error', code: 'invalid_value', msg: `${where}: lang has a wrong value: ${String(v)} (${LANGS.join(' / ')})` }); };
  badLang(config.writtenIn, `${LAYOUT.config} writtenIn`);
  badLang(config.lang, LAYOUT.config);
  for (const e of config.exports ?? []) badLang(e.lang, `${LAYOUT.config} exports ${e.name}`);
  const files = new Map<string, string>();
  const vocab = resolveVocab(config.vocab, issues, config.writtenIn);
  if (config.sections) {
    unknownKeys(config.sections, 'sections', `${LAYOUT.config} sections`, issues);
    unknownKeys(config.sections.goal, 'goalSections', `${LAYOUT.config} sections.goal`, issues);
    unknownKeys(config.sections.problem, 'problemSections', `${LAYOUT.config} sections.problem`, issues);
    unknownKeys(config.sections.approach, 'approachSections', `${LAYOUT.config} sections.approach`, issues);
    unknownKeys(config.sections.action, 'actionSections', `${LAYOUT.config} sections.action`, issues);
    unknownKeys(config.sections.question, 'questionSections', `${LAYOUT.config} sections.question`, issues);
  }
  const { goal: HG, problem: HP, approach: HAp, action: HA, question: HQ } = headingsOf(config);
  // Content under headings chiken does not read never reaches the screen, so report it rather than drop it silently
  const unread = (f: string, body: string, read: string[], more = '') => {
    for (const h of headings(body)) {
      if (read.includes(h)) continue;
      // A heading chiken reads with a note after it ("Answer (2026-12-05, my reading)"): the heading keeps the word alone, so say where the note goes instead
      const noted = read.find((r) => new RegExp(`^${esc(r)}\\s*[(\\uff08]`).test(h));
      issues.push({ level: 'warn', code: 'unread_heading', msg: noted
        ? `${rel(f)}: chiken does not read the heading "${h}" (it is not shown). Write the heading as "${noted}" alone and put the note in the first line of the text under it`
        : `${rel(f)}: chiken does not read the heading "${h}" (it is not shown; the headings it reads are ${read.join(', ')}${more})` });
    }
  };
  // Milestones (ADR-0029). The check validates the shape against the data definition
  if (Array.isArray(config.milestones)) for (const x of config.milestones) unknownKeys(x, 'milestone', `${LAYOUT.config} milestones ${x.id}`, issues);
  const milestones: Milestone[] = (Array.isArray(config.milestones) ? config.milestones : []).map((x) => ({ id: String(x.id), start: String(x.start), end: String(x.end), ...(x.capacity !== undefined && x.capacity !== null ? { capacity: x.capacity as number } : {}), ...(x.reserve !== undefined && x.reserve !== null ? { reserve: x.reserve as number } : {}), ...(x.draft === true ? { draft: true } : {}), ...(typeof x.reserveNote === 'string' && x.reserveNote ? { reserveNote: x.reserveNote } : {}) }));
  // The URLs of tickets in another tool, per prefix of the ID (ADR-0069)
  const ticketUrls: Record<string, string> = config.tickets && typeof config.tickets === 'object' && !Array.isArray(config.tickets) ? Object.fromEntries(Object.entries(config.tickets as Record<string, unknown>).map(([k, v]) => [k, String(v)])) : {};

  const areasFm = readMd(path.join(root, LAYOUT.areas)).fm;
  // Contexts (the organizations or projects problems belong to). Each area belongs to a context. Without contexts, there is taken to be one
  const contexts = ((areasFm.contexts as Fm[] | undefined) ?? []).map((c) => ({ id: String(c.id), name: String(c.name), ...(c.sum ? { sum: String(c.sum) } : {}) }));
  if (!Array.isArray(areasFm.areas)) throw new Error(`${path.join(root, LAYOUT.areas)}: frontmatter has no areas`);
  unknownKeys(areasFm, 'areas', LAYOUT.areas, issues);
  for (const c of (areasFm.contexts as Fm[] | undefined) ?? []) unknownKeys(c, 'context', `${LAYOUT.areas} contexts ${c.id}`, issues);
  for (const a of areasFm.areas as Fm[]) unknownKeys(a, 'area', `${LAYOUT.areas} areas ${a.id}`, issues);
  const areas = (areasFm.areas as Area[]).map((a) => ({ id: a.id, name: a.name, sum: a.sum, ...(a.context ? { context: String(a.context) } : {}) }));
  const textsFor: Record<string, TextsFor> = {};
  const textsOf = (n: string) => (textsFor[n] ??= { areaSum: {} });
  for (const a of areasFm.areas as Fm[]) for (const [n, s] of Object.entries((a.sumFor as Record<string, unknown> | undefined) ?? {})) textsOf(n).areaSum[String(a.id)] = String(s);

  // Goals (ADR-0029)
  const goals: Goal[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.goals)).sort()) {
    const { fm, body } = readMd(f);
    shaped('goal', fm, rel(f));
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    unknownKeys(fm, 'goal', rel(f), issues);
    const g: Goal = { id, kind: fm.kind as Goal['kind'], origin: fm.origin as Goal['origin'], status: (fm.status ?? 'open') as Goal['status'], name: title(body) };
    const state = section(body, HG.state);
    if (state) g.state = state;
    const gUntil = section(body, HG.until);
    if (gUntil) { g.until = gUntil; const es = parseEnds(gUntil); if (es.length) g.ends = es; }
    if (fm.color !== undefined) g.color = String(fm.color) as Goal['color'];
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
    shaped('problem', fm, rel(f));
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    unknownKeys(fm, 'problem', rel(f), issues);
    const p: Problem = { id, area: String(fm.area), origin: fm.origin as Problem['origin'], status: (fm.status ?? 'open') as Problem['status'], name: title(body), now: bullets(section(body, HP.now)) ?? [] };
    if (fm.color !== undefined) p.color = String(fm.color) as Problem['color'];
    if (fm.cost !== undefined && fm.cost !== null) p.cost = fm.cost as Problem['cost'];
    if (fm.outsideCost !== undefined && fm.outsideCost !== null) p.outsideCost = fm.outsideCost as Problem['outsideCost'];
    if (fm.risk !== undefined && fm.risk !== null) p.risk = String(fm.risk) as Problem['risk'];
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
    const lin = lineageOf(fm.lineage);
    if (lin) p.lineage = lin;
    problems.push(p);
    for (const l of (fm.before as { id: string; kind: ProblemLink['kind']; reason: string }[] | undefined) ?? []) problemLinks.push({ up: l.id, down: id, kind: l.kind, reason: l.reason });
    // Links to goals. The first is the main goal (ADR-0029)
    ((fm.goals as { id: string; reason: string }[] | undefined) ?? []).forEach((l, i) => goalLinks.push({ goal: String(l.id), problem: id, reason: l.reason, main: i === 0 }));
  }

  // Approaches (ADR-0029)
  const approaches: Approach[] = [];
  const approachLinks: ApproachLink[] = [];
  // A question in needs of an approach or an action is a question it waits for (ADR-0081), kept apart so both ends of an approach or action link stay of one level
  const questionWaits: QuestionWait[] = [];
  const serveLinks: ServeLink[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.approaches)).sort()) {
    const { fm, body } = readMd(f);
    shaped('approach', fm, rel(f));
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    unknownKeys(fm, 'approach', rel(f), issues);
    const x: Approach = { id, origin: fm.origin as Approach['origin'], name: title(body), problem: String(fm.problem) };
    const why = section(body, HAp.why);
    if (why) x.why = why;
    const apUntil = section(body, HAp.until);
    if (apUntil) { x.until = apUntil; const es = parseEnds(apUntil); if (es.length) x.ends = es; }
    serveLinks.push(...servesOf(id, fm.serves));
    const also = arr(fm.also);
    if (also) x.also = also;
    if (fm.option !== undefined) x.option = String(fm.option);
    const xg = arr(fm.groups);
    if (xg?.length) x.groups = xg;
    unread(f, body, Object.values(HAp), '; to change their words, use sections.approach in chiken.yaml');
    const lin = lineageOf(fm.lineage);
    if (lin) x.lineage = lin;
    approaches.push(x);
    for (const l of (fm.needs as { id: string; kind: ApproachLink['kind']; reason: string }[] | undefined) ?? []) (isQuestionId(String(l.id)) ? questionWaits : approachLinks).push({ from: l.id, to: id, kind: l.kind, reason: l.reason });
  }

  const actions: Action[] = [];
  const actionLinks: ActionLink[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.actions)).sort()) {
    const { fm, body } = readMd(f);
    shaped('action', fm, rel(f));
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    // An action has details if it has the "steps" heading. Without it, it is the short form with only three headings
    const detailed = new RegExp(`^## ${esc(HA.steps)}`, 'm').test(body);
    const a: Action = { id, kind: fm.kind as Action['kind'], origin: fm.origin as Action['origin'], status: (fm.status ?? 'idea') as Action['status'], name: title(body) };
    // Main parent (ADR-0029). One of problem, approach or goal. The check verifies there is exactly one
    if (fm.problem !== undefined) a.problem = String(fm.problem);
    if (fm.approach !== undefined) a.approach = String(fm.approach);
    if (fm.goal !== undefined) a.goal = String(fm.goal);
    if (fm.sp !== undefined) a.sp = fm.sp as Action['sp'];
    if (fm.milestone !== undefined) a.milestone = String(fm.milestone);
    const tickets = arr(fm.tickets);
    if (tickets?.length) a.tickets = tickets;
    if (fm.due !== undefined && fm.due !== null) a.due = fm.due instanceof Date ? fm.due.toISOString().slice(0, 10) : String(fm.due);
    if (fm.option !== undefined) a.option = String(fm.option);
    const also = arr(fm.also);
    if (also) a.also = also;
    // The content is one section whose heading follows the kind (ADR-0086). Under the heading of the other kind it is still read, and told
    const own = HA[contentKey(a.kind)];
    const other = own === HA.change ? HA.verify : HA.change;
    const verify = section(body, own) ?? section(body, other);
    if (!section(body, own) && section(body, other) !== undefined) issues.push({ level: 'warn', code: 'content_heading', msg: `${rel(f)}: the content of a ${a.kind} action goes under "${own}", not "${other}" (chiken action set ${id} verify "<the text>" writes it under the right heading)` });
    const until = section(body, HA.until);
    const why = section(body, HA.why);
    // An action with details shows its whole body, whatever the headings
    if (!detailed) unread(f, body, [HA.verify, HA.change, HA.until, HA.why], `; with "${HA.steps}" the whole body is shown; write results of trials in a record note`);
    if (why) a.why = why;
    if (verify) a.verify = verify;
    if (until) a.until = until;
    unknownKeys(fm, 'action', rel(f), issues);
    const ag = arr(fm.groups);
    if (ag?.length) a.groups = ag;
    if (detailed) a.doc = body.replace(/<!--[\s\S]*?-->/g, '').trim().replace(/^#\s.*\n+/, '').trim();
    const lin = lineageOf(fm.lineage);
    if (lin) a.lineage = lin;
    serveLinks.push(...servesOf(id, fm.serves));
    actions.push(a);
    for (const l of (fm.needs as { id: string; kind: ActionLink['kind']; reason: string }[] | undefined) ?? []) (isQuestionId(String(l.id)) ? questionWaits : actionLinks).push({ from: l.id, to: id, kind: l.kind, reason: l.reason });
  }

  // Questions (ADR-0053)
  const questions: Question[] = [];
  const questionLinks: QuestionLink[] = [];
  for (const f of mdFiles(path.join(root, LAYOUT.questions)).sort()) {
    const { fm, body } = readMd(f);
    shaped('question', fm, rel(f));
    const id = need(fm.id, f, 'id');
    files.set(id, f);
    unknownKeys(fm, 'question', rel(f), issues);
    const q: Question = { id, origin: fm.origin as Question['origin'], status: (fm.status ?? 'open') as Question['status'], name: title(body) };
    if (fm.goal !== undefined) q.goal = String(fm.goal);
    if (fm.problem !== undefined) q.problem = String(fm.problem);
    if (fm.approach !== undefined) q.approach = String(fm.approach);
    const chosen = arr(fm.chosen);
    if (chosen?.length) q.chosen = chosen;
    if (fm.statusQuo !== undefined && fm.statusQuo !== null && String(fm.statusQuo).trim()) q.statusQuo = String(fm.statusQuo);
    const criteria = section(body, HQ.criteria);
    const answer = section(body, HQ.answer);
    if (criteria) q.criteria = criteria;
    if (answer) q.answer = answer;
    const qg = arr(fm.groups);
    if (qg?.length) q.groups = qg;
    unread(f, body, Object.values(HQ), '; to change their words, use sections.question in chiken.yaml');
    questions.push(q);
    for (const l of (fm.needs as { id: string; kind: QuestionLink['kind']; reason: string }[] | undefined) ?? []) questionLinks.push({ from: String(l.id), to: id, kind: l.kind, reason: l.reason });
  }

  // Sources: collections (folders with _index.md) and the notes in them, plus notes of sources without a collection
  const collections: Collection[] = [];
  const sessions: Session[] = [];
  const sources: Source[] = [];
  const insights: Insight[] = [];
  // The model of an insight link's target is decided by which model the target ID belongs to (not by the ID's shape. ADR-0034)
  const insightLinks: InsightLink[] = [];
  const entityOf = new Map<string, InsightLink['toEntity']>([
    ...goals.map((x) => [x.id, 'Goal'] as const), ...problems.map((x) => [x.id, 'Problem'] as const),
    ...approaches.map((x) => [x.id, 'Approach'] as const), ...actions.map((x) => [x.id, 'Action'] as const), ...questions.map((x) => [x.id, 'Question'] as const),
  ]);
  const sourceLinks: SourceLink[] = [];
  const sourceOf = new Map<string, string>();
  const indexFiles = mdFiles(path.join(root, LAYOUT.sources)).filter((f) => path.basename(f) === '_index.md');
  const collectionDirs = new Map(indexFiles.map((f) => [path.dirname(f), readMd(f).fm]));
  for (const [dir, fm] of collectionDirs) {
    shaped('collection', fm, rel(path.join(dir, '_index.md')));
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
  // The collection a note is in: the first collection (in the order read) whose folder holds it. Looked up by the folders above the note
  const collectionOrder = new Map([...collectionDirs.keys()].map((dir, i) => [dir, i]));
  const collectionOf = (f: string): [string, Fm] | undefined => {
    let best: string | undefined;
    for (let dir = path.dirname(f); ; dir = path.dirname(dir)) {
      if (collectionOrder.has(dir) && (best === undefined || collectionOrder.get(dir)! < collectionOrder.get(best)!)) best = dir;
      if (path.dirname(dir) === dir) break;
    }
    return best === undefined ? undefined : [best, collectionDirs.get(best)!];
  };
  for (const f of mdFiles(path.join(root, LAYOUT.sources)).filter((x) => path.basename(x) !== '_index.md').sort()) {
    const { fm, body } = readMd(f);
    shaped('source', fm, rel(f));
    if (!fm.id) {
      // Markdown without frontmatter (a plain memo) is not read. Frontmatter without id is an error
      if (Object.keys(fm).length) issues.push({ level: 'error', code: 'missing_id', msg: `${rel(f)}: no id (not read as a source)` });
      continue;
    }
    const sid = String(fm.id);
    unknownKeys(fm, 'source', rel(f), issues);
    files.set(sid, f);
    // In an event collection, a source with a date and time (except notes) is treated as a session (ADR-0016).
    // A session's ID is its source's ID (unique across collections). The day number is counted later from the collection's dates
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
    if (fm.cover) {
      const file = path.resolve(root, String(fm.cover));
      if (fs.existsSync(file)) src.cover = file;
      else issues.push({ level: 'warn', code: 'missing_cover', msg: `${rel(f)}: the cover ${String(fm.cover)} does not exist (chiken source cover ${sid} takes it again)` });
    }
    // The images of the material (ADR-0054). A missing one is left out with a warning, like a cover
    const imgs: string[] = [];
    for (const x of arr(fm.images) ?? []) {
      const file = path.resolve(root, x);
      if (fs.existsSync(file)) imgs.push(file);
      else issues.push({ level: 'warn', code: 'missing_image', msg: `${rel(f)}: the image ${x} does not exist (chiken source image ${sid} --remove ${x} drops it)` });
    }
    if (imgs.length) src.images = imgs;
    // Body text (without the title line and HTML comments). A body of only a URL (a just-ingested article) counts as no body (ADR-0021)
    const text = body.replace(/<!--[\s\S]*?-->/g, '').replace(/^#\s.*\n*/m, '').trim();
    if (text.split('\n').some((l) => l.trim() && !/^<?https?:\/\/\S+>?$/.test(l.trim()))) src.body = text;
    if (fm.action) src.action = String(fm.action);
    for (const r of (fm.refs as { id: string; kind: SourceLink['kind']; reason?: string }[] | undefined) ?? []) sourceLinks.push({ from: sid, to: String(r.id), kind: r.kind, ...(r.reason ? { reason: String(r.reason) } : {}) });
    const sg = arr(fm.groups);
    if (sg?.length) src.groups = sg;
    // Sources without insights are included too (a just-ingested article still shows as a source)
    sources.push(src);
    const list = (fm.insights as Fm[] | undefined) ?? [];
    for (const i of list) {
      shaped('insight', i, `${rel(f)} insight ${String(i.n ?? '?')}`);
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
        // An end condition (G04#3, ADR-0093) is held as its goal or approach with the number of the condition; the check tells a number the list does not have
        const end = endOf(to);
        const toEntity = entityOf.get(end ? end.owner : to);
        if (!toEntity || (end && toEntity !== 'Goal' && toEntity !== 'Approach')) { issues.push({ level: 'error', code: 'missing_ref', msg: `${ins.id}: to points to a missing goal, problem, approach, action, question or end condition: ${to}` }); continue; }
        insightLinks.push({ insight: ins.id, to: end ? end.owner : to, toEntity, ...(end ? { end: end.n } : {}), ...(reason ? { reason } : {}), ...(by ? { by } : {}) });
      }
      const ig = arr(i.groups);
      if (ig?.length) ins.groups = ig;
      insights.push(ins);
    }
  }

  // Resolves wiki links in the body that point to other source notes into [[src:<ID>|name]].
  // A link may be written as a path from outside the data folder (such as chiken/sources/… in a vault), so it is matched by its tail relative to the data folder
  const byPath = new Map(sources.filter((x) => files.has(x.id)).map((x) => [path.relative(root, files.get(x.id)!).replace(/\.md$/, '').split(path.sep).join('/'), x.id]));
  // The path itself and each tail after a slash are looked up; when several match, the first source in the order read wins, as walking them all did
  const pathOrder = new Map([...byPath.keys()].map((rp, i) => [rp, i]));
  const resolve = (t: string) => {
    const p = t.split('#')[0].replace(/\.md$/, '');
    let best: string | undefined;
    const take = (rp: string) => { if (pathOrder.has(rp) && (best === undefined || pathOrder.get(rp)! < pathOrder.get(best)!)) best = rp; };
    take(p);
    for (let i = p.indexOf('/'); i >= 0; i = p.indexOf('/', i + 1)) take(p.slice(i + 1));
    return best === undefined ? undefined : byPath.get(best);
  };
  const sourceOfId = new Map(sources.map((y) => [y.id, y]));
  for (const x of sources) {
    if (x.body) x.body = x.body.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, (all, t: string, l?: string) => { const sid = resolve(t); return sid ? `[[src:${sid}|${l ? l.slice(1) : (() => { const o = sourceOfId.get(sid)!; return o.title ?? o.label; })()}]]` : all; });
  }

  // Day number of a session: its position in the collection's dates. A day not in dates is counted in the combined order of dates and session days, and reported by the check
  for (const c of collections) {
    const ss = sessions.filter((s) => sourceOf.get(s.id) === c.id);
    if (!ss.length) continue;
    const days = [...new Set([...(c.dates ?? []), ...ss.map((s) => s.at.slice(0, 10))])].sort();
    for (const s of ss) {
      s.day = days.indexOf(s.at.slice(0, 10)) + 1;
      if (!c.dates?.includes(s.at.slice(0, 10))) issues.push({ level: 'warn', code: 'date_outside_collection', msg: `${rel(files.get(s.id)!)}: the date of ${s.at} is not in the dates of collection ${c.id} (its day number will not match dates)` });
    }
  }

  // priority.md is no longer read (ADR-0074): where to start is worked out from the links. Said once, and deleting it is left to the user
  if (fs.existsSync(path.join(root, LAYOUT.priority))) issues.push({ level: 'warn', code: 'priority_unread', msg: `${LAYOUT.priority} is no longer read: the home scene shows only where to start as worked out from the links of problems (ADR-0074). Delete it when you no longer need it` });
  const map: KnowledgeBase = {
    title: config.title,
    lead: config.lead,
    contexts, areas, milestones, ticketUrls, goals, goalLinks, problems, problemLinks, approaches, approachLinks, sessions, sources, insights, insightLinks, actions, actionLinks, questions, questionLinks, questionWaits, serveLinks, sourceLinks, vocab,
  };
  return { root, config, collections, map, issues, sourceOf, files, textsFor };
}
