// ドメインモデル（ADR-0014）。データフォルダから組み立てる地図（MapData）の形を zod で書く。
// ここから、点検（node/root/check.ts）の値と形の検査、TypeScript の型（schema/types.ts）、JSON Schema、
// ドメインモデルの図と用語の表（tools/diagram.ts → docs/domain-model.md）を作る。
// meta の title は図と表に出す日本語の名前、description は説明、ref はその項目が指すもの。
// hint は CLI と点検の誤りの文に添える英語の形の説明（形の決まった値に付ける）

import { z } from 'zod';
import { ACTION_KIND, ACTION_LINK_KIND, ACTION_STATUS, AUTHOR, COLLECTION, ICONS, INSIGHT_KIND, LINK_KIND, MEDIUM, NOTE_TYPE, ORIGIN, PROBLEM_STATUS, SOURCE_LINK_KIND, TAKEN, keys } from './vocab';

// ---- ID と値 ----
export const ContextId = z.string().regex(/^[a-z][a-z0-9]*$/).meta({ description: '英小文字で始まる英小文字と数字', hint: 'a lowercase letter, then lowercase letters and digits' });
export const ProblemAreaId = z.string().regex(/^[a-z]+$/).meta({ description: '英小文字だけ', hint: 'lowercase letters only' });
export const ProblemId = z.string().regex(/^P[0-9]{2,}$/).meta({ description: 'P と 2 桁以上の数', hint: 'P and 2 or more digits, e.g. P03' });
export const ActionId = z.string().regex(/^A[0-9]{3,}$/).meta({ description: 'A と 3 桁以上の数', hint: 'A and 3 or more digits, e.g. A012' });
// セッションの ID はインプットの ID と同じ（まとまり/短い名前）
export const SessionId = z.string().regex(/^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/).meta({ hint: '<collection>/<short name> in lowercase letters, digits and hyphens' });
export const InsightSourceId = z.string();
export const InsightId = z.string();
// グループ: 課題・アクション・インプット・知見に付ける自由な名前。エクスポートで含めるグループと外すグループを指定して絞る（ADR-0011）
export const Group = z.string().regex(/^[a-z0-9][a-z0-9-]*$/).meta({ description: '英小文字・数字・ハイフン', hint: 'lowercase letters, digits and hyphens' });
const groups = z.array(Group).optional().meta({ title: 'グループ' });

