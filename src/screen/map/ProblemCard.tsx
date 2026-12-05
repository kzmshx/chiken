// A problem card. The same on the board and the map. compact is the fixed-height form for the map; its bottom row stays on one line so the card never overflows its height.
// The bottom row shows what a plan weighs (ADR-0073): the hours a week the team loses and the risk, then the number of insights and actions.
// Earlier and later problems are read from the lines of the map, so they are not counted here (ADR-0074)

import { Lightbulb, ListChecks } from 'lucide-react';
import { costRange } from '../../domain/levels';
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
  const cost = r.p.cost !== undefined ? costRange(r.p.cost) : undefined;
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
        {cost && <Tip text={L.plist.costTitle}><span className="font-semibold text-ink">{L.plan.hoursAWeek(L.plan.span(cost.min, cost.max))}</span></Tip>}
        {r.p.risk && <Tip text={L.plist.riskTitle}><span className={cx('shrink-0 rounded-md border px-1.5 leading-5', r.p.risk === 'high' ? 'border-ink font-semibold text-ink' : 'border-axis')}>{L.plan.risk(L.risk[r.p.risk])}</span></Tip>}
        <Tip text={L.problem.insightsTitle(nh)}><span className="inline-flex items-center gap-1" aria-label={L.problem.insightsTitle(nh)}><Lightbulb size={13} strokeWidth={2} aria-hidden />{compact ? nh : L.count.insights(nh)}</span></Tip>
        <Tip text={L.problem.actionsTitle(nc)}><span className="inline-flex items-center gap-1" aria-label={L.problem.actionsTitle(nc)}><ListChecks size={13} strokeWidth={2} aria-hidden />{compact ? nc : L.count.actions(nc)}</span></Tip>
      </span>
    </button>
  );
}
