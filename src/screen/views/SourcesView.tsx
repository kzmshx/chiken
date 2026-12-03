// The source view. From the newest month, collections (conferences, meetups, etc.) and sources without a collection (articles, videos, docs, notes).
// Sessions in a collection: heard or read ones by day with summary, photos, takeaways and the problems their insights help; slides-only ones briefly after.
// Sources that are not sessions (research, strategy notes, records, articles) are one row each; pressing shows their insights in the detail panel.

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state';
import { CodePill, Count, cx, FilterSelect, PageToolbar, SearchBox } from '../components/ui';
import { GROUP_ORDER, type Model } from '../data/map';
import { L } from '../data/i18n';
import { TAKEN, collectionsWord, dayOf, mediumMatch, mediumOf, mediumOptions, type Taken } from '../data/source';
import { VocabTag } from '../components/VocabIcon';
import { PageSwitch } from '../components/blocks';
import type { Source, Session } from '../../domain/types';
import type { Payload } from '../payload';
import { Tip } from '../components/controls';

export function SourcesView() {
  const { p, m, sel, select } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const jumping = useRef(false);
  // Scroll the pressed session to the top of the list. While scrolling, selection following the scroll is paused
  const pick = (id: string) => {
    select({ k: 'session', id });
    const el = box.current?.querySelector<HTMLElement>(`[data-sid="${id}"]`);
    if (!el) return;
    jumping.current = true;
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    window.setTimeout(() => { jumping.current = false; }, 700);
  };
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
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // Filters. Talks (sessions) also match on their fields as sources (medium, taken, collection, title)
  const keep = (x?: Source) => !!x && mediumMatch(m.d.vocab, x.medium, medium) && (!taken || x.taken === taken) && (!coll || (coll === '_none' ? !x.collection : x.collection === coll))
    && words.every((w) => `${x.title ?? ''} ${x.label} ${m.sessions.get(x.session ?? '')?.title ?? ''} ${m.sessions.get(x.session ?? '')?.who ?? ''}`.toLowerCase().includes(w));
  const filtered = !!(q || medium || taken || coll);
  const all = groupSources(m, p);
  const allTotal = all.reduce((n, g) => n + g.sessions.length + g.others.length, 0);
  const groups = all
    .map((g) => ({ ...g, sessions: g.sessions.filter((se) => keep(m.sourceOfSession(se.id))), others: g.others.filter(keep) }))
    .filter((g) => g.sessions.length || g.others.length);
  const total = groups.reduce((n, g) => n + g.sessions.length + g.others.length, 0);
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
      {!groups.length && <p className="mx-auto max-w-[1100px] rounded-xl border border-dashed border-axis p-6 text-center text-ink2">{L.sources.none}</p>}
      {groups.map((g) => {
        const S = g.sessions.filter((s) => s.firsthand);
        const slides = g.sessions.filter((s) => !s.firsthand);
        const days = [...new Set(S.map((s) => s.day))].sort();
        return (
          <div key={g.id} className="mx-auto mb-14 max-w-[1100px]">
            {groups.length > 1 && g.month && g.month !== groups[groups.indexOf(g) - 1]?.month && (
              <div className="mb-4 text-[14px] font-bold tabular-nums text-ink2">{L.fmt.month(g.month)}</div>
            )}
            {groups.length > 1 && (
              <header className="mb-5 border-b border-hair pb-3">
                <div className="text-[12px] font-semibold text-ink2">{g.kindLabel}</div>
                <h2 className="text-[20px] font-bold leading-snug">{g.name}</h2>
              </header>
            )}
      {days.map((day) => (
        <section key={day} className="mx-auto mb-9 max-w-[1100px]">
          <h3 className="mb-3.5 text-[16px] font-bold tracking-wide text-ink2">{L.fmt.day(day)}</h3>
          <div className="grid gap-4">
            {S.filter((s) => s.day === day).map((s) => {
              const id = s.id;
              const src = m.sourceOfSession(id);
              const its = src ? m.order.filter((r) => m.insightsAt(src.id, r.p.id).length) : [];
              const photos = s.photos ?? [];
              const active = sel.k === 'session' && sel.id === id;
              return (
                <article
                  key={id}
                  data-sid={id}
                  onClick={() => pick(id)}
                  onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); pick(id); } }}
                  tabIndex={0}
                  role="button"
                  aria-label={L.sources.open(s.title ?? s.name)}
                  className={cx('grid scroll-mt-3 cursor-pointer grid-cols-[64px_1fr] gap-x-5 rounded-2xl border bg-surface px-6 py-5 transition-colors', active ? 'border-ink' : 'border-hair hover:border-axis')}
                >
                  <div className="pt-0.5 text-[14px] tabular-nums text-ink2">{s.time}{photos.length > 0 && <Tip text={L.sources.photosTitle}><span className="mt-1 block text-[12px]">{L.count.photos(photos.length)}</span></Tip>}</div>
                  <div className="min-w-0">
                    <h3 className="text-[16px] font-bold leading-snug">{s.title ?? s.name}</h3>
                    <div className="mb-3 mt-1 flex flex-wrap items-center gap-x-3 text-[12px] text-ink2">
                      {src && src.medium !== 'talk' && <VocabTag e={mediumOf(m.d.vocab, src.medium)} />}
                      <span>{[s.name, s.who].filter(Boolean).join(L.fmt.gap)}</span>
                    </div>
                    {s.sum && <p className="mb-3 text-[14px] leading-[1.85]">{s.sum}</p>}
                    {its.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {its.map((r) => (
                          <Tip key={r.p.id} text={L.sources.cellTitle(r.area.name, m.insightsAt(src!.id, r.p.id).length)}><button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); select({ k: 'cell', src: src!.id, p: r.p.id }); }}
                            className="inline-flex h-7 items-center gap-1.5 rounded-[10px] border border-hair bg-page pl-1 pr-3 text-[12px] hover:border-axis"
                          >
                            <CodePill code={r.p.id} ci={r.ci} />
                            {r.p.name}
                          </button></Tip>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      {slides.length > 0 && (
        <section className="mx-auto mb-9 max-w-[1100px]">
          <h3 className="mb-1 text-[16px] font-bold tracking-wide text-ink2">{L.sourceGroup.slides}</h3>
          <p className="mb-4 text-[14px] text-ink2">{L.sources.slidesNote}</p>
          <div className="grid gap-2">
            {slides.map((s) => {
              const src = m.sourceOfSession(s.id);
              const n = src ? m.insightsFrom(src.id).length : 0;
              const active = sel.k === 'session' && sel.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-sid={s.id}
                  onClick={() => pick(s.id)}
                  className={cx('grid scroll-mt-3 grid-cols-[96px_1fr_auto] items-center gap-x-4 rounded-xl border bg-surface px-4 py-3 text-left transition-colors', active ? 'border-ink' : 'border-hair hover:border-axis')}
                >
                  <span className="text-[12px] tabular-nums text-ink2">{L.fmt.dayTime(s.day, s.time)}</span>
                  <span className="min-w-0"><span className="flex min-w-0 items-center gap-2 text-[14px] font-semibold"><span className="truncate">{s.name}</span>{src && src.medium !== 'talk' && <VocabTag e={mediumOf(m.d.vocab, src.medium)} className="text-[12px] font-normal text-ink2" />}</span>{s.title && <span className="block truncate text-[12px] text-ink2">{s.title}</span>}</span>
                  <span className="whitespace-nowrap text-[12px] tabular-nums text-ink2">{n > 0 ? L.count.insights(n) : s.slides?.length ? L.sources.hasSlides : ''}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
            <SourceRows list={g.others} />
          </div>
        );
      })}
    </div>
    </div>
  );
}

type Group = { id: string; name: string; kindLabel: string; month: string; sessions: Session[]; others: Source[] };

// Collections in time order (newest first). A collection goes in the month it was held; sources without a collection form one group per month.
// Sources without a date go last
function groupSources(m: Model, p: Payload): Group[] {
  const sessionOf = (s: Session) => m.sourceOfSession(s.id);
  const out: Group[] = p.collections.map((b) => ({
    id: b.id, name: b.name, kindLabel: [b.kindLabel, b.dates?.length ? (b.dates.length > 1 ? L.fmt.range(b.dates[0], b.dates.at(-1)!.slice(5)) : b.dates[0]) : ''].filter(Boolean).join(L.fmt.sep), month: b.dates?.[0]?.slice(0, 7) ?? '',
    sessions: m.d.sessions.filter((s) => sessionOf(s)?.collection === b.id),
    others: m.sources.filter((x) => x.collection === b.id && !x.session),
  }));
  const loose = m.sources.filter((x) => (!x.collection || !p.collections.some((b) => b.id === x.collection)) && !x.session);
  const months = [...new Set(loose.map((x) => dayOf(x)?.slice(0, 7) ?? ''))];
  for (const mo of months) {
    out.push({ id: `_loose-${mo}`, name: mo ? L.sources.loose : L.sources.undated, kindLabel: L.sources.looseKind, month: mo, sessions: [], others: loose.filter((x) => (dayOf(x)?.slice(0, 7) ?? '') === mo) });
  }
  // Newest month first. Undated last. Within a month, collections first
  return out.filter((g) => g.sessions.length || g.others.length)
    .sort((a, b) => (a.month === '' ? 1 : 0) - (b.month === '' ? 1 : 0) || b.month.localeCompare(a.month) || (a.id.startsWith('_') ? 1 : 0) - (b.id.startsWith('_') ? 1 : 0));
}

// Sources that are not sessions, one row each by kind
function SourceRows({ list }: { list: Source[] }) {
  const { m, sel, select } = useStore();
  if (!list.length) return null;
  const order = GROUP_ORDER.filter((g) => g !== 'firsthand' && g !== 'slides');
  return (
    <>
      {order.filter((g) => list.some((x) => m.groupOf(x) === g)).map((g) => (
        <section key={g} className="mb-9">
          <h3 className="mb-3 text-[16px] font-bold tracking-wide text-ink2">{L.sourceGroup[g]}</h3>
          <div className="grid gap-2">
            {list.filter((x) => m.groupOf(x) === g).map((x) => {
              const n = m.insightsFrom(x.id).length;
              const active = sel.k === 'source' && sel.id === x.id;
              return (
                <button
                  key={x.id}
                  type="button"
                  data-src={x.id}
                  onClick={() => select({ k: 'source', id: x.id })}
                  className={cx('grid scroll-mt-3 grid-cols-[1fr_auto] items-center gap-x-4 rounded-xl border bg-surface px-4 py-3 text-left transition-colors', active ? 'border-ink' : 'border-hair hover:border-axis')}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold">{x.title ?? x.label}</span>
                    <span className="flex min-w-0 items-center gap-2 text-[12px] text-ink2">
                      {dayOf(x) && <span className="tabular-nums">{dayOf(x)}</span>}
                      {!['research', 'plan', 'record'].includes(g) && <VocabTag e={mediumOf(m.d.vocab, x.medium)} />}
                      {x.title && x.label !== x.title && <span className="truncate">{x.label}</span>}
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-[12px] tabular-nums text-ink2">{n > 0 ? L.count.insights(n) : ''}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
