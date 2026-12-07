// The top bar (ADR-0031). The logo on the left, home and the 4 scenes (plan, now, map, library) in one row, and the color switch on the right.
// Scenes without content are hidden (plan without milestones, now without actions, library without sources).
// On the map scene, the toolbar below it (ProblemToolbar) shows the page (problems, actions), the view (list, board, map), what lists are grouped by, and the filters,
// which open as a popover or are kept open as a column at the left (FilterColumn, ADR-0061).

import type React from 'react';
import { useEffect, useRef } from 'react';
import { CalendarRange, Flag, House, Library, List, ListFilter, Map as MapIcon, Network, Pin, PinOff, Play, Shapes, Sparkles, SquareKanban, X } from 'lucide-react';
import { mapMode, NO_MILESTONE, pageOf, PSTATUS_SHOWN, sceneOf, useStore, viewOf, type ActionField, type DocState, type GroupBy, type Mode, type Scene, type View } from '../state/state';
import { ACTION_KIND, ACTION_STATUS, ORIGIN, PROBLEM_STATUS } from '../data/source';
import { L } from '../data/i18n';
import { cx, FilterMulti, FilterSelect, ICON, PageToolbar, Segmented } from '../parts/ui';
import { PageSwitch } from '../blocks/blocks';
import { ThemeSwitch } from './ThemeSwitch';
import { EditBadge } from '../edit/EditControls';
import { Logo } from '../parts/Logo';
import { NO_GOAL } from '../state/focus';
import { PopoverButton, Tip } from '../controls/controls';

type Opt<T> = { v: T; label: string; title: string; icon: React.ReactNode };

// Problems have a list and a map; actions also have a board (ADR-0051). Words come from the catalog at draw time
const views = (page: 'problems' | 'actions'): Opt<View>[] => {
  const v = L.view;
  return page === 'problems' ? [
    { v: 'list', label: v.list, title: v.problemsList, icon: <List {...ICON} /> },
    { v: 'diagram', label: v.diagram, title: v.problemsDiagram, icon: <Network {...ICON} /> },
  ] : [
    { v: 'list', label: v.list, title: v.actionsList, icon: <List {...ICON} /> },
    { v: 'board', label: v.board, title: v.actionsBoard, icon: <SquareKanban {...ICON} /> },
    { v: 'diagram', label: v.diagram, title: v.actionsDiagram, icon: <Network {...ICON} /> },
  ];
};
const DOC_STATES: DocState[] = ['yes', 'no'];

export function TopBar() {
  const { p, m, mode, setMode } = useStore();
  const scene = sceneOf(mode);
  const scenes: Opt<Scene>[] = [
    { v: 'home', label: L.nav.home, title: L.nav.homeTitle, icon: <House {...ICON} /> },
    // The plan starts with setting goals, so it is shown even without milestones (ADR-0036)
    { v: 'plan' as const, label: L.nav.plan, title: L.nav.planSceneTitle, icon: <CalendarRange {...ICON} /> },
    ...(m.d.actions.length ? [{ v: 'now' as const, label: L.nav.now, title: L.nav.nowTitle, icon: <Play {...ICON} /> }] : []),
    { v: 'map', label: L.nav.map, title: L.nav.mapTitle(p.front.map), icon: <MapIcon {...ICON} /> },
    ...(m.sources.length ? [{ v: 'library' as const, label: L.nav.library, title: L.nav.libraryTitle(p.front.library), icon: <Library {...ICON} /> }] : []),
  ];
  // Coming back to a scene returns to the page and view last open there
  const last = useRef<Record<Scene, Mode>>({ home: 'home', plan: m.d.milestones.length ? 'plan' : 'goals', now: 'now', map: 'plist', library: 'sources' });
  useEffect(() => { last.current[scene] = mode; }, [scene, mode]);
  return (
    <header className="flex h-[56px] items-center gap-4 border-b border-hair bg-surface px-5">
      <Tip text={L.nav.toHome(p.title)}><button type="button" onClick={() => setMode('home')} aria-label={L.nav.logoLabel(p.title)} className="shrink-0 rounded-[8px] focus-visible:outline-2">
        <Logo size={28} />
      </button></Tip>
      <nav aria-label={L.nav.scenes} className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-hair bg-sunken p-0.5">
        {scenes.map((o, i) => (
          <span key={o.v} className="inline-flex items-center">
            {i === 1 && <span aria-hidden="true" className="mx-1 h-5 w-px bg-axis/60" />}
            <Tip text={o.title}><button
              type="button"
              aria-current={scene === o.v ? 'page' : undefined}
              onClick={() => setMode(last.current[o.v])}
              className={cx('inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[14px] transition-colors', scene === o.v ? 'bg-surface font-semibold text-ink shadow-[0_0_0_1px_var(--ring),0_1px_2px_var(--ring)]' : 'text-ink2 hover:text-ink')}
            >
              {o.icon}{o.label}
            </button></Tip>
          </span>
        ))}
      </nav>
      <span className="ml-auto flex shrink-0 items-center gap-3">
        {__EDIT__ && <EditBadge />}
        <ThemeSwitch />
      </span>
    </header>
  );
}

