// The home summary (ADR-0031). The home of an export starting from problems: summaries of plan, now, map and library on one page; pressing moves to that scene.
// Scenes without content (plan without milestones, now without actions, library without sources) are hidden, like on the top bar

import type { ReactNode } from 'react';
import { ArrowRight, ArrowRightFromLine, CalendarRange, Compass, Library, Map as MapIcon, Play } from 'lucide-react';
import { useStore, type Mode } from '../state/state';
import { ledgerOf, milestoneOn, nowOf, plannedIn, planningOn } from '../../domain/levels';
import { strategyAims } from '../../domain/goal-inputs';
import { dayOf, mediumOf } from '../data/source';
import { L } from '../data/i18n';
import { ActionLine } from '../blocks/ActionRow';
import { VocabTag } from '../blocks/VocabIcon';
import { GoalPill } from '../blocks/blocks';
import { CodePill, Dot, ICON } from '../parts/ui';
import { Meter } from '../plan/PlanView';
import { Tip } from '../controls/controls';

export function SummaryView() {
  const { p, m } = useStore();
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-8">
      <div className="mx-auto grid max-w-[1200px] gap-8">
        <header>
          <h1 className="text-[24px] font-bold leading-snug">{p.front.map}</h1>
          {m.d.lead && <p className="mt-2 max-w-[860px] text-[14px] leading-[1.85] text-ink2">{m.d.lead}</p>}
        </header>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(440px,1fr))] items-stretch gap-4">
          <PlanCard />
          {m.d.actions.length > 0 && <NowCard />}
          <MapCard />
          {m.sources.length > 0 && <LibraryCard />}
        </div>
      </div>
    </div>
  );
}

// A summary card of a scene. Pressing the heading moves to that scene
function Card({ icon, title, to, sub, children }: { icon: ReactNode; title: string; to: Mode; sub?: ReactNode; children: ReactNode }) {
  const { setMode } = useStore();
  return (
    <section className="grid content-start gap-4 rounded-2xl border border-hair bg-surface px-6 py-5">
      <header className="flex items-baseline gap-3">
        <Tip text={L.home.open(title)}><button type="button" onClick={() => setMode(to)} className="group inline-flex items-center gap-2 text-[16px] font-bold">
          {icon}{title}<ArrowRight size={14} strokeWidth={2} className="text-ink2 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </button></Tip>
        {sub && <span className="text-[12px] tabular-nums text-ink2">{sub}</span>}
      </header>
      {children}
    </section>
  );
}

function Stats({ cells }: { cells: [string, ReactNode][] }) {
  return (
    // Counts stay on one line (so a single one does not wrap to the next line)
    <div className="grid gap-x-4 gap-y-2" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
      {cells.map(([label, v]) => (
        <div key={label}>
          <b className="block text-[20px] leading-tight tabular-nums">{v}</b>
          <span className="block text-[12px] leading-[1.6] text-ink2">{label}</span>
        </div>
      ))}
    </div>
  );
}

// The plan summary. Inputs for setting goals (strategies without a goal, goal proposals) and, if there are milestones, the ledger (ADR-0036)
function PlanCard() {
  const { m, setMode } = useStore();
  const aims = strategyAims(m.d);
  const goalStats = (
    <Stats cells={[
      ...(aims.length ? [[L.home.aims, aims.length] as [string, ReactNode], [L.home.aimsWithoutGoal, aims.filter((a) => !a.goals.length).length] as [string, ReactNode]] : []),
      [L.home.goalsOpen, m.d.goals.filter((g) => g.status === 'open').length],
    ]} />
  );
  if (!m.d.milestones.length) {
    return (
      <Card icon={<CalendarRange {...ICON} />} title={L.nav.plan} to="goals">
        {goalStats}
        <button type="button" onClick={() => setMode('goals')} className="justify-self-start text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.home.openGoals}</button>
      </Card>
    );
  }
  return <LedgerCard goals={goalStats} />;
}

