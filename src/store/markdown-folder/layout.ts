// The fields of each file in a data folder (ADR-0014). Describes the shape in docs/data-layout.md with zod.
// Check (src/store/markdown-folder/read.ts) reports fields not listed here as unknown fields. The JSON Schema (dist/json-schema/ of the npm package) is also made from here.
// The detailed rules of values are checked by the definition of the knowledge base (src/domain/model.ts)

import { z } from 'zod';
import { SECTION_KEYS } from '../../domain/fixed-values';
import { ja } from '../../i18n/ja';
import { en } from '../../i18n/en';
import { ActionKind, ActionLinkKind, ActionStatus, SourceLinkKind, LineageHow, At, Author, CollectionKind, Color, Cost, ProblemCost, Day, GoalKind, GoalStatus, Group, Icon, InsightKind, Lang, LinkKind, Medium, Milestone, MilestoneId, NoteType, Origin, ProblemStatus, QuestionStatus, Risk, SourceRole, Sp, Taken, TicketId } from '../../domain/model';

const groups = z.array(Group).optional();
const strs = z.array(z.string()).optional();

// The checks an export handed to others runs before it is written (ADR-0011, ADR-0060): the last stop against letting personal words out.
// Named by whom the export is for (team, for example); the texts shown to them instead of the usual ones are kept next to those texts under the same name (sumFor in areas.md, for in priority.md)
export const Checks = z.object({
  replace: z.array(z.tuple([z.string(), z.string()])).optional().meta({ description: 'Words to replace, as [from, to] ("me" to "an attendee"). A pattern starting with (?i) is a regular expression' }),
  drop: strs.meta({ description: 'Words whose sentence is left out (a word that marks a personal note)' }),
  forbid: strs.meta({ description: 'Words whose sentence is left out, and that stop the export if one still remains anywhere (a private path, a personal name)' }),
}).meta({ description: 'Checks of an export handed to others (ADR-0060): replace words, leave out sentences, stop on words that must not go out' });

export const Export = z.object({
  name: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  sources: strs.meta({ description: 'IDs of collections or sources' }),
  problems: z.enum(['all', 'linked']).optional(),
  firsthand: z.boolean().optional(),
  body: z.boolean().optional().meta({ description: 'Whether to include the body of sources (ADR-0021). Included by default' }),
  include: groups,
  exclude: groups,
  checks: z.string().optional().meta({ description: 'The name of the checks in chiken.yaml to run, which is also the name of whom it is for: the texts kept for that name (sumFor in areas.md, for in priority.md) are shown instead (ADR-0060)' }),
  lead: z.string().optional().meta({ description: 'The description on the home of this export. The default is lead of chiken.yaml' }),
  out: z.string(),
  release: z.object({ name: z.string(), title: z.string(), version: z.string() }).optional(),
  contexts: strs,
  start: z.enum(['sources', 'problems']).optional().meta({ description: 'What the home shows (ADR-0031). sources shows the covers of collections, problems the summary of the 4 scenes. The default is sources when sources is narrowed' }),
  lang: Lang.optional().meta({ description: 'The language of the screen and the report of this export (ADR-0056). The default is lang of chiken.yaml, else writtenIn. Does not change the section headings of the body' }),
});

const sectionsOf = <K extends keyof typeof SECTION_KEYS>(kind: K) => z.object(Object.fromEntries(SECTION_KEYS[kind].map((k) => [k, z.string().optional().meta({ description: `Default "${(ja.sections[kind] as Record<string, string>)[k]}" ("${(en.sections[kind] as Record<string, string>)[k]}" with writtenIn: en)` })])));
const GoalSectionsFile = sectionsOf('goal');
const ProblemSectionsFile = sectionsOf('problem');
const ApproachSectionsFile = sectionsOf('approach');
const ActionSectionsFile = sectionsOf('action');
const QuestionSectionsFile = sectionsOf('question');
const SectionsFile = z.object({ goal: GoalSectionsFile.optional(), problem: ProblemSectionsFile.optional(), approach: ApproachSectionsFile.optional(), action: ActionSectionsFile.optional(), question: QuestionSectionsFile.optional() })
  .meta({ description: 'The words of the section headings of the body (ADR-0013, ADR-0027, ADR-0029, ADR-0053). goal: state. problem: now, concern, own, why. approach: why. action: verify, until, why, steps (with steps, the whole body is shown as the details). question: criteria, answer' });
