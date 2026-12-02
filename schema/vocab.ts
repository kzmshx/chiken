// 決まった値の一覧と表示名（ADR-0005）。データの定義（schema/model.ts）、CLI・書き出し（node/）、画面（src/）が同じものを使う。
// 表示名は、画面とレポートとどのエクスポートでも同じ語にする（ADR-0011）。
// ここは zod を読まない（画面の bundle に zod を入れないため）

import type { VocabEntry, Vocab } from './types';

// 媒体: インプット 1 本がどういうものか
export const MEDIUM = {
  talk: '登壇',
  article: '記事',
  video: '動画',
  podcast: 'ポッドキャスト',
  book: '本',
  paper: '論文',
  doc: '組織の文書',
  note: 'メモ',
  interview: 'インタビュー',
  meeting: '会議',
} as const;

// 受け取り方: 自分がどう受け取ったか。skimmed（資料や要約だけ）でなければ直接受け取ったもの（firsthand）。エクスポートの firsthand で、skimmed を外せる
export const TAKEN = {
  live: 'その場で聴いた',
  watched: '録画を観た',
  read: '全文を読んだ',
  skimmed: '資料や要約だけ',
} as const;

// まとまり: インプットをまとめるフォルダ（_index.md の kind）
export const COLLECTION = {
  event: 'イベント',
  series: '連載',
  book: '本',
} as const;

// メモ（note）の種別
export const NOTE_TYPE = {
  research: '調べたこと',
  plan: '構想のメモ',
  record: '記録',
} as const;

// 値の一覧に付けられるアイコン（Lucide の名前）。chiken.yaml の vocab の icon はここから選ぶ。
// 画面の bundle を軽く保つため、すべてのアイコンではなく、この一覧だけを入れる
export const ICONS = [
  'presentation', 'file-text', 'video', 'podcast', 'book', 'graduation-cap', 'files', 'notebook-pen', 'messages-square', 'users',
  'mic', 'monitor-play', 'newspaper', 'scroll-text', 'calendar', 'library', 'layers', 'wrench', 'flask-conical', 'lightbulb',
  'globe', 'mail', 'image', 'code', 'circle-help',
] as const;
export type Icon = (typeof ICONS)[number];
// 核の値のアイコン。vocab にない値（その他）は circle-help
export const MEDIUM_ICON: Record<keyof typeof MEDIUM, Icon> = {
  talk: 'presentation', article: 'file-text', video: 'video', podcast: 'podcast', book: 'book', paper: 'graduation-cap',
  doc: 'files', note: 'notebook-pen', interview: 'messages-square', meeting: 'users',
};
export const COLLECTION_ICON: Record<keyof typeof COLLECTION, Icon> = { event: 'calendar', series: 'layers', book: 'library' };
export const OTHER_ICON: Icon = 'circle-help';

// 状態（ADR-0015）。アクションは書かなければ候補、課題は書かなければ向き合っている
export const ACTION_STATUS = { idea: '候補', doing: '進行中', done: '済み', dropped: 'やめた' } as const;
export const PROBLEM_STATUS = { open: '向き合っている', resolved: '片付いた', parked: '寝かせている' } as const;
// 済み・やめたアクションと、片付いた課題は薄く出す（ADR-0015）
export const closed = (status: string) => status === 'done' || status === 'dropped' || status === 'resolved';

// 出どころと書き手
export const ORIGIN = { self: '自分が感じている', ai: 'AI の提案' } as const;
export const AUTHOR = { self: '自分', external: '登壇・資料・記事', ai: 'AI の提案' } as const;
export const INSIGHT_KIND = { fact: '事実', impression: '所感' } as const;
// アクションの種類。踏み込みの浅い順。調べる（判断の材料を作る）→ 試す（1 か所で小さく動かす）→ 変える（チームや本番の仕組みを変える）
export const ACTION_KIND = { study: '調べる', try: '試す', change: '変える' } as const;
// つながりの種類
export const LINK_KIND = { pre: '前提になる', ease: '進めると楽になる', same: '似た構造' } as const;
export const ACTION_LINK_KIND = { pre: '前に要る', alt: 'どちらか' } as const;
export const SOURCE_LINK_KIND = { refer: '参照している', same: '同じ話題' } as const;

// イベントの種別（_index.md の type）。ここにない値はそのまま出す
export const EVENT_TYPE: Record<string, string> = { conference: 'カンファレンス', meetup: 'ミートアップ', study: '勉強会', webinar: 'ウェビナー' };
// 自分で聴いた・観た・読んだか（受け取り方が skimmed でない）。エクスポートの firsthand で使う
export const firsthand = (t?: string) => t !== 'skimmed';
// 値の一覧から引く。一覧にない値は捨てず、その値のまま汎用のアイコンで出す（点検で知らせる）
export const entryOf = (list: VocabEntry[], id?: string): VocabEntry => list.find((e) => e.id === id) ?? { id: id ?? '', label: id || 'その他', icon: OTHER_ICON };
// まとまりの見出しに出す名前。イベントは種別、ほかはまとまりの種類の表示名
export const collectionLabel = (v: Vocab, kind: string, type?: string) => (type && EVENT_TYPE[type]) || entryOf(v.collection, kind).label;

// 本文の見出しの既定（ADR-0013）。chiken.yaml の sections で、種類と項目ごとに見出しの言葉を変えられる（形式 3 から種類ごとに分ける。ADR-0027）
export const SECTIONS = {
  problem: { now: '今の状態', concern: '気にしていること', own: '自分の見立て', why: 'なぜ課題と見たか' },
  action: { verify: '確かめること', until: '終わりの条件', why: '効きそうな理由', steps: '手順' },
} as const;
export type Headings = { [K in keyof typeof SECTIONS]: Record<keyof (typeof SECTIONS)[K], string> };

export const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
