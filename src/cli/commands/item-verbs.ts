// What the commands of every kind of item share: set, rename and remove, and reading --grounds, --to and --file.

import fs from 'node:fs';
import { fieldHelp, isList, listFields, SETTABLE } from '../../store/markdown-folder/layout';
import { operations } from '../../operations';
import type { Edit, Snapshot } from '../../store/store';
import { list, usage, type Args } from '../args';
import { SECTION_KEYS } from '../../domain/fixed-values';
import { currentList, ofKind, writeCmd, type Cmd } from '../command';
import { TARGET_SOURCE, type ItemKind } from '../../domain/ids';

export const setCmd = (k: Exclude<ItemKind, 'insight'>, examples: string[]): Cmd => writeCmd({
  usage: '<ID> <field> <value> [--add | --remove]',
  about: `Change one frontmatter field. Fields: ${fieldHelp(k)}.${k === 'action' ? ' An action has one main parent: setting problem, approach or goal removes the other two.' : ''}${k === 'question' ? ' A question has one parent: setting goal, problem or approach removes the other two. Setting chosen settles the question; setting status open or dropped clears chosen.' : ''}${k === 'action' || k === 'approach' ? ' option makes it one of the options of a question (ADR-0053).' : ''}${k in SECTION_KEYS ? ` Sections of the body (${SECTION_KEYS[k as keyof typeof SECTION_KEYS].join(', ')}) are written like fields: the text replaces the whole section and empty removes it (ADR-0083).${k === 'problem' ? ' On a problem with origin: self, now, concern and own are the user\'s words and need --force.' : ''}` : ''}${k === 'question' ? ' Settling a question needs what was chosen or an answer: write the answer first.' : ''} List fields (${listFields(k).join(', ')}) take comma-separated values and are replaced; --add adds to the current values and --remove removes from them. An empty value removes the field`,
  flags: k in SECTION_KEYS ? ['add', 'remove', 'force'] : ['add', 'remove'],
  max: Infinity,
  examples,
  write: (a: Args) => {
    const id = a.arg(0, 'ID');
    const field = a.arg(1, 'field');
    const value = a.rest(2);
    const asList = SETTABLE[k].some((f) => f === field) && isList(k, field);
    const mode = a.has('add') ? 'add' : a.has('remove') ? 'remove' : null;
    if (a.has('add') && a.has('remove')) usage('--add and --remove cannot be used together');
    if (mode && !asList) usage(`--${mode} works only on list fields (${listFields(k).join(', ')})`);
    if (mode && !list(value).length) usage(`--${mode} needs a value`);
    // A section of the body is written whole like a field (ADR-0083)
    const section = k in SECTION_KEYS && (SECTION_KEYS[k as keyof typeof SECTION_KEYS] as readonly string[]).includes(field);
    return {
      op: (e, s) => {
        ofKind(s, id, k);
        if (section) return operations.setSection(e, s, id, field, value, a.has('force'));
        const cur = asList ? currentList(s, k, id, field) : [];
        const next = mode === 'add' ? [...cur, ...list(value).filter((x) => !cur.includes(x))] : mode === 'remove' ? cur.filter((x) => !list(value).includes(x)) : asList ? list(value) : value;
        return operations.set(e, s, id, field, next);
      },
      human: (r) => {
        const x = r.value;
        const shown = Array.isArray(x) ? x.join(typeof x[0] === 'number' ? '-' : ',') : x && typeof x === 'object' ? Object.entries(x).map(([k, n]) => `${k}:${n}`).join(',') : x === undefined || x === '' ? '' : String(x);
        return `${id}.${field} = ${shown || '(removed)'}`;
      },
    };
  },
});
export const renameCmd = (k: 'goal' | 'problem' | 'approach' | 'action' | 'question'): Cmd => writeCmd({
  usage: '<ID> <new name>',
  about: 'Change the heading and the file name, and rewrite wiki links inside the data folder. The ID stays. A name with origin: self needs --force',
  max: Infinity,
  write: (a) => {
    const id = a.arg(0, 'ID');
    const name = a.rest(1) || usage('a new name is required');
    return {
      op: (e, s) => operations.rename(e, s, ofKind(s, id, k), name, a.has('force')),
      human: (r) => `${r.id} → ${r.file}${r.relinked.length ? ` (relinked: ${r.relinked.join(', ')})` : ''}`,
    };
  },
});
// What stops removing an item: what has it as the main parent
const HOLDS: Partial<Record<ItemKind, string>> = { goal: 'actions or questions are', approach: 'actions or questions are', problem: 'actions, approaches or questions are' };
// Kinds whose insight links rm can move to another item (an insight goes with its own links; a source with its insights)
const MOVES = (k: ItemKind) => k !== 'source' && k !== 'insight';
export const rmCmd = (k: ItemKind): Cmd => writeCmd<{ id: string; touched: string[]; into?: string }>({
  usage: k === 'insight' ? '<source>#<n>' : '<ID>',
  about: (k === 'source'
    ? 'Delete the source note, and remove what points at its insights (action basis, the source a problem was found in, collection summaries)'
    : `Delete the ${k} and remove what points at it${HOLDS[k] ? `. Stops while ${HOLDS[k]} under it as the main parent (move or remove them first)` : ''}`)
    + `. Stops, listing them, when links that other items hold would be dropped with it (ADR-0066); --force drops them${MOVES(k) ? ', --into <ID> moves the insight links to another item with their reasons' : ''}. --dry-run lists them too`,
  ...(MOVES(k) ? { flags: ['into'], examples: [`chiken ${k} rm ${k === 'approach' ? 'AP03 --into AP01' : k === 'problem' ? 'P04 --into P02' : k === 'goal' ? 'G03 --into G01' : k === 'question' ? 'Q02 --into Q01' : 'A010 --into A007'}`] } : {}),
  max: 1,
  write: (a) => {
    const id = a.arg(0, 'ID');
    if (k === 'source') return { op: (e, s) => operations.rmSource(e, s, ofKind(s, id, k)), human: (r) => `deleted: ${r.id}${r.touched.length ? ` (unlinked: ${r.touched.join(' ')})` : ''}` };
    const into = MOVES(k) ? a.flag('into') : undefined;
    return { op: (e, s) => operations.rm(e, s, ofKind(s, id, k), into), human: (r) => `deleted: ${r.id}${r.into ? ` (insight links moved to ${r.into})` : ''}${r.touched.length ? ` (updated: ${r.touched.join(' ')})` : ''}` };
  },
});
export const made = (r: { id: string; file: string }) => `created: ${r.id} ${r.file}`;
// --grounds: insights that ground the new item. Written to the insights' to (ADR-0034. Same notation as chiken tag).
// <insight>=<reason> gives the reason with it, so the link does not add to link_without_reason. A reason may hold commas: a comma starts a new entry only before another <source>#<n>.
// The reason is by AI when the item is (origin ai), as with tag --by ai (ADR-0038)
type Ground = { ref: string; reason?: string };
const INSIGHT_REF = /^\s*([^\s=,#]+#\d+)\s*(?:=([\s\S]*))?$/;
export function groundsOf(v: string | undefined): Ground[] {
  const out: Ground[] = [];
  for (const part of (v ?? '').split(',')) {
    const m = INSIGHT_REF.exec(part);
    if (m) out.push({ ref: m[1], ...(m[2]?.trim() ? { reason: m[2].trim() } : {}) });
    else if (out.length && out.at(-1)!.reason !== undefined) out.at(-1)!.reason += `,${part}`;
    else if (part.trim()) usage(`--grounds takes insights as <source>#<n>, or <source>#<n>=<reason>, separated by commas: ${part.trim()}`);
  }
  return out.map((g) => (g.reason ? { ...g, reason: g.reason.trim() } : g));
}
// --to of insight add: the items an insight supports, each with an optional reason, <item>=<reason> (the same form as --grounds; ADR-0034).
// A reason may hold commas: a comma starts a new entry only before another ID
// An end condition of a goal or approach is written as G04#3 or AP08#1 (ADR-0093)
const TARGET_REF = new RegExp(`^\\s*(${TARGET_SOURCE})\\s*(?:=([\\s\\S]*))?$`);
export function targetsOf(v: string | undefined): { id: string; reason?: string }[] {
  const out: { id: string; reason?: string }[] = [];
  for (const part of (v ?? '').split(',')) {
    const m = TARGET_REF.exec(part);
    if (m) out.push({ id: m[1], ...(m[2]?.trim() ? { reason: m[2].trim() } : {}) });
    else if (out.length && out.at(-1)!.reason !== undefined) out.at(-1)!.reason += `,${part}`;
    else if (part.trim()) usage(`--to takes items as <ID>, or <ID>=<reason>, separated by commas: ${part.trim()}`);
  }
  return out.map((t) => (t.reason ? { ...t, reason: t.reason.trim() } : t));
}
// The text of --file: a path, or - for standard input
export const textOf = (f: string) => { try { return fs.readFileSync(f === '-' ? 0 : f, 'utf8'); } catch (err) { return usage(`cannot read ${f}: ${(err as Error).message}`); } };
export const withInsights = <R extends { id: string }>(a: Args, make: (e: Edit, s: Snapshot) => R) => {
  const grounds = groundsOf(a.flag('grounds'));
  const by = a.flag('origin') === 'ai' ? 'ai' as const : undefined;
  return (e: Edit, s: Snapshot) => {
    const r = make(e, s);
    for (const g of grounds) operations.tag(e, s, g.ref, [r.id], [], g.reason, [r.id], g.reason ? by : undefined);
    return r;
  };
};
