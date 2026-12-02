// 上部のバー（ADR-0031）。左にロゴ、ホームと 4 つの場面（計画・着手・地図・ライブラリ）を 1 行に並べ、右に色の切り替えを置く。
// 中身のない場面は出さない（マイルストーンがなければ計画、アクションがなければ着手、インプットがなければライブラリ）。
// 地図の場面では、その下のツールバー（ProblemToolbar）にページ（課題・アクション）、表示（リスト・ボード・マップ）と絞り込みを出す。

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { CalendarRange, House, Library, List, ListFilter, Map as MapIcon, Network, Play, Sparkles, SquareKanban, X } from 'lucide-react';
import { pageOf, PSTATUS_SHOWN, sceneOf, useStore, viewOf, type DocState, type Mode, type Scene, type View } from '../state';
import { ACTION_KIND, ACTION_STATUS, ORIGIN, PROBLEM_STATUS } from '../model/source';
import { L } from '../model/i18n';
import { cx, ICON, PageToolbar, Segmented, ToggleChip } from './ui';
import { PageSwitch } from './blocks';
import { ThemeSwitch } from './ThemeSwitch';
import { EditBadge } from './EditControls';
import { Logo } from './Logo';

type Opt<T> = { v: T; label: string; title: string; icon: React.ReactNode };

// 課題とアクションで同じ 3 つの表示を持つ。言葉は描くときのカタログから引く
const views = (page: 'problems' | 'actions'): Opt<View>[] => {
  const v = L.view;
  return page === 'problems' ? [
    { v: 'list', label: v.list, title: v.problemsList, icon: <List {...ICON} /> },
    { v: 'board', label: v.board, title: v.problemsBoard, icon: <SquareKanban {...ICON} /> },
    { v: 'map', label: v.map, title: v.problemsMap, icon: <Network {...ICON} /> },
  ] : [
    { v: 'list', label: v.list, title: v.actionsList, icon: <List {...ICON} /> },
    { v: 'board', label: v.board, title: v.actionsBoard, icon: <SquareKanban {...ICON} /> },
    { v: 'map', label: v.map, title: v.actionsMap, icon: <Network {...ICON} /> },
  ];
};
const DOC_STATES: DocState[] = ['yes', 'no'];

