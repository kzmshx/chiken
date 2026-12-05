// The problem list. A table of rows per goal (the default) or per area (ADR-0051). The columns are what a plan is weighed on (ADR-0035, ADR-0073, ADR-0074): strategy insights,
// the hours a week the team loses (cost), the risk, the SP in the milestone (the one the filter picks, else the one being planned, as on the plan scene) and the SP not done yet.
// Earlier and later problems and the review progress are in the detail panel and on the map, not here.
// By goal, a problem is under its main goal only, and its other goals are marked after its name; problems bundled into no goal come last (stories S03, S09).
// Pressing a column heading sorts by that input, most first, in one table across the groups. Pressing again goes back to the groups. The grounds column sorts by most insights without a reason.

import { useEffect } from 'react';
import { ArrowDown } from 'lucide-react';
import { NO_MILESTONE, useStore, type PSort } from '../state/state';
import { costRange, isTeam, plannedIn, planningOn } from '../../domain/levels';
import type { Action } from '../../domain/types';
import { ViewBar } from './ViewBar';
import { AiMark, CodePill, cx, FoldHead, IdPill, reveal, ROW_ON, StatusBadge } from '../parts/ui';
import { mainGoal, useProblemGroups } from './groups';
import { closed } from '../data/source';
import { L } from '../data/i18n';
import type { Model, PRef } from '../data/map';
import { Tip } from '../controls/controls';

// When the table is narrow (the detail panel open on a small screen), only SP and grounds stay next to the name, so the name is not cut into a sliver.
// Strategy, cost and risk go when narrow. English headings are long, so the strategy column is wider
const cols = () => cx('grid grid-cols-[48px_minmax(0,1fr)_88px_64px] items-start gap-x-3', L.lang === 'en' ? '@[640px]:grid-cols-[48px_minmax(0,1fr)_64px_72px_56px_88px_64px]' : '@[640px]:grid-cols-[48px_minmax(0,1fr)_40px_72px_48px_88px_64px]');
// The problem a question belongs to, directly or through its approach. A question on a goal has none
function questionProblem(m: Model, id: string): string | null {
  const q = m.questionById.get(id);
  return q?.problem ?? (q?.approach ? m.approachById.get(q.approach)?.problem ?? null : null);
}

const WIDE = (s: PSort) => s === 'strategy' || s === 'cost' || s === 'risk';
const RISK_RANK = { high: 3, medium: 2, low: 1 } as const;

