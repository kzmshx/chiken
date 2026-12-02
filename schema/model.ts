// ドメインモデル（ADR-0014）。データフォルダから組み立てる地図（MapData）の形を zod で書く。
// ここから、点検（node/root/check.ts）の値と形の検査、TypeScript の型（schema/types.ts）、JSON Schema、
// ドメインモデルの図と用語の表（tools/diagram.ts → docs/domain-model.md）を作る。
// meta の title は図と表に出す日本語の名前、description は説明、ref はその項目が指すもの。
// hint は CLI と点検の誤りの文に添える英語の形の説明（形の決まった値に付ける）

import { z } from 'zod';
import { ACTION_KIND, ACTION_LINK_KIND, ACTION_STATUS, AUTHOR, COLLECTION, GOAL_KIND, GOAL_STATUS, ICONS, INSIGHT_KIND, INSIGHT_TO, LINK_KIND, MEDIUM, NOTE_TYPE, ORIGIN, SOURCE_ROLE, PROBLEM_STATUS, SOURCE_LINK_KIND, TAKEN } from './vocab';
import { LANGS } from './i18n';
import { ja } from './i18n/ja';

// 説明（description）は日本語の文書と JSON Schema に出すので、表示名は日本語のカタログから引く
const described = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${v}（${k}）`).join('・');

// ---- ID と値 ----
export const ContextId = z.string().regex(/^[a-z][a-z0-9]*$/).meta({ description: '英小文字で始まる英小文字と数字', hint: 'a lowercase letter, then lowercase letters and digits' });
export const AreaId = z.string().regex(/^[a-z]+$/).meta({ description: '英小文字だけ', hint: 'lowercase letters only' });
export const ProblemId = z.string().regex(/^P[0-9]{2,}$/).meta({ description: 'P と 2 桁以上の数', hint: 'P and 2 or more digits, e.g. P03' });
export const ActionId = z.string().regex(/^A[0-9]{3,}$/).meta({ description: 'A と 3 桁以上の数', hint: 'A and 3 or more digits, e.g. A012' });
export const GoalId = z.string().regex(/^G[0-9]{2,}$/).meta({ description: 'G と 2 桁以上の数', hint: 'G and 2 or more digits, e.g. G01' });
// アクションの A と 3 桁の数とは、形で分かれる
export const ApproachId = z.string().regex(/^AP[0-9]{2,}$/).meta({ description: 'AP と 2 桁以上の数', hint: 'AP and 2 or more digits, e.g. AP01' });
// マイルストーン（四半期など）の ID。chiken.yaml の milestones に並べる
export const MilestoneId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/).meta({ description: '英数字とハイフン（2027Q1 など）', hint: 'letters, digits and hyphens, e.g. 2027Q1' });
// セッションの ID はインプットの ID と同じ（まとまり/短い名前）
export const SessionId = z.string().regex(/^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/).meta({ hint: '<collection>/<short name> in lowercase letters, digits and hyphens' });
export const SourceId = z.string();
export const InsightId = z.string();
// グループ: 課題・アクション・インプット・知見に付ける自由な名前。エクスポートで含めるグループと外すグループを指定して絞る（ADR-0011）
export const Group = z.string().regex(/^[a-z0-9][a-z0-9-]*$/).meta({ description: '英小文字・数字・ハイフン', hint: 'lowercase letters, digits and hyphens' });
const groups = z.array(Group).optional().meta({ title: 'グループ' });

// 出どころ: 自分が感じたもの（self）か、AI の提案（ai）か
export const Origin = z.enum(ORIGIN).meta({ description: '自分（self）か AI の提案（ai）か' });
export const LinkKind = z.enum(LINK_KIND).meta({ description: '前提になる（pre）・進めると楽になる（ease）・似た構造（same）' });
export const ActionKind = z.enum(ACTION_KIND).meta({ description: '踏み込みの深さ: 調べる（study、判断の材料を作る）・試す（try、1 か所で小さく動かす）・変える（change、チームや本番の仕組みを変える）' });
export const Author = z.enum(AUTHOR).meta({ description: '自分（self）・外部の登壇者や資料や記事（external）・AI の提案（ai）' });
export const InsightKind = z.enum(INSIGHT_KIND).meta({ description: '事実（fact）か所感（impression）か' });
export const InsightTo = z.enum(INSIGHT_TO).meta({ description: 'Goal・課題（Problem）・アプローチ（Approach）・アクション（Action）' });
export const SourceLinkKind = z.enum(SOURCE_LINK_KIND).meta({ description: '参照している（refer、向きがある）・同じ話題（same、向きを持たない）' });
export const ActionLinkKind = z.enum(ACTION_LINK_KIND).meta({ description: '前に要る（pre）・どちらか（alt）。alt は向きを持たない' });
// 媒体とまとまりの種類は、核の値（chiken が持つ）に、chiken.yaml の vocab で値を足せる（ADR-0016）
export const ActionStatus = z.enum(ACTION_STATUS).meta({ description: described(ja.actionStatus) });
export const ProblemStatus = z.enum(PROBLEM_STATUS).meta({ description: described(ja.problemStatus) });
export const GoalStatus = z.enum(GOAL_STATUS).meta({ description: described(ja.goalStatus) });
export const GoalKind = z.enum(GOAL_KIND).meta({ description: '改善（improve、今との差を埋める）か維持（keep、今のよい状態を保つ）か' });
// 見積もり（ADR-0029）。1 SP は約 4 時間、2 SP は約 8 時間、3 SP は約 16 時間
export const Sp = z.union([z.literal(1), z.literal(2), z.literal(3)]).meta({ description: '1・2・3（約 4・8・16 時間）', hint: '1, 2 or 3 (about 4, 8 or 16 hours)' });
export const Hours = z.number().min(0).meta({ description: '0 以上の数', hint: 'a number of hours, 0 or more' });
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((x) => !Number.isNaN(Date.parse(x))).meta({ hint: 'YYYY-MM-DD' });
export const CoreMedium = z.enum(MEDIUM).meta({ description: described(ja.medium) });
export const Medium = z.string().regex(/^[a-z][a-z0-9-]*$/).meta({ description: `核の媒体（${Object.entries(ja.medium).map(([k, v]) => `${v} ${k}`).join('・')}）か、chiken.yaml の vocab で足した値`, hint: 'lowercase letters, digits and hyphens: a core medium or one added in vocab.medium of chiken.yaml' });
export const Taken = z.enum(TAKEN).meta({ description: described(ja.taken) });
export const NoteType = z.enum(NOTE_TYPE).meta({ description: described(ja.noteType) });
export const SourceRole = z.enum(SOURCE_ROLE).meta({ description: described(ja.sourceRole) });
export const CoreCollectionKind = z.enum(COLLECTION).meta({ description: described(ja.collection) });
export const CollectionKind = z.string().regex(/^[a-z][a-z0-9-]*$/).meta({ description: `核のまとまりの種類（${Object.entries(ja.collection).map(([k, v]) => `${v} ${k}`).join('・')}）か、chiken.yaml の vocab で足した値`, hint: 'lowercase letters, digits and hyphens: a core collection kind or one added in vocab.collection of chiken.yaml' });
// 言葉（ADR-0028）。データフォルダを書く言葉と、画面とレポートの言葉
export const Lang = z.enum(LANGS).meta({ description: '日本語（ja）か英語（en）か' });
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

export const Area = z.object({
  id: AreaId,
  name: z.string().meta({ title: '名前' }),
  sum: z.string().meta({ title: '説明' }),
  context: ContextId.optional().meta({ title: 'コンテキスト', ref: 'Context' }),
}).meta({ title: '領域', description: '課題の分類。アーキテクチャと API、データベースなど' });

export const Milestone = z.object({
  id: MilestoneId,
  start: Day.meta({ title: '始まり' }),
  end: Day.meta({ title: '終わり' }),
  capacity: z.number().min(0).optional().meta({ title: '上限', description: 'その期間に使えるポイント（SP）の上限。Goal の工数の割り当ては、ここから引く', hint: 'a number of SP, 0 or more' }),
}).meta({ title: 'マイルストーン', description: 'アクションが入る期間（四半期など）。chiken.yaml の milestones に並べる' });

export const Goal = z.object({
  id: GoalId,
  kind: GoalKind.meta({ title: '種類' }),
  origin: Origin.meta({ title: '出どころ' }),
  status: GoalStatus.meta({ title: '状態', description: '書かなければ候補（idea）' }),
  name: z.string().meta({ title: '名前' }),
  state: z.string().optional().meta({ title: '目指す姿' }),
  unknown: z.string().optional().meta({ title: 'まだ分からないこと' }),
  budget: z.record(MilestoneId, z.number().min(0)).optional().meta({ title: '工数', description: 'マイルストーンごとに、この Goal へ振るつもりの SP（計画）。マイルストーンの上限から引く。達するのに要る量の見積もりではなく、書かなければ割り当てない', ref: 'Milestone' }),
  groups,
}).meta({ title: 'Goal', description: '着手を決めるときに、いくつかの課題を束ねて置く次の姿。究極の理想ではない（ADR-0029）' });

export const Problem = z.object({
  id: ProblemId,
  area: AreaId.meta({ title: '領域', ref: 'Area' }),
  origin: Origin.meta({ title: '出どころ' }),
  status: ProblemStatus.meta({ title: '状態', description: '書かなければ向き合っている（open）' }),
  name: z.string().meta({ title: '名前' }),
  now: z.array(z.string()).min(1).meta({ title: '今の状態' }),
  concern: z.array(z.string()).optional().meta({ title: '気にしていること' }),
  own: z.array(z.string()).optional().meta({ title: '自分の見立て' }),
  why: z.string().optional().meta({ title: '課題と見た理由' }),
  found: SourceId.optional().meta({ title: '気づいたインプット', ref: 'Source' }),
  groups,
}).meta({ title: '課題', description: 'コンテキストの中で、自分が感じるもの、または AI が提案するもの' });

export const ProblemLink = z.object({
  up: ProblemId.meta({ title: '前にある課題', ref: 'Problem' }),
  down: ProblemId.meta({ title: '後にある課題', ref: 'Problem' }),
  kind: LinkKind.meta({ title: '種類' }),
  reason: z.string().meta({ title: '理由' }),
}).meta({ title: '課題のつながり', description: '課題どうしの前後の関係。AI が推論したつながりも、採ったものとして扱う' });

export const GoalLink = z.object({
  goal: GoalId.meta({ title: 'Goal', ref: 'Goal' }),
  problem: ProblemId.meta({ title: '課題', ref: 'Problem' }),
  reason: z.string().meta({ title: '理由', description: 'なぜその課題がこの Goal の障壁なのか' }),
  main: z.boolean().meta({ title: '主か', description: '課題の goals の最初が主の Goal。ほかは「あわせて」' }),
}).meta({ title: 'Goal のつながり', description: '課題を Goal に束ねる。課題の側の goals に理由つきで書く' });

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
  firsthand: z.boolean().meta({ title: '直接受け取ったか', description: '受け取り方が資料や要約だけ（skimmed）でないか' }),
  sum: z.string().optional().meta({ title: '概要' }),
  take: z.string().optional().meta({ title: '持ち帰ったこと' }),
  points: z.array(z.string()).optional().meta({ title: '資料の要点' }),
  slides: z.array(Slide).optional().meta({ title: '資料' }),
}).meta({ title: 'セッション', description: 'イベントのまとまりの中で、時刻のある日時を持つインプット（メモを除く。聴いていないものも含む）' });

export const Source = z.object({
  id: SourceId,
  session: SessionId.optional().meta({ title: 'セッション', ref: 'Session' }),
  label: z.string().meta({ title: '名前' }),
  title: z.string().optional().meta({ title: '題' }),
  collection: z.string().optional().meta({ title: 'まとまり' }),
  medium: Medium.optional().meta({ title: '媒体' }),
  taken: Taken.optional().meta({ title: '受け取り方' }),
  noteType: NoteType.optional().meta({ title: 'メモの種別' }),
  role: SourceRole.optional().meta({ title: '役割', description: '構想（組織の方針など、課題と Goal を選ぶ拠り所）なら strategy。その知見が課題に結ばれていると、課題の「構想への効き」に数える（ADR-0035）' }),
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
  source: SourceId.meta({ title: 'インプット', ref: 'Source' }),
  text: z.string().meta({ title: '本文' }),
  who: z.string().optional().meta({ title: '話し手' }),
  kind: InsightKind.meta({ title: '種類' }),
  author: Author.meta({ title: '書き手' }),
  verify: z.string().optional().meta({ title: '確かめられること' }),
  scope: z.string().optional().meta({ title: '前提', description: 'その知見が成り立った状況（規模、組織の形、使っていたもの）。根拠として読む人が、自分にも当てはまるかを確かめる' }),
  cite: z.string().optional().meta({ title: '位置', description: 'インプットの中の位置（スライドの番号、動画の時刻、記事の節）。原文とずれていないかを確かめる' }),
  groups,
}).meta({ title: '知見', description: 'インプットから受け取ったもの。事実・事例・数字（fact）と、自分の受け止め（impression、所感）がある' });

export const Approach = z.object({
  id: ApproachId,
  origin: Origin.meta({ title: '出どころ' }),
  name: z.string().meta({ title: '名前' }),
  why: z.string().optional().meta({ title: '効きそうな理由' }),
  problem: ProblemId.meta({ title: '主な課題', ref: 'Problem' }),
  also: z.array(ProblemId).optional().meta({ title: 'あわせて進む課題', ref: 'Problem' }),
  groups,
}).meta({ title: 'アプローチ', description: '課題を前に進めるはずのやり方。仮説として持ち、下のアクションの結果で確かめる。2 つ以上のアクションが同じ仮説を共有するときに置く。状態と SP は下のアクションから決める（ADR-0029）' });

export const ApproachLink = z.object({
  from: ApproachId.meta({ title: '前のアプローチ', ref: 'Approach' }),
  to: ApproachId.meta({ title: '後のアプローチ', ref: 'Approach' }),
  kind: ActionLinkKind.meta({ title: '種類' }),
  reason: z.string().meta({ title: '理由' }),
}).meta({ title: 'アプローチのつながり', description: 'アクションのつながりと同じ形。やり方の分岐は「どちらか」（alt）で表す' });

export const Action = z.object({
  id: ActionId,
  kind: ActionKind.meta({ title: '種類' }),
  origin: Origin.meta({ title: '出どころ' }),
  status: ActionStatus.meta({ title: '状態', description: '書かなければ候補（idea）' }),
  name: z.string().meta({ title: '名前' }),
  why: z.string().optional().meta({ title: '効きそうな理由' }),
  problem: ProblemId.optional().meta({ title: '主な課題', description: '主の親。課題・アプローチ・Goal（維持のものだけ）のどれか 1 つ', ref: 'Problem' }),
  approach: ApproachId.optional().meta({ title: 'アプローチ', description: '主の親', ref: 'Approach' }),
  goal: GoalId.optional().meta({ title: 'Goal', description: '主の親。維持の Goal だけ', ref: 'Goal' }),
  also: z.array(ProblemId).optional().meta({ title: 'あわせて進む課題', ref: 'Problem' }),
  sp: Sp.optional().meta({ title: '見積もり（SP）' }),
  hours: Hours.optional().meta({ title: '使った時間' }),
  milestone: MilestoneId.optional().meta({ title: 'マイルストーン', ref: 'Milestone' }),
  verify: z.string().optional().meta({ title: '確かめること' }),
  until: z.string().optional().meta({ title: '終わりの条件' }),
  groups,
  doc: z.string().optional().meta({ title: '詳細' }),
}).meta({ title: 'アクション', description: '着手可能な単位（PBI）。課題に対して次にやること。調べる・試す・変える' });

export const InsightLink = z.object({
  insight: InsightId.meta({ title: '知見', ref: 'Insight' }),
  to: z.string().meta({ title: '行き先', description: 'Goal・課題・アプローチ・アクションの ID' }),
  toEntity: InsightTo.meta({ title: '行き先のモデル', description: '読み込むときに、行き先の ID がどのモデルのものかで決める。画面とレポートは ID の形から読まず、これを読む' }),
  reason: z.string().optional().meta({ title: '理由', description: 'なぜこの知見が行き先を支えるのか' }),
  by: z.literal('ai').optional().meta({ title: '理由の書き手', description: 'AI が書いた理由なら ai。本人が書き換えると外れる（ADR-0038）' }),
}).meta({ title: '知見のつながり', description: '知見が Goal・課題・アプローチ・アクションを支える。意味は行き先のモデルで決まる（Goal: 目指す理由、課題: 手がかり、アプローチ: 効きそうな理由の根拠、アクション: 根拠）。インプットのノートの知見の to に書く（ADR-0034）' });

export const ActionLink = z.object({
  from: ActionId.meta({ title: '前のアクション', ref: 'Action' }),
  to: ActionId.meta({ title: '後のアクション', ref: 'Action' }),
  kind: ActionLinkKind.meta({ title: '種類' }),
  reason: z.string().meta({ title: '理由' }),
}).meta({ title: 'アクションのつながり', description: 'やることの段取り。課題のつながりとは独立に持つ' });

export const SourceLink = z.object({
  from: SourceId.meta({ title: '参照している側', ref: 'Source' }),
  to: SourceId.meta({ title: '参照されている側', ref: 'Source' }),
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

// どこから手を付けるかの AI の見立て（priority.md）。前後のつながりから読めることは画面がデータから出すので、ここには前後で表せないこと（緊急度など）を書く（ADR-0035）
export const PriorityNote = z.object({
  text: z.array(z.string()),
});

export const MapData = z.object({
  title: z.string(),
  lead: z.string(),
  priorityNote: PriorityNote.optional().meta({ description: 'どこから手を付けるか（AI の提案）' }),
  contexts: z.array(Context),
  areas: z.array(Area),
  milestones: z.array(Milestone),
  goals: z.array(Goal),
  goalLinks: z.array(GoalLink),
  problems: z.array(Problem),
  problemLinks: z.array(ProblemLink),
  approaches: z.array(Approach),
  approachLinks: z.array(ApproachLink),
  sessions: z.array(Session),
  sources: z.array(Source),
  insights: z.array(Insight),
  insightLinks: z.array(InsightLink),
  actions: z.array(Action),
  actionLinks: z.array(ActionLink),
  sourceLinks: z.array(SourceLink),
  vocab: Vocab,
}).meta({ title: '地図', description: 'すべてをまとめる' });

// 図と表に出すもの（この順に並べる）
export const ENTITIES = { Context, Area, Milestone, Goal, GoalLink, Problem, ProblemLink, Approach, ApproachLink, Session, Slide, Source, Insight, InsightLink, Action, ActionLink, SourceLink, VocabEntry } as const;