export function TopBar() {
  const { p, m, mode, setMode } = useStore();
  const scene = sceneOf(mode);
  const scenes: Opt<Scene>[] = [
    { v: 'home', label: L.nav.home, title: L.nav.homeTitle, icon: <House {...ICON} /> },
    // 計画は Goal を立てるところから始まるので、マイルストーンがなくても出す（ADR-0036）
    { v: 'plan' as const, label: L.nav.plan, title: L.nav.planSceneTitle, icon: <CalendarRange {...ICON} /> },
    ...(m.d.actions.length ? [{ v: 'now' as const, label: L.nav.now, title: L.nav.nowTitle, icon: <Play {...ICON} /> }] : []),
    { v: 'map', label: L.nav.map, title: L.nav.mapTitle(p.front.map), icon: <MapIcon {...ICON} /> },
    ...(m.sources.length ? [{ v: 'library' as const, label: L.nav.library, title: L.nav.libraryTitle(p.front.library), icon: <Library {...ICON} /> }] : []),
  ];
  // 場面を移って戻ったときは、その場面で最後に開いていたページと表示に戻す
  const last = useRef<Record<Scene, Mode>>({ home: 'home', plan: m.d.milestones.length ? 'plan' : 'goals', now: 'now', map: 'pboard', library: 'sources' });
  useEffect(() => { last.current[scene] = mode; }, [scene, mode]);
  return (
    <header className="flex h-[56px] items-center gap-4 border-b border-hair bg-surface px-5">
      <button type="button" onClick={() => setMode('home')} title={L.nav.toHome(p.title)} aria-label={L.nav.logoLabel(p.title)} className="shrink-0 rounded-[8px] focus-visible:outline-2">
        <Logo size={28} />
      </button>
      <nav aria-label={L.nav.scenes} className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-hair bg-sunken p-0.5">
        {scenes.map((o, i) => (
          <span key={o.v} className="inline-flex items-center">
            {i === 1 && <span aria-hidden="true" className="mx-1 h-5 w-px bg-axis/60" />}
            <button
              type="button"
              title={o.title}
              aria-current={scene === o.v ? 'page' : undefined}
              onClick={() => setMode(last.current[o.v])}
              className={cx('inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[14px] transition-colors', scene === o.v ? 'bg-surface font-semibold text-ink shadow-[0_0_0_1px_var(--ring),0_1px_2px_var(--ring)]' : 'text-ink2 hover:text-ink')}
            >
              {o.icon}{o.label}
            </button>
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

// 地図の場面のツールバー。ページ（課題・アクション）と表示の切り替え、絞り込み、インプットでの絞り込みのチップ
export function ProblemToolbar() {
  const { p, m, mode, setMode, srcFilter, setSrcFilter } = useStore();
  const page = pageOf(mode) as 'problems' | 'actions';
  const view = viewOf(mode)!;
  const filterName = srcFilter ? (p.collections.find((b) => b.id === srcFilter)?.name ?? m.sourceById.get(srcFilter)?.title ?? m.sourceById.get(srcFilter)?.label ?? srcFilter) : null;
  return (
    <PageToolbar>
      <PageSwitch />
      <Segmented label={L.view.label} value={view} onChange={(v) => setMode(`${page === 'problems' ? 'p' : 'a'}${v}`)} options={views(page)} />
      <FilterMenu />
      {filterName && (
        <span className="inline-flex h-7 min-w-0 max-w-[360px] items-center gap-1 rounded-lg border border-ink pl-2.5 pr-1 text-[12px]" title={L.filter.srcTitle}>
          <span className="truncate">{L.filter.src(filterName)}</span>
          <button type="button" aria-label={L.filter.srcClear} onClick={() => setSrcFilter(null)} className="grid size-5 shrink-0 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink"><X size={12} /></button>
        </span>
      )}
    </PageToolbar>
  );
}

// 絞り込みの欄。課題の出どころはどのページでも、アクションの種類と詳細の有無はアクションのページだけで出す
function FilterMenu() {
  const { m, mode, origins, toggleOrigin, kinds, toggleActionKind, docs, toggleDoc, pstatus, togglePStatus, astatus, toggleAStatus, resetFilters } = useStore();
  const actions = pageOf(mode) === 'actions';
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!(e.target instanceof Node) || !ref.current?.contains(e.target)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', down);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', down); window.removeEventListener('keydown', key); };
  }, [open]);
  const hidden = (ORIGIN.length - origins.size) + PSTATUS_SHOWN.filter((s) => !pstatus.has(s)).length + (actions ? (ACTION_KIND.length - kinds.size) + (DOC_STATES.length - docs.size) + (ACTION_STATUS.length - astatus.size) : 0);
  const visibleActions = m.d.actions;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        title={L.filter.title}
        onClick={() => setOpen(!open)}
        className={cx('inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[14px] transition-colors', open || hidden ? 'border-ink text-ink' : 'border-hair text-ink2 hover:border-axis hover:text-ink')}
      >
        <ListFilter {...ICON} />{L.filter.label}
        {hidden > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[12px] font-semibold tabular-nums text-surface">{hidden}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label={L.filter.label} className="absolute left-0 top-10 z-30 grid w-[360px] gap-4 rounded-2xl border border-hair bg-surface p-4 shadow-[0_8px_24px_var(--ring)]">
          <Group label={L.filter.problemOrigin}>
            {ORIGIN.map((o) => (
              <ToggleChip key={o} icon={o === 'ai' ? <Sparkles size={12} strokeWidth={2} className="text-ink2" /> : undefined} label={L.origin[o]} what={L.filter.problemsWith(L.origin[o])} on={origins.has(o)} count={m.order.filter((r) => r.p.origin === o).length} onClick={() => toggleOrigin(o)} />
            ))}
          </Group>
          <Group label={L.filter.problemStatus}>
            {PROBLEM_STATUS.map((s) => (
              <ToggleChip key={s} label={L.problemStatus[s]} what={L.filter.problemsWith(L.problemStatus[s])} on={pstatus.has(s)} count={m.order.filter((r) => r.p.status === s).length} onClick={() => togglePStatus(s)} />
            ))}
          </Group>
          {actions && (
            <>
              <Group label={L.filter.actionStatus}>
                {ACTION_STATUS.map((s) => (
                  <ToggleChip key={s} label={L.actionStatus[s]} what={L.filter.actionsWith(L.actionStatus[s])} on={astatus.has(s)} count={visibleActions.filter((a) => a.status === s).length} onClick={() => toggleAStatus(s)} />
                ))}
              </Group>
              <Group label={L.filter.actionKind}>
                {ACTION_KIND.map((k) => (
                  <ToggleChip key={k} label={L.actionKind[k]} what={L.filter.actionsWith(L.actionKind[k])} on={kinds.has(k)} count={visibleActions.filter((a) => a.kind === k).length} onClick={() => toggleActionKind(k)} />
                ))}
              </Group>
              <Group label={L.filter.doc}>
                {DOC_STATES.map((d) => (
                  <ToggleChip key={d} label={L.doc[d]} what={L.filter.docActions(L.doc[d])} on={docs.has(d)} count={visibleActions.filter((a) => !!a.doc === (d === 'yes')).length} onClick={() => toggleDoc(d)} />
                ))}
              </Group>
            </>
          )}
          <div className="flex justify-end border-t border-hair pt-3">
            <button type="button" disabled={!hidden} onClick={resetFilters} className="text-[12px] text-ink2 underline decoration-axis underline-offset-4 enabled:hover:text-ink disabled:no-underline disabled:opacity-50">{L.filter.reset}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={L.filter.by(label)} className="grid gap-2">
      <span className="text-[12px] font-semibold text-ink2">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