// The toolbar of the map scene. The page (problems, actions) and view switches, the filters, and the chip for filtering by source
export function ProblemToolbar() {
  const { p, m, mode, setMode, srcFilter, setSrcFilter, groupBy, setGroupBy, mapGoals, setMapGoal, grouped, setGrouped, mapMilestone } = useStore();
  // Narrowed to a milestone, a diagram grouped by goal draws only the goals with something in it (ADR-0068): the chip names those, then the goals chosen that it does not draw
  const own = mapMilestone && groupBy === 'goal' && (mode === 'adiagram' || mode === 'pdiagram') ? m.d.flow?.byMilestone?.[mapMilestone] : undefined;
  const drawn = own ? new Set((mode === 'adiagram' ? own.actionsByGoal : own.problemsByGoal).frames.filter((f) => f.kind === 'goal').map((f) => f.id)) : null;
  const goalName = (g: string) => (g === NO_GOAL ? L.group.noGoal : g);
  const chip = L.focus.chip(mapGoals.filter((g) => !drawn || drawn.has(g)).map(goalName), drawn ? mapGoals.filter((g) => !drawn.has(g)).map(goalName) : [], mapMilestone === NO_MILESTONE ? L.filter.noMilestone : mapMilestone);
  // On the problem map, frames off is a third way to lay it out, beside by goal and by area, instead of a separate toggle in the canvas controls
  const flatOk = mode === 'pdiagram' && mapGoals.length === 0;
  const layoutBy: GroupBy | 'flat' = flatOk && !grouped.problems ? 'flat' : groupBy;
  const pickLayout = (v: GroupBy | 'flat') => {
    if (flatOk) setGrouped('problems', v !== 'flat');
    if (v !== 'flat') setGroupBy(v);
  };
  const page = pageOf(mode) as 'problems' | 'actions';
  const view = viewOf(mode)!;
  const filterName = srcFilter ? (p.collections.find((b) => b.id === srcFilter)?.name ?? m.sourceById.get(srcFilter)?.title ?? m.sourceById.get(srcFilter)?.label ?? srcFilter) : null;
  return (
    <PageToolbar>
      <PageSwitch />
      <Segmented label={L.view.label} value={view} onChange={(v) => setMode(mapMode(page, v))} options={views(page)} />
      <Segmented<GroupBy | 'flat'> squeeze label={L.group.label} value={layoutBy} onChange={pickLayout} options={[
        ...(flatOk ? [{ v: 'flat' as const, label: L.group.flat, title: L.group.flatTitle, icon: <Network {...ICON} /> }] : []),
        { v: 'goal', label: L.group.goal, title: L.group.goalTitle, icon: <Flag {...ICON} /> },
        { v: 'area', label: L.group.area, title: L.group.areaTitle, icon: <Shapes {...ICON} /> },
      ]} />
      <FilterMenu />
      {mapGoals.length > 0 && (
        <Tip text={<><span className="block font-semibold">{chip}</span>{L.focus.chipTitle}</>}><span className="inline-flex h-7 min-w-0 max-w-[360px] items-center gap-1 rounded-lg border border-ink pl-2.5 pr-1 text-[12px]">
          <Flag size={12} aria-hidden className="shrink-0" /><span className="truncate">{chip}</span>
          <button type="button" aria-label={L.focus.clear} onClick={() => setMapGoal(null)} className="grid size-5 shrink-0 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink"><X size={12} /></button>
        </span></Tip>
      )}
      {filterName && (
        <span className="inline-flex h-7 min-w-0 max-w-[360px] items-center gap-1 rounded-lg border border-ink pl-2.5 pr-1 text-[12px]">
          <span className="truncate">{L.filter.src(filterName)}</span>
          <button type="button" aria-label={L.filter.srcClear} onClick={() => setSrcFilter(null)} className="grid size-5 shrink-0 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink"><X size={12} /></button>
        </span>
      )}
    </PageToolbar>
  );
}

