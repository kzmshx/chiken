// Edit mode on the milestone page of the plan scene (story S12). Add a milestone, change the period and capacity of one, and remove one.
// Writes go through the same commands as the CLI (milestone add, set and rm). Their checks stop bad IDs and dates, start after end,
// overlaps and removing a milestone that actions or goal budgets use, and the edit toast shows why. Outside edit mode nothing is drawn

import { useState, type FormEvent, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { useEdit } from './edit';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { cx, ICON } from '../parts/ui';
import { PopoverButton } from '../controls/controls';
import { suggestMilestone } from '../../domain/levels';
import type { Milestone } from '../../domain/types';

const FIELD = 'min-w-0 rounded-lg border border-hair bg-surface px-2 py-1.5 text-[13px] leading-[1.5] tabular-nums text-ink placeholder:text-ink2 hover:border-axis focus:border-ink focus:outline-none';
const BTN = 'inline-flex h-7 items-center rounded-lg px-2.5 text-[12px] disabled:opacity-50';

type Values = { id: string; start: string; end: string; capacity: string };

function MilestoneForm({ title, initial, idFixed, ok, onSubmit, onCancel, after }: {
  title: string;
  initial: Values;
  idFixed?: boolean; // The ID cannot be changed (actions and goal budgets point to it)
  ok: string;
  onSubmit: (v: Values) => Promise<void>;
  onCancel?: () => void;
  after?: ReactNode;
}) {
  const e = useEdit();
  const [v, setV] = useState(initial);
  const set = (k: keyof Values) => (ev: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: ev.target.value });
  const ready = !!(v.id.trim() && v.start && v.end);
  const submit = async (ev: FormEvent) => { ev.preventDefault(); if (ready) await onSubmit({ ...v, id: v.id.trim(), capacity: v.capacity.trim() }); };
  const label = (text: string, field: ReactNode) => <label className="grid gap-1 text-[12px] text-ink2">{text}{field}</label>;
  return (
    <form onSubmit={(ev) => void submit(ev)} onKeyDown={(ev) => { if (ev.key === 'Escape' && onCancel) onCancel(); }} className="grid w-[300px] max-w-full gap-2.5">
      <span className="text-[12px] font-semibold text-ink">{title}</span>
      {label(L.edit.msId, <input autoFocus={!idFixed} readOnly={idFixed} value={v.id} onChange={set('id')} className={cx(FIELD, 'font-semibold', idFixed && 'bg-sunken')} />)}
      <div className="grid grid-cols-2 gap-2">
        {label(L.edit.msStart, <input type="date" value={v.start} onChange={set('start')} className={FIELD} />)}
        {label(L.edit.msEnd, <input type="date" value={v.end} onChange={set('end')} className={FIELD} />)}
      </div>
      {label(L.edit.msCapacity, <input inputMode="decimal" autoFocus={idFixed} value={v.capacity} onChange={set('capacity')} className={FIELD} />)}
      <div className="flex justify-end gap-2">
        {onCancel && <button type="button" onClick={onCancel} className={cx(BTN, 'border border-hair text-ink2 hover:text-ink')}>{L.edit.cancel}</button>}
        <button type="submit" disabled={!e || e.busy || !ready} className={cx(BTN, 'bg-ink font-semibold text-surface')}>{ok}</button>
      </div>
      {after}
    </form>
  );
}

// Adds a milestone and picks it. Filled in with the next quarter when the milestones are quarters (suggestMilestone)
function useAdd(onAdded: (id: string) => void) {
  const e = useEdit();
  return async (v: Values, close?: () => void) => {
    if (!e) return;
    const ok = await e.run(['milestone', 'add', '--id', v.id, '--start', v.start, '--end', v.end, ...(v.capacity ? ['--capacity', v.capacity] : [])]);
    if (!ok) return;
    close?.();
    onAdded(v.id);
  };
}

export function MilestoneAdder({ onAdded }: { onAdded: (id: string) => void }) {
  const e = useEdit();
  const { m, today } = useStore();
  const add = useAdd(onAdded);
  if (!e) return null;
  const s = suggestMilestone(m.d.milestones, today);
  return (
    <PopoverButton label={L.edit.addMilestone} title={L.edit.addMilestone} button={<><Plus {...ICON} aria-hidden /><span className="sr-only">{L.edit.addMilestone}</span></>} className="grid size-7 place-items-center rounded-lg text-ink2 hover:bg-sunken hover:text-ink aria-expanded:bg-sunken">
      {(close) => <div className="p-3"><MilestoneForm title={L.edit.addMilestone} initial={{ ...s, capacity: '' }} ok={L.edit.add} onSubmit={(v) => add(v, close)} onCancel={close} /></div>}
    </PopoverButton>
  );
}

// The form in place of "no milestones" (edit mode only)
export function FirstMilestone({ onAdded }: { onAdded: (id: string) => void }) {
  const e = useEdit();
  const { today } = useStore();
  const add = useAdd(onAdded);
  if (!e) return null;
  return (
    <div className="justify-self-start rounded-xl border border-dashed border-ink bg-surface p-4">
      <MilestoneForm title={L.edit.firstMilestone} initial={{ ...suggestMilestone([], today), capacity: '' }} ok={L.edit.add} onSubmit={(v) => add(v)} />
    </div>
  );
}

// The period of the picked milestone. In edit mode, pressing it opens a form to change the period and capacity, with a button to remove it.
// Each changed field is written with its own milestone set; the first that fails stops the rest
export function MilestoneRange({ ms, children, onRemoved }: { ms: Milestone; children: ReactNode; onRemoved: () => void }) {
  const e = useEdit();
  if (!e) return <>{children}</>;
  const save = async (v: Values, close: () => void) => {
    const was: Values = { id: ms.id, start: ms.start, end: ms.end, capacity: ms.capacity === undefined ? '' : String(ms.capacity) };
    // Moving later sets end first and moving earlier sets start first, so the period never runs backwards in between
    const order: (keyof Values)[] = v.start > was.end ? ['end', 'start', 'capacity'] : ['start', 'end', 'capacity'];
    for (const k of order) if (v[k] !== was[k] && !(await e.run(['milestone', 'set', ms.id, k, v[k]]))) return;
    close();
  };
  const remove = async (close: () => void) => {
    if (!(await e.run(['milestone', 'rm', ms.id]))) return;
    close();
    onRemoved();
  };
  return (
    <PopoverButton label={L.edit.changeMilestone(ms.id)} title={L.edit.changeMilestone(ms.id)} button={children} className="rounded-md px-1 hover:bg-sunken hover:text-ink aria-expanded:bg-sunken">
      {(close) => (
        <div className="p-3"><MilestoneForm
          key={`${ms.id}:${ms.start}:${ms.end}:${ms.capacity ?? ''}`}
          title={L.edit.changeMilestone(ms.id)}
          initial={{ id: ms.id, start: ms.start, end: ms.end, capacity: ms.capacity === undefined ? '' : String(ms.capacity) }}
          idFixed
          ok={L.edit.save}
          onSubmit={(v) => save(v, close)}
          onCancel={close}
          after={<button type="button" disabled={e.busy} onClick={() => void remove(close)} className="justify-self-start text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink disabled:opacity-50">{L.edit.removeMilestone}</button>}
        /></div>
      )}
    </PopoverButton>
  );
}
