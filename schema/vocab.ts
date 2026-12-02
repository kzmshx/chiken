// 決まった値の一覧（ADR-0005）。データの定義（schema/model.ts）、CLI・書き出し（node/）、画面（src/）が同じものを使う。
// 表示名は言葉ごとのカタログ（schema/i18n/、ADR-0028）に置き、画面とレポートとどのエクスポートでも同じ語にする（ADR-0011）。
// ここは zod を読まない（画面の bundle に zod を入れないため）

import type { VocabEntry, Vocab } from './types';

// 値の一覧の鍵（ADR-0005）。表示名は言葉ごとのカタログ（schema/i18n/）が持つ
// 媒体: インプット 1 本がどういうものか
export const MEDIUM = ['talk', 'article', 'video', 'podcast', 'book', 'paper', 'doc', 'note', 'interview', 'meeting'] as const;
// 受け取り方: 自分がどう受け取ったか。skimmed（資料や要約だけ）でなければ直接受け取ったもの（firsthand）。エクスポートの firsthand で、skimmed を外せる
export const TAKEN = ['live', 'watched', 'read', 'skimmed'] as const;
// まとまり: インプットをまとめるフォルダ（_index.md の kind）
export const COLLECTION = ['event', 'series', 'book'] as const;
// メモ（note）の種別
export const NOTE_TYPE = ['research', 'plan', 'record'] as const;
export type Medium = (typeof MEDIUM)[number];
export type Taken = (typeof TAKEN)[number];
export type CollectionKind = (typeof COLLECTION)[number];
export type NoteType = (typeof NOTE_TYPE)[number];
// インプットの役割。構想（組織の方針など、課題と Goal を選ぶ拠り所）を、ふつうのインプットと分ける（ADR-0035）
export const SOURCE_ROLE = ['strategy'] as const;
export type SourceRole = (typeof SOURCE_ROLE)[number];

// 値の一覧に付けられるアイコン（Lucide の名前）。chiken.yaml の vocab の icon はここから選ぶ。
// 画面の bundle を軽く保つため、すべてのアイコンではなく、この一覧だけを入れる
export const ICONS = [
  'presentation', 'file-text', 'video', 'podcast', 'book', 'graduation-cap', 'files', 'notebook-pen', 'messages-square', 'users',
  'mic', 'monitor-play', 'newspaper', 'scroll-text', 'calendar', 'library', 'layers', 'wrench', 'flask-conical', 'lightbulb',
  'globe', 'mail', 'image', 'code', 'circle-help',
] as const;
export type Icon = (typeof ICONS)[number];
// 核の値のアイコン。vocab にない値（その他）は circle-help
export const MEDIUM_ICON: Record<Medium, Icon> = {
  talk: 'presentation', article: 'file-text', video: 'video', podcast: 'podcast', book: 'book', paper: 'graduation-cap',
  doc: 'files', note: 'notebook-pen', interview: 'messages-square', meeting: 'users',
};
export const COLLECTION_ICON: Record<CollectionKind, Icon> = { event: 'calendar', series: 'layers', book: 'library' };
export const OTHER_ICON: Icon = 'circle-help';

// 状態（ADR-0015・ADR-0029）。状態を書くのは人が判断するものだけ。アクションと Goal は書かなければ候補（idea）、
// 課題は書かなければ向き合っている（open）。課題感が消えたら解消した（resolved）、課題として追わないと決めたらアーカイブした（archived、ADR-0039）。アプローチは状態を書かず、下のアクションから決める（schema/tree.ts）
export const ACTION_STATUS = ['idea', 'doing', 'done', 'dropped'] as const;
export const GOAL_STATUS = ACTION_STATUS;
export const PROBLEM_STATUS = ['open', 'resolved', 'archived'] as const;
export type ActionStatus = (typeof ACTION_STATUS)[number];
export type GoalStatus = ActionStatus;
export type ProblemStatus = (typeof PROBLEM_STATUS)[number];
// Goal の種類（ADR-0029）。改善（今との差を埋める）か維持（今のよい状態を保つ）か。課題を挟まないアクションは、維持の Goal の直下にだけ置ける
export const GOAL_KIND = ['improve', 'keep'] as const;
export type GoalKind = (typeof GOAL_KIND)[number];
// アクションの大きさ（SP、ADR-0029）。1 SP は約 4 時間、2 SP は約 8 時間、3 SP は約 16 時間。3 SP を超えるものは分ける
export const SP = [1, 2, 3] as const;
export type Sp = (typeof SP)[number];
// 済み・やめたアクションと、閉じた課題（解消した・アーカイブした）は薄く出す（ADR-0015・ADR-0039）
export const closed = (status: string) => status === 'done' || status === 'dropped' || status === 'resolved' || status === 'archived';

