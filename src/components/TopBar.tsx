// 上部のバー（ADR-0007）。左にロゴ、ホームと 4 つのページを 1 行に並べ、右に色の切り替えを置く。
// ページは、インプットの側（インプット・知見）と課題の側（課題・アクション）の 2 組に分け、エクスポートが先に開く側を前に置く。
// 課題とアクションのページでは、その下のツールバー（ProblemToolbar）に表示（リスト・ボード・マップ）と絞り込みを出す。

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { House, LayoutGrid, Lightbulb, List, ListChecks, ListFilter, Network, Presentation, Sparkles, SquareKanban, X } from 'lucide-react';
import { pageOf, useStore, viewOf, type DocState, type Page, type View } from '../state';
import { ACTION_KIND, ORIGIN_LABEL } from '../model/map';
import { ACTION_STATUS, PROBLEM_STATUS } from '../model/source';
import type { ActionKind, Origin } from '../types';
import { cx, ICON, PageToolbar, Segmented, ToggleChip } from './ui';
import { ThemeSwitch } from './ThemeSwitch';
import { EditBadge } from './EditControls';
import { Logo } from './Logo';

type Opt<T> = { v: T; label: string; title: string; icon: React.ReactNode };

// 課題とアクションで同じ 3 つの表示を持つ
const VIEWS: Record<'issues' | 'actions', Opt<View>[]> = {
  issues: [
    { v: 'list', label: 'リスト', title: '課題を領域ごとに 1 行ずつ並べる', icon: <List {...ICON} /> },
    { v: 'board', label: 'ボード', title: '課題のカードを領域ごとに並べる', icon: <SquareKanban {...ICON} /> },
    { v: 'map', label: 'マップ', title: 'どの課題がどの課題の前にあるかを線で結ぶ', icon: <Network {...ICON} /> },
  ],
  actions: [
    { v: 'list', label: 'リスト', title: 'アクションを領域と課題ごとに 1 行ずつ並べる', icon: <List {...ICON} /> },
    { v: 'board', label: 'ボード', title: 'アクションのカードを課題ごとにまとめて並べる', icon: <SquareKanban {...ICON} /> },
    { v: 'map', label: 'マップ', title: 'どのアクションがどのアクションの前に要るかを線で結ぶ。課題をまたぐものも出す', icon: <Network {...ICON} /> },
  ],
};
const DOC_LABEL: Record<DocState, string> = { yes: '詳細あり', no: '詳細なし' };

