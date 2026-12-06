// The milestone page of the plan scene (ADR-0031, ADR-0036). Pick a milestone (by default the one being planned: a draft, or the next one in the last month of the current one).
// The band shows the capacity, what is kept back for interrupts, what counts, what is left, planned and done SP (ADR-0071, ADR-0073). chiken counts your hands only (ADR-0076).
// Below it, a row per goal across the width, so goals are compared by the same figures in the same places: its SP against the budget, what it returns,
// and what is not settled before the returns (problems without hours, open questions). Under the figures, the actions in it on one line each (grouped by
// approach or problem, the groups flowing in two columns), the carry-over of that goal, and candidates not in yet. A row folds to its figures.
// Then what is under no goal, and the chains of prerequisites.
// A draft milestone says so in the band, with a button to take it; each carry-over action can be moved here or dropped.
// The ledger is read only from ledgerOf in src/domain/levels.ts, giving the same numbers as the check and the CLI (milestone ls). Exports handed to others compute it on the data after exclusion

import type { ReactNode } from 'react';
import { ArrowDownToLine, ChevronLeft, ChevronRight, ChevronsDownUp, ChevronsUpDown, CircleSlash, TriangleAlert } from 'lucide-react';
import { useStore } from '../state/state';
import type { Action, Goal, Milestone } from '../../domain/types';
import { ledgerOf, milestoneOn, plannedIn, planningOn, type Ledger, type MilestoneOn, type Range } from '../../domain/levels';
import { Chains } from './Chains';
import { L } from '../data/i18n';
import { notChosen, OptionMark } from '../blocks/QuestionBlocks';
import { GLink, ItemPill, PageSwitch } from '../blocks/blocks';
import { AiMark, Badge, CodePill, Columns, cx, FoldButton, ICON, IconButton, PageToolbar, StatusBadge } from '../parts/ui';
import { Choice, Tip } from '../controls/controls';
import { FirstMilestone, MilestoneAdder, MilestoneRange } from '../edit/MilestoneEdit';
import { useEdit } from '../edit/edit';

const OPEN = new Set(['idea', 'doing']);
const CLOSED = new Set(['done', 'dropped']);
// What of a list falls under a goal, and what under none
type ByGoal = { of: (goal: string) => Action[]; none: Action[] };

