// Edit mode on the goal page (ADR-0037). Drag a line from the handle of a strategy or goal card, and write the reason next to the target card to link them.
// Dragging from a strategy to the "new goal" drop sets up a goal with a draft card; dragging from a goal to the "new problem" drop adds a problem and bundles it. Either drag and release, or press and release and then press the target. Esc cancels.
// Outside edit mode it draws nothing. Writes go through the same commands as the CLI (tag, link, goal add --grounds)

import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Plus } from 'lucide-react';
import { useEdit } from './edit';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { cx, IdPill } from '../parts/ui';
import { Select } from './EditControls';
import { Tip } from '../controls/controls';

// Markers of the new goal and new problem drops and the draft cards (used in data-node and data-drop)
export const NEW_GOAL = '__new-goal';
export const NEW_PROBLEM = '__new-problem';
export const isNew = (id: string) => id === NEW_GOAL || id === NEW_PROBLEM;
// Whether dragging from a strategy to a goal (aim) or from a goal to a problem (goal)
export type Reach = 'aim' | 'goal';
export interface Reaching { from: string; kind: Reach; x: number; y: number; over?: string } // over: the target under the pointer. The line attaches to its left edge
export interface Picked { from: string; kind: Reach; to: string }

// Target cards carry data-drop (the ID) and data-drop-for (which kind of drag they are a target of)
export const dropProps = (id: string, kind: Reach) => ({ 'data-drop': id, 'data-drop-for': kind });

export function useReach() {
  const [reaching, setReaching] = useState<Reaching | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  // Handlers read the current state without waiting for a redraw (so the click after release does not pick up a finished drag)
  // pressed is whether the handle is held. moved is set only when moving while held (moving after press and release is the move before pressing the target)
  const cur = useRef<(Reaching & { sx: number; sy: number; pressed: boolean; moved: boolean }) | null>(null);
  const stop = useCallback(() => { cur.current = null; setReaching(null); }, []);
  const start = useCallback((from: string, kind: Reach, ev: ReactPointerEvent) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    cur.current = { from, kind, x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, pressed: true, moved: false };
    setPicked(null);
    setReaching({ from, kind, x: ev.clientX, y: ev.clientY });
  }, []);
  // When the handle is pressed with a key. From a strategy, show the draft card right away. From a goal, press the target with the pointer
  const startByKey = useCallback((from: string, kind: Reach, el: HTMLElement) => {
    if (kind === 'aim') { setPicked({ from, kind, to: NEW_GOAL }); return; }
    const r = el.getBoundingClientRect();
    cur.current = { from, kind, x: r.right, y: r.top, sx: r.right, sy: r.top, pressed: false, moved: false };
    setReaching({ from, kind, x: r.right, y: r.top });
  }, []);
  useEffect(() => {
    if (!reaching) return;
    const at = (x: number, y: number) => {
      const c = cur.current;
      const el = c && document.elementFromPoint(x, y)?.closest<HTMLElement>(`[data-drop][data-drop-for="${c.kind}"]`);
      return el?.dataset.drop;
    };
    const finish = (x: number, y: number) => {
      const c = cur.current;
      if (!c) return;
      const to = at(x, y);
      stop();
      if (to) setPicked({ from: c.from, kind: c.kind, to });
    };
    const move = (e: PointerEvent) => {
      const c = cur.current;
      if (!c) return;
      c.x = e.clientX; c.y = e.clientY;
      if (c.pressed && Math.hypot(e.clientX - c.sx, e.clientY - c.sy) > 6) c.moved = true;
      setReaching({ from: c.from, kind: c.kind, x: c.x, y: c.y, over: at(c.x, c.y) });
    };
    // Released after moving while held: link there. Released without moving: link at the next press
    const up = (e: PointerEvent) => {
      const c = cur.current;
      if (!c?.pressed) return;
      c.pressed = false;
      if (c.moved) finish(e.clientX, e.clientY);
    };
    const click = (e: MouseEvent) => {
      const c = cur.current;
      if (!c) return;
      if (!c.moved && (e.target as HTMLElement).closest('[data-handle]')) return; // The click of pressing and releasing the handle
      e.preventDefault();
      e.stopPropagation(); // Do not let it select the target card
      finish(e.clientX, e.clientY);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('click', click, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('click', click, true);
      window.removeEventListener('keydown', key);
    };
  }, [reaching !== null, stop]); // eslint-disable-line react-hooks/exhaustive-deps
  return { reaching, picked, start, startByKey, close: useCallback(() => setPicked(null), []) };
}

