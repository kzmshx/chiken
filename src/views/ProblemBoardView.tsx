// The problem board. Problem cards grouped by area, laid out in columns.

import { useEffect } from 'react';
import { useStore } from '../state';
import { ProblemCard } from '../components/ProblemCard';
import { Dot, FoldHead } from '../components/ui';
import { ViewBar } from '../components/ViewBar';
import { L } from '../model/i18n';

export function ProblemBoardView() {
  const { m, sel, visible, folded, toggleFold, setFolded } = useStore();
  // Linked problems are highlighted only on selection (highlighting on hover looks like two are selected)
  const focus = sel.k === 'problem' ? sel.id : sel.k === 'cell' ? sel.p : null;
  useEffect(() => {
    if (focus) document.getElementById(`pc-${focus}`)?.scrollIntoView({ block: 'center' });
  }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const near = new Set<string>();
  if (focus) {
    for (const e of [...m.ups(focus), ...m.downs(focus), ...m.sames(focus)]) { near.add(e.up); near.add(e.down); }
  }
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-4">
      <div className="mx-auto max-w-[1440px]">
        <ViewBar
          count={<span className="text-[12px] tabular-nums text-ink2">{L.fmt.count(m.order.filter((r) => visible(r.p.id)).length)}</span>}
          onFold={() => setFolded('ba:', m.d.areas.map((a) => `ba:${a.id}`))}
          onOpen={() => setFolded('ba:', [])}
          foldLabel={L.fold.byArea}
        />
        <div className="mt-6" style={{ columnWidth: 300, columnGap: 24 }}>
        {m.d.areas.map((f, ci) => {
          const list = m.order.filter((r) => r.area.id === f.id && visible(r.p.id));
          if (!list.length) return null;
          const open = !folded.has(`ba:${f.id}`);
          return (
            <section key={f.id} aria-labelledby={`f-${f.id}`} className="mb-8 break-inside-avoid">
              <FoldHead open={open} onToggle={() => toggleFold(`ba:${f.id}`)} label={f.name} count={<span className="shrink-0 text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(list.length)}</span>} className="-ml-2 text-[16px] font-bold">
                <span id={`f-${f.id}`} className="inline-flex items-center gap-2"><Dot ci={ci} className="size-3 rounded-[4px]" />{f.name}</span>
              </FoldHead>
              {open && <p className="mb-3 mt-1 text-[14px] leading-[1.6] text-ink2">{f.sum}</p>}
              {open && (
                <div className="grid gap-4">
                  {list.map((r) => (
                    <ProblemCard key={r.p.id} r={r} ring={!!focus && near.has(r.p.id) && r.p.id !== focus} dim={!!focus && !near.has(r.p.id) && r.p.id !== focus} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
        </div>
      </div>
    </div>
  );
}
