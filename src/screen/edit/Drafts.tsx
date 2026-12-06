// Draft forms of edit mode. The fields and buttons shared by the drafts of the goal page (GoalEdit.tsx), and the drafts of the children of an item,
// added from its detail panel (ADR-0059): approaches, actions and questions under a problem, actions and questions under an approach, questions under a goal and actions under a keep goal.
// What is added on the screen is the user's (origin: self). Only the name and what is quick to decide are written here; insights, problems also moved and milestones are given afterwards in the panel

import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Plus } from 'lucide-react';
import { useEdit } from './edit';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { cx, IdPill } from '../parts/ui';
import { Select } from './EditControls';
import { ACTION_KIND } from '../data/source';
import { levelOf } from '../../domain/levels';
import type { ActionKind } from '../../domain/types';

export const FIELD = 'min-w-0 rounded-lg border border-hair bg-surface px-2 py-1.5 text-[13px] leading-[1.5] text-ink placeholder:text-ink2 hover:border-axis focus:border-ink focus:outline-none';
const BTN = 'inline-flex h-7 items-center rounded-lg px-2.5 text-[12px] disabled:opacity-50';

export function Buttons({ ok, disabled, onCancel }: { ok: string; disabled: boolean; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={onCancel} className={cx(BTN, 'border border-hair text-ink2 hover:text-ink')}>{L.edit.cancel}</button>
      <button type="submit" disabled={disabled} className={cx(BTN, 'bg-ink font-semibold text-surface')}>{ok}</button>
    </div>
  );
}

// Esc cancels. Enter (without Shift) sends
export const keys = (onCancel: () => void) => (ev: KeyboardEvent<HTMLElement>) => {
  if (ev.key === 'Escape') { ev.preventDefault(); onCancel(); }
  const t = ev.target;
  if (ev.key === 'Enter' && !ev.shiftKey && !ev.nativeEvent.isComposing && t instanceof HTMLTextAreaElement) { ev.preventDefault(); t.form?.requestSubmit(); }
};

export type Child = 'approach' | 'action' | 'question';
const SP = ['1', '2', '3'] as const;

// The entries to add children under parent, in the section where those children are listed. Pressing one opens its draft in place
export function ChildAdder({ parent, kinds }: { parent: string; kinds: Child[] }) {
  const e = useEdit();
  const [open, setOpen] = useState<Child | null>(null);
  if (!e || !kinds.length) return null;
  if (open) return <ChildDraft parent={parent} kind={open} onClose={() => setOpen(null)} />;
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {kinds.map((k) => (
        <button key={k} type="button" disabled={e.busy} onClick={() => setOpen(k)} className="inline-flex h-6 items-center gap-1 rounded-md border border-dashed border-axis px-2 text-[12px] text-ink2 hover:border-ink hover:text-ink disabled:opacity-50">
          <Plus size={12} aria-hidden />{L.edit.addChild[k]}
        </button>
      ))}
    </div>
  );
}

export function ChildDraft({ parent, kind, onClose }: { parent: string; kind: Child; onClose: () => void }) {
  const e = useEdit();
  const { select } = useStore();
  const [name, setName] = useState('');
  const [akind, setAKind] = useState<ActionKind>('try');
  const [sp, setSp] = useState<'' | (typeof SP)[number]>('');
  const [text, setText] = useState('');
  if (!e) return null;
  const level = levelOf(parent);
  if (level !== 'goal' && level !== 'problem' && level !== 'approach') return null;
  // The "why it may work" section is written for approaches, and for actions directly under a problem (action add writes it only there)
  const textOf = kind === 'question' ? { flag: 'criteria', label: L.edit.criteria } : kind === 'approach' || level === 'problem' ? { flag: 'why', label: L.edit.why } : null;
  const n = name.trim(), t = text.trim();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!n) return;
    const argv = [kind, 'add', `--name=${n}`, `--${level}=${parent}`, '--origin=self',
      ...(kind === 'action' ? [`--kind=${akind}`, ...(sp ? [`--sp=${sp}`] : [])] : []),
      ...(textOf && t ? [`--${textOf.flag}=${t}`] : [])];
    const made = await e.exec(argv);
    const id = (made.result as { id?: string } | undefined)?.id;
    if (!made.ok || !id) return;
    onClose();
    select({ k: kind, id });
  };
  return (
    <form onSubmit={(ev) => void submit(ev)} onKeyDown={keys(onClose)} className="mt-1 grid gap-2 rounded-xl border border-dashed border-ink bg-surface p-3">
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink"><Plus size={13} aria-hidden />{L.edit.newChild[kind]}<span aria-hidden className="font-normal text-ink2">←</span><IdPill code={parent} /></span>
      <input autoFocus aria-label={L.edit.childName[kind]} placeholder={L.edit.childName[kind]} value={name} onChange={(ev) => setName(ev.target.value)} className={cx(FIELD, 'font-semibold')} />
      {kind === 'action' && (
        <span className="flex flex-wrap gap-2">
          <Select label={L.edit.kind} value={akind} options={ACTION_KIND.map((k): [ActionKind, string] => [k, L.actionKind[k]])} onChange={setAKind} />
          <Select label={L.edit.sp} value={sp} placeholder={L.edit.spNone} options={SP.map((x): [(typeof SP)[number], string] => [x, `${x} SP`])} onChange={setSp} />
        </span>
      )}
      {textOf && <textarea rows={2} aria-label={textOf.label} placeholder={textOf.label} value={text} onChange={(ev) => setText(ev.target.value)} className={cx(FIELD, 'resize-y')} />}
      <Buttons ok={L.edit.add} disabled={e.busy || !n} onCancel={onClose} />
    </form>
  );
}