// The handle on the right edge of a card. Shown only on hover (and when selected with a key)
export function Handle({ id, kind, on, start, startByKey }: { id: string; kind: Reach; on: boolean } & Pick<ReturnType<typeof useReach>, 'start' | 'startByKey'>) {
  const e = useEdit();
  if (!e) return null;
  const label = kind === 'aim' ? L.edit.setGoal : L.edit.bindProblems;
  return (
    <Tip text={label}><button
      type="button"
      data-handle
      aria-label={label}
      disabled={e.busy}
      onPointerDown={(ev) => start(id, kind, ev)}
      onClick={(ev) => { if (ev.detail === 0) startByKey(id, kind, ev.currentTarget); }}
      className={cx('absolute -right-[11px] top-[17px] z-10 grid size-[22px] touch-none place-items-center rounded-full border border-ink bg-surface text-ink shadow-[0_1px_4px_var(--ring)] transition-opacity hover:bg-ink hover:text-surface focus-visible:opacity-100 group-hover:opacity-100', on ? 'opacity-100' : 'opacity-0')}
    >
      <Plus size={13} strokeWidth={2.5} aria-hidden />
    </button></Tip>
  );
}

// The new goal and new problem drops. Shown only while dragging, at the position the new item will take
export function NewDrop({ kind }: { kind: Reach }) {
  const id = kind === 'aim' ? NEW_GOAL : NEW_PROBLEM;
  return (
    <div data-node={id} {...dropProps(id, kind)} className="grid min-h-[64px] place-items-center rounded-xl border border-dashed border-ink px-3.5 py-2.5 text-center text-[12px] text-ink2 hover:bg-sunken">
      <span className="inline-flex items-center gap-1 font-semibold text-ink"><Plus size={13} aria-hidden />{kind === 'aim' ? L.edit.newGoal : L.edit.newProblem}</span>
      <span>{kind === 'aim' ? L.edit.newGoalDrop : L.edit.newProblemDrop}</span>
    </div>
  );
}

const FIELD = 'min-w-0 rounded-lg border border-hair bg-surface px-2 py-1.5 text-[13px] leading-[1.5] text-ink placeholder:text-ink2 hover:border-axis focus:border-ink focus:outline-none';
const BTN = 'inline-flex h-7 items-center rounded-lg px-2.5 text-[12px] disabled:opacity-50';

function Buttons({ ok, disabled, onCancel }: { ok: string; disabled: boolean; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={onCancel} className={cx(BTN, 'border border-hair text-ink2 hover:text-ink')}>{L.edit.cancel}</button>
      <button type="submit" disabled={disabled} className={cx(BTN, 'bg-ink font-semibold text-surface')}>{ok}</button>
    </div>
  );
}

// Esc cancels. Enter (without Shift) sends
const keys = (onCancel: () => void) => (ev: React.KeyboardEvent<HTMLElement>) => {
  if (ev.key === 'Escape') { ev.preventDefault(); onCancel(); }
  const t = ev.target;
  if (ev.key === 'Enter' && !ev.shiftKey && !ev.nativeEvent.isComposing && t instanceof HTMLTextAreaElement) { ev.preventDefault(); t.form?.requestSubmit(); }
};