export function PlanView() {
  const { m, today, milestone, setMilestone } = useStore();
  const acts = (ids: string[]) => ids.map((id) => m.actionById.get(id)).filter((a): a is Action => !!a);
  const byGoal = (ids: string[]): ByGoal => { const xs = acts(ids); return { of: (g) => xs.filter((a) => m.tree.goalOf(a.id) === g), none: xs.filter((a) => !m.tree.goalOf(a.id)) }; };
  const list = [...m.d.milestones].sort((a, b) => a.start.localeCompare(b.start));
  const cur = milestoneOn(list, today, plannedIn(m.d));
  const ms = list.find((x) => x.id === milestone) ?? planningOn(list, today, plannedIn(m.d)) ?? list[list.length - 1];
  if (!ms) return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
      <PageToolbar><PageSwitch /></PageToolbar>
      <div className="grid content-start gap-4 p-8">
        <p className="text-ink2">{L.plan.noMilestones}</p>
        <FirstMilestone onAdded={setMilestone} />
      </div>
    </div>
  );
  const led = ledgerOf(m.d, ms.id, m.tree, today);
  // The carry-over and what is expected done before it starts go with their goal (ADR-0073); what is under no goal is listed after the goals
  const carry = byGoal(led.carryOver.actions);
  const ending = byGoal(led.ending.actions);
  const inLedger = new Set(led.goals.map((g) => g.id));
  // Goals with carry-over but nothing in this milestone get a column too, so their carry-over is not lost
  const carried = m.d.goals.filter((g) => !inLedger.has(g.id) && (carry.of(g.id).length || ending.of(g.id).length));
  // Also list goals with no budget or actions in this milestone that are still open (as places to put candidates)
  const others = m.d.goals.filter((g) => !inLedger.has(g.id) && !carried.includes(g) && g.status === 'open');
  return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
      <PageToolbar>
        <PageSwitch />
        <MilestonePicker list={list} value={ms} current={cur} onChange={setMilestone} />
        <MilestoneRange ms={ms} onRemoved={() => setMilestone(null)}><span className="text-[12px] tabular-nums text-ink2">{L.plan.range(ms.start, ms.end)}</span></MilestoneRange>
        <MilestoneAdder onAdded={setMilestone} />
      </PageToolbar>
      <div className="min-h-0 overflow-y-auto px-8 pb-16 pt-6">
        <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-8">
          <LedgerBand led={led} ms={ms} />
          <section>
            <GoalsHead ids={[...led.goals.map((row) => row.id), ...carried.map((g) => g.id)]} />
            {led.goals.length + carried.length ? (
              <div className="@container grid gap-3">
                <ColumnNames />
                {led.goals.map((row) => <GoalRow key={row.id} g={m.goalById.get(row.id)!} msId={ms.id} row={row} carry={carry.of(row.id)} ending={ending.of(row.id)} />)}
                {carried.map((g) => <GoalRow key={g.id} g={g} msId={ms.id} carry={carry.of(g.id)} ending={ending.of(g.id)} />)}
              </div>
            ) : <p className="rounded-xl border border-dashed border-axis p-6 text-center text-[14px] text-ink2">{L.plan.noGoals}</p>}
          </section>
          {led.outside.actions.length > 0 && (
            <section>
              <h2 className="mb-1 text-[16px] font-bold">{L.plan.outside}<span className="ml-2 text-[12px] font-normal tabular-nums text-ink2">{L.plan.sp(led.outside.sp)}</span></h2>
              <p className="mb-3 text-[12px] text-ink2">{L.plan.outsideNote}</p>
              <div className="rounded-2xl border border-hair bg-surface p-3">
                <Grouped actions={led.outside.actions.map((id) => m.actionById.get(id)!).filter(Boolean)} />
              </div>
            </section>
          )}
          <ActionSection title={L.plan.carryOver} note={L.plan.carryOverNote} acts={carry.none} trail={(a) => <CarryButtons a={a} msId={ms.id} />} />
          <ActionSection title={L.plan.ending} note={L.plan.endingNote} acts={ending.none} trail={(a) => <CarryButtons a={a} msId={ms.id} />} />
          <Chains msId={ms.id} />
          {others.length > 0 && (
            <section>
              <h2 className="mb-3 text-[14px] font-semibold text-ink2">{L.plan.otherGoals}</h2>
              <Columns min={280} gap={8} items={others.map((g) => ({ key: g.id, weight: 1, node: <GoalCard g={g} /> }))} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

// How to pick a milestone. Buttons to step back and forth, and a list of all in start order.
// Milestones in use cannot be removed and grow every quarter, so the shape keeps its width whatever the count
function MilestonePicker({ list, value, current, onChange }: { list: Milestone[]; value: Milestone; current?: MilestoneOn; onChange: (id: string) => void }) {
  const i = list.findIndex((x) => x.id === value.id);
  const name = (x: Milestone) => (current && x.id === current.milestone.id ? L.plan.on(x.id, current.when) : x.id);
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <IconButton label={L.plan.prev} disabled={i <= 0} onClick={() => onChange(list[i - 1].id)}><ChevronLeft {...ICON} /></IconButton>
      <span className="inline-flex">
        <Choice label={L.plan.milestone} value={value.id} options={list.map((x): [string, string] => [x.id, name(x)])} onChange={(v) => { if (v) onChange(v); }} className="inline-flex h-7 items-center gap-2 rounded-lg border border-hair bg-surface pl-3 pr-2.5 text-[14px] font-semibold tabular-nums text-ink hover:border-axis" />
      </span>
      <IconButton label={L.plan.next} disabled={i >= list.length - 1} onClick={() => onChange(list[i + 1].id)}><ChevronRight {...ICON} /></IconButton>
    </span>
  );
}

// A section of actions under no goal, apart from the goal columns: the carry-over and what is expected done before it starts (ADR-0071, ADR-0073). Nothing when empty
const spSum = (xs: Action[]) => xs.reduce((n, a) => n + (a.sp ?? 0), 0);
function ActionSection({ title, note, acts, trail }: { title: string; note: string; acts: Action[]; trail?: (a: Action) => ReactNode }) {
  if (!acts.length) return null;
  return (
    <section>
      <h2 className="mb-1 text-[16px] font-bold">{title}<span className="ml-2 text-[12px] font-normal tabular-nums text-ink2">{L.plan.sp(spSum(acts))}</span></h2>
      <p className="mb-3 text-[12px] text-ink2">{note}</p>
      <div className="rounded-2xl border border-hair bg-surface p-3">
        <Grouped actions={acts} trail={trail} />
      </div>
    </section>
  );
}

// What the carry-over offers, on each action left in an earlier milestone: move it here, or drop it. Only in edit mode.
// Icons with their words in the tip, at the right end of the line, so the name keeps the room
function CarryButtons({ a, msId }: { a: Action; msId: string }) {
  const edit = useEdit();
  if (!edit) return null;
  return (
    <span className="inline-flex shrink-0 gap-1">
      <IconButton label={L.plan.moveHere} disabled={edit.busy} onClick={() => void edit.run(['action', 'set', a.id, 'milestone', msId])}><ArrowDownToLine {...ICON} /></IconButton>
      <IconButton label={L.plan.drop} disabled={edit.busy} onClick={() => void edit.run(['action', 'set', a.id, 'status', 'dropped'])}><CircleSlash {...ICON} /></IconButton>
    </span>
  );
}

// The band of the milestone (ADR-0073): capacity, what is kept back for interrupts (and what for), the budgets, what counts against the capacity, what is left, planned and done SP.
// Without capacity, only the numbers
function LedgerBand({ led, ms }: { led: Ledger; ms: Milestone }) {
  const edit = useEdit();
  const cap = led.capacity;
  const reserve = led.reserve ?? 0;
  const over = led.remaining !== undefined && led.remaining < 0 ? -led.remaining : 0;
  // Each figure with what it adds up, under it, where the words alone do not tell two of them apart
  const tiles: [string, ReactNode, string?][] = [
    ...(cap !== undefined ? [[L.plan.capacity, L.plan.sp(cap)] as [string, ReactNode]] : []),
    ...(led.reserve !== undefined ? [[L.plan.reserve, L.plan.sp(led.reserve), led.reserveNote] as [string, ReactNode, string?]] : []),
    // The budgets show only where they differ from what counts (a goal's SP over its budget, or SP under no goal); the same number twice says nothing
    ...(led.budgets !== led.used ? [[L.plan.budgets, L.plan.sp(led.budgets), L.plan.budgetsNote] as [string, ReactNode, string]] : []),
    [L.plan.counted, L.plan.sp(led.used), L.plan.countedNote],
    ...(led.remaining !== undefined ? [[L.plan.remaining, L.plan.sp(led.remaining), L.plan.remainingNote] as [string, ReactNode, string]] : []),
    [L.plan.planned, L.plan.sp(led.sp), L.plan.plannedNote],
    ...(led.doneSp > 0 ? [[L.plan.done, L.plan.sp(led.doneSp)] as [string, ReactNode]] : []),
  ];
  return (
    <section className={cx('grid gap-4 rounded-2xl border bg-surface px-6 py-5', led.draft ? 'border-dashed border-ai' : 'border-hair')}>
      {led.draft && (
        <p className="flex flex-wrap items-center gap-2 text-[14px]">
          <Badge>{L.plan.draft}</Badge><span className="text-ink2">{L.plan.draftNote}</span>
          {edit && <button type="button" disabled={edit.busy} onClick={() => void edit.run(['milestone', 'set', ms.id, 'draft', 'false'])} className="ml-auto h-7 rounded-lg bg-ink px-3 text-[13px] font-semibold text-surface hover:opacity-90 disabled:opacity-50">{L.plan.take}</button>}
        </p>
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-x-6 gap-y-3">
        {tiles.map(([label, v, note]) => (
          <div key={label}>
            <span className="block text-[12px] text-ink2">{label}</span>
            <b className="block text-[20px] leading-tight tabular-nums">{v}</b>
            {note && <span className="mt-0.5 block text-[11px] leading-snug text-ink2">{note}</span>}
          </div>
        ))}
      </div>
      {cap !== undefined && cap > 0 ? (
        <div className="grid gap-2">
          <Stack label={L.plan.capacityParts} parts={[[L.plan.reserve, reserve, 'reserve'], [L.plan.counted, led.used, 'used']]} max={cap} />
          <Meter label={L.plan.planned} value={led.sp} done={led.doneSp} max={cap} />
        </div>
      ) : cap === undefined ? <p className="text-[12px] text-ink2">{edit ? L.plan.noCapacityEdit : L.plan.noCapacity}</p> : null}
      {over > 0 && <p className="inline-flex items-center gap-1.5 text-[14px] font-semibold"><TriangleAlert size={15} strokeWidth={2} aria-hidden />{L.plan.over(over)}</p>}
    </section>
  );
}

// A bar of parts laid end to end against the capacity (what is kept back, then what counts), each with its own fill and named in the legend under it, so the parts are not told by color alone.
// What exceeds the capacity stays inside the bar and is read from the numbers
function Stack({ label, parts, max }: { label: string; parts: [string, number, 'reserve' | 'used'][]; max: number }) {
  const total = parts.reduce((n, [, v]) => n + v, 0);
  const fill = { reserve: 'bg-[repeating-linear-gradient(135deg,var(--ink2)_0_2px,transparent_2px_6px)]', used: 'bg-ink2' };
  let at = 0;
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)_80px] items-center gap-3">
      <span className="text-[12px] text-ink2">{label}</span>
      <div className="grid gap-1">
        <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={total} className={cx('relative h-2 overflow-hidden rounded-full bg-hair', total > max && 'shadow-[0_0_0_1px_var(--ink)]')}>
          {parts.filter(([, v]) => v > 0).map(([name, v, kind]) => {
            const left = Math.min(100, (at / max) * 100);
            at += v;
            return <span key={name} className={cx('absolute inset-y-0', fill[kind])} style={{ left: `${left}%`, width: `${Math.max(0, Math.min(100, (at / max) * 100) - left)}%` }} />;
          })}
        </div>
        <span className="flex flex-wrap gap-x-4 text-[11px] text-ink2">
          {parts.filter(([, v]) => v > 0).map(([name, v, kind]) => <span key={name} className="inline-flex items-center gap-1.5"><span aria-hidden className={cx('inline-block h-2 w-3 rounded-sm', fill[kind])} />{name} {v}</span>)}
        </span>
      </div>
      <span className="text-right text-[12px] tabular-nums text-ink2">{total} / {max}</span>
    </div>
  );
}

