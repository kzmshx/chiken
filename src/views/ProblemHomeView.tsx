// 課題の側の概要（ADR-0007）。コンテキストの名前と説明、どこから手を付けるか、領域ごとの課題、最近取り込んだインプット、
// どの課題にも結ばれていない知見の数を 1 枚に置く。

import { useStore } from '../state';
import { dayOf, mediumOf } from '../model/source';
import { L } from '../model/i18n';
import { VocabTag } from '../components/VocabIcon';
import { Bullets } from '../components/blocks';
import { CodePill, Dot } from '../components/ui';

export function ProblemHomeView() {
  const { p, m, setMode, select, setLooseOnly } = useStore();
  const acts = m.d.actions;
  const loose = m.d.insights.filter((i) => !i.problems.length).length;
  const recent = [...m.sources].filter((s) => dayOf(s)).sort((a, b) => (b.takenAt ?? b.at ?? '').localeCompare(a.takenAt ?? a.at ?? '')).slice(0, 5);
  const cells: [string, number][] = [[L.noun.problems, m.order.length], [L.noun.actions, acts.length], [L.noun.insights, m.d.insights.length], [L.noun.sources, m.sources.length]];
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-8">
      <div className="mx-auto grid max-w-[1100px] gap-10">
        <header>
          <h1 className="text-[24px] font-bold leading-snug">{p.sides.problems}</h1>
          <p className="mt-2 max-w-[860px] text-[14px] leading-[1.85] text-ink2">{m.d.lead}</p>
        </header>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2">
          {cells.map(([label, n]) => (
            <div key={label} className="rounded-xl border border-hair bg-surface px-4 py-3">
              <b className="block text-[20px] leading-tight tabular-nums">{n}</b>
              <span className="block text-[12px] leading-[1.6] text-ink2">{label}</span>
            </div>
          ))}
        </div>
        <p className="-mt-6 text-[12px] text-ink2">{L.home.origins(m.order.length, m.order.filter((r) => r.p.origin === 'self').length, m.order.filter((r) => r.p.origin === 'ai').length)}</p>
        <section>
          <h2 className="mb-3 text-[16px] font-bold">{L.home.byArea}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(360px,1fr))] gap-3">
            {m.d.areas.map((a, ci) => {
              const list = m.order.filter((r) => r.area.id === a.id);
              return (
                <div key={a.id} className="rounded-2xl border border-hair bg-surface px-5 py-4">
                  <button type="button" onClick={() => setMode('pboard')} className="inline-flex items-center gap-2 text-left text-[14px] font-bold hover:underline hover:decoration-axis hover:underline-offset-4">
                    <Dot ci={ci} className="size-3 rounded-[4px]" />{a.name}<span className="text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(list.length)}</span>
                  </button>
                  <ul className="m-0 mt-2 grid list-none grid-cols-[minmax(0,1fr)] gap-1 p-0">
                    {list.map((r) => (
                      <li key={r.p.id}>
                        <button type="button" onClick={() => { setMode('pboard'); select({ k: 'problem', id: r.p.id }); }} className="flex w-full min-w-0 items-start gap-2 rounded-md px-1 py-1 text-left text-[14px] leading-[1.5] hover:bg-sunken">
                          <CodePill code={r.p.id} ci={r.ci} className="self-start" /><span className="line-clamp-2" title={r.p.name}>{r.p.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
        {m.d.priorityNote && (
          <section>
            <h2 className="mb-3 text-[16px] font-bold">{L.home.priority}</h2>
            <div className="rounded-2xl border border-dashed border-axis px-6 py-4 text-[14px] leading-[1.85]"><Bullets list={m.d.priorityNote.text} /></div>
          </section>
        )}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-6">
          {recent.length > 0 && (
            <section>
              <h2 className="mb-3 text-[16px] font-bold">{L.home.recent}</h2>
              <div className="grid gap-2">
                {recent.map((s) => (
                  <button key={s.id} type="button" onClick={() => { setMode('sources'); select(s.session ? { k: 'session', id: s.session } : { k: 'source', id: s.id }); }} className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-3 rounded-xl border border-hair bg-surface px-4 py-2.5 text-left hover:border-axis">
                    <span className="text-[12px] tabular-nums text-ink2">{dayOf(s)}</span>
                    <span className="min-w-0"><span className="block truncate text-[14px]">{s.title ?? s.label}</span><span className="flex items-center gap-2 text-[12px] text-ink2"><VocabTag e={mediumOf(m.d.vocab, s.medium)} /><span>{L.count.insights(m.insightsFrom(s.id).length)}</span></span></span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <section>
            <h2 className="mb-3 text-[16px] font-bold">{L.home.loose}</h2>
            <div className="rounded-2xl border border-hair bg-surface px-5 py-4 text-[14px] leading-[1.8]">
              {loose ? (
                <>
                  <b className="text-[20px] tabular-nums">{loose}</b>{L.home.looseText(loose)}
                  <button type="button" onClick={() => { setLooseOnly(true); setMode('insights'); }} className="mt-2 block text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.home.looseOpen}</button>
                </>
              ) : L.home.looseNone}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
