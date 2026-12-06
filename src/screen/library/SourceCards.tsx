// Source cards laid out as a bento: equal-width columns, each card as tall as its content, placed newest first into the shortest column.
// CSS columns would flow down each column and break the order across a row, so the cards are placed by measuring them (no layout library).
// Used by the source page and by the recent sources on the library home. A card shows the first venue photo or the cover, the date, medium and collection,
// the title, the summary and the problems its insights help with

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { dayOf, mediumOf } from '../data/source';
import { VocabTag } from '../blocks/VocabIcon';
import { CodePill, cx } from '../parts/ui';
import { Tip } from '../controls/controls';
import type { Source } from '../../domain/types';

const MIN = 260; // The narrowest a column gets; columns stretch to fill the width
const GAP = 12;
const CHIPS = 3; // Problems shown on a card; the rest are counted

export function Bento({ children }: { children: ReactNode[] }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const layout = () => {
      const W = root.clientWidth;
      const cols = Math.max(1, Math.floor((W + GAP) / (MIN + GAP)));
      const w = (W - GAP * (cols - 1)) / cols;
      const tops: number[] = Array(cols).fill(0);
      for (const el of [...root.children] as HTMLElement[]) {
        el.style.width = `${w}px`;
        const c = tops.indexOf(Math.min(...tops));
        el.style.transform = `translate(${c * (w + GAP)}px, ${tops[c]}px)`;
        tops[c] += el.offsetHeight + GAP;
      }
      root.style.height = `${Math.max(0, Math.max(...tops) - GAP)}px`;
    };
    layout();
    // Relayout when the width changes or a card changes height (a photo loads)
    const ro = new ResizeObserver(layout);
    ro.observe(root);
    for (const el of root.children) ro.observe(el);
    return () => ro.disconnect();
  }, [children]);
  return <div ref={box} className="relative [&>*]:absolute [&>*]:left-0 [&>*]:top-0">{children}</div>;
}

export function SourceCard({ x, onOpen }: { x: Source; onOpen?: (x: Source) => void }) {
  const { p, m, sel, select } = useStore();
  const se = x.session ? m.sessions.get(x.session) : undefined;
  const g = m.groupOf(x);
  const image = se?.photos?.[0]?.t ?? x.cover ?? x.pictures?.[0]?.t; // The first venue photo, else the picture of the source (ADR-0050), else the first image of its material (ADR-0054)
  const title = se ? (se.title ?? se.name) : (x.title ?? x.label);
  const sub = se ? [se.name, se.who].filter(Boolean).join(L.fmt.gap) : x.title && x.label !== x.title ? x.label : '';
  const sum = se ? (se.firsthand ? se.sum : undefined) : x.sum;
  const coll = x.collection ? p.collections.find((b) => b.id === x.collection)?.name : undefined;
  const its = m.order.filter((r) => m.insightsAt(x.id, r.p.id).length);
  const n = m.insightsFrom(x.id).length;
  const target = se ? { k: 'session' as const, id: se.id } : { k: 'source' as const, id: x.id };
  const active = sel.k === target.k && sel.id === target.id;
  const open = () => (onOpen ? onOpen(x) : select(target));
  const kind = g === 'research' || g === 'plan' || g === 'record' || g === 'slides' ? <span>{L.sourceGroup[g]}</span> : x.medium && x.medium !== 'talk' ? <VocabTag e={mediumOf(m.d.vocab, x.medium)} /> : null;
  return (
    <article
      {...(se ? { 'data-sid': se.id } : { 'data-src': x.id })}
      onClick={open}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); open(); } }}
      tabIndex={0}
      role="button"
      aria-label={L.sources.open(title)}
      className={cx('scroll-mt-3 cursor-pointer overflow-hidden rounded-2xl border bg-surface transition-colors', active ? 'border-ink' : 'border-hair hover:border-axis')}
    >
      {image && <img src={image} alt="" loading="lazy" className="block aspect-[3/2] w-full border-b border-hair object-cover" />}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-ink2">
          {dayOf(x) && <span className="tabular-nums">{se ? `${dayOf(x)} ${se.time}` : dayOf(x)}</span>}
          {kind}
          {coll && <span className="truncate">{coll}</span>}
        </div>
        <h3 className="text-[14px] font-semibold leading-snug">{title}</h3>
        {sub && <div className="truncate text-[12px] text-ink2">{sub}</div>}
        {sum && <p className="line-clamp-4 text-[13px] leading-[1.75]">{sum}</p>}
        {its.length > 0 && (
          <div className="mt-0.5 flex flex-wrap gap-1.5">
            {its.slice(0, CHIPS).map((r) => (
              <Tip key={r.p.id} text={L.sources.cellTitle(r.area.name, m.insightsAt(x.id, r.p.id).length)}>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); select({ k: 'cell', src: x.id, p: r.p.id }); }}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-[10px] border border-hair bg-page p-[3px] pr-2.5 text-[12px] leading-[18px] hover:border-axis"
                >
                  <CodePill code={r.p.id} ci={r.ci} />
                  <span className="truncate">{r.p.name}</span>
                </button>
              </Tip>
            ))}
            {its.length > CHIPS && <span className="self-center text-[12px] text-ink2">{L.sources.moreProblems(its.length - CHIPS)}</span>}
          </div>
        )}
        {(n > 0 || (se && !se.firsthand && se.slides?.length)) && (
          <div className="text-[12px] tabular-nums text-ink2">{n > 0 ? L.count.insights(n) : L.sources.hasSlides}</div>
        )}
      </div>
    </article>
  );
}