// The reason field shown next to the target card. If already linked, it holds the current reason and is used to rewrite it. Goals and problems require a reason
export function ReasonForm({ picked, onClose }: { picked: Picked; onClose: () => void }) {
  const e = useEdit();
  const { m } = useStore();
  const goal = picked.kind === 'goal';
  const now = goal
    ? m.d.goalLinks.find((l) => l.goal === picked.from && l.problem === picked.to)?.reason
    : m.d.insightLinks.find((l) => l.insight === picked.from && l.to === picked.to)?.reason;
  const [reason, setReason] = useState(now ?? '');
  if (!e) return null;
  const r = reason.trim();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (goal && !r) return;
    const argv = goal ? ['link', '--from', picked.from, '--to', picked.to, `--reason=${r}`] : ['tag', picked.from, picked.to, ...(r ? [`--reason=${r}`] : [])];
    if (await e.run(argv)) onClose();
  };
  return (
    <form onSubmit={(ev) => void submit(ev)} onKeyDown={keys(onClose)} className="grid gap-2 rounded-xl border border-ink bg-surface p-3 shadow-[0_8px_24px_var(--ring)]">
      <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-ink2"><IdPill code={goal ? picked.from : picked.to} />{goal && <><span aria-hidden>→</span><IdPill code={picked.to} /></>}</span>
      <textarea autoFocus rows={2} aria-label={goal ? L.edit.bindReason : L.edit.aimReason} placeholder={goal ? L.edit.bindReason : L.edit.aimReason} value={reason} onChange={(ev) => setReason(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <Buttons ok={L.edit.bind} disabled={e.busy || (goal && !r)} onCancel={onClose} />
    </form>
  );
}

// The draft goal card. A goal set up from a strategy is the user's (origin: self), with status idea (the default of goal add)
export function GoalDraft({ from, onClose }: { from: string; onClose: () => void }) {
  const e = useEdit();
  const { select } = useStore();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'improve' | 'keep'>('improve');
  const [state, setState] = useState('');
  const [reason, setReason] = useState('');
  if (!e) return null;
  const n = name.trim();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!n) return;
    const st = state.trim();
    const made = await e.exec(['goal', 'add', `--name=${n}`, `--kind=${kind}`, '--origin=self', `--grounds=${from}`, ...(st ? [`--state=${st}`] : [])]);
    const id = (made.result as { id?: string } | undefined)?.id;
    if (!made.ok || !id) return;
    // The reason is written in a second write. If it fails, the goal and the link stay and only the reason is missing
    if (reason.trim()) await e.run(['tag', from, id, `--reason=${reason.trim()}`]);
    onClose();
    select({ k: 'goal', id });
  };
  return (
    <form data-node={NEW_GOAL} onSubmit={(ev) => void submit(ev)} onKeyDown={keys(onClose)} className="grid gap-2 rounded-xl border border-dashed border-ink bg-surface p-3">
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink"><Plus size={13} aria-hidden />{L.edit.newGoal}</span>
      <input autoFocus aria-label={L.edit.goalName} placeholder={L.edit.goalName} value={name} onChange={(ev) => setName(ev.target.value)} className={cx(FIELD, 'font-semibold')} />
      <Select label={L.edit.kind} value={kind} options={Object.entries(L.goalKind) as ['improve' | 'keep', string][]} onChange={setKind} className="justify-self-start" />
      <textarea rows={2} aria-label={L.edit.goalState} placeholder={L.edit.goalState} value={state} onChange={(ev) => setState(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <textarea rows={2} aria-label={L.edit.aimReason} placeholder={L.edit.aimReason} value={reason} onChange={(ev) => setReason(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <Buttons ok={L.edit.create} disabled={e.busy || !n} onCancel={onClose} />
    </form>
  );
}

// The draft problem card. A problem added from a goal is the user's (origin: self) and is bundled into that goal in the same write (a reason is required).
// Only the name, area and current state are written on the screen. Concerns and the user's view are written with "Open file" in the detail panel
export function ProblemDraft({ goal, onClose }: { goal: string; onClose: () => void }) {
  const e = useEdit();
  const { m, select } = useStore();
  const [name, setName] = useState('');
  const [area, setArea] = useState(m.d.areas[0]?.id ?? '');
  const [now, setNow] = useState('');
  const [reason, setReason] = useState('');
  if (!e) return null;
  const n = name.trim(), w = now.trim(), r = reason.trim();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!n || !w || !r || !area) return;
    const made = await e.exec(['problem', 'add', `--name=${n}`, `--area=${area}`, `--now=${w}`, '--origin=self', `--goal=${goal}`, `--reason=${r}`]);
    const id = (made.result as { id?: string } | undefined)?.id;
    if (!made.ok || !id) return;
    onClose();
    select({ k: 'problem', id });
  };
  return (
    <form data-node={NEW_PROBLEM} onSubmit={(ev) => void submit(ev)} onKeyDown={keys(onClose)} className="grid gap-2 rounded-xl border border-dashed border-ink bg-surface p-3">
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink"><Plus size={13} aria-hidden />{L.edit.newProblem}<span aria-hidden className="font-normal text-ink2">←</span><IdPill code={goal} /></span>
      <input autoFocus aria-label={L.edit.problemName} placeholder={L.edit.problemName} value={name} onChange={(ev) => setName(ev.target.value)} className={cx(FIELD, 'font-semibold')} />
      <Select label={L.edit.area} value={area} options={m.d.areas.map((a): [string, string] => [a.id, a.name])} onChange={setArea} className="justify-self-start" />
      <textarea rows={2} aria-label={L.edit.problemNow} placeholder={L.edit.problemNow} value={now} onChange={(ev) => setNow(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <textarea rows={2} aria-label={L.edit.bindReason} placeholder={L.edit.bindReason} value={reason} onChange={(ev) => setReason(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <Buttons ok={L.edit.add} disabled={e.busy || !n || !w || !r || !area} onCancel={onClose} />
    </form>
  );
}
