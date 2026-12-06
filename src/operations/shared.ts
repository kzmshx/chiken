// What the operations share: telling the kind of an ID, numbering, editing an item with its updated date, editing an insight, and moving insight links.
// Operations edit through the promise of the store (src/store/store.ts) and know nothing of files

import { localDate } from '../domain/levels';
import type { Edit, Fields, LevelKind, NoteKind, Snapshot } from '../store/store';
import { fail, notFound } from '../runtime/errors';

export const today = () => localDate();

export type ItemKind = 'goal' | 'problem' | 'approach' | 'action' | 'question' | 'insight' | 'source';
export const kindOf = (s: Pick<Snapshot, 'kb' | 'sourceIds'>, id: string): ItemKind | undefined => {
  const m = s.kb;
  if (m.goals.some((x) => x.id === id)) return 'goal';
  if (m.problems.some((x) => x.id === id)) return 'problem';
  if (m.approaches.some((x) => x.id === id)) return 'approach';
  if (m.actions.some((x) => x.id === id)) return 'action';
  if (m.questions.some((x) => x.id === id)) return 'question';
  if (m.insights.some((x) => x.id === id)) return 'insight';
  return s.sourceIds.has(id) ? 'source' : undefined;
};
// Level items (goal, problem, approach, action) and questions (ADR-0053) are notes of their own. They have updated and can be renamed
const LEVELS = ['goal', 'problem', 'approach', 'action'] as const;
export const isLevel = (k: string | undefined): k is LevelKind => (LEVELS as readonly string[]).includes(k ?? '');
export const isNote = (k: string | undefined): k is NoteKind => isLevel(k) || k === 'question';
export const noteList = (s: Snapshot, k: NoteKind) => ({ goal: s.kb.goals, problem: s.kb.problems, approach: s.kb.approaches, action: s.kb.actions, question: s.kb.questions })[k];

const PREFIX = { goal: 'G', problem: 'P', approach: 'AP', action: 'A', question: 'Q' } as const;
export function nextId(s: Snapshot, k: NoteKind): string {
  const p = PREFIX[k];
  const ids = noteList(s, k).map((x) => Number(x.id.slice(p.length))).filter(Number.isFinite);
  return `${p}${String(Math.max(0, ...ids) + 1).padStart(k === 'action' ? 3 : 2, '0')}`;
}

// Records where an item came from (ADR-0084): appends {id, how, date} to its lineage
export function addLineage(fm: Fields, from: string, how: 'split' | 'merge' | 'fold' | 'promote') {
  fm.lineage = [...((fm.lineage as Fields[] | undefined) ?? []), { id: from, how, date: today() }];
}
// Edits the fields of the item with the given ID. Level items get updated set to today
export function touch(e: Edit, s: Snapshot, id: string, fn: (f: Fields) => void) {
  if (!e.has(id)) notFound(`not found: ${id}`);
  const k = kindOf(s, id);
  e.update(id, (f) => { fn(f); if (isNote(k)) f.updated = today(); });
}
// Insights are listed in insights of their source. ref is "<source ID>#n"
export function editInsight(e: Edit, ref: string, fn: (it: Fields, list: Fields[]) => void) {
  const [sid, n] = ref.split('#');
  if (!n) fail(`point to an insight as <source ID>#<n> (e.g. conf/talk1#1): ${ref}`);
  if (!e.has(sid)) notFound(`no such source: ${sid} (a source inside a collection is <collection>/<short name>)`);
  e.update(sid, (f) => {
    const list = (f.insights as Fields[] | undefined) ?? [];
    const it = list.find((x) => String(x.n) === n) ?? notFound(`no such insight: ${ref}`);
    fn(it, list);
    f.insights = list;
  });
}
// An insight's to (ADR-0034). Written as the ID alone without a reason, or {id, reason} with one. A reason written by AI gets by: ai (ADR-0038)
export type ToEntry = string | { id: string; reason: string; by?: 'ai' };
export const toId = (t: ToEntry) => (typeof t === 'string' ? t : String(t.id));
export const toEntry = (id: string, reason?: string, by?: 'ai'): ToEntry => (reason ? (by ? { id, reason, by } : { id, reason }) : id);
export const reasonOf = (t: ToEntry | undefined) => (t && typeof t !== 'string' ? { reason: t.reason, by: t.by } : undefined);
// Moves insight links pointing to target over to into (removes them if null). If into is already linked, keeps the one with a reason
// A link to one of the end conditions of target (target#n, ADR-0093) moves to into as a whole, since into has its own conditions
export function retargetInsights(e: Edit, s: Snapshot, target: string, into: string | null): string[] {
  const touched = [...new Set(s.kb.insightLinks.filter((l) => l.to === target).map((l) => l.insight))];
  const mine = (t: ToEntry) => toId(t) === target || toId(t).startsWith(`${target}#`);
  for (const ref of touched) {
    editInsight(e, ref, (it) => {
      const list = ((it.to as ToEntry[] | undefined) ?? []);
      const old = list.find((t) => toId(t) === target) ?? list.find(mine);
      let out = list.filter((t) => !mine(t));
      if (into) {
        const cur = out.find((t) => toId(t) === into);
        const r = reasonOf(cur) ?? reasonOf(old);
        out = cur ? out.map((t) => (t === cur ? toEntry(into, r?.reason, r?.by) : t)) : [...out, toEntry(into, r?.reason, r?.by)];
      }
      if (out.length) it.to = out;
      else delete it.to;
    });
  }
  return touched;
}
