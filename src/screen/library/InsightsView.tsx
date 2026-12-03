// The insight page (library scene). Lists all insights, filtered by words, author, medium and whether linked to a problem.
// It is the way in to insights linked to nothing. In edit mode, insights are linked to problems here.

import { useMemo, useState } from 'react';
import { useStore } from '../state/state';
import { AUTHOR, mediumMatch, mediumOptions } from '../data/source';
import { L } from '../data/i18n';
import { InsightList, PageSwitch } from '../blocks/blocks';
import { Count, FilterSelect, FilterToggle, PageToolbar, SearchBox } from '../parts/ui';
import type { Author } from '../../domain/types';

const LIMIT = 150;

export function InsightsView() {
  const { m, looseOnly, setLooseOnly } = useStore();
  const [q, setQ] = useState('');
  const [author, setAuthor] = useState<Author | ''>('');
  const [medium, setMedium] = useState('');
  const [more, setMore] = useState(false);
  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return m.d.insights.filter((i) => {
      if (looseOnly && m.links.from(i.id).length) return false;
      if (author && i.author !== author) return false;
      if (medium && !mediumMatch(m.d.vocab, m.sourceById.get(i.source)?.medium, medium)) return false;
      const hay = `${i.text} ${i.verify ?? ''} ${i.who ?? ''} ${m.sourceById.get(i.source)?.label ?? ''}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [m, q, author, medium, looseOnly]);
  const media = mediumOptions(m.d.vocab, m.sources.map((s) => s.medium));
  return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
      <PageToolbar>
        <PageSwitch />
        <span aria-hidden="true" className="h-6 w-px bg-hair" />
        <SearchBox value={q} onChange={(v) => { setQ(v); setMore(false); }} placeholder={L.insights.search} label={L.insights.searchLabel} />
        <FilterSelect label={L.filter.author} all={L.filter.all(L.filter.author)} value={author} onChange={setAuthor} options={AUTHOR.map((a): [Author, string] => [a, L.author[a]])} />
        {media.length > 1 && <FilterSelect label={L.filter.medium} all={L.filter.all(L.filter.medium)} value={medium} onChange={setMedium} options={media} />}
        <FilterToggle on={looseOnly} onClick={() => setLooseOnly(!looseOnly)}>{L.insights.loose}</FilterToggle>
        <Count n={list.length} total={m.d.insights.length} />
      </PageToolbar>
      <div className="min-h-0 overflow-y-auto px-8 pb-16 pt-6">
        <div className="mx-auto grid max-w-[860px] gap-5">
          {list.length ? <InsightList list={more ? list : list.slice(0, LIMIT)} withTargets page /> : <p className="rounded-xl border border-dashed border-axis p-6 text-center text-ink2">{L.insights.none}</p>}
          {!more && list.length > LIMIT && <button type="button" onClick={() => setMore(true)} className="justify-self-center rounded-lg border border-hair px-4 py-1.5 text-[14px] text-ink2 hover:border-axis hover:text-ink">{L.insights.more(list.length - LIMIT)}</button>}
        </div>
      </div>
    </div>
  );
}
