// 組み立てた地図を、データの定義（schema/model.ts）で確かめる。zod の誤りを、どの ID のどの項目かが分かる言葉に直す

import type { z } from 'zod';
import * as S from '../../schema/model';
import type { MapData } from '../../schema/types';

// 地図の一覧の名前 → その中身の定義
const LISTS: Record<string, z.ZodObject> = {
  contexts: S.Context, problemAreas: S.ProblemArea, problems: S.Problem, problemLinks: S.ProblemLink, sessions: S.Session,
  insightSources: S.InsightSource, insights: S.Insight, actions: S.Action, actionLinks: S.ActionLink, sourceLinks: S.SourceLink,
};

type Meta = { title?: string; description?: string };
const metaOf = (x: z.ZodType | undefined) => (x?.meta() ?? {}) as Meta;
// 任意と一覧の包みをはがした中身（形の説明はそこにある）
const inner = (x: z.ZodType): z.ZodType => {
  const d = (x as unknown as { _zod: { def: { type: string; innerType?: z.ZodType; element?: z.ZodType } } })._zod.def;
  return d.type === 'optional' ? inner(d.innerType!) : d.type === 'array' ? inner(d.element!) : x;
};

export function schemaFindings(m: MapData): string[] {
  // 詳細の Markdown（doc）と図の座標（flow）は定義の外なので渡さない
  const r = S.MapData.safeParse({ ...m, flow: undefined, actions: m.actions.map(({ doc: _d, ...a }) => a) });
  if (r.success) return [];
  return r.error.issues.map((iss) => {
    const [list, idx, field] = iss.path as (string | number)[];
    const o = LISTS[String(list)];
    const item = typeof idx === 'number' ? (m as unknown as Record<string, Record<string, unknown>[]>)[String(list)]?.[idx] : undefined;
    const who = item ? `${metaOf(o).title ?? String(list)} ${String(item.id ?? (item.down ? `${item.down} の前の課題` : item.to ? `${item.to} の前のアクション` : `[${idx}]`))}` : String(list ?? '地図');
    const fs = typeof field === 'string' ? (o?.shape[field] as z.ZodType | undefined) : undefined;
    const label = field === 'id' ? ' ID ' : `${metaOf(fs).title ?? String(field)}（${String(field)}）`;
    const got = typeof field === 'string' && item ? item[field] : undefined;
    const hint = fs ? metaOf(inner(fs)).description : undefined;
    if (typeof field !== 'string') return `${who} の形が違う: ${iss.message}`;
    if (iss.code === 'too_small' || (iss.code === 'invalid_type' && got === undefined)) return `${who} の${label}がない`;
    if (iss.code === 'invalid_value') return `${who} の${label}の値が違う: ${String(got)}（${(iss.values as unknown[]).join(' / ')}）`;
    if (iss.code === 'invalid_format') return `${who} の${label}の形が違う: ${String(Array.isArray(got) ? (iss.path.length > 3 ? got[Number(iss.path[3])] : got) : got)}${hint ? `（${hint}）` : ''}`;
    return `${who} の${label}: ${iss.message}`;
  });
}
