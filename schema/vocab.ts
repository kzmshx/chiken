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

export const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
