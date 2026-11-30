// インプットの語彙（ADR-0005）。インプットは媒体・まとまり・受け取り方の 3 つの軸で表す。値は chiken が持ち、データフォルダのノートの frontmatter はこの値を使う。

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
export type Medium = keyof typeof MEDIUM;

// 受け取り方: 自分がどう受け取ったか。エクスポートの firsthand で、skimmed（資料や要約だけ）を外せる
export const TAKEN = {
  live: 'その場で聴いた',
  watched: '録画を観た',
  read: '全文を読んだ',
  skimmed: '資料や要約だけ',
} as const;
export type Taken = keyof typeof TAKEN;
export const firsthand = (t?: string) => t !== 'skimmed';

// まとまり: インプットをまとめるフォルダ（_index.md の kind）
export const COLLECTION = {
  event: 'イベント',
  series: '連載',
  book: '本',
} as const;
export type CollectionKind = keyof typeof COLLECTION;

// イベントの種別（_index.md の type）。ここにない値はそのまま出す
export const EVENT_TYPE: Record<string, string> = {
  conference: 'カンファレンス',
  meetup: 'ミートアップ',
  study: '勉強会',
  webinar: 'ウェビナー',
};

// まとまりの見出しに出す名前。イベントは種別、ほかはまとまりの種類
export const collectionLabel = (kind: string, type?: string) => (type && EVENT_TYPE[type]) || COLLECTION[kind as CollectionKind] || kind;