// A horizontal bar with the capacity as full width. done fills the done part darker. What exceeds capacity stays inside the bar and is read from the numbers
export function Meter({ label, value, max, done, compact }: { label: string; value: number; max: number; done?: number; compact?: boolean }) {
  const pct = (n: number) => `${Math.min(100, (n / max) * 100)}%`;
  return (
    <div className={cx('grid items-center gap-3', compact ? 'grid-cols-[minmax(0,1fr)]' : 'grid-cols-[140px_minmax(0,1fr)_80px]')}>
      {!compact && <span className="text-[12px] text-ink2">{label}</span>}
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="relative h-2 overflow-hidden rounded-full bg-hair">
        <span className={cx('absolute inset-y-0 left-0 rounded-full', done !== undefined ? 'bg-axis' : 'bg-ink2', value > max && 'bg-ink')} style={{ width: pct(value) }} />
        {done !== undefined && done > 0 && <span className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: pct(done) }} />}
      </div>
      {!compact && <span className="text-right text-[12px] tabular-nums text-ink2">{value} / {max}</span>}
    </div>
  );
}

// A goal with no work in this milestone is a place to put candidates: its name and the candidates folded, a small card after the rows
function GoalCard({ g }: { g: Goal }) {
  const { m, sel } = useStore();
  const cands = m.tree.actionsUnder(g.id).filter((a) => !a.milestone && OPEN.has(a.status));
  const active = sel.k === 'goal' && sel.id === g.id;
  return (
    <article className={cx('grid gap-1 rounded-xl border border-dashed bg-surface px-2 py-2', active ? 'border-ink' : 'border-hair')}>
      <span className="flex min-w-0 items-baseline gap-2 px-2 text-[14px] font-semibold leading-snug"><GLink id={g.id} className="flex min-w-0" /></span>
      {cands.length > 0 ? (
        <details className="group grid gap-1">
          <Tip text={L.plan.candidatesNote}><summary className="cursor-pointer px-2 py-0.5 text-[12px] text-ink2 hover:text-ink">{L.fmt.withCount(L.plan.candidates, cands.length)}</summary></Tip>
          <Grouped actions={cands} />
        </details>
      ) : <p className="px-2 text-[12px] text-ink2">{L.plan.none}</p>}
    </article>
  );
}

