// データフォルダの各ファイルの項目（ADR-0014）。docs/data-layout.md の形を zod で書く。
// 点検（node/root/read.ts）は、ここにない項目を「知らない項目」として知らせる。JSON Schema（schema/json/）もここから作る。
// 値の細かい決まりは、組み立てた地図の定義（schema/model.ts）で確かめる

import { z } from 'zod';
import { SECTION_KEYS } from './vocab';
import { ja } from './i18n/ja';
import { en } from './i18n/en';
import { ActionKind, ActionLinkKind, ActionStatus, SourceLinkKind, At, Author, CollectionKind, GoalKind, GoalStatus, Group, Hours, Icon, InsightKind, Lang, LinkKind, Medium, Milestone, MilestoneId, NoteType, Origin, ProblemStatus, SourceRole, Sp, Taken } from './model';

const groups = z.array(Group).optional();
const strs = z.array(z.string()).optional();

export const Rules = z.object({
  replace: z.array(z.tuple([z.string(), z.string()])).optional().meta({ description: '言い換え。(?i) で始まると正規表現' }),
  drop: strs.meta({ description: '含む文を外す語' }),
  forbid: strs.meta({ description: '含む文を外し、それでも残っていたらエクスポートを止める語' }),
  lead: z.string().optional(),
  areaSum: z.record(z.string(), z.string()).optional(),
  priorityText: strs,
});

export const Export = z.object({
  name: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  sources: strs.meta({ description: 'まとまりかインプットの ID' }),
  problems: z.enum(['all', 'linked']).optional(),
  firsthand: z.boolean().optional(),
  body: z.boolean().optional().meta({ description: 'インプットの本文を出すか（ADR-0021）。既定は出す' }),
  include: groups,
  exclude: groups,
  rules: z.string().optional(),
  out: z.string(),
  release: z.object({ name: z.string(), title: z.string(), version: z.string() }).optional(),
  contexts: strs,
  start: z.enum(['sources', 'problems']).optional().meta({ description: 'ホームの中身（ADR-0031）。sources はまとまりの表紙、problems は 4 つの場面の要約。既定は、sources を絞ったら sources' }),
  lang: Lang.optional().meta({ description: 'このエクスポートの画面とレポートの言葉（ADR-0028）。既定は chiken.yaml の lang。本文の見出しは変えない' }),
});

const sectionsOf = <K extends keyof typeof SECTION_KEYS>(kind: K) => z.object(Object.fromEntries(SECTION_KEYS[kind].map((k) => [k, z.string().optional().meta({ description: `既定は「${(ja.sections[kind] as Record<string, string>)[k]}」（lang: en では「${(en.sections[kind] as Record<string, string>)[k]}」）` })])));
const GoalSectionsFile = sectionsOf('goal');
const ProblemSectionsFile = sectionsOf('problem');
const ApproachSectionsFile = sectionsOf('approach');
const ActionSectionsFile = sectionsOf('action');
const SectionsFile = z.object({ goal: GoalSectionsFile.optional(), problem: ProblemSectionsFile.optional(), approach: ApproachSectionsFile.optional(), action: ActionSectionsFile.optional() })
  .meta({ description: '本文の見出しの言葉（ADR-0013・ADR-0027・ADR-0029）。goal は state・unknown、problem は now・concern・own・why、approach は why、action は verify・until・why・steps（手順。あると本文全体を詳細として出す）' });
const VocabEntryFile = z.object({ id: z.string(), label: z.string(), icon: Icon.optional(), base: z.string().optional() });
const VocabFile = z.object({ medium: z.array(VocabEntryFile).optional(), collection: z.array(VocabEntryFile).optional() }).meta({ description: '媒体とまとまりの種類に足す値（ADR-0016）' });

export const ConfigFile = z.object({
  format: z.number().int().optional().meta({ description: 'データフォルダの形式の版（ADR-0019）' }),
  lang: Lang.optional().meta({ description: 'データフォルダを書く言葉（ADR-0028）。本文の見出しの既定と、エクスポートの画面とレポートの言葉の既定を決める。既定は ja' }),
  name: z.string(),
  title: z.string(),
  lead: z.string(),
  linkBase: z.string().optional(),
  rules: z.record(z.string(), Rules).optional(),
  vocab: VocabFile.optional(),
  sections: SectionsFile.optional(),
  milestones: z.array(Milestone).optional().meta({ description: 'アクションが入る期間（ADR-0029）。id と start・end（YYYY-MM-DD）' }),
  exports: z.array(Export),
}).meta({ title: 'chiken.yaml' });

const ContextEntry = z.object({ id: z.string(), name: z.string(), sum: z.string().optional() });
const AreaEntry = z.object({ id: z.string(), name: z.string(), context: z.string().optional(), sum: z.string() });
export const AreasFile = z.object({ contexts: z.array(ContextEntry).optional(), areas: z.array(AreaEntry) }).meta({ title: 'areas.md の frontmatter' });

