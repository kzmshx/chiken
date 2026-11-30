// インプットの語彙（ADR-0005・ADR-0016）。インプットは媒体・まとまり・受け取り方の 3 つの軸で表す。
// 媒体とまとまりの種類は、核の値に chiken.yaml の vocab で値を足せる。画面は地図の vocab（核の値が先、足した値が書いた順）で表示名とアイコンを引く

import { ACTION_STATUS, COLLECTION, MEDIUM, OTHER_ICON, PROBLEM_STATUS, TAKEN, type Icon } from '../../schema/vocab';
export type { Icon };
import type { Vocab, VocabEntry } from '../types';

export { ACTION_STATUS, COLLECTION, MEDIUM, PROBLEM_STATUS, TAKEN };
export type ActionStatus = keyof typeof ACTION_STATUS;
export type ProblemStatus = keyof typeof PROBLEM_STATUS;
// 済み・やめたアクションと、片付いた課題は薄く出す（ADR-0015）
export const closed = (status: string) => status === 'done' || status === 'dropped' || status === 'resolved';
export type Medium = keyof typeof MEDIUM;
export type Taken = keyof typeof TAKEN;
export const firsthand = (t?: string) => t !== 'skimmed';
export type CollectionKind = keyof typeof COLLECTION;

// 値の一覧にない値は捨てず、その値のまま汎用のアイコンで出す（点検で知らせる）
export const OTHER = '_other';
export const entryOf = (list: VocabEntry[], id?: string): VocabEntry => list.find((e) => e.id === id) ?? { id: id ?? '', label: id || 'その他', icon: OTHER_ICON };
export const mediumOf = (v: Vocab, id?: string) => entryOf(v.medium, id ?? 'article');
const isCore = (e: VocabEntry) => e.base === e.id;

// 媒体の絞り込み: 核の値で絞ると、その値を継いだ値も含む。足した値はその値だけ。OTHER は値の一覧にないもの
export function mediumMatch(v: Vocab, id: string | undefined, filter: string): boolean {
  if (!filter) return true;
  const e = v.medium.find((x) => x.id === (id ?? 'article'));
  if (filter === OTHER) return !e;
  const f = v.medium.find((x) => x.id === filter);
  return !!e && (e.id === filter || (!!f && isCore(f) && e.base === filter));
}

// 絞り込みの選択肢。核の値を先に、足した値を vocab の順に並べ、使われていない値は出さない
export function mediumOptions(v: Vocab, used: (string | undefined)[]): [string, string][] {
  const ids = used.map((x) => x ?? 'article');
  const opts: [string, string][] = v.medium.filter((e) => ids.some((id) => mediumMatch(v, id, e.id))).map((e) => [e.id, e.label]);
  if (ids.some((id) => !v.medium.some((e) => e.id === id))) opts.push([OTHER, 'その他']);
  return opts;
}

// 媒体ごとの数。核の値の数は、継いだ値を含めて数える（「登壇 12（ワークショップ 3 を含む）」）
export function mediumCounts(v: Vocab, used: (string | undefined)[]): string[] {
  const ids = used.map((x) => x ?? 'article');
  const out: string[] = [];
  for (const e of v.medium.filter(isCore)) {
    const n = ids.filter((id) => mediumMatch(v, id, e.id)).length;
    if (!n) continue;
    const sub = v.medium.filter((x) => !isCore(x) && x.base === e.id).map((x) => [x.label, ids.filter((id) => id === x.id).length] as const).filter(([, k]) => k > 0);
    out.push(`${e.label} ${n}${sub.length ? `（${sub.map(([l, k]) => `${l} ${k}`).join('・')} を含む）` : ''}`);
  }
  for (const e of v.medium.filter((x) => !isCore(x) && !x.base)) {
    const n = ids.filter((id) => id === e.id).length;
    if (n) out.push(`${e.label} ${n}`);
  }
  const other = ids.filter((id) => !v.medium.some((e) => e.id === id)).length;
  if (other) out.push(`その他 ${other}`);
  return out;
}

// 画面で「まとまり」を中身の名前で呼ぶ。範囲にあるまとまりの種類を、値の一覧の順に「・」でつなぐ（イベントだけなら「イベント」）
export function collectionsWord(kinds: string[], v?: Vocab): string {
  const ks = [...new Set(kinds)];
  const list = v?.collection ?? Object.entries(COLLECTION).map(([id, label]) => ({ id, label }));
  const known = list.filter((e) => ks.includes(e.id)).map((e) => e.label);
  const other = ks.filter((k) => !list.some((e) => e.id === k));
  return [...known, ...other].join('・') || list.map((e) => e.label).join('・');
}

// イベントの種別（_index.md の type）。ここにない値はそのまま出す
export const EVENT_TYPE: Record<string, string> = {
  conference: 'カンファレンス',
  meetup: 'ミートアップ',
  study: '勉強会',
  webinar: 'ウェビナー',
};

// まとまりの見出しに出す名前。イベントは種別、ほかはまとまりの種類の表示名
export const collectionLabel = (v: Vocab, kind: string, type?: string) => (type && EVENT_TYPE[type]) || entryOf(v.collection, kind).label;

// 時系列に使う日（受け取った日、なければインプットの日時）。YYYY-MM-DD
export const dayOf = (s: { at?: string; takenAt?: string }) => (s.takenAt ?? s.at)?.slice(0, 10);