// The four places of a goal row. Every row uses the same template, so a figure stands at the same place in each goal and reads down the rows like a table.
// A narrow view (the detail panel open) puts the goal on its own line above the three figures
const ROW = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-6 gap-y-3 @[860px]:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)]';
const GOAL_CELL = 'col-span-3 @[860px]:col-span-1';

// The rows start folded to their figures, so the goals read first as one table to compare; a row is opened to see what to cut.
// The key lg:<goal> in folded marks an opened row
// "By goal" with the controls that fold every row to its figures or open them all
function GoalsHead({ ids }: { ids: string[] }) {
  const { setFolded } = useStore();
  return (
    <div className="mb-3 flex items-center gap-2">
      <h2 className="text-[16px] font-bold">{L.plan.goals}</h2>
      {ids.length > 0 && (
        <span className="ml-auto flex items-center gap-1.5">
          <IconButton label={L.fold.byGoal} onClick={() => setFolded('lg:', [])}><ChevronsDownUp {...ICON} /></IconButton>
          <IconButton label={L.fold.openAll} onClick={() => setFolded('lg:', ids.map((id) => `lg:${id}`))}><ChevronsUpDown {...ICON} /></IconButton>
        </span>
      )}
    </div>
  );
}

// The names of the places, once above the rows
function ColumnNames() {
  return (
    <div className={cx(ROW, 'px-5 text-[12px] font-semibold text-ink2')} aria-hidden>
      <span className={cx(GOAL_CELL, 'hidden @[860px]:block pl-9')}>{L.plan.colGoal}</span>
      <span>{L.plan.colSp}</span>
      <span>{L.plan.colReturns}</span>
      <span>{L.plan.colOpen}</span>
    </div>
  );
}