// 出どころと書き手
export const ORIGIN = ['self', 'ai'] as const;
export const AUTHOR = ['self', 'external', 'ai'] as const;
export const INSIGHT_KIND = ['fact', 'impression'] as const;
// アクションの種類。踏み込みの浅い順。調べる（判断の材料を作る）→ 試す（1 か所で小さく動かす）→ 変える（チームや本番の仕組みを変える）
export const ACTION_KIND = ['study', 'try', 'change'] as const;
// つながりの種類
export const LINK_KIND = ['pre', 'ease', 'same'] as const;
export const ACTION_LINK_KIND = ['pre', 'alt'] as const;
export const SOURCE_LINK_KIND = ['refer', 'same'] as const;
// 知見のつながりの行き先のモデル（ADR-0034）。つながりの意味は行き先で決まる: Goal は目指す理由、課題は手がかり、アプローチは効きそうな理由の根拠、アクションは根拠
export const INSIGHT_TO = ['Goal', 'Problem', 'Approach', 'Action'] as const;
export type InsightTo = (typeof INSIGHT_TO)[number];

// 場面: 上部のバーで切り替える、画面の一番上の分け方（ADR-0031）。ストーリー（architecture/stories.ts）もこの値で今の画面を指す
export const SCENES = ['home', 'plan', 'now', 'map', 'library'] as const;
export type Scene = (typeof SCENES)[number];
export type Origin = (typeof ORIGIN)[number];
export type Author = (typeof AUTHOR)[number];
export type InsightKind = (typeof INSIGHT_KIND)[number];
export type ActionKind = (typeof ACTION_KIND)[number];
export type LinkKind = (typeof LINK_KIND)[number];
export type ActionLinkKind = (typeof ACTION_LINK_KIND)[number];
export type SourceLinkKind = (typeof SOURCE_LINK_KIND)[number];

// インプットの並びの区分（src/model/map.ts）。イベントのセッションは聴いた・読んだものと資料だけのものに分け、メモは種別、ほかは媒体で分ける（ADR-0005）
export type SourceGroup = 'firsthand' | 'slides' | 'talk' | 'research' | 'plan' | 'record' | 'article' | 'video' | 'podcast' | 'book' | 'paper' | 'doc' | 'interview' | 'meeting' | 'other';

// 自分で聴いた・観た・読んだか（受け取り方が skimmed でない）。エクスポートの firsthand で使う
export const firsthand = (t?: string) => t !== 'skimmed';
// 値の一覧から引く。一覧にない値は捨てず、その値のまま汎用のアイコンで出す（点検で知らせる）。other は値のないときの表示名（カタログの other）
export const entryOf = (list: VocabEntry[], id: string | undefined, other: string): VocabEntry => list.find((e) => e.id === id) ?? { id: id ?? '', label: id || other, icon: OTHER_ICON };
// まとまりの見出しに出す名前。イベントは種別、ほかはまとまりの種類の表示名。表示名はカタログ（eventType・other）から引く
export const collectionLabel = (c: { eventType: Record<string, string>; other: string }, v: Vocab, kind: string, type?: string) => (type && c.eventType[type]) || entryOf(v.collection, kind, c.other).label;

// 本文の見出しの項目（ADR-0013）。見出しの言葉の既定はデータフォルダの lang のカタログ（sections）が持ち、chiken.yaml の sections で、種類と項目ごとに変えられる（ADR-0027）
export const SECTION_KEYS = {
  goal: ['state', 'unknown'],
  problem: ['now', 'concern', 'own', 'why'],
  approach: ['why'],
  action: ['verify', 'until', 'why', 'steps'],
} as const;
export type SectionKey<K extends keyof typeof SECTION_KEYS> = (typeof SECTION_KEYS)[K][number];
export type Headings = { [K in keyof typeof SECTION_KEYS]: Record<SectionKey<K>, string> };
