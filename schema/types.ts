// データの型。データフォルダから組み立てる地図（MapData）と、画面に渡すデータ（Payload）。

import type { z } from 'zod';
import type * as S from './model';
import type { Flows } from './flow';
import type { Lang } from './i18n';

export interface Photo {
  t: string; // 一覧に出す縮小画像
  f: string; // 大きく見るときの画像
}

// ---- 地図（schema/model.ts から作る。形を変えるときは schema/model.ts を直す） ----

export type Slide = z.infer<typeof S.Slide>;
export type Session = z.infer<typeof S.Session> & { photos?: Photo[] };
export type Origin = z.infer<typeof S.Origin>;
export type ActionKind = z.infer<typeof S.ActionKind>; // 調べる・試す・変える（踏み込みの浅い順）
export type LinkKind = z.infer<typeof S.LinkKind>;
export type Author = z.infer<typeof S.Author>;
export type Context = z.infer<typeof S.Context>;
export type Area = z.infer<typeof S.Area>;
export type Milestone = z.infer<typeof S.Milestone>;
export type Goal = z.infer<typeof S.Goal>;
export type GoalLink = z.infer<typeof S.GoalLink>;
export type Problem = z.infer<typeof S.Problem>;
export type Approach = z.infer<typeof S.Approach>;
export type ApproachLink = z.infer<typeof S.ApproachLink>;
export type ProblemLink = z.infer<typeof S.ProblemLink>;
export type Source = z.infer<typeof S.Source>;
export type Insight = z.infer<typeof S.Insight>;
export type InsightLink = z.infer<typeof S.InsightLink>;
export type Action = z.infer<typeof S.Action>;
export type VocabEntry = z.infer<typeof S.VocabEntry>;
export type Vocab = z.infer<typeof S.Vocab>;
export type ActionLink = z.infer<typeof S.ActionLink>;
export type SourceLink = z.infer<typeof S.SourceLink>;
export type MapData = Omit<z.infer<typeof S.MapData>, 'sessions'> & {
  sessions: Session[];
  flow?: Flows; // マップの図の座標。ビルドのときに足す
};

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

// 画面の入口と名前（ADR-0031）。ホームの中身と、ライブラリと地図の名前
export interface Front {
  home: 'cover' | 'summary'; // ホームの中身。インプットから始めるエクスポート（start: sources）はまとまりの表紙、ほかは 4 つの場面の要約
  library: string; // ライブラリの名前。範囲を 1 つのまとまりに絞ったエクスポートはその名前、絞らないものは「ライブラリ」（画面の言葉で）
  map: string; // 地図の名前。<context> の課題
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
  lang: Lang; // 画面の言葉（ADR-0028）。エクスポートの lang、なければ chiken.yaml の lang
  front: Front;
  edit?: EditInfo;
  collections: CollectionInfo[];
  title: string;
  map: MapData;
}