// A goal in the milestone: its figures on one line (a row of the ledger), and under them what it holds. Folds to the figures
function GoalRow({ g, msId, row, carry, ending }: { g: Goal; msId: string; row?: Ledger['goals'][number]; carry: Action[]; ending: Action[] }) {
  const { m, sel, folded, toggleFold } = useStore();
  const acts = m.d.actions.filter((a) => a.milestone === msId && m.tree.goalOf(a.id) === g.id);
  const cands = m.tree.actionsUnder(g.id).filter((a) => !a.milestone && OPEN.has(a.status));
  const active = sel.k === 'goal' && sel.id === g.id;
  const open = folded.has(`lg:${g.id}`);
  const held = acts.length + carry.length + ending.length + cands.length > 0;
  return (
    <article className={cx('grid rounded-2xl border bg-surface', active ? 'border-ink' : 'border-hair')}>
      <header className={cx(ROW, 'items-start px-5 py-4')}>
        <div className={cx(GOAL_CELL, 'flex min-w-0 items-start gap-2')}>
          {held ? <span className="-ml-2 -mt-0.5"><FoldButton open={open} label={g.name} onToggle={() => toggleFold(`lg:${g.id}`)} /></span> : <span className="w-5 shrink-0" />}
          <span className="grid min-w-0 gap-1">
            <span className="text-[15px] font-bold leading-snug"><GLink id={g.id} className="flex w-full" /></span>
            {(g.kind === 'keep' || g.status !== 'open') && (
              <span className="flex flex-wrap items-center gap-2">
                {g.kind === 'keep' && <Badge>{L.goalKind[g.kind]}</Badge>}
                {g.status !== 'open' && <StatusBadge status={g.status} goal />}
              </span>
            )}
          </span>
        </div>
        <SpCell sp={row?.sp ?? 0} doneSp={row?.doneSp ?? 0} budget={row?.budget} over={row?.overBudget} left={row?.budgetLeft} />
        <ReturnsCell row={row} />
        <OpenCell row={row} />
      </header>
      {open && held && (
        <div className="grid gap-3 border-t border-hair px-5 pb-4 pt-3">
          {acts.length > 0 && <Grouped actions={acts} flow />}
          <SubList title={L.plan.carryOver} acts={carry} trail={(a) => <CarryButtons a={a} msId={msId} />} />
          <SubList title={L.plan.ending} acts={ending} trail={(a) => <CarryButtons a={a} msId={msId} />} />
          {cands.length > 0 && (
            <details className="group grid gap-1">
              <Tip text={L.plan.candidatesNote}><summary className="cursor-pointer py-1 text-[12px] font-semibold text-ink2 hover:text-ink">{L.fmt.withCount(L.plan.candidates, cands.length)}</summary></Tip>
              <Grouped actions={cands} flow />
            </details>
          )}
        </div>
      )}
    </article>
  );
}

