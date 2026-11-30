import type { Medium, Taken } from './model/source';
// データの型。データフォルダから組み立てる地図（MapData）と、画面に渡すデータ（Payload）。

import type { Flows } from './model/flow';

export type Audience = 'self' | 'org';

export interface Photo {
  t: string; // 一覧に出す縮小画像
  f: string; // 大きく見るときの画像
}

export interface Slide {
  label: string;
  host: string; // 資料を置いているサービスの名前（Speaker Deck など）
  url: string;
}

export interface Session {
  id: string;
  day: number;
  time: string;
  name: string; // 会社名などの短い呼び名
  title?: string; // 正式な題
  who?: string; // 登壇者
  attended: boolean; // 聴いたか、資料だけ読んだか
  sum?: string; // 概要
  take?: string; // 持ち帰ったこと
  notes?: string[]; // 所感を整理したもの
  points?: string[]; // 公開された資料の要点
  slides?: Slide[]; // 公開された資料へのリンク
  photos?: Photo[];
}

// ---- 地図（schema/model.cue と同じ形） ----

export type Origin = 'self' | 'ai';
export type ActionKind = 'study' | 'try' | 'change'; // 調べる・試す・変える（踏み込みの浅い順）
export type LinkKind = 'pre' | 'ease' | 'same';
export type Author = 'self' | 'external' | 'ai';

// コンテキスト: 課題が属する組織・プロジェクト（areas.md の contexts）
export interface Context {
  id: string;
  name: string;
  sum?: string;
}

export interface ProblemArea {
  id: string;
  name: string;
  sum: string;
  context?: string; // 領域が属するコンテキスト（組織・プロジェクト）の ID（areas.md の contexts）
}

export interface Problem {
  id: string;
  area: string;
  origin: Origin;
  name: string;
  now: string[];
  concern?: string[];
  own?: string[];
  why?: string;
  session?: string;
  groups?: string[]; // グループ。エクスポートの include・exclude で絞る（ADR-0011）
}

export interface ProblemLink {
  up: string;
  down: string;
  kind: LinkKind;
  reason: string;
}

export interface InsightSource {
  id: string;
  session?: string; // イベントのセッションなら、そのセッションの ID（インプットの ID と同じ）
  collection?: string; // まとまりの中のインプットなら、そのまとまりの ID
  medium?: Medium; // 媒体（src/model/source.ts）
  noteType?: string; // メモの種別（research・plan・record）
  taken?: Taken; // 受け取り方
  date?: string; // 開かれた日・公開された日
  points?: string[]; // 要点（セッションでないインプット。セッションは Session の points）
  links?: Slide[]; // 資料などのリンク（同上）
  label: string;
  title?: string;
  url?: string;
  groups?: string[]; // グループ。インプットのグループは、その知見にも効く
}

export interface Insight {
  id: string;
  source: string;
  text: string;
  who?: string;
  kind: 'fact' | 'impression';
  author: Author;
  problems: string[];
  verify?: string;
  groups?: string[];
}

export interface Action {
  id: string;
  kind: ActionKind;
  origin: Origin;
  name: string;
  why?: string;
  problem: string;
  also?: string[];
  basis?: string[];
  check?: string;
  done?: string;
  groups?: string[];
  doc?: string; // 詳細のあるアクションのノートの本文
}

export interface ActionLink {
  from: string;
  to: string;
  kind: 'pre' | 'alt';
  reason: string;
}

export interface MapData {
  title: string;
  lead: string;
  priorityNote?: { up: string[]; down: string[]; text: string[] };
  contexts: Context[];
  problemAreas: ProblemArea[];
  problems: Problem[];
  problemLinks: ProblemLink[];
  sessions: Session[];
  insightSources: InsightSource[];
  insights: Insight[];
  actions: Action[];
  actionLinks: ActionLink[];
  flow?: Flows; // マップの図の座標。ビルドのときに足す
}

// ---- まとめ（まとまりごとの、セッションから出た項目） ----

export interface SummaryItem {
  name: string;
  sum: string;
  sessions: string[]; // その項目が出たセッションの id
}

export interface SummaryTheme {
  name: string;
  sum: string;
  items: SummaryItem[];
}

export interface Summary {
  title: string;
  lead: string;
  themes: SummaryTheme[];
}

// 画面の 2 つの側（ADR-0007）。インプットの側（受け取ったインプットと知見）と、課題の側（課題とアクション）
export type Side = 'sources' | 'problems';
export interface Sides {
  start: Side; // どちらの側を先に置いて最初に開くか
  sources: string; // インプットの側の名前。範囲を 1 つのまとまりに絞ったエクスポートはその名前、絞らないものは「ライブラリ」
  problems: string; // 課題の側の名前。<context> の課題
  context?: string; // エクスポートの領域がすべて 1 つのコンテキストに属するとき、その名前（node/export/payload.ts）
}

// 編集モードだけで渡すもの。課題・アクション・インプットの ID → データフォルダからの相対パス
export interface EditInfo {
  files: Record<string, string>;
}

// エクスポートの範囲に入るまとまり（イベント・連載・本）。まとめはまとまりごとに持つ
export interface CollectionInfo {
  id: string;
  name: string;
  kind: string; // まとまりの種類（event・series・book）
  type?: string; // イベントの種別
  dates?: string[]; // 開かれた日
  kindLabel: string;
  summary?: Summary;
}

export interface Payload {
  sides: Sides;
  edit?: EditInfo;
  collections: CollectionInfo[];
  title: string;
  map: MapData;
}