const VocabEntryFile = z.object({ id: z.string(), label: z.string(), icon: Icon.optional(), base: z.string().optional() });
const VocabFile = z.object({ medium: z.array(VocabEntryFile).optional(), collection: z.array(VocabEntryFile).optional() }).meta({ description: 'Values added to medium and collection kind (ADR-0016)' });

export const ConfigFile = z.object({
  format: z.number().int().optional().meta({ description: 'The format version of the data folder (ADR-0019)' }),
  writtenIn: Lang.optional().meta({ description: 'The language the data folder is written in (ADR-0056). Sets the default section headings of the body and the language of what chiken writes into notes. The default is ja' }),
  lang: Lang.optional().meta({ description: 'The language of the screen and the report (ADR-0056). An export can set its own. The default is writtenIn. Does not change the section headings of the body' }),
  name: z.string(),
  title: z.string(),
  lead: z.string(),
  linkBase: z.string().optional(),
  lastIds: z.object({ goal: z.number().int(), problem: z.number().int(), approach: z.number().int(), action: z.number().int(), question: z.number().int() }).partial().optional().meta({ description: 'The highest number given so far to each kind of numbered ID, so that the number of a removed item is not given again (ADR-0096). Written by chiken when it adds an item' }),
  checks: z.record(z.string(), Checks).optional().meta({ description: 'Named checks of exports handed to others (ADR-0060)' }),
  vocab: VocabFile.optional(),
  sections: SectionsFile.optional(),
  milestones: z.array(Milestone).optional().meta({ description: 'The periods actions go into (ADR-0029). id, start and end (YYYY-MM-DD)' }),
  tickets: z.record(z.string(), z.string()).optional().meta({ description: 'The URL of a ticket in another tool for each prefix of its ID, the part before the first hyphen, with {id} standing for the whole ID (ADR-0069). For example INF: https://example.backlog.jp/view/{id}' }),
  exports: z.array(Export),
}).meta({ title: 'chiken.yaml' });

const ContextEntry = z.object({ id: z.string(), name: z.string(), sum: z.string().optional() });
const AreaEntry = z.object({ id: z.string(), name: z.string(), context: z.string().optional(), sum: z.string(), sumFor: z.record(z.string(), z.string()).optional().meta({ description: 'The summary shown instead in exports for a name of checks, such as team (ADR-0060)' }) });
export const AreasFile = z.object({ contexts: z.array(ContextEntry).optional(), areas: z.array(AreaEntry) }).meta({ title: 'frontmatter of areas.md' });

// Where an item came from (ADR-0084), written by split, merge, fold and promote
const lineage = z.array(z.object({ id: z.string(), how: LineageHow, date: Day })).optional().meta({ description: 'Where it came from: [{id, how: split|merge|fold|promote, date}] (ADR-0084)' });
// The end conditions an action or approach moves (ADR-0085): the condition alone, or {id, reason}
const serves = z.array(z.union([z.string(), z.object({ id: z.string(), reason: z.string().optional() })])).optional().meta({ description: 'The end conditions it moves: <goal or approach>#<n>, alone or as {id, reason} (ADR-0085)' });
const link = <K extends z.ZodType>(kind: K) => z.array(z.object({ id: z.string(), kind, reason: z.string() })).optional();

export const GoalFile = z.object({
  id: z.string(), kind: GoalKind, origin: Origin, status: GoalStatus.optional(), color: Color.optional(), budget: z.record(MilestoneId, z.number().min(0)).optional().meta({ hint: 'milestone:SP, comma-separated, e.g. 2027Q1:12' }), groups, updated: z.string().optional(),
}).meta({ title: 'frontmatter of a goal note' });

export const ProblemFile = z.object({
  id: z.string(), area: z.string(), origin: Origin, status: ProblemStatus.optional(), color: Color.optional(), goals: z.array(z.object({ id: z.string(), reason: z.string() })).optional().meta({ description: 'The goals that bundle it, and why it stands in the way of each. The first is the main goal' }),
  before: link(LinkKind), cost: ProblemCost.optional().meta({ description: 'The hours a week the team loses to it today, a number or [lower, upper] (ADR-0071), or none when it loses no time that can be counted (ADR-0090)' }),
  outsideCost: Cost.optional().meta({ description: 'The hours a week people outside the team lose to it, a number or [lower, upper], never added to cost (ADR-0073)' }), risk: Risk.optional().meta({ description: 'How bad the incidents it lets happen are: high, medium or low (ADR-0073)' }), groups, found: z.string().optional(), lineage, updated: z.string().optional(),
}).meta({ title: 'frontmatter of a problem note' });

