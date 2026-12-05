// Edit mode on the milestone page of the plan scene (story S12). Add a milestone, change the period, capacity, the SP kept back for interrupts and what for, what the team can give (ADR-0073)
// and whether it is a draft (ADR-0071), and remove one.
// Writes go through the same commands as the CLI (milestone add, set and rm). Their checks stop bad IDs and dates, start after end,
// overlaps and removing a milestone that actions or goal budgets use, and the edit toast shows why. Outside edit mode nothing is drawn

import { useState, type FormEvent, type ReactNode } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEdit } from './edit';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { cx, ICON } from '../parts/ui';
import { PopoverButton } from '../controls/controls';
import { suggestMilestone } from '../../domain/levels';
import type { Milestone } from '../../domain/types';

const FIELD = 'min-w-0 rounded-lg border border-hair bg-surface px-2 py-1.5 text-[13px] leading-[1.5] tabular-nums text-ink placeholder:text-ink2 hover:border-axis focus:border-ink focus:outline-none';
const BTN = 'inline-flex h-7 items-center rounded-lg px-2.5 text-[12px] disabled:opacity-50';

type Values = { id: string; start: string; end: string; capacity: string; reserve: string; reserveNote: string; teamCapacity: string; draft: boolean };
const valuesOf = (ms: Milestone): Values => ({ id: ms.id, start: ms.start, end: ms.end, capacity: ms.capacity === undefined ? '' : String(ms.capacity), reserve: ms.reserve === undefined ? '' : String(ms.reserve), reserveNote: ms.reserveNote ?? '',
  teamCapacity: ms.teamCapacity === undefined ? '' : Array.isArray(ms.teamCapacity) ? ms.teamCapacity.join('-') : String(ms.teamCapacity), draft: !!ms.draft });
const EMPTY = { capacity: '', reserve: '', reserveNote: '', teamCapacity: '', draft: false };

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
  const set = (k: Exclude<keyof Values, 'draft'>) => (ev: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: ev.target.value });
  const ready = !!(v.id.trim() && v.start && v.end);
  const submit = async (ev: FormEvent) => { ev.preventDefault(); if (ready) await onSubmit({ ...v, id: v.id.trim(), capacity: v.capacity.trim(), reserve: v.reserve.trim(), reserveNote: v.reserveNote.trim(), teamCapacity: v.teamCapacity.trim() }); };
  const label = (text: string, field: ReactNode) => <label className="grid gap-1 text-[12px] text-ink2">{text}{field}</label>;
  return (
    <form onSubmit={(ev) => void submit(ev)} onKeyDown={(ev) => { if (ev.key === 'Escape' && onCancel) onCancel(); }} className="grid w-[300px] max-w-full gap-2.5">
      <span className="text-[12px] font-semibold text-ink">{title}</span>
      {label(L.edit.msId, <input autoFocus={!idFixed} readOnly={idFixed} value={v.id} onChange={set('id')} className={cx(FIELD, 'font-semibold', idFixed && 'bg-sunken')} />)}
      <div className="grid grid-cols-2 gap-2">
        {label(L.edit.msStart, <input type="date" value={v.start} onChange={set('start')} className={FIELD} />)}
        {label(L.edit.msEnd, <input type="date" value={v.end} onChange={set('end')} className={FIELD} />)}
      </div>
      <div className="grid grid-cols-2 items-end gap-2">
        {label(L.edit.msCapacity, <input inputMode="decimal" autoFocus={idFixed} value={v.capacity} onChange={set('capacity')} placeholder={L.edit.msOptional} className={FIELD} />)}
        {label(L.edit.msReserve, <input inputMode="decimal" value={v.reserve} onChange={set('reserve')} placeholder={L.edit.msOptional} className={FIELD} />)}
      </div>
      {label(L.edit.msReserveNote, <input value={v.reserveNote} onChange={set('reserveNote')} placeholder={L.edit.msOptional} className={FIELD} />)}
      {label(L.edit.msTeamCapacity, <input value={v.teamCapacity} onChange={set('teamCapacity')} placeholder={L.edit.msTeamCapacityHint} className={FIELD} />)}
      <label className="flex items-start gap-2 text-[12px] text-ink2"><input type="checkbox" checked={v.draft} onChange={(ev) => setV({ ...v, draft: ev.target.checked })} className="mt-0.5" />{L.edit.msDraft}</label>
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
    const ok = await e.run(['milestone', 'add', '--id', v.id, '--start', v.start, '--end', v.end, ...(v.capacity ? ['--capacity', v.capacity] : []), ...(v.reserve ? ['--reserve', v.reserve] : []), ...(v.reserveNote ? ['--reserve-note', v.reserveNote] : []), ...(v.teamCapacity ? ['--team-capacity', v.teamCapacity] : []), ...(v.draft ? ['--draft'] : [])]);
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
      {(close) => <div className="p-3"><MilestoneForm title={L.edit.addMilestone} initial={{ ...s, ...EMPTY }} ok={L.edit.add} onSubmit={(v) => add(v, close)} onCancel={close} /></div>}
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
      <MilestoneForm title={L.edit.firstMilestone} initial={{ ...suggestMilestone([], today), ...EMPTY }} ok={L.edit.add} onSubmit={(v) => add(v)} />
    </div>
  );
}

// The period of the picked milestone. In edit mode, pressing it opens a form to change the period and capacity, with a button to remove it.
// Each changed field is written with its own milestone set; the first that fails stops the rest
export function MilestoneRange({ ms, children, onRemoved }: { ms: Milestone; children: ReactNode; onRemoved: () => void }) {
  const e = useEdit();
  if (!e) return <>{children}</>;
  const save = async (v: Values, close: () => void) => {
    const was = valuesOf(ms);
    // Moving later sets end first and moving earlier sets start first, so the period never runs backwards in between
    const order: (keyof Values)[] = [...(v.start > was.end ? ['end', 'start'] as const : ['start', 'end'] as const), 'capacity', 'reserve', 'reserveNote', 'teamCapacity', 'draft'];
    for (const k of order) if (v[k] !== was[k] && !(await e.run(['milestone', 'set', ms.id, k, String(v[k])]))) return;
    close();
  };
  const remove = async (close: () => void) => {
    if (!(await e.run(['milestone', 'rm', ms.id]))) return;
    close();
    onRemoved();
  };
  return (
    <PopoverButton label={L.edit.changeMilestone(ms.id)} title={L.edit.changeMilestone(ms.id)} button={<span className="inline-flex items-center gap-1.5">{children}<Pencil size={12} className="text-ink2" aria-hidden /></span>} className="inline-flex h-7 items-center rounded-md border border-dashed border-axis px-2 hover:border-ink hover:text-ink aria-expanded:border-ink">
      {(close) => (
        <div className="p-3"><MilestoneForm
          key={`${ms.id}:${ms.start}:${ms.end}:${ms.capacity ?? ''}:${ms.reserve ?? ''}:${ms.reserveNote ?? ''}:${String(ms.teamCapacity ?? '')}:${!!ms.draft}`}
          title={L.edit.changeMilestone(ms.id)}
          initial={valuesOf(ms)}
          idFixed
          ok={L.edit.save}
          onSubmit={(v) => save(v, close)}
          onCancel={close}
          after={<button type="button" disabled={e.busy} onClick={() => void remove(close)} className="mt-1 inline-flex items-center gap-1.5 justify-self-start border-t border-hair pt-3 text-[12px] text-ink2 hover:text-ink disabled:opacity-50"><Trash2 size={13} aria-hidden />{L.edit.removeMilestone}</button>}
        /></div>
      )}
    </PopoverButton>
  );
}