export function TopBar() {
  const { p, m, mode, setMode } = useStore();
  const page = pageOf(mode);
  const view = viewOf(mode);
  // イベント 1 つに絞ったエクスポートでは、インプットのページをイベントの呼び方（セッション）にする
  const oneEvent = p.collections.length === 1 && p.collections[0].kind === 'event' && m.sources.every((s) => s.collection === p.collections[0].id);
  const src: Opt<Page>[] = [
    { v: 'sources', label: oneEvent ? 'セッション' : 'インプット', title: `${p.sides.sources}: 取り込んだ登壇・記事・動画・文書・メモ`, icon: <Presentation {...ICON} /> },
    { v: 'insights', label: '知見', title: `${p.sides.sources}: すべての知見を、言葉や書き手で絞って一覧する`, icon: <Lightbulb {...ICON} /> },
  ];
  const prob: Opt<Page>[] = [
    { v: 'issues', label: '課題', title: `${p.sides.problems}: リスト・ボード・マップで見る`, icon: <LayoutGrid {...ICON} /> },
    { v: 'actions', label: 'アクション', title: `${p.sides.problems}: 課題に対して次にやること`, icon: <ListChecks {...ICON} /> },
  ];
  const groups: Opt<Page>[][] = [[{ v: 'home', label: 'ホーム', title: 'この地図の入口', icon: <House {...ICON} /> }], ...(p.sides.start === 'sources' ? [src, prob] : [prob, src])];
  // 課題とアクションの間では、同じ表示（リスト・ボード・マップ）を引き継ぐ
  const lastView = useRef<View>('board');
  useEffect(() => { if (view) lastView.current = view; }, [view]);
  const go = (next: Page) => setMode(next === 'issues' ? `p${lastView.current}` : next === 'actions' ? `a${lastView.current}` : next);
  return (
    <header className="flex h-[56px] items-center gap-4 border-b border-hair bg-surface px-5">
      <button type="button" onClick={() => setMode('home')} title={`${p.title}（ホームへ）`} aria-label={`chiken: ${p.title}。ホームへ`} className="shrink-0 rounded-[8px] focus-visible:outline-2">
        <Logo size={28} />
      </button>
      <nav aria-label="ページ" className="inline-flex shrink-0 items-center rounded-xl border border-hair bg-sunken p-0.5">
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
  const page = pageOf(mode) as 'issues' | 'actions';
  const view = viewOf(mode)!;
  const filterName = srcFilter ? (p.collections.find((b) => b.id === srcFilter)?.name ?? m.sourceById.get(srcFilter)?.title ?? m.sourceById.get(srcFilter)?.label ?? srcFilter) : null;
  return (
    <PageToolbar>
      <Segmented label="表示" value={view} onChange={(v) => setMode(`${page === 'issues' ? 'p' : 'a'}${v}`)} options={VIEWS[page]} />
      <span aria-hidden="true" className="h-6 w-px bg-hair" />
      <FilterMenu />
      {filterName && (
        <span className="inline-flex h-7 min-w-0 max-w-[360px] items-center gap-1 rounded-lg border border-ink pl-2.5 pr-1 text-[12px]" title="このインプットの知見がある課題だけを出している">
          <span className="truncate">{filterName} の知見がある課題</span>
          <button type="button" aria-label="インプットでの絞り込みを外す" onClick={() => setSrcFilter(null)} className="grid size-5 shrink-0 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink"><X size={12} /></button>
        </span>
      )}
    </PageToolbar>
  );
}

// 絞り込みの欄。課題の出どころはどのページでも、アクションの種類と詳細の有無はアクションのページだけで出す
function FilterMenu() {
  const { m, mode, origins, toggleOrigin, kinds, toggleActionKind, docs, toggleDoc, pstatus, togglePStatus, astatus, toggleAStatus, resetFilters } = useStore();
  const ol = ORIGIN_LABEL;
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
  const hidden = (2 - origins.size) + (Object.keys(PROBLEM_STATUS).length - pstatus.size) + (actions ? (3 - kinds.size) + (2 - docs.size) + (Object.keys(ACTION_STATUS).length - astatus.size) : 0);
  const visibleActions = m.d.actions;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="出どころや種類で絞る"
        onClick={() => setOpen(!open)}
        className={cx('inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[14px] transition-colors', open || hidden ? 'border-ink text-ink' : 'border-hair text-ink2 hover:border-axis hover:text-ink')}
      >
        <ListFilter {...ICON} />絞り込み
        {hidden > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[12px] font-semibold tabular-nums text-surface">{hidden}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="絞り込み" className="absolute left-0 top-10 z-30 grid w-[360px] gap-4 rounded-2xl border border-hair bg-surface p-4 shadow-[0_8px_24px_var(--ring)]">
          <Group label="課題の出どころ">
            {(Object.keys(ol) as Origin[]).map((o) => (
              <ToggleChip key={o} icon={o === 'ai' ? <Sparkles size={12} strokeWidth={2} className="text-ink2" /> : undefined} label={ol[o]} noun="課題" on={origins.has(o)} count={m.order.filter((r) => r.p.origin === o).length} onClick={() => toggleOrigin(o)} />
            ))}
          </Group>
          <Group label="課題の状態">
            {(Object.keys(PROBLEM_STATUS) as (keyof typeof PROBLEM_STATUS)[]).map((s) => (
              <ToggleChip key={s} label={PROBLEM_STATUS[s]} noun="課題" on={pstatus.has(s)} count={m.order.filter((r) => r.p.status === s).length} onClick={() => togglePStatus(s)} />
            ))}
          </Group>
          {actions && (
            <>
              <Group label="アクションの状態">
                {(Object.keys(ACTION_STATUS) as (keyof typeof ACTION_STATUS)[]).map((s) => (
                  <ToggleChip key={s} label={ACTION_STATUS[s]} noun="アクション" on={astatus.has(s)} count={visibleActions.filter((a) => a.status === s).length} onClick={() => toggleAStatus(s)} />
                ))}
              </Group>
              <Group label="アクションの種類">
                {(Object.keys(ACTION_KIND) as ActionKind[]).map((k) => (
                  <ToggleChip key={k} label={ACTION_KIND[k]} noun="アクション" on={kinds.has(k)} count={visibleActions.filter((a) => a.kind === k).length} onClick={() => toggleActionKind(k)} />
                ))}
              </Group>
              <Group label="詳細の有無">
                {(Object.keys(DOC_LABEL) as DocState[]).map((d) => (
                  <ToggleChip key={d} label={DOC_LABEL[d]} noun="のアクション" on={docs.has(d)} count={visibleActions.filter((a) => !!a.doc === (d === 'yes')).length} onClick={() => toggleDoc(d)} />
                ))}
              </Group>
            </>
          )}
          <div className="flex justify-end border-t border-hair pt-3">
            <button type="button" disabled={!hidden} onClick={resetFilters} className="text-[12px] text-ink2 underline decoration-axis underline-offset-4 enabled:hover:text-ink disabled:no-underline disabled:opacity-50">すべて表示に戻す</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={`${label}で絞る`} className="grid gap-2">
      <span className="text-[12px] font-semibold text-ink2">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
