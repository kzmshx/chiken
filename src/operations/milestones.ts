// Milestones (ADR-0029) and areas: adding, changing and removing them

import type { Edit, Snapshot } from '../store/store';
import { Milestone } from '../domain/model';
import { fail, notFound } from '../runtime/errors';

const SP_NUMBER = /^\d+(\.\d+)?$/;

const spOf = (field: string, v: string | undefined) => (v === undefined || v === '' ? undefined : SP_NUMBER.test(v) ? Number(v) : fail(`${field} has a wrong value: ${v} (a number of SP, 0 or more)`));
// teamCapacity (ADR-0073) is a number or a range lower-upper, read with the same separators as cost
const RANGE = /^(\d+(?:\.\d+)?)\s*[-~\u301c\uff5e\u2013\u2014]\s*(\d+(?:\.\d+)?)$/;
const roomOf = (v: string | undefined): number | [number, number] | undefined => {
  if (v === undefined || v.trim() === '') return undefined;
  if (SP_NUMBER.test(v.trim())) return Number(v.trim());
  const r = RANGE.exec(v.trim());
  if (r && Number(r[1]) <= Number(r[2])) return [Number(r[1]), Number(r[2])];
  return fail(`teamCapacity has a wrong value: ${v} (SP, a number or a range like 15-40, the lower first)`);
};
// draft (ADR-0071) is true or nothing: taking the draft removes it
const draftOf = (v: string) => (v === '' || v === 'false' ? undefined : v === 'true' ? true : fail(`draft has a wrong value: ${v} (true, or false to take the draft)`));

// Stops a reserve larger than the capacity before writing, with the same words as the check (which also catches it in a hand-edited chiken.yaml)
function reserveFits(x: { id: string; capacity?: number; reserve?: number }) {
  if (x.reserve !== undefined && x.capacity !== undefined && x.reserve > x.capacity) fail(`reserve ${x.reserve} is more than the capacity of ${x.id} (${x.capacity} SP); keep back at most the capacity`);
}

export function addMilestone(e: Edit, s: Snapshot, a: { id: string; start: string; end: string; capacity?: string; reserve?: string; draft?: boolean; teamCapacity?: string; reserveNote?: string }) {
  const cap = spOf('capacity', a.capacity);
  const reserve = spOf('reserve', a.reserve);
  const room = roomOf(a.teamCapacity);
  const note = a.reserveNote?.trim();
  const x = { id: a.id, start: a.start, end: a.end, ...(cap !== undefined ? { capacity: cap } : {}), ...(reserve !== undefined ? { reserve } : {}), ...(a.draft ? { draft: true } : {}), ...(note ? { reserveNote: note } : {}), ...(room !== undefined ? { teamCapacity: room } : {}) };
  reserveFits(x);
  const bad = Milestone.safeParse(x);
  if (!bad.success) fail(`a milestone has an id of letters, digits and hyphens (e.g. 2027Q1) and start and end as YYYY-MM-DD: ${x.id} ${x.start} ${x.end}`);
  if (x.start > x.end) fail(`start ${x.start} is after end ${x.end}`);
  if (s.kb.milestones.some((m) => m.id === x.id)) fail(`duplicate milestone ID: ${x.id}`, 'exists');
  e.addMilestone(x);
  return x;
}

const FIELDS = ['start', 'end', 'capacity', 'reserve', 'reserveNote', 'teamCapacity', 'draft'];
export function setMilestone(e: Edit, s: Snapshot, id: string, field: string, value: string) {
  const cur = s.kb.milestones.find((m) => m.id === id) ?? notFound(`no such milestone: ${id}`, id);
  if (!FIELDS.includes(field)) fail(`fields you can set on a milestone: ${FIELDS.join(', ')} (to change the ID, add a new one and move actions to it)`);
  // Capacity and reserve are numbers, the team's room a number or a range, draft is true, the note on the reserve one line. Empty removes them
  const val: string | number | [number, number] | boolean | undefined = field === 'capacity' || field === 'reserve' ? spOf(field, value) : field === 'draft' ? draftOf(value) : field === 'teamCapacity' ? roomOf(value) : field === 'reserveNote' ? (value.trim() || undefined) : value;
  if (field === 'start' || field === 'end') {
    const next = { ...cur, [field]: value };
    if (!Milestone.safeParse(next).success) fail(`${field} has a wrong value: ${value} (YYYY-MM-DD)`);
    if (next.start > next.end) fail(`start ${next.start} is after end ${next.end}`);
  }
  if (field === 'capacity' || field === 'reserve') reserveFits({ ...cur, [field]: val });
  e.setMilestone(id, field, val);
  return { id, field, value: val };
}

// Stops if an action or a goal budget uses it (the reference would break)
export function rmMilestone(e: Edit, s: Snapshot, id: string) {
  if (!s.kb.milestones.some((m) => m.id === id)) notFound(`no such milestone: ${id}`, id);
  const users = [...s.kb.actions.filter((a) => a.milestone === id).map((a) => a.id), ...s.kb.goals.filter((g) => g.budget?.[id] !== undefined).map((g) => `${g.id} budget`)];
  if (users.length) fail(`${id} is used by: ${users.join(' ')} (move them to another milestone or remove them first)`);
  e.removeMilestone(id);
  return { id };
}

// Adds an area at the end of the areas (the order sets the screen order and colors)
export function addArea(e: Edit, s: Snapshot, a: { id: string; name: string; sum: string; context?: string }) {
  if (!/^[a-z]+$/.test(a.id)) fail(`--id takes lowercase letters only: ${a.id}`);
  if (s.kb.areas.some((x) => x.id === a.id)) fail(`duplicate area ID: ${a.id}`, 'exists');
  if (a.context && !s.kb.contexts.some((c) => c.id === a.context)) notFound(`no such context: ${a.context} (contexts in areas.md: ${s.kb.contexts.map((c) => c.id).join(', ') || 'none'})`, a.context);
  return { id: a.id, file: e.addArea(a) };
}
