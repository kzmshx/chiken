// 課題のリスト。領域ごとに 1 行ずつの表で並べる。列はアクションのリストとそろえ、ID・課題・知見・アクション・前・後を出す。

import { useEffect } from 'react';
import { useStore } from '../state';
import { ViewBar } from '../components/ViewBar';
import { AiMark, CodePill, cx, Dot, FoldHead, StatusBadge } from '../components/ui';
import { closed } from '../model/source';
import { L } from '../model/i18n';

// 英語は「Insights」が長いので、知見の列を広げる
const cols = () => (L.lang === 'en' ? 'grid grid-cols-[48px_minmax(0,1fr)_56px_64px_56px_56px] items-start gap-x-3' : 'grid grid-cols-[48px_minmax(0,1fr)_40px_64px_56px_56px] items-start gap-x-3');

export function ProblemListView() {
  const { m, sel, select, setHover, visible, folded, toggleFold, setFolded } = useStore();
  const focus = sel.k === 'problem' ? sel.id : sel.k === 'cell' ? sel.p : null;
  useEffect(() => {
    if (focus) document.getElementById(`pl-${focus}`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = m.d.areas.map((area, ci) => ({ area, ci, list: m.order.filter((r) => r.area.id === area.id && visible(r.p.id)) })).filter((g) => g.list.length);
  const total = groups.reduce((n, g) => n + g.list.length, 0);
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-4">
      <div className="mx-auto grid max-w-[980px] gap-8">
        <ViewBar
          count={<span className="text-[12px] tabular-nums text-ink2">{L.fmt.count(total)}</span>}
          onFold={() => setFolded('ba:', m.d.areas.map((a) => `ba:${a.id}`))}
          onOpen={() => setFolded('ba:', [])}
          foldLabel={L.fold.byArea}
        />
        {groups.map(({ area, ci, list }) => {
          const open = !folded.has(`ba:${area.id}`);
          return (
            <section key={area.id}>
              <FoldHead open={open} onToggle={() => toggleFold(`ba:${area.id}`)} label={area.name} count={<span className="shrink-0 text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(list.length)}</span>} className="text-[16px] font-bold">
                <Dot ci={ci} className="size-3 rounded-[4px]" />{area.name}
              </FoldHead>
              {open && (
                <div className="ml-10 mt-2 overflow-hidden rounded-xl border border-hair bg-surface">
                  <div className={cx(cols(), 'border-b border-hair bg-sunken px-4 py-1.5 text-[12px] font-semibold text-ink2')}>
                    <span>ID</span><span>{L.noun.problems}</span>
                    <span className="text-right" title={L.plist.insightsTitle}>{L.noun.insights}</span>
                    <span className="text-right" title={L.plist.actionsTitle}>{L.noun.actions}</span>
                    <span className="text-right" title={L.plist.upsTitle}>{L.plist.ups}</span>
                    <span className="text-right" title={L.plist.downsTitle}>{L.plist.downs}</span>
                  </div>
                  {list.map((r) => {
                    const active = focus === r.p.id;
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
                        <span className={cx('line-clamp-2 min-w-0 text-[14px] leading-[22px] [word-break:auto-phrase]', active && 'font-semibold')} title={r.p.name}>
                          {r.p.name}{r.p.origin === 'ai' && <AiMark className="ml-1.5 align-[-2px]" />}{r.p.status !== 'open' && <span className="ml-1.5 inline-block align-[-1px]"><StatusBadge status={r.p.status} /></span>}
                        </span>
                        {[m.insightsOf(r.p.id).length, m.actionsOf(r.p.id).length + m.actionsAlso(r.p.id).length, m.above(r.p.id).size, m.below(r.p.id).size].map((n, i) => (
                          <span key={i} className="flex h-[22px] items-center justify-end text-[12px] tabular-nums text-ink2">{n}</span>
                        ))}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
