// The problem list. A table of rows per goal (the default) or per area (ADR-0051). The columns are priority inputs (ADR-0035): strategy insights, later problems, earlier problems, SP not done yet.
// The last column is review progress (ADR-0038): grounds with a reason / linked insights.
// By goal, a problem is under its main goal only, and its other goals are marked after its name; problems bundled into no goal come last (stories S03, S09).
// Pressing a column heading sorts by that input, most first, in one table across the groups. Pressing again goes back to the groups. The grounds column sorts by most insights without a reason.

import { useEffect, type ReactNode } from 'react';
import { ArrowDown } from 'lucide-react';
import { useStore, type PSort } from '../state/state';
import { ViewBar } from './ViewBar';
import { AiMark, CodePill, cx, Dot, FoldHead, IdPill, StatusBadge } from '../parts/ui';
import { closed } from '../data/source';
import { L } from '../data/i18n';
import type { Model, PRef } from '../data/map';
import { Tip } from '../controls/controls';

// When the table is narrow (the detail panel open on a small screen), only SP and grounds stay next to the name, so the name is not cut into a sliver.
// Strategy, later and earlier are in the detail panel too ("What to weigh for priority"). English headings are long, so the strategy column is wider
const cols = () => cx('grid grid-cols-[48px_minmax(0,1fr)_64px_64px] items-start gap-x-3', L.lang === 'en' ? '@[640px]:grid-cols-[48px_minmax(0,1fr)_64px_56px_56px_64px_64px]' : '@[640px]:grid-cols-[48px_minmax(0,1fr)_40px_56px_56px_64px_64px]');
const WIDE = (s: PSort) => s === 'strategy' || s === 'downstream' || s === 'upstream';

// The main goal of a problem: the link marked main, else the first (ADR-0029)
const mainGoal = (m: Model, pid: string) => { const ls = m.goalLinksOf(pid); return (ls.find((l) => l.main) ?? ls[0])?.goal; };

interface Group { key: string; label: string; head: ReactNode; note?: string; list: PRef[] }

function useGroups(): Group[] {
  const { m, visible, groupBy } = useStore();
  const rows = m.order.filter((r) => visible(r.p.id));
  if (groupBy === 'area') {
    return m.d.areas.map((area, ci): Group => ({
      key: `ba:${area.id}`, label: area.name, head: <><Dot ci={ci} className="size-3 rounded-[4px]" />{area.name}</>,
      list: rows.filter((r) => r.area.id === area.id),
    })).filter((g) => g.list.length);
  }
  const goals = [...m.d.goals].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  const known = new Set(goals.map((g) => g.id));
  const byGoal = goals.map((g): Group => ({
    key: `bg:${g.id}`, label: `${g.id} ${g.name}`, head: <><IdPill code={g.id} />{g.name}</>,
    list: rows.filter((r) => mainGoal(m, r.p.id) === g.id),
  }));
  const none: Group = { key: 'bg:-', label: L.group.noGoal, head: <>{L.group.noGoal}</>, note: L.group.noGoalNote, list: rows.filter((r) => { const g = mainGoal(m, r.p.id); return !g || !known.has(g); }) };
  return [...byGoal, none].filter((g) => g.list.length);
}