// 出どころ: 自分が感じたもの（self）か、AI の提案（ai）か
export const Origin = z.enum(keys(ORIGIN)).meta({ description: '自分（self）か AI の提案（ai）か' });
export const LinkKind = z.enum(keys(LINK_KIND)).meta({ description: '前提になる（pre）・進めると楽になる（ease）・似た構造（same）' });
export const ActionKind = z.enum(keys(ACTION_KIND)).meta({ description: '踏み込みの深さ: 調べる（study、判断の材料を作る）・試す（try、1 か所で小さく動かす）・変える（change、チームや本番の仕組みを変える）' });
export const Author = z.enum(keys(AUTHOR)).meta({ description: '自分（self）・外部の登壇者や資料や記事（external）・AI の提案（ai）' });
export const InsightKind = z.enum(keys(INSIGHT_KIND)).meta({ description: '事実（fact）か所感（impression）か' });
export const SourceLinkKind = z.enum(keys(SOURCE_LINK_KIND)).meta({ description: '参照している（refer、向きがある）・同じ話題（same、向きを持たない）' });
export const ActionLinkKind = z.enum(keys(ACTION_LINK_KIND)).meta({ description: '前に要る（pre）・どちらか（alt）。alt は向きを持たない' });
// 媒体とまとまりの種類は、核の値（chiken が持つ）に、chiken.yaml の vocab で値を足せる（ADR-0016）
export const ActionStatus = z.enum(keys(ACTION_STATUS)).meta({ description: Object.entries(ACTION_STATUS).map(([k, v]) => `${v}（${k}）`).join('・') });
export const ProblemStatus = z.enum(keys(PROBLEM_STATUS)).meta({ description: Object.entries(PROBLEM_STATUS).map(([k, v]) => `${v}（${k}）`).join('・') });
export const CoreMedium = z.enum(keys(MEDIUM)).meta({ description: Object.entries(MEDIUM).map(([k, v]) => `${v}（${k}）`).join('・') });
export const Medium = z.string().regex(/^[a-z][a-z0-9-]*$/).meta({ description: `核の媒体（${Object.entries(MEDIUM).map(([k, v]) => `${v} ${k}`).join('・')}）か、chiken.yaml の vocab で足した値`, hint: 'lowercase letters, digits and hyphens: a core medium or one added in vocab.medium of chiken.yaml' });
export const Taken = z.enum(keys(TAKEN)).meta({ description: Object.entries(TAKEN).map(([k, v]) => `${v}（${k}）`).join('・') });
export const NoteType = z.enum(keys(NOTE_TYPE)).meta({ description: Object.entries(NOTE_TYPE).map(([k, v]) => `${v}（${k}）`).join('・') });
export const CoreCollectionKind = z.enum(keys(COLLECTION)).meta({ description: Object.entries(COLLECTION).map(([k, v]) => `${v}（${k}）`).join('・') });
export const CollectionKind = z.string().regex(/^[a-z][a-z0-9-]*$/).meta({ description: `核のまとまりの種類（${Object.entries(COLLECTION).map(([k, v]) => `${v} ${k}`).join('・')}）か、chiken.yaml の vocab で足した値`, hint: 'lowercase letters, digits and hyphens: a core collection kind or one added in vocab.collection of chiken.yaml' });
export const Icon = z.enum(ICONS).meta({ description: '値の一覧のアイコン（Lucide の名前）' });
// 日時（ADR-0016）。ISO 8601 の日付か、時差つきの日時。時刻が分からなければ日付だけにし、偽の時刻は書かない
export const At = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2}))?$/)
  .refine((x) => !Number.isNaN(Date.parse(x)))
  .meta({ description: 'YYYY-MM-DD か、時差つきの日時 YYYY-MM-DDTHH:MM+09:00', hint: 'YYYY-MM-DD, or a date and time with an offset, YYYY-MM-DDTHH:MM+09:00' });

// ---- もの ----

export const Context = z.object({
  id: ContextId,
  name: z.string().meta({ title: '名前' }),
  sum: z.string().optional().meta({ title: '説明' }),
}).meta({ title: 'コンテキスト', description: '課題が属する組織・プロジェクト（会社、個人の開発など）。1 つのデータフォルダに複数置け、領域はどれかのコンテキストに属する。知見はコンテキストをまたいで使える' });

export const ProblemArea = z.object({
  id: ProblemAreaId,
  name: z.string().meta({ title: '名前' }),
  sum: z.string().meta({ title: '説明' }),
  context: ContextId.optional().meta({ title: 'コンテキスト', ref: 'Context' }),
}).meta({ title: '領域', description: '課題の分類。アーキテクチャと API、データベースなど' });

export const Problem = z.object({
  id: ProblemId,
  area: ProblemAreaId.meta({ title: '領域', ref: 'ProblemArea' }),
  origin: Origin.meta({ title: '出どころ' }),
  status: ProblemStatus.meta({ title: '状態', description: '書かなければ向き合っている（open）' }),
  name: z.string().meta({ title: '名前' }),
  now: z.array(z.string()).min(1).meta({ title: '今の状態' }),
  concern: z.array(z.string()).optional().meta({ title: '気にしていること' }),
  own: z.array(z.string()).optional().meta({ title: '自分の見立て' }),
  why: z.string().optional().meta({ title: '課題と見た理由' }),
  found: InsightSourceId.optional().meta({ title: '気づいたインプット', ref: 'InsightSource' }),
  groups,
}).meta({ title: '課題', description: 'コンテキストの中で、自分が感じるもの、または AI が提案するもの' });