export const ApproachFile = z.object({
  id: z.string(), origin: Origin, problem: z.string(), also: strs,
  needs: link(ActionLinkKind).meta({ description: 'Approaches needed first, and questions it waits for: none of its actions can start while one is open (ADR-0081)' }),
  option: z.string().optional().meta({ description: 'The question this approach is an option of (ADR-0053)' }), serves, groups, lineage, updated: z.string().optional(),
}).meta({ title: 'frontmatter of an approach note' });

// The main parent is exactly one of problem, approach and goal (ADR-0029)
export const ActionFile = z.object({
  id: z.string(), kind: ActionKind, origin: Origin, status: ActionStatus.optional(),
  problem: z.string().optional(), approach: z.string().optional(), goal: z.string().optional(), also: strs,
  needs: link(ActionLinkKind).meta({ description: 'Actions needed first, and questions it waits for: it cannot start while one is open (ADR-0081)' }),
  option: z.string().optional().meta({ description: 'The question this action is an option of (ADR-0053)' }),
  sp: Sp.optional(), milestone: MilestoneId.optional(),
  tickets: z.array(TicketId).optional().meta({ description: 'The tickets in another tool this action stands for (ADR-0069)', hint: 'ticket keys, comma-separated, e.g. INF-5768' }),
  due: Day.optional().meta({ description: 'The day the user expects it done; carry-over expected done before the next milestone starts is listed apart (ADR-0073)' }),
  serves, groups, lineage, updated: z.string().optional(),
}).meta({ title: 'frontmatter of an action note' });

// The parent is exactly one of goal, problem and approach (ADR-0053)
export const QuestionFile = z.object({
  id: z.string(), origin: Origin, status: QuestionStatus.optional(),
  goal: z.string().optional(), problem: z.string().optional(), approach: z.string().optional(),
  chosen: strs.meta({ description: 'The options chosen, on a settled question that was a choice' }),
  statusQuo: z.string().optional().meta({ description: 'Keeping things as they are, as one of the options: what staying as is means (ADR-0090)' }),
  needs: link(ActionLinkKind).meta({ description: 'Actions and questions to finish before deciding' }), groups, updated: z.string().optional(),
}).meta({ title: 'frontmatter of a question note' });

export const CollectionFile = z.object({
  id: z.string(), kind: CollectionKind.optional(), type: z.string().optional(), name: z.string(), dates: strs,
  sessionMinutes: z.number().optional(), photos: z.string().optional(), summary: z.unknown().optional(), url: z.string().optional(),
}).meta({ title: 'frontmatter of _index.md of a collection' });

// Insight links (ADR-0034). Only the ID without a reason, {id, reason} with one
// by: ai marks a reason written by AI (ADR-0038). Not put on reasons the user wrote
export const InsightToEntry = z.union([z.string(), z.object({ id: z.string(), reason: z.string(), by: z.literal('ai').optional() })]);
export const InsightEntry = z.object({
  n: z.number().int(), text: z.string(), kind: InsightKind, author: Author, who: z.string().optional(),
  to: z.array(InsightToEntry).optional().meta({ description: 'The goals, problems, approaches and actions it supports. An ID or {id, reason}. by: ai on a reason written by AI' }),
  verify: z.string().optional(), scope: z.string().optional(), cite: z.string().optional(), groups,
});

const SlideEntry = z.object({ label: z.string(), host: z.string().optional(), url: z.string() });
export const SourceFile = z.object({
  id: z.string(), medium: Medium.optional(), taken: Taken.optional(), type: z.union([NoteType, z.string()]).optional(), role: SourceRole.optional(), title: z.string().optional(),
  org: z.string().optional(), who: z.string().optional(), at: At.optional(), takenAt: At.optional(),
  url: z.string().optional(), cover: z.string().optional().meta({ description: 'The picture of the source (the og:image of an article, the thumbnail of a video), a path relative to the data folder. Written by source cover (ADR-0050)' }), images: z.array(z.string()).optional().meta({ description: 'Pictures of the material itself (slides, pages of a document), in order, paths relative to the data folder. Written by source image (ADR-0054)' }), slides: z.array(SlideEntry).optional(), sum: z.string().optional().meta({ title: 'Summary', hint: 'summary' }), take: z.string().optional().meta({ title: 'Takeaway', hint: 'takeaway' }), points: strs,
  action: z.string().optional().meta({ description: 'The action whose result this records (a record note)' }),
  refs: z.array(z.object({ id: z.string(), kind: SourceLinkKind, reason: z.string().optional() })).optional().meta({ description: 'Links to other sources (ADR-0018)' }),
  insights: z.array(InsightEntry).optional(), groups,
}).meta({ title: 'frontmatter of a source note' });

