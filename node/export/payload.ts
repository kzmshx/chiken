// データフォルダから画面に渡すデータ（Payload）を組み立てる。エクスポート（build.ts）と編集モード（node/serve.ts）が使う。
// エクスポートの範囲で絞り、グループと規則（scope.ts）を当て、写真（photos.ts）を割り当て、図の座標（flow.ts）を決める。

import type { MapData, Payload } from '../../schema/types';
import { collectionLabel } from '../../schema/vocab';
import type { ExportConf, Root } from '../root/read';
import { flowLayouts } from './flow';
import { redact, toSummary } from './scope';
import type { Photo } from './photos';

// エクスポートの範囲（exports の sources・problems）で地図を絞る
export function scope(src: MapData, v: Root, e: ExportConf): MapData {
  const want = e.sources?.length ? new Set(e.sources) : null;
  const inSrc = (sid: string) => !want || want.has(sid) || want.has(v.sourceOf.get(sid) ?? '');
  const insightSources = src.insightSources.filter((x) => inSrc(x.id));
  const sk = new Set(insightSources.map((x) => x.id));
  const insights = src.insights.filter((i) => sk.has(i.source));
  const ik = new Set(insights.map((i) => i.id));
  const sessions = src.sessions.filter((s) => insightSources.some((x) => x.session === s.id));
  let problems = src.problems;
  // コンテキストで絞る。指定したコンテキストの領域の課題だけを残す
  if (e.contexts?.length) {
    const areas = new Set(src.problemAreas.filter((a) => a.context && e.contexts!.includes(a.context)).map((a) => a.id));
    problems = problems.filter((p) => areas.has(p.area));
  }
  let actions = src.actions;
  if (e.problems === 'linked') {
    actions = actions.filter((a) => a.basis?.some((b) => ik.has(b)));
    const pk = new Set([...insights.flatMap((i) => i.problems), ...actions.flatMap((a) => [a.problem, ...(a.also ?? [])])]);
    problems = problems.filter((p) => pk.has(p.id));
  }
  const pk = new Set(problems.map((p) => p.id));
  actions = actions.filter((a) => pk.has(a.problem));
  const ak = new Set(actions.map((a) => a.id));
  return structuredClone({
    ...src, sessions, insightSources, insights, problems, actions,
    problemLinks: src.problemLinks.filter((l) => pk.has(l.up) && pk.has(l.down)),
    actionLinks: src.actionLinks.filter((l) => ak.has(l.from) && ak.has(l.to)),
    sourceLinks: src.sourceLinks.filter((l) => sk.has(l.from) && sk.has(l.to)),
    problemAreas: src.problemAreas.filter((a) => problems.some((p) => p.area === a.id)),
  });
}


// 1 つのエクスポートの Payload。photoUrl は写真のファイルの絶対パスを、画面から読む URL に直す
export async function makePayload(v: Root, e: ExportConf, photoOf: Map<string, Photo[]>, photoUrl: (abs: string) => string, log: (s: string) => void = console.log): Promise<{ payload: Payload; map: MapData; used: Set<string> }> {
  const scoped = scope(v.map, v, e);
  const rules = e.rules ? v.config.rules?.[e.rules] : undefined;
  if (e.rules && !rules) throw new Error(`${e.name}: no such rules: ${e.rules} (rules in chiken.yaml)`);
  const m: MapData = redact(scoped, e, rules, e.title, log);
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
