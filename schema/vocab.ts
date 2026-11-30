// 決まった値の一覧（ADR-0005）。データの定義（schema/model.ts）と画面（src/model/source.ts）が同じものを使う。
// ここは zod を読まない（画面の bundle に zod を入れないため）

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

// 受け取り方: 自分がどう受け取ったか。エクスポートの firsthand で、skimmed（資料や要約だけ）を外せる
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

// 本文の見出しの既定（ADR-0013）。chiken.yaml の sections で、項目ごとに見出しの言葉を変えられる
export const SECTIONS = {
  now: '今の状態', concern: '気にしていること', own: '自分の見立て', why: 'なぜ課題と見たか',
  check: '確かめること', done: '終わりの条件', reason: '効きそうな理由', steps: '手順',
} as const;
export type SectionKey = keyof typeof SECTIONS;

export const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
