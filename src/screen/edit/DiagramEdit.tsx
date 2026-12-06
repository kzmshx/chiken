// Edit mode on the action diagram (ADR-0080). Drag a line from the handle of an action card to an action that needs it first and write the reason,
// and add an action from the heading of a problem or approach frame. Writes go through the same commands as the CLI (link, action add).
// The forms float at the top of the diagram at the size of the screen, whatever its zoom. The drag lives in this layer, so moving the pointer does not redraw the diagram.
// Outside edit mode it draws the diagram alone

import { createContext, useContext, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { useEdit } from './edit';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { cx, IdPill } from '../parts/ui';
import { Tip } from '../controls/controls';
import { Buttons, ChildDraft, FIELD, keys } from './Drafts';
import { Handle, useReach, type Reaching } from './GoalEdit';

interface DiagramEditApi { reach: Pick<ReturnType<typeof useReach>, 'start' | 'startByKey'>; add: (parent: string) => void }
const Ctx = createContext<DiagramEditApi | null>(null);

export function DiagramEdit({ children }: { children: ReactNode }) {
  const e = useEdit();
  const { reaching, picked, start, startByKey, close } = useReach();
  const [adding, setAdding] = useState<string | null>(null);
  const api = useMemo(() => ({ reach: { start, startByKey }, add: (parent: string) => { close(); setAdding(parent); } }), [start, startByKey, close]);
  if (!e) return <>{children}</>;
  const float = 'absolute left-1/2 top-3 z-20 w-[min(460px,calc(100%-24px))] -translate-x-1/2 rounded-xl shadow-[0_8px_24px_var(--ring)]';
  return (
    <Ctx.Provider value={api}>
      <div className={cx('absolute inset-0', reaching && 'select-none')}>
        {children}
        {reaching && <ReachLine reaching={reaching} />}
        {reaching && <p className="pointer-events-none absolute left-1/2 top-3 z-20 m-0 -translate-x-1/2 rounded-md bg-ink px-2 py-0.5 text-[12px] font-semibold text-surface">{L.edit.reachHint}</p>}
        {picked && picked.from !== picked.to && <div className={float}><NeedsForm from={picked.from} to={picked.to} onClose={close} /></div>}
        {adding && !picked && <div className={float}><ChildDraft parent={adding} kind="action" onClose={() => setAdding(null)} /></div>}
      </div>
    </Ctx.Provider>
  );
}

// The handle on the right edge of an action card, to drag a line to an action that needs it first. Nothing outside edit mode
export function CardHandle({ id }: { id: string }) {
  const c = useContext(Ctx);
  return c ? <Handle id={id} kind="needs" on={false} start={c.reach.start} startByKey={c.reach.startByKey} /> : null;
}

// The entry in the heading of a problem or approach frame that adds an action under it. Nothing outside edit mode
export function AddActionButton({ parent }: { parent: string }) {
  const c = useContext(Ctx);
  const e = useEdit();
  if (!c || !e) return null;
  return (
    <Tip text={`${L.edit.newChild.action} ← ${parent}`}><button
      type="button"
      disabled={e.busy}
      aria-label={`${L.edit.newChild.action} ← ${parent}`}
      onClick={(ev) => { ev.stopPropagation(); c.add(parent); }}
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-dashed border-axis bg-surface px-2 text-[12px] font-normal text-ink2 hover:border-ink hover:text-ink"
    >
      <Plus size={12} aria-hidden />{L.edit.addChild.action}
    </button></Tip>
  );
}

// The line from the card dragged from to the pointer, or to the card under it, in screen coordinates
function ReachLine({ reaching }: { reaching: Reaching }) {
  const box = (id: string) => document.querySelector(`[data-drop="${CSS.escape(id)}"]`)?.getBoundingClientRect();
  const a = box(reaching.from);
  if (!a) return null;
  const b = reaching.over && reaching.over !== reaching.from ? box(reaching.over) : undefined;
  const [x1, y1] = [a.right, a.top + a.height / 2];
  const [x2, y2] = b ? [b.left, b.top + b.height / 2] : [reaching.x, reaching.y];
  const dx = Math.max(40, Math.abs(x2 - x1) / 2);
  return (
    <svg className="pointer-events-none fixed inset-0 z-30 size-full" aria-hidden="true">
      <path d={`M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`} fill="none" stroke="var(--ink)" strokeWidth={2} />
    </svg>
  );
}

// The reason of a link from the action dragged from (needed first) to the action it was dropped on. If they are linked already, it holds the reason and rewrites it
function NeedsForm({ from, to, onClose }: { from: string; to: string; onClose: () => void }) {
  const e = useEdit();
  const { m, select } = useStore();
  const now = m.d.actionLinks.find((l) => l.from === from && l.to === to)?.reason;
  const [reason, setReason] = useState(now ?? '');
  if (!e) return null;
  const r = reason.trim();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!r) return;
    if (await e.run(['link', '--from', from, '--to', to, '--kind=pre', `--reason=${r}`])) { onClose(); select({ k: 'action', id: to }); }
  };
  return (
    <form onSubmit={(ev) => void submit(ev)} onKeyDown={keys(onClose)} className="grid gap-2 rounded-xl border border-ink bg-surface p-3">
      <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-ink2"><IdPill code={from} /><span aria-hidden>→</span><IdPill code={to} /><span>{L.actionLinkKind.pre}</span></span>
      <textarea autoFocus rows={2} aria-label={L.edit.needsReason} placeholder={L.edit.needsReason} value={reason} onChange={(ev) => setReason(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <Buttons ok={L.edit.bind} disabled={e.busy || !r} onCancel={onClose} />
    </form>
  );
}
