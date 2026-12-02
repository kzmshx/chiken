// データフォルダから画面に渡すデータ（Payload）を組み立てる。エクスポート（build.ts）と編集モード（node/serve.ts）が使う。
// 地図を絞り（scope.ts）、写真（photos.ts）を割り当て、図の座標（flow.ts）を決める。

import type { MapData, Payload } from '../../schema/types';
import { collectionLabel } from '../../schema/vocab';
import type { ExportConf, Root } from '../root/read';
import { flowLayouts } from './flow';
import { narrow, toSummary } from './scope';
import type { Photo } from './photos';

// 1 つのエクスポートの Payload。photoUrl は写真のファイルの絶対パスを、画面から読む URL に直す
export async function makePayload(v: Root, e: ExportConf, photoOf: Map<string, Photo[]>, photoUrl: (abs: string) => string, log: (s: string) => void = console.log): Promise<{ payload: Payload; map: MapData; used: Set<string> }> {
  // ない規則を指すエクスポートは、点検がエラーにし、書き出しはそこで止まる
  const rules = e.rules ? v.config.rules?.[e.rules] : undefined;
  const m: MapData = narrow(v, e, rules, log);
  const photosUsed = new Set<string>();
  m.sessions = m.sessions.map((s) => {
    const ph = photoOf.get(s.id) ?? [];
    for (const p of ph) { photosUsed.add(p.t); photosUsed.add(p.f); }
    return { ...s, photos: ph.map((p) => ({ t: photoUrl(p.t), f: photoUrl(p.f) })) };
  });
  m.flow = await flowLayouts(m); // エクスポートごとに課題とアクションが違うので、絞ったあとのデータで座標を決める
  // 範囲に入るまとまり。インプットが 1 つも残らないまとまりは出さない
  const used = new Set(m.insightSources.map((s) => s.collection).filter(Boolean));
  const collections = v.collections.filter((b) => (!e.sources || e.sources.includes(b.id)) && used.has(b.id)).map((b) => ({
    id: b.id, name: b.name, kind: b.kind, type: b.type, dates: b.dates, kindLabel: collectionLabel(m.vocab, b.kind, b.type),
    summary: toSummary(b.summary, rules),
  }));
  // 課題の側の名前。エクスポートに入る領域が 1 つのコンテキストだけに属するなら、そのコンテキストの名前を付ける
  const ctxIds = [...new Set(m.problemAreas.map((a) => a.context).filter(Boolean))];
  const ctx = ctxIds.length === 1 && m.problemAreas.every((a) => a.context === ctxIds[0]) ? m.contexts.find((c) => c.id === ctxIds[0]) : undefined;
  const payload: Payload = {
    title: e.title,
    map: m,
    collections,
    sides: {
      start: e.start ?? (e.sources?.length ? 'sources' : 'problems'),
      sources: e.sources?.length === 1 && collections.length === 1 ? collections[0].name : 'ライブラリ',
      problems: ctx ? `${ctx.name} の課題` : '課題',
      context: ctx?.name,
    },
  };
  return { payload, map: m, used: photosUsed };
}
