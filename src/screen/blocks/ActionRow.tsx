// A card of the action board and the now scene. Shows the ID, kind, status, SP and the question it is an option of, the name (up to 3 lines), and whose hands do it and in which milestone (ADR-0073, ADR-0074).
// The number of insights and links and whether it has details are in the detail panel: they do not decide whether to start it. Pressing it opens the details.
// note is a line added per scene ("needed first" on the now scene, which problem or goal it is under, etc.)

import type { ReactNode } from 'react';
import { FileText } from 'lucide-react';
import { isTeam } from '../../domain/levels';
import { useStore } from '../state/state';
import type { Action } from '../../domain/types';
import { AiMark, Badge, cx, StatusBadge } from '../parts/ui';
import { closed } from '../data/source';
import { L } from '../data/i18n';
import { Tip } from '../controls/controls';
import { notChosen, OptionMark } from './QuestionBlocks';

export function ActionRow({ a, note }: { a: Action; note?: ReactNode }) {
  const { m, sel, select } = useStore();
  const active = sel.k === 'action' && sel.id === a.id;
  return (
    <button
      type="button"
      id={`ar-${a.id}`}
      onClick={() => select({ k: 'action', id: a.id })}
      aria-pressed={active}
      className={cx(
        'grid w-full gap-1 rounded-xl border bg-surface px-4 py-3 text-left transition-colors',
        a.origin === 'ai' ? 'border-dashed' : 'border-solid',
        active ? 'border-ink shadow-[0_0_0_1px_var(--ink)]' : a.origin === 'ai' ? 'border-ai hover:border-ink2' : 'border-hair hover:border-axis',
        (closed(a.status) || notChosen(m, a.id)) && !active && 'opacity-60',
      )}
    >
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
        <Badge strong={a.kind === 'change'}>{L.actionKind[a.kind]}</Badge>
        <StatusBadge status={a.status} />
        {a.sp !== undefined && <SpBadge sp={a.sp} off={notChosen(m, a.id)} />}
        <OptionMark id={a.id} />
        {a.origin === 'ai' && <AiMark />}
        {a.groups?.map((g) => <Badge key={g} dashed>{g}</Badge>)}
      </span>
      <Tip text={a.name} full><span className="line-clamp-3 text-[14px] font-semibold leading-[1.6] [word-break:auto-phrase]">{a.name}</span></Tip>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tabular-nums text-ink2">
        <HandMark a={a} always />
        <span>{a.milestone ?? L.action.noMilestone}</span>
      </span>
      {note && <span className="min-w-0 text-[12px] leading-[1.6] text-ink2">{note}</span>}
    </button>
  );
}

// The mark of an action with details (Markdown with steps or diagrams)
export function DocMark() {
  return (
    <Tip text={L.doc.title}><span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-ink px-1.5 text-[12px] leading-5 text-ink">
      <FileText size={12} strokeWidth={2} />{L.doc.yes}
    </span></Tip>
  );
}

// The estimate (SP) badge. Only the number; the tooltip says what it counts. off strikes it through: an option not chosen adds no SP (ADR-0053)
export function SpBadge({ sp, off }: { sp: number; off?: boolean }) {
  return <Tip text={L.action.sp}><span className={cx('inline-block whitespace-nowrap rounded-md bg-sunken px-1.5 text-[12px] font-semibold leading-5 tabular-nums text-ink', off && 'line-through')}>{L.plan.sp(sp)}</span></Tip>;
}

// One row of an action (plan scene and home). Shows the status, ID, name (up to 2 lines) and SP. Pressing it opens the details
// onOpen is for opening from a place without a detail panel (home), moving to another scene
// option false leaves out the option mark (in the question's own panel, where it would repeat the question)
export function ActionLine({ a, note, onOpen, option = true }: { a: Action; note?: ReactNode; onOpen?: () => void; option?: boolean }) {
  const { m, sel, select } = useStore();
  const off = notChosen(m, a.id);
  const active = sel.k === 'action' && sel.id === a.id;
  return (
    <button
      type="button"
      onClick={() => { onOpen?.(); select({ k: 'action', id: a.id }); }}
      aria-pressed={active}
      className={cx('grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 rounded-lg px-2 py-1.5 text-left transition-colors', active ? 'bg-sunken shadow-[0_0_0_1px_var(--ink)]' : 'hover:bg-sunken', (closed(a.status) || off) && !active && 'opacity-60')}
    >
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
          <StatusBadge status={a.status} />
          {option && <OptionMark id={a.id} />}
          {a.origin === 'ai' && <AiMark />}
          <HandMark a={a} />
          {a.due && <span className="text-[12px] tabular-nums text-ink2">{L.plan.due(a.due)}</span>}
        </span>
        <Tip text={a.name} full><span className="mt-0.5 line-clamp-2 block text-[14px] leading-[1.55] [word-break:auto-phrase]">{a.name}</span></Tip>
        {note && <span className="block text-[12px] leading-[1.6] text-ink2">{note}</span>}
      </span>
      {a.sp !== undefined ? <SpBadge sp={a.sp} off={off} /> : <Tip text={L.action.sp}><span className="inline-block whitespace-nowrap rounded-md border border-dashed border-axis px-1.5 text-[12px] leading-[18px] text-ink2">{L.plan.unsized}</span></Tip>}
    </button>
  );
}

// Whose hands do an action (ADR-0071): team members' is marked with a dashed edge, so it is not told by color alone. always also names the user's own
export function HandMark({ a, always }: { a: Action; always?: boolean }) {
  if (!isTeam(a)) return always ? <span>{L.action.hands.self}</span> : null;
  return <span className="inline-block whitespace-nowrap rounded-md border border-dashed border-axis px-1.5 text-[12px] leading-[18px] text-ink2">{L.action.hands.team}</span>;
}