// The field names check uses
const keysOf = (o: z.ZodObject) => Object.keys(o.shape);
export const KEYS = {
  config: keysOf(ConfigFile), sections: keysOf(SectionsFile), goalSections: keysOf(GoalSectionsFile), problemSections: keysOf(ProblemSectionsFile), approachSections: keysOf(ApproachSectionsFile), actionSections: keysOf(ActionSectionsFile), questionSections: keysOf(QuestionSectionsFile), milestone: keysOf(Milestone), vocab: keysOf(VocabFile), vocabEntry: keysOf(VocabEntryFile), export: keysOf(Export), checks: keysOf(Checks), areas: keysOf(AreasFile), context: keysOf(ContextEntry), area: keysOf(AreaEntry),
  goal: keysOf(GoalFile), problem: keysOf(ProblemFile), approach: keysOf(ApproachFile), action: keysOf(ActionFile), question: keysOf(QuestionFile), collection: keysOf(CollectionFile), source: keysOf(SourceFile), insight: keysOf(InsightEntry),
};

export type Config = z.infer<typeof ConfigFile>;
export type ExportConf = z.infer<typeof Export>;
export type Checks = z.infer<typeof Checks>;

// ---- Fields changed with set ----
// The fields set can change, per kind. Text is edited in the body, links with link and tag, and IDs with rename and mv.
// The rules of values are the file definitions above as they are
const SHAPES = { goal: GoalFile.shape, problem: ProblemFile.shape, approach: ApproachFile.shape, action: ActionFile.shape, question: QuestionFile.shape, source: SourceFile.shape, insight: InsightEntry.shape };
export type SetKind = keyof typeof SHAPES;
export const SETTABLE = {
  goal: ['kind', 'origin', 'status', 'budget', 'color', 'groups'],
  problem: ['area', 'origin', 'status', 'color', 'cost', 'outsideCost', 'risk', 'groups', 'found'],
  approach: ['origin', 'problem', 'also', 'option', 'groups'],
  action: ['kind', 'origin', 'status', 'problem', 'approach', 'goal', 'also', 'option', 'sp', 'milestone', 'tickets', 'due', 'groups'],
  question: ['origin', 'status', 'goal', 'problem', 'approach', 'chosen', 'statusQuo', 'groups'],
  source: ['groups', 'at', 'takenAt', 'taken', 'title', 'org', 'who', 'url', 'action', 'sum', 'take', 'role'],
  insight: ['kind', 'author', 'text', 'who', 'verify', 'scope', 'cite', 'groups'],
} as const satisfies { [K in SetKind]: readonly (keyof (typeof SHAPES)[K])[] };

type Def = { type: string; innerType?: z.ZodType; element?: z.ZodType; entries?: Record<string, string> };
const def = (x: z.ZodType) => (x as unknown as { _zod: { def: Def } })._zod.def;
const unwrap = (x: z.ZodType): z.ZodType => (def(x).type === 'optional' ? unwrap(def(x).innerType!) : x);
const fieldOf = (k: SetKind, f: string) => unwrap((SHAPES[k] as Record<string, z.ZodType>)[f]);
const metaOf = (x: z.ZodType | undefined) => (x?.meta() ?? {}) as { title?: string; description?: string; hint?: string };
// Titles and descriptions are looked up on the optional wrapper first, then on the inner type. CLI messages use hint (description is for the docs and the JSON Schema)
const rawOf = (k: SetKind, f: string) => (SHAPES[k] as Record<string, z.ZodType>)[f];