// The SP against the budget, as the large figure of the row. Over the budget is a strong badge, so it stands out among the goals; budget left is a dashed one.
// The bar shows only where the budget and your SP part; where they are the same it would be full and say nothing (ADR-0073)
function SpCell({ sp, doneSp, budget, over, left }: { sp: number; doneSp: number; budget?: number; over?: number; left?: number }) {
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
        <b className="text-[20px] leading-none">{sp}</b>
        {budget !== undefined && budget !== sp && <span className="text-[14px] text-ink2">/ {budget}</span>}
        <span className="text-[12px] text-ink2">SP</span>
        {over ? <Tip text={L.plan.overBudget(over)}><span className="inline-flex items-center gap-1 self-center rounded-md bg-ink px-1.5 text-[12px] font-semibold leading-5 text-surface"><TriangleAlert size={12} strokeWidth={2} aria-hidden />{L.plan.overShort(over)}</span></Tip>
          : left ? <Tip text={L.plan.budgetLeft(left)}><span className="self-center"><Badge dashed>{L.plan.leftShort(left)}</Badge></span></Tip> : null}
      </span>
      {budget !== undefined && budget > 0 && budget !== sp && <Meter label={L.plan.budget} value={sp} done={doneSp} max={budget} compact />}
      {budget === undefined && <span className="text-[12px] text-ink2">{L.plan.noBudget}</span>}
      {doneSp > 0 && <span className="text-[12px] tabular-nums text-ink2">{L.plan.done} {doneSp}</span>}
    </div>
  );
}

