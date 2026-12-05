// The milestone page of the plan scene (ADR-0031, ADR-0036). Pick a milestone (by default the one being planned: a draft, or the next one in the last month of the current one); a band shows capacity, allocation to goals, what is left, and SP planned, SP done and hours spent.
// Below it, a column per goal with the budget and planned SP, what it returns (ADR-0071), the actions in it (grouped by approach or problem), and candidates not in yet.
// Then the column outside goals, team members' work (not in the capacity) and the carry-over from earlier milestones. A draft milestone says so in the band, with a button to take it; each carry-over action can be moved here or dropped.
// The ledger is read only from ledgerOf in src/domain/levels.ts, giving the same numbers as the check and the CLI (milestone ls). Exports handed to others compute it on the data after exclusion

import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import { useStore } from '../state/state';
import type { Action, Goal, Milestone } from '../../domain/types';
import { isTeam, ledgerOf, milestoneOn, plannedIn, planningOn, type Ledger, type MilestoneOn, type Range } from '../../domain/levels';
import { L } from '../data/i18n';
import { ActionLine } from '../blocks/ActionRow';
import { ApLink, GLink, PageSwitch, PLink } from '../blocks/blocks';
import { Badge, CodePill, cx, ICON, IconButton, PageToolbar, StatusBadge } from '../parts/ui';
import { Choice, Tip } from '../controls/controls';
import { FirstMilestone, MilestoneAdder, MilestoneRange } from '../edit/MilestoneEdit';
import { useEdit } from '../edit/edit';

const OPEN = new Set(['idea', 'doing']);

export function PlanView() {
  const { m, today, milestone, setMilestone } = useStore();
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
  const led = ledgerOf(m.d, ms.id, m.tree);
  const inLedger = new Set(led.goals.map((g) => g.id));
  // Also list goals with no budget or actions in this milestone that are not closed yet (as places to put candidates)
  const others = m.d.goals.filter((g) => !inLedger.has(g.id) && OPEN.has(g.status));
  return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
      <PageToolbar>
        <PageSwitch />
        <MilestonePicker list={list} value={ms} current={cur} onChange={setMilestone} />
        <MilestoneRange ms={ms} onRemoved={() => setMilestone(null)}><span className="text-[12px] tabular-nums text-ink2">{L.plan.range(ms.start, ms.end)}</span></MilestoneRange>
        <MilestoneAdder onAdded={setMilestone} />
      </PageToolbar>
      <div className="min-h-0 overflow-y-auto px-8 pb-16 pt-6">
        <div className="mx-auto grid max-w-[1200px] gap-8">
          <LedgerBand led={led} ms={ms} />
          <section>
            <h2 className="mb-3 text-[16px] font-bold">{L.plan.goals}</h2>
            {led.goals.length ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] items-start gap-4">
                {led.goals.map((row) => <GoalColumn key={row.id} g={m.goalById.get(row.id)!} msId={ms.id} sp={row.sp} doneSp={row.doneSp} budget={row.budget} row={row} />)}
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
          <ActionSection title={L.plan.team} note={L.plan.teamNote} sp={led.team.sp} ids={led.team.actions} />
          <ActionSection title={L.plan.carryOver} note={L.plan.carryOverNote} sp={led.carryOver.sp} ids={led.carryOver.actions} trail={(a) => <CarryButtons a={a} msId={ms.id} />} />
          {others.length > 0 && (
            <section>
              <h2 className="mb-3 text-[14px] font-semibold text-ink2">{L.plan.otherGoals}</h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] items-start gap-2">
                {others.map((g) => <GoalColumn key={g.id} g={g} msId={ms.id} sp={0} doneSp={0} muted />)}
              </div>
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
      <Tip text={L.plan.milestone}><span className="inline-flex">
        <Choice label={L.plan.milestone} value={value.id} options={list.map((x): [string, string] => [x.id, name(x)])} onChange={(v) => { if (v) onChange(v); }} className="inline-flex h-7 items-center gap-2 rounded-lg border border-hair bg-surface pl-3 pr-2.5 text-[14px] font-semibold tabular-nums text-ink hover:border-axis" />
      </span></Tip>
      <IconButton label={L.plan.next} disabled={i >= list.length - 1} onClick={() => onChange(list[i + 1].id)}><ChevronRight {...ICON} /></IconButton>
    </span>
  );
}

