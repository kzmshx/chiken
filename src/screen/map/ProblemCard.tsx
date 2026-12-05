// A problem card. The same on the board and the map. compact is the fixed-height form for the map; its bottom row stays on one line so the card never overflows its height.
// The bottom row shows the number of insights and actions and the priority inputs (strategy insights, earlier and later problems. ADR-0035).

import { ArrowRightFromLine, ArrowRightToLine, Compass, Lightbulb, ListChecks } from 'lucide-react';
import { useStore } from '../state/state';
import { type PRef } from '../data/map';
import { AiMark, CodePill, cx, StatusBadge } from '../parts/ui';
import { closed } from '../data/source';
import { L } from '../data/i18n';
import { Tip } from '../controls/controls';

export function ProblemCard({ r, dim, ring, compact, className }: { r: PRef; dim?: boolean; ring?: boolean; compact?: boolean; className?: string }) {
  const { m, sel, select, setHover } = useStore();
  const active = (sel.k === 'problem' && sel.id === r.p.id) || (sel.k === 'cell' && sel.p === r.p.id);
  const nh = m.insightsOf(r.p.id).length;
  const nc = m.actionsOf(r.p.id).length + m.actionsAlso(r.p.id).length;
  const nDown = m.below(r.p.id).size;
  const nUp = m.above(r.p.id).size;
  const nStrategy = m.weight(r.p.id).strategy.length;
  return (
    <button
      type="button"
      id={`pc-${r.p.id}`}
      onClick={() => select({ k: 'problem', id: r.p.id })}
      onMouseEnter={() => setHover(r.p.id)}
      onMouseLeave={() => setHover(null)}
      aria-pressed={active}
      className={cx(
        'grid w-full grid-rows-[auto_1fr_auto] content-between gap-1.5 rounded-xl border bg-surface px-4 py-3 text-left transition-[opacity,border-color,box-shadow]',
        r.p.origin === 'self' ? 'border-solid' : 'border-dashed',
        active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : ring ? 'border-ink2 bg-sunken' : r.p.origin === 'self' ? 'border-axis/70' : 'border-ai',
        !active && 'hover:border-ink hover:shadow-[0_2px_10px_var(--ring)]',
        !active && (closed(r.p.status) ? 'opacity-60' : dim && 'opacity-70'),
        compact ? 'h-[148px]' : 'min-h-[124px]',
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-2 overflow-hidden">
        <CodePill code={r.p.id} ci={r.ci} />
        {r.p.origin !== 'self' && <AiMark />}
        <StatusBadge status={r.p.status} />
      </span>
      <Tip text={r.p.name} full><span className={cx('text-[14px] font-semibold leading-[1.5] [word-break:auto-phrase]', compact ? 'line-clamp-3 h-[63px] overflow-hidden' : 'line-clamp-3')}>{r.p.name}</span></Tip>
      <span className={cx('flex items-center text-[12px] tabular-nums text-ink2', compact ? 'flex-nowrap gap-x-2.5 overflow-hidden' : 'flex-wrap gap-x-3 gap-y-1')}>
        <Tip text={L.problem.insightsTitle(nh)}><span className="inline-flex items-center gap-1"><Lightbulb size={13} strokeWidth={2} />{compact ? nh : L.count.insights(nh)}</span></Tip>
        <Tip text={L.problem.actionsTitle(nc)}><span className="inline-flex items-center gap-1"><ListChecks size={13} strokeWidth={2} />{compact ? nc : L.count.actions(nc)}</span></Tip>
        {nStrategy > 0 && <Tip text={L.problem.strategyTitle(nStrategy)}><span className="inline-flex items-center gap-1 font-semibold text-ink" aria-label={L.problem.strategyTitle(nStrategy)}><Compass size={13} strokeWidth={2} />{nStrategy}</span></Tip>}
        {nUp > 0 && <Tip text={L.problem.upTitle(nUp)}><span className="inline-flex items-center gap-1" aria-label={L.problem.upLabel(nUp)}><ArrowRightToLine size={13} strokeWidth={2} />{nUp}</span></Tip>}
        {nDown > 0 && <Tip text={L.problem.downTitle(nDown)}><span className="inline-flex items-center gap-1" aria-label={L.problem.downLabel(nDown)}><ArrowRightFromLine size={13} strokeWidth={2} />{nDown}</span></Tip>}
      </span>
    </button>
  );
}