export const ProblemLink = z.object({
  up: ProblemId.meta({ title: '前にある課題', ref: 'Problem' }),
  down: ProblemId.meta({ title: '後にある課題', ref: 'Problem' }),
  kind: LinkKind.meta({ title: '種類' }),
  reason: z.string().meta({ title: '理由' }),
}).meta({ title: '課題のつながり', description: '課題どうしの前後の関係。AI が推論したつながりも、採ったものとして扱う' });

export const Slide = z.object({
  label: z.string().meta({ title: '題' }),
  host: z.string().meta({ title: '置き場所' }),
  url: z.string().meta({ title: 'URL' }),
}).meta({ title: '資料', description: 'セッションの公開された資料（Speaker Deck など）' });

export const Session = z.object({
  id: SessionId,
  at: At.meta({ title: '日時' }),
  day: z.number().int().min(1).meta({ title: '何日目', description: 'まとまりの dates と日時から数える（保存しない）' }),
  time: z.string().regex(/^[0-9]{2}:[0-9]{2}$/).meta({ title: '時刻', description: '日時の時刻（保存しない）', hint: 'HH:MM' }),
  name: z.string().meta({ title: '呼び名' }),
  title: z.string().optional().meta({ title: '題' }),
  who: z.string().optional().meta({ title: '登壇者' }),
  attended: z.boolean().meta({ title: '聴いたか' }),
  sum: z.string().optional().meta({ title: '概要' }),
  take: z.string().optional().meta({ title: '持ち帰ったこと' }),
  notes: z.array(z.string()).optional().meta({ title: '所感' }),
  points: z.array(z.string()).optional().meta({ title: '資料の要点' }),
  slides: z.array(Slide).optional().meta({ title: '資料' }),
}).meta({ title: 'セッション', description: 'イベントのまとまりの中で、時刻のある日時を持つインプット（メモを除く。聴いていないものも含む）' });

export const InsightSource = z.object({
  id: InsightSourceId,
  session: SessionId.optional().meta({ title: 'セッション', ref: 'Session' }),
  label: z.string().meta({ title: '名前' }),
  title: z.string().optional().meta({ title: '題' }),
  collection: z.string().optional().meta({ title: 'まとまり' }),
  medium: Medium.optional().meta({ title: '媒体' }),
  taken: Taken.optional().meta({ title: '受け取り方' }),
  noteType: NoteType.optional().meta({ title: 'メモの種別' }),
  at: At.optional().meta({ title: '日時', description: 'インプットそのものの日時（登壇なら開始、記事なら公開）' }),
  takenAt: At.optional().meta({ title: '受け取った日', description: '書かなければ日時と同じ' }),
  sum: z.string().optional().meta({ title: '概要' }),
  points: z.array(z.string()).optional().meta({ title: '要点' }),
  links: z.array(Slide).optional().meta({ title: 'リンク' }),
  url: z.string().optional().meta({ title: 'URL' }),
  body: z.string().optional().meta({ title: '本文', description: 'ノートの本文の Markdown（題の行と HTML のコメントを除く）' }),
  action: ActionId.optional().meta({ title: '結果を記録したアクション', description: 'メモ（記録）に書く。試した結果の知見を、アクションの結果として出す', ref: 'Action' }),
  groups,
}).meta({ title: 'インプット', description: '知見が書かれている場所' });

export const Insight = z.object({
  id: InsightId,
  source: InsightSourceId.meta({ title: 'インプット', ref: 'InsightSource' }),
  text: z.string().meta({ title: '本文' }),
  who: z.string().optional().meta({ title: '話し手' }),
  kind: InsightKind.meta({ title: '種類' }),
  author: Author.meta({ title: '書き手' }),
  problems: z.array(ProblemId).meta({ title: '手がかりになる課題', ref: 'Problem' }),
  verify: z.string().optional().meta({ title: '確かめられること' }),
  groups,
}).meta({ title: '知見', description: 'インプットから受け取ったもの。事実・事例・数字（fact）と、自分の受け止め（impression、所感）がある' });

