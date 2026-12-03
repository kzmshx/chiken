// Milestones (ADR-0029) and areas: adding, changing and removing them

import type { Edit, Snapshot } from '../store/store';
import { Milestone } from '../domain/model';
import { fail, notFound } from '../runtime/errors';

const SP_NUMBER = /^\d+(\.\d+)?$/;

export function addMilestone(e: Edit, s: Snapshot, a: { id: string; start: string; end: string; capacity?: string }) {
  const cap = a.capacity === undefined || a.capacity === '' ? undefined : SP_NUMBER.test(a.capacity) ? Number(a.capacity) : fail(`capacity has a wrong value: ${a.capacity} (a number of SP, 0 or more)`);
  const x = { id: a.id, start: a.start, end: a.end, ...(cap !== undefined ? { capacity: cap } : {}) };
  const bad = Milestone.safeParse(x);
  if (!bad.success) fail(`a milestone has an id of letters, digits and hyphens (e.g. 2027Q1) and start and end as YYYY-MM-DD: ${x.id} ${x.start} ${x.end}`);
  if (x.start > x.end) fail(`start ${x.start} is after end ${x.end}`);
  if (s.kb.milestones.some((m) => m.id === x.id)) fail(`duplicate milestone ID: ${x.id}`, 'exists');
  e.addMilestone(x);
  return x;
}

export function setMilestone(e: Edit, s: Snapshot, id: string, field: string, value: string) {
  const cur = s.kb.milestones.find((m) => m.id === id) ?? notFound(`no such milestone: ${id}`, id);
  if (field !== 'start' && field !== 'end' && field !== 'capacity') fail(`fields you can set on a milestone: start, end, capacity (to change the ID, add a new one and move actions to it)`);
  // Capacity is a number. Empty removes it
  const val: string | number | undefined = field !== 'capacity' ? value : value === '' ? undefined : SP_NUMBER.test(value) ? Number(value) : fail(`capacity has a wrong value: ${value} (a number of SP, 0 or more)`);
  if (field !== 'capacity') {
    const next = { ...cur, [field]: value };
    if (!Milestone.safeParse(next).success) fail(`${field} has a wrong value: ${value} (YYYY-MM-DD)`);
    if (next.start > next.end) fail(`start ${next.start} is after end ${next.end}`);
  }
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