// A section of actions apart from the goal columns: team members' work and the carry-over (ADR-0071). Nothing when empty
function ActionSection({ title, note, sp, ids, trail }: { title: string; note: string; sp: number; ids: string[]; trail?: (a: Action) => ReactNode }) {
  const { m } = useStore();
  if (!ids.length) return null;
  return (
    <section>
      <h2 className="mb-1 text-[16px] font-bold">{title}<span className="ml-2 text-[12px] font-normal tabular-nums text-ink2">{L.plan.sp(sp)}</span></h2>
      <p className="mb-3 text-[12px] text-ink2">{note}</p>
      <div className="rounded-2xl border border-hair bg-surface p-3">
        <Grouped actions={ids.map((id) => m.actionById.get(id)!).filter(Boolean)} trail={trail} />
      </div>
    </section>
  );
}

// What the carry-over note offers, on each action left in an earlier milestone: move it here, or drop it. Only in edit mode
function CarryButtons({ a, msId }: { a: Action; msId: string }) {
  const edit = useEdit();
  if (!edit) return null;
  const btn = 'h-6 shrink-0 rounded-md border border-hair px-2 text-[12px] text-ink2 hover:border-axis hover:text-ink disabled:opacity-50';
  return (
    <span className="inline-flex shrink-0 gap-1">
      <button type="button" disabled={edit.busy} onClick={() => void edit.run(['action', 'set', a.id, 'milestone', msId])} className={btn}>{L.plan.moveHere}</button>
      <button type="button" disabled={edit.busy} onClick={() => void edit.run(['action', 'set', a.id, 'status', 'dropped'])} className={btn}>{L.plan.drop}</button>
    </span>
  );
}

// The band of capacity, what is kept back for interrupts, allocation, what is left, and planned SP. Without capacity, only the numbers
function LedgerBand({ led, ms }: { led: Ledger; ms: Milestone }) {
  const edit = useEdit();
  const cap = led.capacity;
  const reserve = led.reserve ?? 0;
  const over = led.remaining !== undefined && led.remaining < 0 ? -led.remaining : 0;
  // Each figure with what it adds up, under it, where the words alone do not tell two of them apart
  const tiles: [string, ReactNode, string?][] = [
    ...(cap !== undefined ? [[L.plan.capacity, L.plan.sp(cap)] as [string, ReactNode]] : []),
    ...(led.reserve !== undefined ? [[L.plan.reserve, L.plan.sp(led.reserve)] as [string, ReactNode]] : []),
    [L.plan.allocated, L.plan.sp(led.allocated), L.plan.allocatedNote],
    ...(led.remaining !== undefined ? [[L.plan.remaining, L.plan.sp(led.remaining), L.plan.remainingNote] as [string, ReactNode, string]] : []),
    [L.plan.planned, L.plan.sp(led.sp), L.plan.plannedNote],
    [L.plan.done, L.plan.sp(led.doneSp)],
    [L.plan.hours, L.plan.hoursOf(led.hours)],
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
          <Meter label={reserve > 0 ? L.plan.reservedAndAllocated : L.plan.allocated} value={led.allocated + reserve} max={cap} />
          <Meter label={L.plan.planned} value={led.sp} done={led.doneSp} max={cap} />
        </div>
      ) : cap === undefined ? <p className="text-[12px] text-ink2">{edit ? L.plan.noCapacityEdit : L.plan.noCapacity}</p> : null}
      {over > 0 && <p className="inline-flex items-center gap-1.5 text-[14px] font-semibold"><TriangleAlert size={15} strokeWidth={2} aria-hidden />{L.plan.over(over)}</p>}
    </section>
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