// What a goal returns (ADR-0071, ADR-0073): the team's hours a week its open problems lose, as the figure, with the highest risk beside it;
// under them, smaller, the weeks its SP takes to pay back and the hours others lose (apart, never added to the team's)
const span = (r: Range) => L.plan.span(r.min, r.max);
function ReturnsCell({ row }: { row?: Ledger['goals'][number] }) {
  // Nothing there stays empty, not a dash, which would read as zero in a column of figures (ADR-0077)
  if (!row || (!row.returns && !row.outsideReturns && !row.risk)) return <span />;
  return (
    <div className="grid min-w-0 content-start gap-1 tabular-nums">
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        {row.returns && <Tip text={L.plan.returns(span(row.returns))}><b className="text-[16px] leading-tight">{L.plan.hoursAWeek(span(row.returns))}</b></Tip>}
        {row.risk && <span className="self-center"><Badge strong={row.risk === 'high'}>{L.plan.risk(L.risk[row.risk])}</Badge></span>}
      </span>
      {row.returns && row.overlap && <Tip text={L.plan.overlap}><span className="justify-self-start text-[12px] text-ink2">{L.plan.overlapShort}</span></Tip>}
      {row.payback && <span className="text-[12px] text-ink2">{L.plan.payback(span(row.payback))}</span>}
      {row.outsideReturns && <span className="text-[12px] text-ink2">{L.plan.others(span(row.outsideReturns))}</span>}
    </div>
  );
}

// What is not settled before the returns can be read: the problems whose hours are not filled in (never read as 0), and the open questions the actions wait on
function OpenCell({ row }: { row?: Ledger['goals'][number] }) {
  if (!row || (!row.noCost.length && !row.waitsOn.length)) return <span />;
  return (
    <div className="grid min-w-0 content-start gap-1.5 text-[12px] text-ink2">
      {row.noCost.length > 0 && <span className="flex flex-wrap items-center gap-1.5"><span className="mr-0.5">{L.plan.noCostShort}</span>{row.noCost.map((id) => <ProblemCode key={id} id={id} />)}</span>}
      {row.waitsOn.length > 0 && <span className="flex flex-wrap items-center gap-1.5"><span className="mr-0.5">{L.plan.waitsOnShort}</span>{row.waitsOn.map((id) => <ItemCode key={id} id={id} />)}</span>}
    </div>
  );
}

// The carry-over or what is expected done, inside the row of their goal, under a heading
function SubList({ title, acts, trail }: { title: string; acts: Action[]; trail?: (a: Action) => ReactNode }) {
  if (!acts.length) return null;
  return (
    <div className="grid gap-1">
      <h3 className="text-[12px] font-semibold text-ink2">{title}<span className="ml-2 font-normal tabular-nums">{L.plan.sp(spSum(acts))}</span></h3>
      <Grouped actions={acts} trail={trail} flow />
    </div>
  );
}

// The ID of a question or an action a goal's returns wait on, its name in the tip. Opens it
function ItemCode({ id }: { id: string }) {
  const { m, select } = useStore();
  const q = m.d.questions.find((x) => x.id === id);
  const a = q ? undefined : m.actionById.get(id);
  if (!q && !a) return null;
  return (
    <Tip text={(q ?? a)!.name}>
      <button type="button" onClick={() => select(q ? { k: 'question', id } : { k: 'action', id })} className="rounded-md border border-axis px-1.5 text-[12px] font-semibold leading-5 hover:border-ink">{id}</button>
    </Tip>
  );
}

