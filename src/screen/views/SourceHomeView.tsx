// The collection cover (ADR-0031. The home of an export starting from sources). If the range is one collection, show its cover (title, period, counts, related problems, summary).
// For an export not narrowing the range (library), show the list of collections and recent sources.

import { useStore } from '../state';
import { TAKEN, collectionsWord, dayOf, firsthand, mediumCounts, mediumOf } from '../data/source';
import { L } from '../data/i18n';
import { VocabTag } from '../components/VocabIcon';
import type { Source } from '../../domain/types';
import type { CollectionInfo } from '../payload';
import { CodePill, Dot } from '../components/ui';

function Tiles({ cells }: { cells: [string, number | string][] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2">
      {cells.map(([label, n]) => (
        <div key={label} className="min-w-0 rounded-xl border border-hair bg-surface px-4 py-3">
          <b className="block text-[20px] leading-tight tabular-nums">{n}</b>
          <span className="block text-[12px] leading-[1.6] text-ink2">{label}</span>
        </div>
      ))}
    </div>
  );
}

const span = (d?: string[]) => (!d?.length ? '' : d.length === 1 ? d[0] : L.fmt.range(d[0], d[d.length - 1].slice(5)));

export function SourceHomeView() {
  const { p, m } = useStore();
  const single = p.collections.length === 1 && m.sources.every((s) => s.collection === p.collections[0].id);
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-8">
      <div className="mx-auto grid max-w-[1100px] gap-10">
        {single ? <Cover b={p.collections[0]} /> : <Library />}
      </div>
    </div>
  );
}

