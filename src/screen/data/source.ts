// Source vocabulary (ADR-0005, ADR-0016). A source is described on 3 axes: medium, collection and taken.
// Medium and collection kind can add values to the core ones with vocab in chiken.yaml. The screen looks up display names and icons in the map's vocab (core values first, added values in written order)

// Display names come from the screen word catalog (model/i18n.ts)
import { ACTION_KIND, ACTION_STATUS, AUTHOR, ORIGIN, PROBLEM_STATUS, TAKEN, closed, entryOf, firsthand, type ActionStatus, type CollectionKind, type Icon, type Medium, type ProblemStatus, type Taken } from '../../domain/fixed-values';
import type { Vocab, VocabEntry } from '../../domain/types';
import { L } from './i18n';

export { ACTION_KIND, ACTION_STATUS, AUTHOR, ORIGIN, PROBLEM_STATUS, TAKEN, closed, firsthand };
export type { ActionStatus, CollectionKind, Icon, Medium, ProblemStatus, Taken };

export const OTHER = '_other';
export const mediumOf = (v: Vocab, id?: string) => entryOf(v.medium, id ?? 'article', L.other);
const isCore = (e: VocabEntry) => e.base === e.id;

// Medium filter: filtering by a core value includes the values that inherit it. An added value matches only itself. OTHER is what is not in the value list
export function mediumMatch(v: Vocab, id: string | undefined, filter: string): boolean {
  if (!filter) return true;
  const e = v.medium.find((x) => x.id === (id ?? 'article'));
  if (filter === OTHER) return !e;
  const f = v.medium.find((x) => x.id === filter);
  return !!e && (e.id === filter || (!!f && isCore(f) && e.base === filter));
}

// Filter options. Core values first, added values in vocab order; unused values are not shown
export function mediumOptions(v: Vocab, used: (string | undefined)[]): [string, string][] {
  const ids = used.map((x) => x ?? 'article');
  const opts: [string, string][] = v.medium.filter((e) => ids.some((id) => mediumMatch(v, id, e.id))).map((e) => [e.id, e.label]);
  if (ids.some((id) => !v.medium.some((e) => e.id === id))) opts.push([OTHER, L.other]);
  return opts;
}

// Count per medium. A core value's count includes the values that inherit it ("Talk 12 (incl. Workshop 3)")
export function mediumCounts(v: Vocab, used: (string | undefined)[]): string[] {
  const ids = used.map((x) => x ?? 'article');
  const out: string[] = [];
  for (const e of v.medium.filter(isCore)) {
    const n = ids.filter((id) => mediumMatch(v, id, e.id)).length;
    if (!n) continue;
    const sub = v.medium.filter((x) => !isCore(x) && x.base === e.id).map((x) => [x.label, ids.filter((id) => id === x.id).length] as const).filter(([, k]) => k > 0);
    out.push(`${e.label} ${n}${sub.length ? L.fmt.including(sub.map(([l, k]) => `${l} ${k}`).join(L.fmt.sep)) : ''}`);
  }
  for (const e of v.medium.filter((x) => !isCore(x) && !x.base)) {
    const n = ids.filter((id) => id === e.id).length;
    if (n) out.push(`${e.label} ${n}`);
  }
  const other = ids.filter((id) => !v.medium.some((e) => e.id === id)).length;
  if (other) out.push(`${L.other} ${other}`);
  return out;
}

// Name "collection" on the screen by what it holds. The collection kinds in range, in value list order, joined with the separator ("Event" if only events)
export function collectionsWord(kinds: string[], v?: Vocab): string {
  const ks = [...new Set(kinds)];
  const list = v?.collection ?? Object.entries(L.collection).map(([id, label]) => ({ id, label }));
  const known = list.filter((e) => ks.includes(e.id)).map((e) => e.label);
  const other = ks.filter((k) => !list.some((e) => e.id === k));
  return [...known, ...other].join(L.fmt.sep) || list.map((e) => e.label).join(L.fmt.sep);
}

// The day used for timelines (the day taken, else the source date). YYYY-MM-DD
export const dayOf = (s: { at?: string; takenAt?: string }) => (s.takenAt ?? s.at)?.slice(0, 10);