const link = <K extends z.ZodType>(kind: K) => z.array(z.object({ id: z.string(), kind, reason: z.string() })).optional();

export const GoalFile = z.object({
  id: z.string(), kind: GoalKind, origin: Origin, status: GoalStatus.optional(), budget: z.record(MilestoneId, z.number().min(0)).optional().meta({ hint: 'milestone:SP, comma-separated, e.g. 2027Q1:12' }), groups, updated: z.string().optional(),
}).meta({ title: 'Goal のノートの frontmatter' });

export const ProblemFile = z.object({
  id: z.string(), area: z.string(), origin: Origin, status: ProblemStatus.optional(), goals: z.array(z.object({ id: z.string(), reason: z.string() })).optional().meta({ description: '束ねる Goal と、それがその Goal の障壁である理由。最初が主の Goal' }),
  before: link(LinkKind), groups, found: z.string().optional(), updated: z.string().optional(),
}).meta({ title: '課題のノートの frontmatter' });

export const ApproachFile = z.object({
  id: z.string(), origin: Origin, problem: z.string(), also: strs, needs: link(ActionLinkKind), groups, updated: z.string().optional(),
}).meta({ title: 'アプローチのノートの frontmatter' });

// 主の親は problem・approach・goal のどれか 1 つ（ADR-0029）
export const ActionFile = z.object({
  id: z.string(), kind: ActionKind, origin: Origin, status: ActionStatus.optional(),
  problem: z.string().optional(), approach: z.string().optional(), goal: z.string().optional(), also: strs, needs: link(ActionLinkKind),
  sp: Sp.optional(), hours: Hours.optional(), milestone: MilestoneId.optional(), groups, updated: z.string().optional(),
}).meta({ title: 'アクションのノートの frontmatter' });

export const CollectionFile = z.object({
  id: z.string(), kind: CollectionKind.optional(), type: z.string().optional(), name: z.string(), dates: strs,
  sessionMinutes: z.number().optional(), photos: z.string().optional(), summary: z.unknown().optional(), url: z.string().optional(),
}).meta({ title: 'まとまりの _index.md の frontmatter' });

// 知見のつながり（ADR-0034）。理由のないものは ID だけ、理由のあるものは {id, reason}
// by: ai は、AI が書いた理由（ADR-0038）。本人が書いた理由には付けない
export const InsightToEntry = z.union([z.string(), z.object({ id: z.string(), reason: z.string(), by: z.literal('ai').optional() })]);
export const InsightEntry = z.object({
  n: z.number().int(), text: z.string(), kind: InsightKind, author: Author, who: z.string().optional(),
  to: z.array(InsightToEntry).optional().meta({ description: '支える Goal・課題・アプローチ・アクション。ID か {id, reason}。AI が書いた理由には by: ai' }),
  verify: z.string().optional(), scope: z.string().optional(), cite: z.string().optional(), groups,
});

const SlideEntry = z.object({ label: z.string(), host: z.string().optional(), url: z.string() });
export const SourceFile = z.object({
  id: z.string(), medium: Medium.optional(), taken: Taken.optional(), type: z.union([NoteType, z.string()]).optional(), role: SourceRole.optional(), title: z.string().optional(),
  org: z.string().optional(), who: z.string().optional(), at: At.optional(), takenAt: At.optional(),
  url: z.string().optional(), slides: z.array(SlideEntry).optional(), sum: z.string().optional().meta({ title: '概要', hint: 'summary' }), take: z.string().optional().meta({ title: '持ち帰ったこと', hint: 'takeaway' }), points: strs,
  action: z.string().optional().meta({ description: '結果を記録したアクション（メモの記録）' }),
  refs: z.array(z.object({ id: z.string(), kind: SourceLinkKind, reason: z.string().optional() })).optional().meta({ description: 'ほかのインプットへのつながり（ADR-0018）' }),
  insights: z.array(InsightEntry).optional(), groups,
}).meta({ title: 'インプットのノートの frontmatter' });

// 点検が使う項目名の一覧
const keysOf = (o: z.ZodObject) => Object.keys(o.shape);
export const KEYS = {
  config: keysOf(ConfigFile), sections: keysOf(SectionsFile), goalSections: keysOf(GoalSectionsFile), problemSections: keysOf(ProblemSectionsFile), approachSections: keysOf(ApproachSectionsFile), actionSections: keysOf(ActionSectionsFile), milestone: keysOf(Milestone), vocab: keysOf(VocabFile), vocabEntry: keysOf(VocabEntryFile), export: keysOf(Export), rules: keysOf(Rules), areas: keysOf(AreasFile), context: keysOf(ContextEntry), area: keysOf(AreaEntry),
  goal: keysOf(GoalFile), problem: keysOf(ProblemFile), approach: keysOf(ApproachFile), action: keysOf(ActionFile), collection: keysOf(CollectionFile), source: keysOf(SourceFile), insight: keysOf(InsightEntry),
};

export type Config = z.infer<typeof ConfigFile>;
export type ExportConf = z.infer<typeof Export>;
export type Rules = z.infer<typeof Rules>;

