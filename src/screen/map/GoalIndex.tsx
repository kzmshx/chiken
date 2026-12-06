// The entry of the action map grouped by goal (ADR-0072): a list of the goals, each with the problems, actions and SP under it that the filters keep.
// Pressing a goal focuses the map on it (ADR-0063); "Draw all goals" focuses on every goal in the order of the list. The problems bundled into no goal come last.
// With the milestone filter, the list holds only the goals with something in that milestone: actions the filters keep, or a budget there. The problems counted are those holding such actions
// Each card also reads the ledger of one milestone (ADR-0073): the one the milestone filter picks, else the one being planned. Its budget and SP, what it returns and the highest risk

import type { CSSProperties } from 'react';
import { useStore } from '../state/state';
import { NO_GOAL } from '../state/focus';
import { col } from '../data/color';
import { closed } from '../data/source';
import { L } from '../data/i18n';
import { goalColorIndex } from '../../domain/fixed-values';
import { GoalPill } from '../blocks/blocks';
import { Badge, cx, StatusBadge } from '../parts/ui';
import { Tip } from '../controls/controls';
import { ledgerOf, planningOn, plannedIn, type LedgerGoal } from '../../domain/levels';
import { NO_MILESTONE } from '../state/state';
import { frameGoalOf, mainGoal, MilestoneEmpty } from './groups';

export function GoalIndex() {
  const { m, sel, keepAction, visible, setMapGoal, setMapGoals, mapMilestone, today } = useStore();
  const msId = mapMilestone && mapMilestone !== NO_MILESTONE ? mapMilestone : planningOn([...m.d.milestones].sort((a, b) => a.start.localeCompare(b.start)), today, plannedIn(m.d))?.id;
  const led = msId ? ledgerOf(m.d, msId, m.tree, today) : undefined;
  // The goal holding what is selected (from a list, the panel or the URL) is marked, so it is clear which goal to press to see it
  const at = sel.k === 'root' ? undefined : frameGoalOf(m, 'id' in sel ? sel.id : sel.p) ?? (sel.k === 'goal' ? sel.id : undefined);
  // Each problem and action counts under the goal whose frame holds it: the main goal of its problem
  const rows = new Map<string, { problems: number; actions: number; sp: number }>();
  const row = (g: string) => rows.get(g) ?? (rows.set(g, { problems: 0, actions: 0, sp: 0 }), rows.get(g)!);
  const held = new Set<string>();
  for (const a of m.d.actions) {
    const pid = m.problemOf(a);
    if (!pid || !keepAction(a)) continue;
    held.add(pid);
    const r = row(mainGoal(m, pid) ?? NO_GOAL);
    r.actions++;
    r.sp += a.sp ?? 0;
  }
  for (const [pid] of m.problems) if (visible(pid) && (!mapMilestone || held.has(pid))) row(mainGoal(m, pid) ?? NO_GOAL).problems++;
  // A goal with nothing kept in the milestone picked leaves the list; one with a budget there stays, as the ledger reads it
  const inMs = (id: string) => !mapMilestone || (rows.get(id)?.actions ?? 0) > 0 || (mapMilestone !== NO_MILESTONE && led?.goals.some((x) => x.id === id && x.budget !== undefined));
  const all = m.d.goals.filter((g) => inMs(g.id));
  const goals = [...all.filter((g) => !closed(g.status)), ...all.filter((g) => closed(g.status))];
  const loose = inMs(NO_GOAL) && rows.has(NO_GOAL);
  const ids = [...goals.map((g) => g.id), ...(loose ? [NO_GOAL] : [])];
  if (mapMilestone && !ids.length) return <MilestoneEmpty milestone={mapMilestone} />;
  const counts = (id: string) => { const r = rows.get(id) ?? { problems: 0, actions: 0, sp: 0 }; return L.focus.counts(r.problems, r.actions, r.sp); };
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-6">
      <div className="mx-auto grid max-w-[1200px] gap-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold">{L.focus.indexTitle}</h2>
            <p className="mt-1 text-[12px] text-ink2">{L.focus.indexNote}</p>
          </div>
          <Tip text={L.focus.allTitle}><button type="button" onClick={() => setMapGoals(ids)} className="inline-flex h-8 items-center rounded-lg border border-hair px-3 text-[14px] text-ink2 hover:border-axis hover:text-ink">{L.focus.all}</button></Tip>
        </header>
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(280px,1fr))] items-stretch gap-3 p-0">
          {goals.map((g) => (
            <li key={g.id} className="grid">
              <button type="button" onClick={() => setMapGoal(g.id)} style={{ '--c': col(goalColorIndex(g)) } as CSSProperties}
                aria-current={at === g.id || undefined} className={cx('fl-area grid content-start gap-2 rounded-2xl border px-4 py-3 text-left transition-shadow hover:shadow-[0_0_0_2px_var(--ink)]', at === g.id && 'shadow-[0_0_0_2px_var(--ink)]', closed(g.status) && 'opacity-60')}>
                <span className="flex flex-wrap items-center gap-2"><GoalPill g={g} />{g.kind === 'keep' && <Badge>{L.goalKind[g.kind]}</Badge>}{g.status !== 'open' && <StatusBadge status={g.status} goal />}</span>
                <span className="text-[15px] font-bold leading-snug [word-break:auto-phrase]">{g.name}</span>
                <span className="text-[12px] tabular-nums text-ink2">{counts(g.id)}</span>
                {msId && <InMilestone ms={msId} row={led?.goals.find((x) => x.id === g.id)} />}
              </button>
            </li>
          ))}
          {loose && (
            <li className="grid">
              <button type="button" onClick={() => setMapGoal(NO_GOAL)} aria-current={at === NO_GOAL || undefined} className={cx('grid content-start gap-2 rounded-2xl border border-dashed border-hair bg-sunken/40 px-4 py-3 text-left transition-shadow hover:shadow-[0_0_0_2px_var(--ink)]', at === NO_GOAL && 'shadow-[0_0_0_2px_var(--ink)]')}>
                <span className="text-[15px] font-bold leading-snug">{L.group.noGoal}</span>
                <span className="text-[12px] text-ink2">{L.group.noGoalNote}</span>
                <span className="text-[12px] tabular-nums text-ink2">{counts(NO_GOAL)}</span>
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

// What a goal card reads off the ledger of the milestone: the budget and the SP, what it returns and the highest risk. Nothing planned says so
function InMilestone({ ms, row }: { ms: string; row?: LedgerGoal }) {
  if (!row) return <span className="border-t border-hair pt-2 text-[12px] text-ink2">{L.focus.notIn(ms)}</span>;
  return (
    <span className="grid gap-0.5 border-t border-hair pt-2 text-[12px] tabular-nums text-ink2">
      <span className="text-ink">{ms}{L.fmt.sep}{L.plan.yours(row.sp, row.budget)}</span>
      {(row.returns || row.risk) && (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {row.returns && <span className="font-semibold text-ink">{L.plan.returns(L.plan.span(row.returns.min, row.returns.max))}</span>}
          {row.risk && <Badge strong={row.risk === 'high'}>{L.plan.risk(L.risk[row.risk])}</Badge>}
        </span>
      )}
    </span>
  );
}