// Related problems. Ordered by most insights from sources in this range; pressing moves to the map scene filtered by this range
function Related({ scope, ids }: { scope: string; ids: Set<string> }) {
  const { m, setMode, select, setSrcFilter } = useStore();
  const count = new Map<string, number>();
  for (const i of m.d.insights) if (ids.has(i.source)) for (const pid of m.links.targets(i.id, 'Problem')) count.set(pid, (count.get(pid) ?? 0) + 1);
  const rows = m.order.filter((r) => count.has(r.p.id)).sort((a, b) => count.get(b.p.id)! - count.get(a.p.id)!);
  if (!rows.length) return null;
  const max = Math.max(...count.values());
  const open = (pid?: string) => { setSrcFilter(scope); setMode('pboard'); if (pid) select({ k: 'problem', id: pid }); };
  return (
    <section>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="text-[16px] font-bold">{L.home.related}</h2>
        <span className="text-[12px] text-ink2">{L.home.relatedNote(rows.length)}</span>
        <button type="button" onClick={() => open()} className="ml-auto whitespace-nowrap text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.home.relatedAll}</button>
      </div>
      <div className="grid max-w-[760px] gap-1.5 rounded-2xl border border-hair bg-surface px-5 py-4">
        {rows.map((r) => (
          <button key={r.p.id} type="button" onClick={() => open(r.p.id)} className="grid grid-cols-[minmax(0,1fr)_96px_32px] items-center gap-3 rounded-lg px-1 py-1 text-left text-[14px] hover:bg-sunken">
            <span className="flex min-w-0 items-center gap-2"><CodePill code={r.p.id} ci={r.ci} /><span className="truncate">{r.p.name}</span></span>
            <span className="h-2 rounded-full bg-axis/40"><span className="block h-2 rounded-full bg-ink/70" style={{ width: `${(count.get(r.p.id)! / max) * 100}%` }} /></span>
            <span className="text-right text-[12px] tabular-nums text-ink2">{count.get(r.p.id)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Cover({ b }: { b: CollectionInfo }) {
  const { m, setMode, select } = useStore();
  const srcs = m.sources.filter((s) => s.collection === b.id);
  const talks = m.d.sessions;
  const ids = new Set(srcs.map((s) => s.id));
  const nIns = m.d.insights.filter((i) => ids.has(i.source)).length;
  const d = b.summary;
  const openSession = (sid: string) => { setMode('sources'); select({ k: 'session', id: sid }); };
  return (
    <>
      <header>
        <div className="text-[12px] font-semibold text-ink2">{[b.kindLabel, span(b.dates)].filter(Boolean).join(L.fmt.sep)}</div>
        <h1 className="mt-1 text-[24px] font-bold leading-snug">{b.name}</h1>
        {d && <p className="mt-3 text-[14px] leading-[1.85] text-ink2">{d.lead}</p>}
      </header>
      <Tiles cells={[
        [L.sourceGroup.firsthand, talks.filter((s) => s.firsthand).length],
        [L.sourceGroup.slides, talks.filter((s) => !s.firsthand).length],
        [L.home.notes, srcs.filter((s) => s.medium === 'note').length],
        [L.noun.insights, nIns],
      ]} />
      <Related scope={b.id} ids={ids} />
      {d?.themes.length ? (
        <section className="grid gap-5">
          <h2 className="text-[16px] font-bold">{d.title}</h2>
          {d.themes.map((t, ti) => (
            <div key={t.name} className="rounded-2xl border border-hair bg-surface px-6 py-5">
              <h3 className="inline-flex items-center gap-2 text-[16px] font-bold"><Dot ci={ti} className="size-3 rounded-[4px]" />{t.name}</h3>
              <p className="mt-2 text-[14px] leading-[1.85]">{t.sum}</p>
              <ul className="m-0 mt-4 grid list-none gap-4 p-0">
                {t.items.map((ins) => {
                  const sids = [...new Set(ins.sessions)].filter((s) => m.sessions.has(s));
                  return (
                    <li key={ins.name} className="border-t border-hair pt-4">
                      <div className="text-[14px] font-semibold">{ins.name}</div>
                      <p className="mt-1 text-[14px] leading-[1.8] text-ink2">{ins.sum}</p>
                      {sids.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="text-[12px] text-ink2">{L.noun.sessions}</span>
                          {sids.map((sid) => (
                            <button key={sid} type="button" onClick={() => openSession(sid)} className="inline-flex h-6 items-center rounded-md border border-hair bg-page px-2.5 text-[12px] hover:border-axis">{m.sessions.get(sid)!.name}</button>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      ) : null}
    </>
  );
}

function Library() {
  const { p, m, setMode, select } = useStore();
  const loose = m.sources.filter((s) => !s.collection);
  const byMedium = mediumCounts(m.d.vocab, m.sources.map((s) => s.medium));
  const recent = [...m.sources].filter((s) => dayOf(s)).sort((a, b) => (b.takenAt ?? b.at ?? '').localeCompare(a.takenAt ?? a.at ?? '')).slice(0, 8);
  const cw = collectionsWord(p.collections.map((b) => b.kind), m.d.vocab);
  const openSource = (s: Source) => { setMode('sources'); select(s.session ? { k: 'session', id: s.session } : { k: 'source', id: s.id }); };
  return (
    <>
      <header>
        <h1 className="text-[24px] font-bold leading-snug">{L.side.library}</h1>
        <p className="mt-2 text-[14px] leading-[1.85] text-ink2">{L.home.libraryLead}</p>
      </header>
      <Tiles cells={[[L.noun.sources, m.sources.length], [cw, p.collections.length], [L.sources.outside(cw), loose.length], [L.noun.insights, m.d.insights.length]]} />
      <p className="-mt-6 text-[12px] text-ink2">{L.filter.medium}: {byMedium.join(L.fmt.sep)}{L.fmt.gap}{L.filter.taken}: {TAKEN.map((k) => `${L.taken[k]} ${m.sources.filter((s) => s.taken === k).length}`).join(L.fmt.sep)}{L.home.firsthand(m.sources.filter((s) => s.taken && firsthand(s.taken)).length)}</p>
      <section>
        <h2 className="mb-3 text-[16px] font-bold">{cw}</h2>
        <div className="grid gap-3">
          {p.collections.map((b) => {
            const ids = new Set(m.sources.filter((s) => s.collection === b.id).map((s) => s.id));
            return (
              <button key={b.id} type="button" onClick={() => setMode('sources')} className="rounded-2xl border border-hair bg-surface px-5 py-4 text-left hover:border-axis">
                <div className="text-[12px] text-ink2">{[b.kindLabel, span(b.dates)].filter(Boolean).join(L.fmt.sep)}</div>
                <div className="mt-0.5 text-[16px] font-bold">{b.name}</div>
                {b.summary && <p className="mt-1 line-clamp-2 text-[14px] leading-[1.75] text-ink2">{b.summary.lead}</p>}
                <div className="mt-2 text-[12px] tabular-nums text-ink2">{L.count.sources(ids.size)}{L.fmt.sep}{L.count.insights(m.d.insights.filter((i) => ids.has(i.source)).length)}</div>
              </button>
            );
          })}
        </div>
      </section>
      {recent.length > 0 && (
        <section>
          <h2 className="mb-3 text-[16px] font-bold">{L.home.recent}</h2>
          <div className="grid gap-2">
            {recent.map((s) => (
              <button key={s.id} type="button" onClick={() => openSource(s)} className="grid grid-cols-[88px_112px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-hair bg-surface px-4 py-2.5 text-left hover:border-axis">
                <span className="text-[12px] tabular-nums text-ink2">{dayOf(s)}</span>
                <VocabTag e={mediumOf(m.d.vocab, s.medium)} className="text-[12px] text-ink2" />
                <span className="truncate text-[14px]">{s.title ?? s.label}</span>
                <span className="text-[12px] tabular-nums text-ink2">{L.count.insights(m.insightsFrom(s.id).length)}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