function LedgerCard({ goals }: { goals: ReactNode }) {
  const { m, today, setMode, select, setMilestone } = useStore();
  // The milestone being planned, as the plan scene opens on (a draft, or the next one in the last month of the current one)
  const list = [...m.d.milestones].sort((a, b) => a.start.localeCompare(b.start));
  const on = milestoneOn(list, today, plannedIn(m.d));
  const ms = planningOn(list, today, plannedIn(m.d)) ?? on?.milestone ?? list.at(-1)!;
  const when = on?.milestone.id === ms.id ? on.when : ms.start > today ? 'next' : undefined;
  const led = ledgerOf(m.d, ms.id, m.tree, today);
  const open = (gid?: string) => { setMilestone(null); setMode('plan'); if (gid) select({ k: 'goal', id: gid }); };
  return (
    <Card icon={<CalendarRange {...ICON} />} title={L.nav.plan} to="plan" sub={`${when ? L.plan.on(ms.id, when) : ms.id}${L.fmt.sep}${L.plan.range(ms.start, ms.end)}${led.draft ? `${L.fmt.sep}${L.plan.draft}` : ''}`}>
      <Stats cells={[
        ...(led.capacity !== undefined ? [[L.plan.capacity, L.plan.sp(led.capacity)] as [string, ReactNode]] : []),
        ...(led.reserve !== undefined ? [[L.plan.reserve, L.plan.sp(led.reserve)] as [string, ReactNode]] : []),
        [L.plan.counted, L.plan.sp(led.used)],
        ...(led.remaining !== undefined ? [[L.plan.remaining, L.plan.sp(led.remaining)] as [string, ReactNode]] : []),
        [L.plan.planned, L.plan.sp(led.sp)],
      ]} />
      {led.capacity !== undefined && led.capacity > 0 && (
        <div className="grid gap-2">
          <Meter label={led.reserve ? L.plan.capacityParts : L.plan.counted} value={led.used + (led.reserve ?? 0)} max={led.capacity} />
          <Meter label={L.plan.planned} value={led.sp} done={led.doneSp} max={led.capacity} />
        </div>
      )}
      {(led.team.sp > 0 || led.team.capacity) && <p className="text-[12px] tabular-nums text-ink2">{L.plan.team}{L.fmt.sep}{L.plan.sp(led.team.sp)}{led.team.capacity ? ` / ${L.plan.teamRoom(L.plan.span(led.team.capacity.min, led.team.capacity.max))}` : ''}{led.team.over ? `${L.fmt.sep}${L.plan.teamOver}` : ''}</p>}
      {led.goals.length > 0 && (
        <ul className="m-0 grid list-none gap-1 p-0">
          {led.goals.map((g) => (
            <li key={g.id}>
              <button type="button" onClick={() => open(g.id)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-2 rounded-md px-1 py-1 text-left text-[14px] hover:bg-sunken">
                <GoalPill g={m.goalById.get(g.id) ?? g} /><Tip text={m.goalById.get(g.id)?.name} full><span className="truncate">{m.goalById.get(g.id)?.name}</span></Tip>
                <span className="text-[12px] tabular-nums text-ink2">{L.plan.yours(g.sp, g.budget)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-2 border-t border-hair pt-3">
        {goals}
        <button type="button" onClick={() => setMode('goals')} className="justify-self-start text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.home.openGoals}</button>
      </div>
    </Card>
  );
}

function NowCard() {
  const { m, today, setMode } = useStore();
  const n = nowOf(m.d, today, m.tree);
  const shown = [...n.doing, ...n.ready];
  return (
    <Card icon={<Play {...ICON} />} title={L.nav.now} to="now" sub={n.milestone && L.plan.on(n.milestone.milestone.id, n.milestone.when)}>
      <Stats cells={[[L.now.ready, n.ready.length], [L.now.doing, n.doing.length], [L.now.unrecorded, n.unrecorded.length]]} />
      {(n.ready.length > 0 || n.doing.length > 0) && (
        <div className="grid gap-0.5">
          {shown.slice(0, 4).map((a) => <ActionLine key={a.id} a={a} onOpen={() => setMode('now')} />)}
          {shown.length > 4 && <button type="button" onClick={() => setMode('now')} className="justify-self-start px-2 text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.home.more(shown.length - 4)}</button>}
        </div>
      )}
    </Card>
  );
}

function MapCard() {
  const { m, setMode, select } = useStore();
  // Among the priority inputs (ADR-0035), problems with the most later problems. Only open problems
  const top = m.order.filter((r) => r.p.status === 'open' && m.weight(r.p.id).downstream.length > 0)
    .sort((a, b) => m.weight(b.p.id).downstream.length - m.weight(a.p.id).downstream.length || a.p.id.localeCompare(b.p.id)).slice(0, 3);
  return (
    <Card icon={<MapIcon {...ICON} />} title={L.nav.map} to="plist">
      <Stats cells={[
        ...(m.d.goals.length ? [[L.noun.goals, m.d.goals.length] as [string, ReactNode]] : []),
        [L.noun.problems, m.order.length],
        ...(m.d.approaches.length ? [[L.noun.approaches, m.d.approaches.length] as [string, ReactNode]] : []),
        [L.noun.actions, m.d.actions.length],
      ]} />
      <ul className="m-0 grid list-none gap-1 p-0" aria-label={L.home.byArea}>
        {m.d.areas.map((a, ci) => (
          <li key={a.id}>
            <button type="button" onClick={() => setMode('plist')} className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left text-[14px] hover:bg-sunken">
              <Dot ci={ci} className="size-3 rounded-[4px]" /><span className="min-w-0 flex-1 truncate">{a.name}</span>
              <span className="text-[12px] tabular-nums text-ink2">{L.fmt.count(m.order.filter((r) => r.area.id === a.id).length)}</span>
            </button>
          </li>
        ))}
      </ul>
      {top.length > 0 && (
        <div className="grid gap-1">
          <Tip text={L.home.weighTopNote}><h3 className="text-[12px] font-semibold text-ink2">{L.home.weighTop}</h3></Tip>
          {top.map((r) => {
            const w = m.weight(r.p.id);
            return (
              <button key={r.p.id} type="button" onClick={() => { setMode('plist'); select({ k: 'problem', id: r.p.id }); }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-1 py-1 text-left text-[14px] hover:bg-sunken">
                <CodePill code={r.p.id} ci={r.ci} /><Tip text={r.p.name} full><span className="truncate">{r.p.name}</span></Tip>
                <span className="inline-flex items-center gap-2 text-[12px] tabular-nums text-ink2">
                  {w.strategy.length > 0 && <Tip text={L.problem.strategyTitle(w.strategy.length)}><span className="inline-flex items-center gap-1 font-semibold text-ink"><Compass size={12} strokeWidth={2} aria-hidden />{w.strategy.length}</span></Tip>}
                  <Tip text={L.problem.downTitle(w.downstream.length)}><span className="inline-flex items-center gap-1"><ArrowRightFromLine size={12} strokeWidth={2} aria-hidden />{w.downstream.length}</span></Tip>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function LibraryCard() {
  const { m, setMode, select, setLooseOnly } = useStore();
  const loose = m.d.insights.filter((i) => !m.links.from(i.id).length).length;
  const recent = [...m.sources].filter((s) => dayOf(s) && m.groupOf(s) !== 'record').sort((a, b) => (b.takenAt ?? b.at ?? '').localeCompare(a.takenAt ?? a.at ?? '')).slice(0, 3);
  return (
    <Card icon={<Library {...ICON} />} title={L.nav.library} to="sources">
      {loose > 0 && <Stats cells={[[L.home.loose, loose]]} />}
      {recent.length > 0 && (
        <div className="grid gap-1">
          <h3 className="text-[12px] font-semibold text-ink2">{L.home.recent}</h3>
          {recent.map((s) => (
            <button key={s.id} type="button" onClick={() => { setMode('sources'); select(s.session ? { k: 'session', id: s.session } : { k: 'source', id: s.id }); }} className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-3 rounded-md px-1 py-1 text-left hover:bg-sunken">
              <span className="text-[12px] tabular-nums text-ink2">{dayOf(s)}</span>
              <span className="min-w-0"><span className="block truncate text-[14px]">{s.title ?? s.label}</span><span className="flex items-center gap-2 text-[12px] text-ink2"><VocabTag e={mediumOf(m.d.vocab, s.medium)} /><span>{L.count.insights(m.insightsFrom(s.id).length)}</span></span></span>
            </button>
          ))}
        </div>
      )}
      {loose > 0 && <button type="button" onClick={() => { setLooseOnly(true); setMode('insights'); }} className="justify-self-start text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.home.looseOpen}</button>}
    </Card>
  );
}