export function ProblemListView() {
  const { m, sel, folded, toggleFold, setFolded, psort, setPSort, groupBy } = useStore();
  const msSp = useMilestoneSp();
  // The row of the selection: the problem itself, or the problem an approach or a question belongs to, so the list shows where it lives
  const focus = sel.k === 'problem' ? sel.id : sel.k === 'cell' ? sel.p : sel.k === 'approach' ? m.approachById.get(sel.id)?.problem ?? null : sel.k === 'question' ? questionProblem(m, sel.id) : null;
  useEffect(() => {
    if (focus) reveal(document.getElementById(`pl-${focus}`));
  }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useProblemGroups({ goal: 'bg:', area: 'ba:' });
  const total = groups.reduce((n, g) => n + g.list.length, 0);
  const key = (r: PRef) => {
    if (psort === 'cost') return r.p.cost === undefined ? -1 : costRange(r.p.cost).max;
    if (psort === 'risk') return r.p.risk ? RISK_RANK[r.p.risk] : 0;
    if (psort === 'msSp') return msSp.of(r.p.id);
    const w = m.weight(r.p.id);
    return psort === 'sp' ? w.sp : psort === 'strategy' ? w.strategy.length : 0;
  };
  const sorted = psort ? groups.flatMap((g) => g.list).sort((a, b) => key(b) - key(a) || a.p.id.localeCompare(b.p.id)) : [];
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-4">
      <div className="mx-auto grid max-w-[980px] gap-8">
        <ViewBar
          count={<span className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-[12px] tabular-nums text-ink2"><span>{L.fmt.count(total)}</span><span className="min-w-0 truncate">{L.plist.legend}</span></span>}
          onFold={psort ? undefined : () => setFolded(groupBy === 'goal' ? 'bg:' : 'ba:', groups.map((g) => g.key))}
          onOpen={psort ? undefined : () => setFolded(groupBy === 'goal' ? 'bg:' : 'ba:', [])}
          foldLabel={groupBy === 'goal' ? L.fold.byGoal : L.fold.byArea}
        />
        {psort ? (
          <section>
            <p className="flex flex-wrap items-baseline gap-3 text-[14px] text-ink2">
              {L.plist.sorted(colName(psort, msSp.id))}
              <button type="button" onClick={() => setPSort(null)} className="text-[12px] underline decoration-axis underline-offset-4 hover:text-ink">{L.plist.unsort}</button>
            </p>
            <Table list={sorted} focus={focus} className="mt-2" />
          </section>
        ) : groups.map(({ key, label, head, note, list }) => {
          const open = !folded.has(key);
          return (
            <section key={key}>
              <FoldHead open={open} onToggle={() => toggleFold(key)} label={label} count={<span className="shrink-0 text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(list.length)}</span>} className="text-[16px] font-bold">
                {head}
              </FoldHead>
              {open && note && <p className="ml-10 mt-1 text-[12px] text-ink2">{note}</p>}
              {open && <Table list={list} focus={focus} className="ml-10 mt-2" />}
            </section>
          );
        })}
      </div>
    </div>
  );
}

// The milestone whose SP the list shows: the one the milestone filter picks, else the one being planned (a draft, or the next one in the last month of the current one). of(pid) is the SP of the actions of the problem in it
function useMilestoneSp() {
  const { m, today, mapMilestone } = useStore();
  const ms = mapMilestone && mapMilestone !== NO_MILESTONE ? mapMilestone : planningOn([...m.d.milestones].sort((a, b) => a.start.localeCompare(b.start)), today, plannedIn(m.d))?.id;
  const sum = (xs: Action[]) => xs.reduce((n, a) => n + (a.sp ?? 0), 0);
  const inMs = (pid: string) => (ms ? m.actionsOf(pid).filter((a) => a.milestone === ms && a.status !== 'dropped') : []);
  // Your SP and the team's apart, as on the plan scene: only yours is taken from the capacity (ADR-0073). Sorting goes by yours
  const split = (pid: string) => { const xs = inMs(pid); return { self: sum(xs.filter((a) => !isTeam(a))), team: sum(xs.filter(isTeam)) }; };
  return { id: ms, of: (pid: string) => split(pid).self, split };
}

// The heading word, the sort word and the tip of each column
const colHead = (s: PSort, ms?: string) => ({ strategy: L.plist.strategy, cost: L.plist.cost, risk: L.plist.risk, msSp: ms ? L.plist.msSp(ms) : L.plist.msSpNone, sp: L.plist.sp })[s];
const colName = (s: PSort, ms?: string) => colHead(s, ms);
const colTitle = (s: PSort) => ({ strategy: L.plist.strategyTitle, cost: L.plist.costTitle, risk: L.plist.riskTitle, msSp: L.plist.msSpTitle, sp: L.plist.spTitle })[s];

function Table({ list, focus, className }: { list: PRef[]; focus: string | null; className?: string }) {
  const { m, select, setHover, psort, setPSort, groupBy } = useStore();
  const msSp = useMilestoneSp();
  return (
    <div className={cx('@container overflow-hidden rounded-xl border border-hair bg-surface', className)}>
      <div className={cx(cols(), 'border-b border-hair bg-sunken px-4 py-1.5 text-[12px] font-semibold text-ink2')}>
        <span>ID</span><span>{L.noun.problems}</span>
        {(['strategy', 'cost', 'risk', 'msSp', 'sp'] as const).map((s) => (
          <Tip key={s} text={`${colTitle(s)}\n${L.plist.sortBy(colName(s, msSp.id))}`}><button
            type="button"
            aria-pressed={psort === s}
            onClick={() => setPSort(psort === s ? null : s)}
            className={cx('items-center justify-end gap-0.5 whitespace-nowrap text-right hover:text-ink', WIDE(s) ? 'hidden @[640px]:inline-flex' : 'inline-flex', psort === s && 'text-ink')}
          >
            {psort === s && <ArrowDown size={12} strokeWidth={2.5} aria-hidden />}{colHead(s, msSp.id)}
          </button></Tip>
        ))}
      </div>
      {list.map((r) => {
        const active = focus === r.p.id;
        const w = m.weight(r.p.id);
        const cost = r.p.cost !== undefined ? costRange(r.p.cost) : undefined;
        const inMs = msSp.split(r.p.id);
        // By goal, the goals other than the one it is listed under. In one sorted table, every goal it is bundled into
        const main = mainGoal(m, r.p.id);
        const marks = groupBy === 'goal' ? m.goalLinksOf(r.p.id).map((l) => l.goal).filter((g) => psort || g !== main) : [];
        return (
          <button
            key={r.p.id}
            id={`pl-${r.p.id}`}
            type="button"
            aria-pressed={active}
            onClick={() => select({ k: 'problem', id: r.p.id })}
            onMouseEnter={() => setHover(r.p.id)}
            onMouseLeave={() => setHover(null)}
            className={cx(cols(), 'w-full border-b border-hair px-4 py-2.5 text-left transition-colors last:border-b-0', active ? ROW_ON : 'hover:bg-sunken', closed(r.p.status) && !active && 'opacity-60')}
          >
            <span className="flex h-[22px] items-center"><CodePill code={r.p.id} ci={r.ci} /></span>
            <Tip text={r.p.name} full><span className={cx('line-clamp-2 min-w-0 text-[14px] leading-[22px] [word-break:auto-phrase]', active && 'font-semibold')}>
              {r.p.name}{r.p.origin === 'ai' && <AiMark className="ml-1.5 align-[-2px]" />}{r.p.status !== 'open' && <span className="ml-1.5 inline-block align-[-1px]"><StatusBadge status={r.p.status} /></span>}
              {marks.map((g) => <Tip key={g} text={psort ? (m.goalById.get(g)?.name ?? g) : L.group.alsoGoal(g)}><span className="ml-1.5 inline-block align-[-1px]"><IdPill code={g} className="font-semibold text-ink2" /></span></Tip>)}
            </span></Tip>
            <span className={cx('hidden h-[22px] items-center justify-end text-[12px] tabular-nums @[640px]:flex', w.strategy.length ? 'text-ink' : 'text-ink2')}>{w.strategy.length}</span>
            <span className={cx('hidden h-[22px] items-center justify-end text-[12px] tabular-nums @[640px]:flex', cost ? 'text-ink' : 'text-ink2')}>{cost ? L.plan.span(cost.min, cost.max) : '-'}</span>
            <span className={cx('hidden h-[22px] items-center justify-end text-[12px] @[640px]:flex', r.p.risk === 'high' ? 'font-semibold text-ink' : r.p.risk ? 'text-ink' : 'text-ink2')}>{r.p.risk ? L.risk[r.p.risk] : '-'}</span>
            <Tip text={inMs.team ? L.plist.msSpSplit(inMs.self, inMs.team) : L.plist.msSpTitle}><span className={cx('flex h-[22px] items-center justify-end gap-0.5 text-[12px] tabular-nums', inMs.self ? 'text-ink' : 'text-ink2')}>
              {inMs.self}{inMs.team > 0 && <span className="text-ink2">+{inMs.team}</span>}
            </span></Tip>
            <Tip text={L.plist.spTitle}><span className="flex h-[22px] items-center justify-end gap-0.5 text-[12px] tabular-nums text-ink">
              {w.sp}{w.unsized > 0 && <span className="text-ink2">+{w.unsized}</span>}
            </span></Tip>
          </button>
        );
      })}
    </div>
  );
}
