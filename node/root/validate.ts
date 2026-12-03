// Checks the knowledge base against the data definition (schema/model.ts). Turns zod errors into messages that name the ID and field

import type { z } from 'zod';
import * as S from '../../schema/model';
import type { KnowledgeBase } from '../../schema/types';

// Name of a map list → definition of its items
const LISTS: Record<string, z.ZodObject> = {
  contexts: S.Context, areas: S.Area, milestones: S.Milestone, goals: S.Goal, goalLinks: S.GoalLink, approaches: S.Approach, approachLinks: S.ApproachLink, problems: S.Problem, problemLinks: S.ProblemLink, sessions: S.Session,
  sources: S.Source, insights: S.Insight, actions: S.Action, actionLinks: S.ActionLink, sourceLinks: S.SourceLink,
};

// English name of the list items shown in error messages (the meta title is the display name for diagrams and tables, so it is not used)
const NAMES: Record<string, string> = {
  contexts: 'context', areas: 'area', milestones: 'milestone', goals: 'goal', goalLinks: 'goal link', approaches: 'approach', approachLinks: 'approach link', problems: 'problem', problemLinks: 'problem link', sessions: 'session',
  sources: 'source', insights: 'insight', actions: 'action', actionLinks: 'action link', sourceLinks: 'source link',
};

type Meta = { hint?: string };
const metaOf = (x: z.ZodType | undefined) => (x?.meta() ?? {}) as Meta;
// The inner type with optional and array wrappers removed (the shape hint lives there)
const inner = (x: z.ZodType): z.ZodType => {
  const d = (x as unknown as { _zod: { def: { type: string; innerType?: z.ZodType; element?: z.ZodType } } })._zod.def;
  return d.type === 'optional' ? inner(d.innerType!) : d.type === 'array' ? inner(d.element!) : x;
};

export function schemaFindings(m: KnowledgeBase): string[] {
  // Detail Markdown (doc) and diagram coordinates (flow) are outside the definition, so they are not passed
  const r = S.KnowledgeBase.safeParse({ ...m, flow: undefined, actions: m.actions.map(({ doc: _d, ...a }) => a) });
  if (r.success) return [];
  return r.error.issues.map((iss) => {
    const [list, idx, field] = iss.path as (string | number)[];
    const o = LISTS[String(list)];
    const item = typeof idx === 'number' ? (m as unknown as Record<string, Record<string, unknown>[]>)[String(list)]?.[idx] : undefined;
    // Links have no ID, so they are named by both ends
    const ref = item && (item.id ?? (item.up && item.down ? `${item.up} → ${item.down}` : item.from && item.to ? `${item.from} → ${item.to}` : item.goal && item.problem ? `${item.problem} → ${item.goal}` : `[${idx}]`));
    const who = item ? `${NAMES[String(list)] ?? String(list)} ${String(ref)}` : String(list ?? 'map');
    const fs = typeof field === 'string' ? (o?.shape[field] as z.ZodType | undefined) : undefined;
    const got = typeof field === 'string' && item ? item[field] : undefined;
    const hint = fs ? metaOf(inner(fs)).hint : undefined;
    if (typeof field !== 'string') return `${who} has a wrong shape: ${iss.message}`;
    if (iss.code === 'too_small' || (iss.code === 'invalid_type' && got === undefined)) return `${who}: ${field} is missing`;
    if (iss.code === 'invalid_value') return `${who}: ${field} has a wrong value: ${String(got)} (${(iss.values as unknown[]).join(' / ')})`;
    if (iss.code === 'invalid_format') return `${who}: ${field} has a wrong format: ${String(Array.isArray(got) ? (iss.path.length > 3 ? got[Number(iss.path[3])] : got) : got)}${hint ? ` (${hint})` : ''}`;
    return `${who}: ${field}: ${iss.message}`;
  });
}
