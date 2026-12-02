// 上部のバー（ADR-0007）。左にロゴ、ホームと 4 つのページを 1 行に並べ、右に色の切り替えを置く。
// ページは、インプットの側（インプット・知見）と課題の側（課題・アクション）の 2 組に分け、エクスポートが先に開く側を前に置く。
// 課題とアクションのページでは、その下のツールバー（ProblemToolbar）に表示（リスト・ボード・マップ）と絞り込みを出す。

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { House, LayoutGrid, Lightbulb, List, ListChecks, ListFilter, Network, Presentation, Sparkles, SquareKanban, X } from 'lucide-react';
import { pageOf, useStore, viewOf, type DocState, type Page, type View } from '../state';
import { ACTION_KIND, ACTION_STATUS, ORIGIN, PROBLEM_STATUS } from '../model/source';
import { L } from '../model/i18n';
import { cx, ICON, PageToolbar, Segmented, ToggleChip } from './ui';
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
  const page = pageOf(mode);
  const view = viewOf(mode);
  // イベント 1 つに絞ったエクスポートでは、インプットのページをイベントの呼び方（セッション）にする
  const oneEvent = p.collections.length === 1 && p.collections[0].kind === 'event' && m.sources.every((s) => s.collection === p.collections[0].id);
  const src: Opt<Page>[] = [
    { v: 'sources', label: oneEvent ? L.noun.sessions : L.noun.sources, title: L.nav.sourcesTitle(p.sides.sources), icon: <Presentation {...ICON} /> },
    { v: 'insights', label: L.noun.insights, title: L.nav.insightsTitle(p.sides.sources), icon: <Lightbulb {...ICON} /> },
  ];
  const prob: Opt<Page>[] = [
    { v: 'problems', label: L.noun.problems, title: L.nav.problemsTitle(p.sides.problems), icon: <LayoutGrid {...ICON} /> },
    { v: 'actions', label: L.noun.actions, title: L.nav.actionsTitle(p.sides.problems), icon: <ListChecks {...ICON} /> },
  ];
  const groups: Opt<Page>[][] = [[{ v: 'home', label: L.nav.home, title: L.nav.homeTitle, icon: <House {...ICON} /> }], ...(p.sides.start === 'sources' ? [src, prob] : [prob, src])];
  // 課題とアクションの間では、同じ表示（リスト・ボード・マップ）を引き継ぐ
  const lastView = useRef<View>('board');
  useEffect(() => { if (view) lastView.current = view; }, [view]);
  const go = (next: Page) => setMode(next === 'problems' ? `p${lastView.current}` : next === 'actions' ? `a${lastView.current}` : next);
  return (
    <header className="flex h-[56px] items-center gap-4 border-b border-hair bg-surface px-5">
      <button type="button" onClick={() => setMode('home')} title={L.nav.toHome(p.title)} aria-label={L.nav.logoLabel(p.title)} className="shrink-0 rounded-[8px] focus-visible:outline-2">
        <Logo size={28} />
      </button>
      <nav aria-label={L.nav.pages} className="inline-flex shrink-0 items-center rounded-xl border border-hair bg-sunken p-0.5">
        {groups.map((g, gi) => (
          <span key={gi} className="inline-flex items-center">
            {gi > 0 && <span aria-hidden="true" className="mx-1 h-5 w-px bg-axis/60" />}
            {g.map((o) => (
              <button
                key={o.v}
                type="button"
                title={o.title}
                aria-current={page === o.v ? 'page' : undefined}
                onClick={() => go(o.v)}
                className={cx('inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[14px] transition-colors', page === o.v ? 'bg-surface font-semibold text-ink shadow-[0_0_0_1px_var(--ring),0_1px_2px_var(--ring)]' : 'text-ink2 hover:text-ink')}
              >
                {o.icon}{o.label}
              </button>
            ))}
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

// 課題とアクションのページのツールバー。表示の切り替え、絞り込み、インプットでの絞り込みのチップ
export function ProblemToolbar() {
  const { p, m, mode, setMode, srcFilter, setSrcFilter } = useStore();
  const page = pageOf(mode) as 'problems' | 'actions';
  const view = viewOf(mode)!;
  const filterName = srcFilter ? (p.collections.find((b) => b.id === srcFilter)?.name ?? m.sourceById.get(srcFilter)?.title ?? m.sourceById.get(srcFilter)?.label ?? srcFilter) : null;
  return (
    <PageToolbar>
      <Segmented label={L.view.label} value={view} onChange={(v) => setMode(`${page === 'problems' ? 'p' : 'a'}${v}`)} options={views(page)} />
      <span aria-hidden="true" className="h-6 w-px bg-hair" />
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
  const hidden = (ORIGIN.length - origins.size) + (PROBLEM_STATUS.length - pstatus.size) + (actions ? (ACTION_KIND.length - kinds.size) + (DOC_STATES.length - docs.size) + (ACTION_STATUS.length - astatus.size) : 0);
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