function GoalColumn({ g, msId, sp, doneSp, budget, muted, row }: { g: Goal; msId: string; sp: number; doneSp: number; budget?: number; muted?: boolean; row?: Ledger['goals'][number] }) {
  const { m, sel } = useStore();
  // Team members' work is listed apart (ADR-0071)
  const acts = m.d.actions.filter((a) => a.milestone === msId && m.tree.goalOf(a.id) === g.id && !isTeam(a));
  const cands = m.tree.actionsUnder(g.id).filter((a) => !a.milestone && OPEN.has(a.status));
  const active = sel.k === 'goal' && sel.id === g.id;
  // A goal with no work in this milestone is a place to put candidates: its name and the candidates folded, so it takes less room than the goals worked on
  if (muted) return (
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
  return (
    <article className={cx('grid gap-3 rounded-2xl border bg-surface px-4 py-4', active ? 'border-ink' : 'border-hair')}>
      <header className="grid gap-1.5 px-2">
        <span className="flex flex-wrap items-center gap-2">
          <Badge strong={g.kind === 'improve'}>{L.goalKind[g.kind]}</Badge>
          <StatusBadge status={g.status} goal />
        </span>
        <span className="text-[15px] font-bold leading-snug"><GLink id={g.id} className="flex w-full" /></span>
        <span className="text-[12px] tabular-nums text-ink2">{L.plan.budgetOf(sp, budget)}{doneSp > 0 ? `${L.fmt.sep}${L.plan.done} ${doneSp}` : ''}</span>
        {budget !== undefined && budget > 0 && <Meter label={L.plan.budget} value={sp} done={doneSp} max={budget} compact />}
        {row && <Returns row={row} />}
      </header>
      {acts.length > 0 && (
        <div className="grid gap-1">
          <h3 className="px-2 text-[12px] font-semibold text-ink2">{L.plan.inMilestone(msId)}</h3>
          <Grouped actions={acts} />
        </div>
      )}
      {cands.length > 0 && (
        <details className="group mx-2 grid gap-1 border-t border-hair pt-2">
          <Tip text={L.plan.candidatesNote}><summary className="cursor-pointer px-2 py-1 text-[12px] font-semibold text-ink2 hover:text-ink">{L.fmt.withCount(L.plan.candidates, cands.length)}</summary></Tip>
          <Grouped actions={cands} />
        </details>
      )}
      {!acts.length && !cands.length && <p className="px-2 text-[12px] text-ink2">{L.plan.none}</p>}
    </article>
  );
}

// What a goal returns (ADR-0071): the team's hours a week its open problems lose, the weeks to pay back the SP spent on it, and the problems whose hours are not filled in (never read as 0)
const span = (r: Range) => L.plan.span(r.min, r.max);
function Returns({ row }: { row: Ledger['goals'][number] }) {
  if (!row.returns && !row.unpriced.length) return null;
  return (
    <span className="grid gap-0.5 text-[12px] tabular-nums text-ink2">
      {row.returns && <Tip text={row.overlap ? L.plan.overlap : undefined}><span className="font-semibold text-ink">{L.plan.returns(span(row.returns))}{row.overlap ? ' *' : ''}</span></Tip>}
      {row.payback && <span>{L.plan.payback(span(row.payback))}</span>}
      {row.unpriced.length > 0 && <span className="inline-flex flex-wrap items-center gap-x-1.5">{L.plan.unpriced}{row.unpriced.map((id) => <ProblemCode key={id} id={id} />)}</span>}
    </span>
  );
}

// The ID of a problem, its name in the tip. Opens the problem, where its hours lost can be written
function ProblemCode({ id }: { id: string }) {
  const { m, select } = useStore();
  const r = m.problems.get(id);
  if (!r) return null;
  return <Tip text={r.p.name}><button type="button" onClick={() => select({ k: 'problem', id })} className="hover:opacity-80"><CodePill code={id} ci={r.ci} /></button></Tip>;
}

// Actions grouped by approach or problem. Those directly under a keep goal come first without a heading
function Grouped({ actions, trail }: { actions: Action[]; trail?: (a: Action) => ReactNode }) {
  const { m } = useStore();
  const keyOf = (a: Action) => a.approach ?? m.problemOf(a) ?? '';
  const keys = [...new Set(actions.map(keyOf))].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : 0));
  return (
    <div className="grid gap-2">
      {keys.map((k) => (
        <div key={k || '_'} className="grid gap-0.5">
          {k && <GroupHead id={k} />}
          <div className={cx('grid gap-0.5', k && 'ml-2 border-l-2 border-hair pl-1')}>
            {actions.filter((a) => keyOf(a) === k).map((a) => (trail
              ? <div key={a.id} className="flex items-center gap-2"><div className="min-w-0 flex-1"><ActionLine a={a} /></div>{trail(a)}</div>
              : <ActionLine key={a.id} a={a} />))}
          </div>
        </div>
      ))}
    </div>
  );
}

function GroupHead({ id }: { id: string }) {
  const { m, sel } = useStore();
  if (m.approachById.has(id)) {
    const active = sel.k === 'approach' && sel.id === id;
    return (
      <span className={cx('flex flex-wrap items-baseline gap-2 rounded-lg px-2 py-0.5 text-[12px] text-ink2', active && 'bg-sunken text-ink shadow-[0_0_0_1px_var(--ink)]')}>
        <ApLink id={id} />
      </span>
    );
  }
  return <span className="px-2 text-[12px] text-ink2"><PLink id={id} /></span>;
}