// The ID of a problem, its name in the tip. Opens the problem, where its hours lost can be written
function ProblemCode({ id }: { id: string }) {
  const { m, select } = useStore();
  const r = m.problems.get(id);
  if (!r) return null;
  return <Tip text={r.p.name}><button type="button" onClick={() => select({ k: 'problem', id })} className="hover:opacity-80"><CodePill code={id} ci={r.ci} /></button></Tip>;
}

// Actions grouped by approach or problem, one line each. Those directly under a keep goal come first without a heading.
// flow lets the groups run in two columns where the row is wide, a group never split between them
function Grouped({ actions, trail, flow }: { actions: Action[]; trail?: (a: Action) => ReactNode; flow?: boolean }) {
  const { m } = useStore();
  const keyOf = (a: Action) => a.approach ?? m.problemOf(a) ?? '';
  const keys = [...new Set(actions.map(keyOf))].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : 0));
  return (
    <div className={cx(flow ? 'gap-x-8 @[860px]:columns-2 [&>*]:mb-2.5' : 'grid gap-2.5')}>
      {keys.map((k) => {
        const list = actions.filter((a) => keyOf(a) === k);
        return (
          <div key={k || '_'} className="grid break-inside-avoid gap-0.5">
            {k && <GroupHead id={k} sp={spSum(list)} />}
            <div className="grid">
              {/* What a line offers (move here, drop) stands at its right end, so it does not take a line of its own */}
              {list.map((a) => <div key={a.id} className="flex min-w-0 items-center gap-2"><PlanLine a={a} />{trail?.(a)}</div>)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// The approach or problem a group of actions is under: its ID and name on one line, and the SP of the group
function GroupHead({ id, sp }: { id: string; sp: number }) {
  const { m, sel, select } = useStore();
  const ap = m.approachById.get(id);
  const name = ap?.name ?? m.problems.get(id)?.p.name ?? id;
  const active = (sel.k === 'approach' || sel.k === 'problem') && sel.id === id;
  return (
    <div className="flex min-w-0 items-center gap-2 px-1 py-0.5">
      <Tip text={name} full>
        <button type="button" onClick={() => select({ k: ap ? 'approach' : 'problem', id })} className={cx('flex min-w-0 items-center gap-2 rounded-md text-left text-[12px] font-semibold text-ink2 hover:text-ink', active && 'text-ink')}>
          <ItemPill id={id} /><span className="truncate">{name}</span>
        </button>
      </Tip>
      {ap && <OptionMark id={id} />}
      <span className="ml-auto shrink-0 text-[12px] tabular-nums text-ink2">{L.plan.sp(sp)}</span>
    </div>
  );
}

// An action on one line: ID, status when not the default, the name cut to the line (the whole name in the tip), and its SP at the right end
function PlanLine({ a }: { a: Action }) {
  const { m, sel, select } = useStore();
  const active = sel.k === 'action' && sel.id === a.id;
  const off = notChosen(m, a.id);
  return (
    <button
      type="button"
      onClick={() => select({ k: 'action', id: a.id })}
      aria-pressed={active}
      className={cx('grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-1 py-1 text-left transition-colors', active ? 'bg-sunken shadow-[0_0_0_1px_var(--ink)]' : 'hover:bg-sunken', (CLOSED.has(a.status) || off) && !active && 'opacity-60')}
    >
      <ItemPill id={a.id} />
      <span className="flex min-w-0 items-center gap-1.5">
        {a.status !== 'idea' && <StatusBadge status={a.status} />}
        <Tip text={a.name} full><span className="truncate text-[14px] leading-[1.5]">{a.name}</span></Tip>
        {a.origin === 'ai' && <AiMark />}
        {a.due && <span className="shrink-0 text-[12px] tabular-nums text-ink2">{L.plan.due(a.due)}</span>}
      </span>
      <span className={cx('text-right text-[12px] tabular-nums', a.sp !== undefined ? 'text-ink' : 'text-ink2', off && 'line-through')}>{a.sp ?? '-'}</span>
    </button>
  );
}
