// 知見のページ（インプットの側）。すべての知見を、言葉・書き手・媒体・課題に結ばれているかで絞って一覧する。
// どの課題にも結ばれていない知見を拾う入口になる。編集モードでは、ここで知見を課題に結ぶ。

import { useMemo, useState } from 'react';
import { useStore } from '../state';
import { authorLabels } from '../model/map';
import { MEDIUM, type Medium } from '../model/source';
import { InsightList } from '../components/blocks';
import { Count, FilterSelect, FilterToggle, PageToolbar, SearchBox } from '../components/ui';
import type { Author } from '../types';

const LIMIT = 150;

export function InsightsView() {
  const { p, m, looseOnly, setLooseOnly } = useStore();
  const al = authorLabels(p.audience);
  const [q, setQ] = useState('');
  const [author, setAuthor] = useState<Author | ''>('');
  const [medium, setMedium] = useState<Medium | ''>('');
  const [more, setMore] = useState(false);
  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return m.d.insights.filter((i) => {
      if (looseOnly && i.problems.length) return false;
      if (author && i.author !== author) return false;
      if (medium && m.sourceById.get(i.source)?.medium !== medium) return false;
      const hay = `${i.text} ${i.verify ?? ''} ${i.who ?? ''} ${m.sourceById.get(i.source)?.label ?? ''}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [m, q, author, medium, looseOnly]);
  const media = (Object.keys(MEDIUM) as Medium[]).filter((k) => m.sources.some((s) => s.medium === k));
  return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
      <PageToolbar>
        <SearchBox value={q} onChange={(v) => { setQ(v); setMore(false); }} placeholder="知見を言葉で探す" label="知見を言葉で探す（スペースで区切ると、すべてを含むもの）" />
        <FilterSelect label="書き手" all="書き手すべて" value={author} onChange={setAuthor} options={(Object.keys(al) as Author[]).map((a) => [a, al[a]])} />
        {media.length > 1 && <FilterSelect label="媒体" all="媒体すべて" value={medium} onChange={setMedium} options={media.map((k) => [k, MEDIUM[k]])} />}
        <FilterToggle on={looseOnly} onClick={() => setLooseOnly(!looseOnly)}>課題に結ばれていないもの</FilterToggle>
        <Count n={list.length} total={m.d.insights.length} />
      </PageToolbar>
      <div className="min-h-0 overflow-y-auto px-8 pb-16 pt-6">
        <div className="mx-auto grid max-w-[860px] gap-5">
          {list.length ? <InsightList list={more ? list : list.slice(0, LIMIT)} withProblems /> : <p className="rounded-xl border border-dashed border-axis p-6 text-center text-ink2">当てはまる知見はない。</p>}
          {!more && list.length > LIMIT && <button type="button" onClick={() => setMore(true)} className="justify-self-center rounded-lg border border-hair px-4 py-1.5 text-[14px] text-ink2 hover:border-axis hover:text-ink">残り {list.length - LIMIT} 件も出す</button>}
        </div>
      </div>
    </div>
  );
}
