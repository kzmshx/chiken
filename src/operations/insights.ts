// Insights (ADR-0034): adding one to a source, setting its fields, and merging two of the same source

import type { Edit, Fields, Snapshot } from '../store/store';
import { indexInsightLinks, overlapsOf } from '../domain/insight-links';
import { editInsight, toEntry, toId, type ToEntry } from './shared';
import { fail, notFound } from '../runtime/errors';
import { endOf } from '../domain/ends';

// to may carry a reason per target (ADR-0034). The reasons are marked as by AI with byAi, and always on an insight by AI (ADR-0038)
export function addInsight(e: Edit, s: Snapshot, sid: string, a: { text: string; kind: string; author: string; who?: string; to?: { id: string; reason?: string }[]; verify?: string; scope?: string; cite?: string }, byAi = false) {
  if (!e.has(sid)) notFound(`no such source: ${sid}`);
  let n = 0;
  e.update(sid, (fm) => {
    const list = (fm.insights as Fields[] | undefined) ?? [];
    n = Math.max(0, ...list.map((x) => Number(x.n) || 0)) + 1;
    const to: ToEntry[] | undefined = a.to?.length ? a.to.map((t) => toEntry(t.id, t.reason, a.author === 'ai' || byAi ? 'ai' : undefined)) : undefined;
    list.push(Object.fromEntries(Object.entries({ n, ...a, to }).filter(([, x]) => x !== undefined)));
    fm.insights = list;
  });
  // Insights of other sources that support the same targets and may say the same (proposed, not stopped)
  // An end condition (G04#3) is compared as its goal or approach, which is what the other insights are indexed by
  const overlaps = overlapsOf(a.text, sid, [...new Set((a.to ?? []).map((t) => endOf(t.id)?.owner ?? t.id))], s.kb.insights, indexInsightLinks(s.kb.insightLinks));
  return { id: `${sid}#${n}`, overlaps };
}

// Sets an insight field (kind, author, verify, groups, text, who). groups is comma-separated
export function setInsight(e: Edit, _s: Snapshot, ref: string, field: string, value: string | undefined) {
  const R = e.fieldRules;
  if (!R.settable('insight', field)) fail(`fields you can set on an insight: ${R.settableOf('insight').join(', ')}`);
  if (field === 'text' && !value) fail('the insight text cannot be empty');
  const v2 = R.isList('insight', field) ? (value ?? '').split(',').map((x) => x.trim()).filter(Boolean) : value;
  const bad = R.error('insight', field, v2);
  if (bad) fail(bad);
  editInsight(e, ref, (it) => { if (Array.isArray(v2) ? v2.length : v2) it[field] = v2; else delete it[field]; });
  return { id: ref, field, value };
}

// Merges overlapping insights within one source into one. Adds drop's links to keep (for a shared target, drop's reason is used if keep has none) and removes drop
export function merge(e: Edit, s: Snapshot, keep: string, drop: string) {
  if (keep === drop) fail('the insight to keep and the insight to drop are the same');
  if (keep.split('#')[0] !== drop.split('#')[0]) fail('only insights of the same source can be merged');
  if (!s.kb.insights.some((i) => i.id === drop)) notFound(`no such insight: ${drop}`);
  let to: ToEntry[] = [];
  editInsight(e, keep, (it, list) => {
    const d = list.find((x) => `${keep.split('#')[0]}#${x.n}` === drop);
    to = ((it.to as ToEntry[] | undefined) ?? []).slice();
    for (const t of (d?.to as ToEntry[] | undefined) ?? []) {
      const i = to.findIndex((x) => toId(x) === toId(t));
      if (i < 0) to.push(t);
      else if (typeof to[i] === 'string' && typeof t !== 'string') to[i] = t;
    }
    if (to.length) it.to = to;
    if (d) list.splice(list.indexOf(d), 1);
  });
  return { keep, drop, to: to.map(toId) };
}
