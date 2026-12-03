// The source view. Sources of every kind (talks, articles, videos, docs, research, notes) by month, newest first, as a bento of cards (SourceCards.tsx).
// Records (notes of what happened when an action was tried) are kept out of the cards and listed one per line under each month, folded at first,
// so the talks and articles are not buried under them.
// Pressing a card shows the session or source in the detail panel; while a session is shown, scrolling switches to the session that reaches the top.

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/state';
import { Count, FilterSelect, FoldHead, IdPill, PageToolbar, SearchBox, cx } from '../parts/ui';
import { L } from '../data/i18n';
import { TAKEN, collectionsWord, dayOf, mediumMatch, mediumOptions, type Taken } from '../data/source';
import { PageSwitch } from '../blocks/blocks';
import type { Source } from '../../domain/types';
import { Bento, SourceCard } from './SourceCards';

export function SourcesView() {
  const { p, m, sel, select } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const jumping = useRef(false);
  // Only while the detail panel shows a session, scrolling the list switches to the session that reaches the top (not pushed to history).
  // Switching while a problem or insight is open would make what was pressed vanish with the scroll
  const selRef = useRef(sel);
  selRef.current = sel;
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    const io = new IntersectionObserver((entries) => {
      if (jumping.current || selRef.current.k !== 'session') return;
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      const sid = (top?.target as HTMLElement | undefined)?.dataset.sid;
      if (sid) select({ k: 'session', id: sid }, { quiet: true });
    }, { root, rootMargin: '-15% 0px -80% 0px', threshold: 0 });
    root.querySelectorAll('[data-sid]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [select]);
  // If a session was selected on open, scroll to it
  useEffect(() => {
    if (sel.k !== 'session' && sel.k !== 'source') return;
    const el = box.current?.querySelector<HTMLElement>(sel.k === 'session' ? `[data-sid="${sel.id}"]` : `[data-src="${sel.id}"]`);
    if (el) { jumping.current = true; el.scrollIntoView({ block: 'start' }); window.setTimeout(() => { jumping.current = false; }, 300); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [q, setQ] = useState('');
  const [medium, setMedium] = useState('');
  const [taken, setTaken] = useState<Taken | ''>('');
  const [coll, setColl] = useState('');
  const [openRecords, setOpenRecords] = useState<Set<string>>(() => new Set());
  const toggleRecords = (month: string) => setOpenRecords((s) => { const n = new Set(s); if (n.has(month)) n.delete(month); else n.add(month); return n; });
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // Filters. Talks (sessions) also match on their fields as sources (medium, taken, collection, title)
  const keep = (x?: Source) => !!x && mediumMatch(m.d.vocab, x.medium, medium) && (!taken || x.taken === taken) && (!coll || (coll === '_none' ? !x.collection : x.collection === coll))
    && words.every((w) => `${x.title ?? ''} ${x.label} ${m.sessions.get(x.session ?? '')?.title ?? ''} ${m.sessions.get(x.session ?? '')?.who ?? ''}`.toLowerCase().includes(w));
  const filtered = !!(q || medium || taken || coll);
  const allTotal = m.sources.length;
  const months = byMonth(m.sources.filter(keep));
  const total = months.reduce((n, g) => n + g.list.length, 0);
  const media = mediumOptions(m.d.vocab, m.sources.map((x) => x.medium));
  const cw = collectionsWord(p.collections.map((b) => b.kind), m.d.vocab);
  return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
      <PageToolbar>
        <PageSwitch />
        <span aria-hidden="true" className="h-6 w-px bg-hair" />
        <SearchBox value={q} onChange={setQ} placeholder={L.sources.search} label={L.sources.searchLabel} />
        {media.length > 1 && <FilterSelect label={L.filter.medium} all={L.filter.all(L.filter.medium)} value={medium} onChange={setMedium} options={media} />}
        <FilterSelect label={L.filter.taken} all={L.filter.all(L.filter.taken)} value={taken} onChange={setTaken} options={TAKEN.filter((k) => m.sources.some((x) => x.taken === k)).map((k): [Taken, string] => [k, L.taken[k]])} />
        {(p.collections.length > 1 || m.sources.some((x) => !x.collection)) && <FilterSelect label={cw} all={L.filter.all(cw)} value={coll} onChange={setColl} options={[...p.collections.map((b) => [b.id, b.name] as [string, string]), ['_none', L.sources.outside(cw)]]} />}
        <Count n={filtered ? total : allTotal} total={allTotal} />
      </PageToolbar>
    <div ref={box} className="min-h-0 overflow-y-auto px-8 pb-12 pt-6">
      {!months.length && <p className="mx-auto max-w-[1100px] rounded-xl border border-dashed border-axis p-6 text-center text-ink2">{L.sources.none}</p>}
      {months.map((g) => {
        const records = g.list.filter((x) => m.groupOf(x) === 'record');
        const cards = g.list.filter((x) => m.groupOf(x) !== 'record');
        // A record selected from elsewhere opens its month, so it can be seen in the list
        const open = openRecords.has(g.month) || (sel.k === 'source' && records.some((x) => x.id === sel.id));
        return (
          <section key={g.month} className="mx-auto mb-10 max-w-[1100px]">
            <h2 className="mb-3 text-[14px] font-bold tabular-nums text-ink2">{g.month ? L.fmt.month(g.month) : L.sources.undated}</h2>
            {cards.length > 0 && <Bento>{cards.map((x) => <SourceCard key={x.id} x={x} />)}</Bento>}
            {records.length > 0 && <Records list={records} open={open} onToggle={() => toggleRecords(g.month)} spaced={cards.length > 0} />}
          </section>
        );
      })}
    </div>
    </div>
  );
}

// The records of a month, one per line: the day, the title and the action whose result it records
function Records({ list, open, onToggle, spaced }: { list: Source[]; open: boolean; onToggle: () => void; spaced: boolean }) {
  const { m, sel, select } = useStore();
  return (
    <div className={spaced ? 'mt-4' : undefined}>
      <FoldHead open={open} onToggle={onToggle} label={L.sources.recordsWhat} count={<span className="text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(list.length)}</span>} className="text-[14px] font-semibold text-ink2">
        {L.sources.records}
      </FoldHead>
      {open && (
        <>
          <p className="mb-2 ml-9 mt-0.5 text-[12px] text-ink2">{L.sources.recordsNote}</p>
          <ul className="m-0 ml-9 grid list-none overflow-hidden rounded-xl border border-hair bg-surface p-0">
            {list.map((x) => {
              const a = x.action ? m.actionById.get(x.action) : undefined;
              const active = sel.k === 'source' && sel.id === x.id;
              return (
                <li key={x.id} className="border-b border-hair last:border-b-0">
                  <button type="button" data-src={x.id} onClick={() => select({ k: 'source', id: x.id })} className={cx('grid w-full scroll-mt-3 grid-cols-[88px_minmax(0,1fr)_minmax(0,0.8fr)] items-center gap-3 px-4 py-2 text-left text-[14px] hover:bg-sunken', active && 'bg-sunken font-semibold')}>
                    <span className="text-[12px] tabular-nums text-ink2">{dayOf(x)}</span>
                    <span className="truncate">{x.title ?? x.label}</span>
                    <span className="flex min-w-0 items-center gap-2 text-[12px] text-ink2">{a && <><IdPill code={a.id} /><span className="truncate">{a.name}</span></>}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

// Newest first by the day it was taken (or its own date), one group per month. Sources without a date go last
function byMonth(list: Source[]): { month: string; list: Source[] }[] {
  const key = (x: Source) => x.takenAt ?? x.at ?? '';
  const sorted = [...list].sort((a, b) => key(b).localeCompare(key(a)) || a.id.localeCompare(b.id));
  const out: { month: string; list: Source[] }[] = [];
  for (const x of sorted) {
    const mo = dayOf(x)?.slice(0, 7) ?? '';
    if (out.at(-1)?.month !== mo) out.push({ month: mo, list: [] });
    out.at(-1)!.list.push(x);
  }
  return out;
}