export function ProblemListView() {
  const { m, sel, folded, toggleFold, setFolded, psort, setPSort, groupBy } = useStore();
  const focus = sel.k === 'problem' ? sel.id : sel.k === 'cell' ? sel.p : null;
  useEffect(() => {
    if (focus) document.getElementById(`pl-${focus}`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useGroups();
  const total = groups.reduce((n, g) => n + g.list.length, 0);
  const key = (r: PRef) => {
    if (psort === 'unreasoned') return m.review(r.p.id).loose.length;
    const w = m.weight(r.p.id);
    return psort === 'sp' ? w.sp : psort ? w[psort].length : 0;
  };
  const sorted = psort ? groups.flatMap((g) => g.list).sort((a, b) => key(b) - key(a) || a.p.id.localeCompare(b.p.id)) : [];
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-4">
      <div className="mx-auto grid max-w-[980px] gap-8">
        <ViewBar
          count={<span className="text-[12px] tabular-nums text-ink2">{L.fmt.count(total)}</span>}
          onFold={psort ? undefined : () => setFolded(groupBy === 'goal' ? 'bg:' : 'ba:', groups.map((g) => g.key))}
          onOpen={psort ? undefined : () => setFolded(groupBy === 'goal' ? 'bg:' : 'ba:', [])}
          foldLabel={groupBy === 'goal' ? L.fold.byGoal : L.fold.byArea}
        />
        {psort ? (
          <section>
            <p className="flex flex-wrap items-baseline gap-3 text-[14px] text-ink2">
              {L.plist.sorted(colName(psort))}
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

// The heading word and the sort word. Only the grounds column sorts by something other than its heading (insights without a reason)
const colHead = (s: PSort) => ({ strategy: L.plist.strategy, downstream: L.plist.downs, upstream: L.plist.ups, sp: L.plist.sp, unreasoned: L.plist.grounds })[s];
const colName = (s: PSort) => (s === 'unreasoned' ? L.plist.unreasoned : colHead(s));
const colTitle = (s: PSort) => ({ strategy: L.plist.strategyTitle, downstream: L.plist.downsTitle, upstream: L.plist.upsTitle, sp: L.plist.spTitle, unreasoned: L.plist.groundsTitle })[s];

function Table({ list, focus, className }: { list: PRef[]; focus: string | null; className?: string }) {
  const { m, select, setHover, psort, setPSort, groupBy } = useStore();
  return (
    <div className={cx('@container overflow-hidden rounded-xl border border-hair bg-surface', className)}>
      <div className={cx(cols(), 'border-b border-hair bg-sunken px-4 py-1.5 text-[12px] font-semibold text-ink2')}>
        <span>ID</span><span>{L.noun.problems}</span>
        {(['strategy', 'downstream', 'upstream', 'sp', 'unreasoned'] as const).map((s) => (
          <Tip key={s} text={`${colTitle(s)}\n${L.plist.sortBy(colName(s))}`}><button
            type="button"
            aria-pressed={psort === s}
            onClick={() => setPSort(psort === s ? null : s)}
            className={cx('items-center justify-end gap-0.5 whitespace-nowrap text-right hover:text-ink', WIDE(s) ? 'hidden @[640px]:inline-flex' : 'inline-flex', psort === s && 'text-ink')}
          >
            {psort === s && <ArrowDown size={12} strokeWidth={2.5} aria-hidden />}{colHead(s)}
          </button></Tip>
        ))}
      </div>
      {list.map((r) => {
        const active = focus === r.p.id;
        const w = m.weight(r.p.id);
        const rv = m.review(r.p.id);
        const all = rv.grounds.length + rv.loose.length;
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
            className={cx(cols(), 'w-full border-b border-hair px-4 py-2.5 text-left transition-colors last:border-b-0', active ? 'bg-sunken' : 'hover:bg-sunken', closed(r.p.status) && !active && 'opacity-60')}
          >
            <span className="flex h-[22px] items-center"><CodePill code={r.p.id} ci={r.ci} /></span>
            <Tip text={r.p.name} full><span className={cx('line-clamp-2 min-w-0 text-[14px] leading-[22px] [word-break:auto-phrase]', active && 'font-semibold')}>
              {r.p.name}{r.p.origin === 'ai' && <AiMark className="ml-1.5 align-[-2px]" />}{r.p.status !== 'open' && <span className="ml-1.5 inline-block align-[-1px]"><StatusBadge status={r.p.status} /></span>}
              {marks.map((g) => <Tip key={g} text={psort ? (m.goalById.get(g)?.name ?? g) : L.group.alsoGoal(g)}><span className="ml-1.5 inline-block align-[-1px]"><IdPill code={g} className="font-semibold text-ink2" /></span></Tip>)}
            </span></Tip>
            {[w.strategy.length, w.downstream.length, w.upstream.length].map((n, i) => (
              <span key={i} className={cx('hidden h-[22px] items-center justify-end text-[12px] tabular-nums @[640px]:flex', n ? 'text-ink' : 'text-ink2')}>{n}</span>
            ))}
            <Tip text={L.plist.spTitle}><span className="flex h-[22px] items-center justify-end gap-0.5 text-[12px] tabular-nums text-ink">
              {w.sp}{w.unsized > 0 && <span className="text-ink2">+{w.unsized}</span>}
            </span></Tip>
            <Tip text={L.plist.groundsTitle}><span className="flex h-[22px] items-center justify-end text-[12px] tabular-nums">
              <span className={rv.grounds.length ? 'text-ink' : 'text-ink2'}>{rv.grounds.length}</span><span className="text-ink2">/{all}</span>
            </span></Tip>
          </button>
        );
      })}
    </div>
  );
}