// ---- set で変える項目 ----
// 種類ごとに、set で変えられる項目。文章は本文で直し、つながりは link と tag で、ID は rename・mv で変える。
// 値の決まりは、上のファイルの定義をそのまま使う
const SHAPES = { goal: GoalFile.shape, problem: ProblemFile.shape, approach: ApproachFile.shape, action: ActionFile.shape, source: SourceFile.shape, insight: InsightEntry.shape };
export type SetKind = keyof typeof SHAPES;
export const SETTABLE = {
  goal: ['kind', 'origin', 'status', 'budget', 'groups'],
  problem: ['area', 'origin', 'status', 'groups', 'found'],
  approach: ['origin', 'problem', 'also', 'groups'],
  action: ['kind', 'origin', 'status', 'problem', 'approach', 'goal', 'also', 'sp', 'hours', 'milestone', 'groups'],
  source: ['groups', 'at', 'takenAt', 'taken', 'title', 'org', 'who', 'url', 'action', 'sum', 'take', 'role'],
  insight: ['kind', 'author', 'text', 'who', 'verify', 'scope', 'cite', 'groups'],
} as const satisfies { [K in SetKind]: readonly (keyof (typeof SHAPES)[K])[] };

type Def = { type: string; innerType?: z.ZodType; element?: z.ZodType; entries?: Record<string, string> };
const def = (x: z.ZodType) => (x as unknown as { _zod: { def: Def } })._zod.def;
const unwrap = (x: z.ZodType): z.ZodType => (def(x).type === 'optional' ? unwrap(def(x).innerType!) : x);
const fieldOf = (k: SetKind, f: string) => unwrap((SHAPES[k] as Record<string, z.ZodType>)[f]);
const metaOf = (x: z.ZodType | undefined) => (x?.meta() ?? {}) as { title?: string; description?: string; hint?: string };
// 名前と説明は、任意の包みに付けたものを先に、中身に付けたものを後に見る。CLI の文に添えるのは英語の hint（description は日本語の説明で、文書と JSON Schema に使う）
const rawOf = (k: SetKind, f: string) => (SHAPES[k] as Record<string, z.ZodType>)[f];

export const settable = (k: SetKind, f: string) => (SETTABLE[k] as readonly string[]).includes(f);
// カンマ区切りで持つ（並びの）項目
export const isList = (k: SetKind, f: string) => def(fieldOf(k, f)).type === 'array';
export const listFields = (k: SetKind) => SETTABLE[k].filter((f) => isList(k, f));

// CLI の文字の値を、ファイルに書く値にする。数の項目（sp・hours）は数に、鍵と値の項目（budget）は「鍵:数」のカンマ区切りから組む。
// 読めない値はそのまま返し、fieldError に知らせてもらう
export type FieldValue = string | string[] | number | Record<string, number> | undefined;
export function fieldValue(k: SetKind, f: string, value: string | string[] | undefined): FieldValue {
  if (value === undefined || value === '' || Array.isArray(value)) return value;
  const t = def(fieldOf(k, f)).type;
  if ((t === 'number' || t === 'union') && /^\d+(\.\d+)?$/.test(value.trim())) return Number(value.trim());
  if (t === 'record') {
    const pairs = value.split(',').map((x) => x.trim()).filter(Boolean).map((x) => /^([^:\s]+)\s*:\s*(\d+(?:\.\d+)?)$/.exec(x));
    return pairs.every(Boolean) ? Object.fromEntries(pairs.map((m) => [m![1], Number(m![2])])) : value;
  }
  return value;
}

// 値がファイルの定義に合うか。合わなければ、直し方の分かる文を返す。空の値（外す）は確かめない
export function fieldError(k: SetKind, f: string, value: FieldValue): string | undefined {
  if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) return undefined;
  const s = fieldOf(k, f);
  if (s.safeParse(value).success) return undefined;
  const one = def(s).type === 'array' ? def(s).element! : s;
  const d = def(one);
  if (d.type === 'enum') return `${f} must be one of: ${Object.keys(d.entries!).join(', ')}`;
  const hint = metaOf(rawOf(k, f)).hint ?? metaOf(one).hint;
  const shown = Array.isArray(value) ? value.join(',') : typeof value === 'object' ? Object.entries(value).map(([a, b]) => `${a}:${b}`).join(',') : String(value);
  return `${f} has a wrong value: ${shown}${hint ? ` (${hint})` : ''}`;
}

// ヘルプに出す項目の一覧。決まった値のある項目は値を、名前の分かりにくい項目は英語の hint を添える
export function fieldHelp(k: SetKind): string {
  return SETTABLE[k].map((f) => {
    const s = fieldOf(k, f);
    const d = def(s);
    if (d.type === 'enum') return `${f} (${Object.keys(d.entries!).join('|')})`;
    const t = metaOf(rawOf(k, f)).hint;
    return t ? `${f} (${t})` : f;
  }).join(', ');
}