// How many filters hide something: the number on the filter button
function useHidden() {
  const { mode, origins, kinds, docs, pstatus, astatus, mapMilestone } = useStore();
  const actions = pageOf(mode) === 'actions';
  return (mapMilestone ? 1 : 0) + (ORIGIN.length - origins.size) + PSTATUS_SHOWN.filter((s) => !pstatus.has(s)).length + (actions ? (ACTION_KIND.length - kinds.size) + (DOC_STATES.length - docs.size) + (ACTION_STATUS.length - astatus.size) : 0);
}

// The filter button of the toolbar. It opens the filters as a popover, or, while they are kept open as a column (ADR-0061), opens and closes the column.
// When the column does not fit beside the view and the detail panel, the filters open as a popover for now, saying so.
// The popover opens toward the view (its right edge at the button), so it stays off the detail panel at the right
function FilterMenu() {
  const { filterDock, setFilterDock, filterOpen, setFilterOpen, filterRoom } = useStore();
  const hidden = useHidden();
  const look = (on: boolean) => cx('inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[14px] transition-colors', on || hidden ? 'border-ink text-ink' : 'border-hair text-ink2 hover:border-axis hover:text-ink');
  const face = <><ListFilter {...ICON} />{L.filter.label}{hidden > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[12px] font-semibold tabular-nums text-surface">{hidden}</span>}</>;
  if (filterDock === 'side' && filterRoom) {
    return (
      <Tip text={filterOpen ? L.filter.close : L.filter.open}>
        <button type="button" aria-pressed={filterOpen} onClick={() => setFilterOpen(!filterOpen)} className={look(filterOpen)}>{face}</button>
      </Tip>
    );
  }
  return (
    <PopoverButton label={L.filter.label} title={L.filter.title} placement="bottom end" className={cx(look(false), 'aria-expanded:border-ink aria-expanded:text-ink')} button={face}>
      {(close) => (
        <div className="w-[360px] p-4">
          <FilterFields head={filterDock === 'side'
            ? <span className="min-w-0 text-right text-[12px] text-ink2">{L.filter.noRoom}</span>
            : <Tip text={L.filter.pinTitle}><button type="button" onClick={() => { close(); setFilterDock('side'); setFilterOpen(true); }} className={HEAD_BUTTON}><Pin size={14} aria-hidden />{L.filter.pin}</button></Tip>} />
        </div>
      )}
    </PopoverButton>
  );
}

const HEAD_BUTTON = 'inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-[12px] text-ink2 hover:bg-sunken hover:text-ink';

// The filters kept open as a column at the left of the map scene (ADR-0061)
export function FilterColumn() {
  const { setFilterDock, setFilterOpen } = useStore();
  return (
    <aside aria-label={L.filter.label} className="min-h-0 overflow-y-auto border-r border-hair bg-surface p-4">
      <FilterFields head={(
        <span className="flex items-center gap-0.5">
          <Tip text={L.filter.unpin}><button type="button" onClick={() => setFilterDock('popover')} aria-label={L.filter.unpin} className={HEAD_BUTTON}><PinOff size={14} aria-hidden /></button></Tip>
          <Tip text={L.filter.close}><button type="button" onClick={() => setFilterOpen(false)} aria-label={L.filter.close} className={HEAD_BUTTON}><X size={14} aria-hidden /></button></Tip>
        </span>
      )} />
    </aside>
  );
}

// The filter fields. Problem origin and status and the milestone on every page; action status, kind and whether it has details only on the action page.
// The milestone narrows the problems on the problem page and the actions on the action page; a draft milestone says so. The same fields show in the popover and in the column.
// Each field is one entry that opens its values with a check and a count (the count of an action field is what it would show under the other filters). Goals are picked on the list of goals and with the chip (ADR-0072, ADR-0074), not here
function FilterFields({ head }: { head: React.ReactNode }) {
  const { m, mode, origins, toggleOrigin, kinds, toggleActionKind, docs, toggleDoc, pstatus, togglePStatus, astatus, toggleAStatus, mapMilestone, setMapMilestone, resetFilters, keepActionBut } = useStore();
  const actions = pageOf(mode) === 'actions';
  const milestones = [...m.d.milestones].sort((a, b) => a.start.localeCompare(b.start));
  const hidden = useHidden();
  const count = (field: ActionField, test: (a: (typeof m.d.actions)[number]) => boolean) => m.d.actions.filter((a) => keepActionBut(a, field) && test(a)).length;
  // One column as wide as the popover or the column: a long goal name is cut short, never widening the fields past their box
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="-mt-1 flex items-center justify-between gap-2">
        <span className="shrink-0 text-[14px] font-semibold text-ink">{L.filter.label}</span>
        {head}
      </div>
      <Group label={L.filter.problemOrigin}>
        <FilterMulti label={L.filter.problemOrigin} value={origins} onToggle={toggleOrigin}
          options={ORIGIN.map((o) => ({ id: o, text: L.origin[o], icon: o === 'ai' ? <Sparkles size={12} strokeWidth={2} className="shrink-0 text-ink2" /> : undefined, count: m.order.filter((r) => r.p.origin === o).length }))} />
      </Group>
      <Group label={L.filter.problemStatus}>
        <FilterMulti label={L.filter.problemStatus} value={pstatus} onToggle={togglePStatus} base={PSTATUS_SHOWN}
          options={PROBLEM_STATUS.map((s) => ({ id: s, text: L.problemStatus[s], count: m.order.filter((r) => r.p.status === s).length }))} />
      </Group>
      {milestones.length > 0 && (
        <Group label={L.filter.milestone}>
          <FilterSelect full label={L.filter.milestone} all={L.filter.all(L.filter.milestone)} value={mapMilestone} onChange={setMapMilestone} options={[...milestones.map((x): [string, string] => [x.id, x.draft ? L.filter.draftMilestone(x.id) : x.id]), [NO_MILESTONE, L.filter.noMilestone]]} />
          <span className="basis-full text-[12px] text-ink2">{actions ? L.filter.milestoneActions : L.filter.milestoneProblems}</span>
        </Group>
      )}
      {actions && (
        <>
          <Group label={L.filter.actionStatus}>
            <FilterMulti label={L.filter.actionStatus} value={astatus} onToggle={toggleAStatus}
              options={ACTION_STATUS.map((s) => ({ id: s, text: L.actionStatus[s], count: count('status', (a) => a.status === s) }))} />
          </Group>
          <Group label={L.filter.actionKind}>
            <FilterMulti label={L.filter.actionKind} value={kinds} onToggle={toggleActionKind}
              options={ACTION_KIND.map((k) => ({ id: k, text: L.actionKind[k], count: count('kind', (a) => a.kind === k) }))} />
          </Group>
          <Group label={L.filter.doc}>
            <FilterMulti label={L.filter.doc} value={docs} onToggle={toggleDoc}
              options={DOC_STATES.map((d) => ({ id: d, text: L.doc[d], count: count('doc', (a) => !!a.doc === (d === 'yes')) }))} />
          </Group>
        </>
      )}
      <div className="flex justify-end border-t border-hair pt-3">
        <button type="button" disabled={!hidden} onClick={resetFilters} className="text-[12px] text-ink2 underline decoration-axis underline-offset-4 enabled:hover:text-ink disabled:no-underline disabled:opacity-50">{L.filter.reset}</button>
      </div>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={L.filter.by(label)} className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <span className="text-[12px] font-semibold text-ink2">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