// ---- The shape of what a note holds ----
// A list written as one value (goals: G01) or an entry left empty would break reading, which takes the shapes above on trust.
// Takes out what does not have the shape of its field (a whole field, or one entry of a list), so the rest of the folder still reads,
// and returns a message per piece taken out, naming the field. The values themselves are checked later by the definition of the knowledge base
const FILE_SHAPES = { ...SHAPES, collection: CollectionFile.shape };
const plain = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
const fits = (x: z.ZodType, v: unknown): boolean => {
  const d = def(unwrap(x));
  if (d.type === 'object' || d.type === 'record') return plain(v);
  if (d.type === 'array') return Array.isArray(v);
  if (d.type === 'union') return (d as unknown as { options: z.ZodType[] }).options.some((o) => fits(o, v));
  return v !== null && v !== undefined && !Array.isArray(v) && !plain(v);
};
export function takeOutMisshaped(kind: keyof typeof FILE_SHAPES, fm: Record<string, unknown>, where: string): string[] {
  const out: string[] = [];
  for (const [k, x] of Object.entries(FILE_SHAPES[kind] as Record<string, z.ZodType>)) {
    const v = fm[k];
    if (v === undefined || v === null) continue;
    const d = def(unwrap(x));
    if (d.type === 'array') {
      if (!Array.isArray(v)) { out.push(`${where}: ${k} must be a list (write each entry on its own line starting with "- "), not ${JSON.stringify(v)}`); delete fm[k]; continue; }
      const kept = v.filter((e) => fits(d.element!, e));
      if (kept.length < v.length) { out.push(`${where}: ${k} has ${v.length - kept.length} entr${v.length - kept.length === 1 ? 'y' : 'ies'} of the wrong shape, left out: ${v.filter((e) => !fits(d.element!, e)).map((e) => JSON.stringify(e)).join(', ')}`); fm[k] = kept; }
    } else if ((d.type === 'object' || d.type === 'record') && !plain(v)) {
      out.push(`${where}: ${k} must be a map of keys and values, not ${JSON.stringify(v)}`); delete fm[k];
    }
  }
  return out;
}

export const settable = (k: SetKind, f: string) => (SETTABLE[k] as readonly string[]).includes(f);
// Fields held as comma-separated lists
export const isList = (k: SetKind, f: string) => def(fieldOf(k, f)).type === 'array';
export const listFields = (k: SetKind) => SETTABLE[k].filter((f) => isList(k, f));

// Turns a string value from the CLI into the value written to the file. Number fields (sp) become numbers, and key-value fields (budget) are built from comma-separated "key:number".
// A value that cannot be read is returned as is, for fieldError to report
export type FieldValue = string | string[] | number | [number, number] | Record<string, number> | undefined;
export function fieldValue(k: SetKind, f: string, value: string | string[] | undefined): FieldValue {
  if (value === undefined || value === '' || Array.isArray(value)) return value;
  const t = def(fieldOf(k, f)).type;
  if ((t === 'number' || t === 'union') && /^\d+(\.\d+)?$/.test(value.trim())) return Number(value.trim());
  // A range (cost, ADR-0071): lower-upper. People also type the range with a wave dash, a fullwidth tilde, a tilde or a dash, so those read the same as a hyphen
  const range = /^(\d+(?:\.\d+)?)\s*[-~\u301c\uff5e\u2013\u2014]\s*(\d+(?:\.\d+)?)$/.exec(value.trim());
  if (t === 'union' && range) return [Number(range[1]), Number(range[2])];
  if (t === 'record') {
    const pairs = value.split(',').map((x) => x.trim()).filter(Boolean).map((x) => /^([^:\s]+)\s*:\s*(\d+(?:\.\d+)?)$/.exec(x));
    return pairs.every(Boolean) ? Object.fromEntries(pairs.map((m) => [m![1], Number(m![2])])) : value;
  }
  return value;
}

// Whether a value fits the file definition. If not, returns a message that says how to fix it. Empty values (removal) are not checked
export function fieldError(k: SetKind, f: string, value: FieldValue): string | undefined {
  if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) return undefined;
  const s = fieldOf(k, f);
  const parsed = s.safeParse(value);
  if (parsed.success) return undefined;
  const one = def(s).type === 'array' ? def(s).element! : s;
  const d = def(one);
  if (d.type === 'enum') return `${f} must be one of: ${Object.keys(d.entries!).join(', ')}`;
  // A rule of the model (such as the lower estimate of a range coming first) says more than the general hint
  const custom = parsed.error.issues.find((i) => i.code === 'custom')?.message;
  const hint = custom ?? metaOf(rawOf(k, f)).hint ?? metaOf(one).hint;
  const shown = Array.isArray(value) ? value.join(typeof value[0] === 'number' ? '-' : ',') : typeof value === 'object' ? Object.entries(value).map(([a, b]) => `${a}:${b}`).join(',') : String(value);
  return `${f} has a wrong value: ${shown}${hint ? ` (${hint})` : ''}`;
}

// The list of fields for the help. Adds the values for fields with fixed values, and the hint for fields whose names are unclear
export function fieldHelp(k: SetKind): string {
  return SETTABLE[k].map((f) => {
    const s = fieldOf(k, f);
    const d = def(s);
    if (d.type === 'enum') return `${f} (${Object.keys(d.entries!).join('|')})`;
    const t = metaOf(rawOf(k, f)).hint;
    return t ? `${f} (${t})` : f;
  }).join(', ');
}