export const Action = z.object({
  id: ActionId,
  kind: ActionKind.meta({ title: '種類' }),
  origin: Origin.meta({ title: '出どころ' }),
  status: ActionStatus.meta({ title: '状態', description: '書かなければ候補（idea）' }),
  name: z.string().meta({ title: '名前' }),
  why: z.string().optional().meta({ title: '効きそうな理由' }),
  problem: ProblemId.meta({ title: '主な課題', ref: 'Problem' }),
  also: z.array(ProblemId).optional().meta({ title: 'あわせて進む課題', ref: 'Problem' }),
  basis: z.array(InsightId).optional().meta({ title: '根拠の知見', ref: 'Insight' }),
  check: z.string().optional().meta({ title: '確かめること' }),
  done: z.string().optional().meta({ title: '終わりの条件' }),
  groups,
  doc: z.string().optional().meta({ title: '詳細' }),
}).meta({ title: 'アクション', description: '課題に対して次にやること。調べる・試す・変える' });

export const ActionLink = z.object({
  from: ActionId.meta({ title: '前のアクション', ref: 'Action' }),
  to: ActionId.meta({ title: '後のアクション', ref: 'Action' }),
  kind: ActionLinkKind.meta({ title: '種類' }),
  reason: z.string().meta({ title: '理由' }),
}).meta({ title: 'アクションのつながり', description: 'やることの段取り。課題のつながりとは独立に持つ' });

export const SourceLink = z.object({
  from: InsightSourceId.meta({ title: '参照している側', ref: 'InsightSource' }),
  to: InsightSourceId.meta({ title: '参照されている側', ref: 'InsightSource' }),
  kind: SourceLinkKind.meta({ title: '種類' }),
  reason: z.string().optional().meta({ title: '理由' }),
}).meta({ title: 'インプットのつながり', description: '講演が記事を紹介した、記事が論文を引いている、同じ話題を扱う、など（ADR-0018）。参照している側のノートの refs に書く' });

export const VocabEntry = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/).meta({ title: 'ID', description: 'ノートに書く値。変えない' }),
  label: z.string().meta({ title: '表示名' }),
  icon: Icon.optional().meta({ title: 'アイコン' }),
  base: z.string().optional().meta({ title: '継ぐ核の値', description: '振る舞い（使える項目、セッションになるか、並びの区分）を継ぐ核の値' }),
}).meta({ title: '値', description: '媒体やまとまりの種類の値。核の値と、chiken.yaml の vocab で足した値' });
export const Vocab = z.object({
  medium: z.array(VocabEntry),
  collection: z.array(VocabEntry),
}).meta({ title: '値の一覧', description: '核の値を先に、足した値を書いた順に並べる' });

export const PriorityNote = z.object({
  up: z.array(ProblemId),
  down: z.array(ProblemId),
  text: z.array(z.string()),
});

export const MapData = z.object({
  title: z.string(),
  lead: z.string(),
  priorityNote: PriorityNote.optional().meta({ description: 'どこから手を付けるか（AI の提案）' }),
  contexts: z.array(Context),
  problemAreas: z.array(ProblemArea),
  problems: z.array(Problem),
  problemLinks: z.array(ProblemLink),
  sessions: z.array(Session),
  insightSources: z.array(InsightSource),
  insights: z.array(Insight),
  actions: z.array(Action),
  actionLinks: z.array(ActionLink),
  sourceLinks: z.array(SourceLink),
  vocab: Vocab,
}).meta({ title: '地図', description: 'すべてをまとめる' });

// 図と表に出すもの（この順に並べる）
export const ENTITIES = { Context, ProblemArea, Problem, ProblemLink, Session, Slide, InsightSource, Insight, Action, ActionLink, SourceLink, VocabEntry } as const;
