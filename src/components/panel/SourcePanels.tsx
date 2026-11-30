// インプットまわりの詳細。インプットと課題の組（その課題の手がかりになる知見）、セッションでないインプット、セッション

import { useState } from 'react';
import { useStore } from '../../state';
import { SOURCE_GROUP } from '../../model/map';
import { InsightList, PLink, Bullets } from '../blocks';
import { Lightbox } from '../Lightbox';
import { SectionTitle } from '../ui';
import { VocabTag } from '../VocabIcon';
import { mediumOf } from '../../model/source';
import { ExternalLinks, PointList, Title } from './parts';

export function CellPanel({ src, pid }: { src: string; pid: string }) {
  const { m } = useStore();
  const s = m.sourceById.get(src);
  const is = m.insightsAt(src, pid);
  const sess = s?.session ? m.sessions.get(s.session) : null;
  return (
    <>
      <div className="mb-1 text-[12px] text-ink2">{s ? SOURCE_GROUP[m.groupOf(s)] : ''}</div>
      <Title>{s?.label}{(sess?.title ?? s?.title) ? <span className="mt-1 block text-[14px] font-normal text-ink2">{sess?.title ?? s?.title}</span> : null}</Title>
      <div className="mb-2"><PLink id={pid} /></div>
      <SectionTitle>この課題の手がかりになる知見（{is.length}）</SectionTitle>
      <InsightList list={is} flat inSource />
    </>
  );
}

// セッションでないインプット（調べたこと・構想のメモ・記録・記事）。題と外部へのリンクと、拾った知見を出す
export function SourcePanel({ id }: { id: string }) {
  const { m, p, setMode, select } = useStore();
  const s = m.sourceById.get(id)!;
  const ins = m.insightsFrom(id);
  const collection = p.collections.find((b) => b.id === s.collection);
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink2">
        {collection && <span>{collection.name}</span>}
        {['research', 'plan', 'record'].includes(m.groupOf(s)) ? <span>{SOURCE_GROUP[m.groupOf(s)]}</span> : <VocabTag e={mediumOf(m.d.vocab, s.medium)} />}
        {s.at && <span className="tabular-nums">{s.at.slice(0, 10)}</span>}
        {s.takenAt && s.takenAt.slice(0, 10) !== s.at?.slice(0, 10) && <span className="tabular-nums">受け取った日 {s.takenAt.slice(0, 10)}</span>}
      </div>
      <Title>{s.title ?? s.label}</Title>
      {s.title && s.label !== s.title && <p className="text-[14px] text-ink2">{s.label}</p>}
      {s.action && m.actionById.get(s.action) && (
        <p className="mt-1 text-[14px] text-ink2">
          <button type="button" onClick={() => { setMode('aboard'); select({ k: 'action', id: s.action! }); }} className="text-left underline decoration-axis underline-offset-4 hover:text-ink">{s.action} {m.actionById.get(s.action)!.name}</button> を試した結果の記録。
        </p>
      )}
      <ExternalLinks links={[...(s.url ? [{ label: '元のページを開く', url: s.url }] : []), ...(s.links ?? [])]} />
      {s.points?.length ? (<><SectionTitle>要点</SectionTitle><PointList list={s.points} /></>) : null}
      <SectionTitle>知見（{ins.length}）</SectionTitle>
      {ins.length ? <InsightList list={ins} flat withProblems inSource /> : <p className="text-[14px] text-ink2">このインプットから拾った知見はない。</p>}
    </>
  );
}

export function SessionPanel({ sid }: { sid: string }) {
  const { m } = useStore();
  const s = m.sessions.get(sid)!;
  const src = m.sourceOfSession(sid);
  const ins = src ? m.insightsFrom(src.id) : [];
  const photos = s.photos ?? [];
  const [lb, setLb] = useState<number | null>(null);
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tabular-nums text-ink2">
        <span>{s.day} 日目　{s.time}</span>
        {src && src.medium !== 'talk' && <VocabTag e={mediumOf(m.d.vocab, src.medium)} />}
        <span>{s.attended ? '聴いた' : '資料だけ読んだ'}</span>
      </div>
      <Title>{s.title ?? s.name}</Title>
      <p className="text-[14px] text-ink2">{[s.name, s.who].filter(Boolean).join('　')}</p>
      <ExternalLinks links={s.slides ?? []} />
      {s.sum && <p className="mt-3">{s.sum}</p>}
      {s.take && (
        <div className="mt-4 rounded-r-lg border-l-[3px] border-axis bg-sunken py-2 pl-3.5 pr-3 text-[14px] leading-[1.8]" title="メモから AI がまとめたもの">
          <b className="mb-1 block text-[12px] font-semibold tracking-wide text-ink2">持ち帰ったこと</b>
          {s.take}
        </div>
      )}
      {photos.length > 0 && (
        <>
          <SectionTitle>会場の写真（{photos.length}）</SectionTitle>
          <div className="-mx-7 flex snap-x scroll-px-7 gap-2 overflow-x-auto px-7 pb-2">
            {photos.map((ph, i) => (
              <button
                key={i}
                type="button"
                title="写真を大きく見る"
                onClick={() => setLb(i)}
                className="h-[112px] w-[168px] shrink-0 cursor-zoom-in snap-start overflow-hidden rounded-lg border border-hair bg-sunken hover:border-axis"
              >
                <img src={ph.t} alt={`${s.title ?? s.name} の会場の写真 ${i + 1}`} loading="lazy" className="block size-full object-cover" />
              </button>
            ))}
          </div>
        </>
      )}
      {s.points?.length ? (<><SectionTitle>資料の要点</SectionTitle><PointList list={s.points} /></>) : null}
      {s.notes?.length ? (<><SectionTitle>所感</SectionTitle><Bullets list={s.notes} /></>) : null}
      {ins.length > 0 && (<><SectionTitle>知見（{ins.length}）</SectionTitle><InsightList list={ins} flat withProblems inSource /></>)}
      {lb !== null && <Lightbox list={photos} i={lb} title={s.title ?? s.name} onClose={() => setLb(null)} onStep={(d) => setLb((lb + d + photos.length) % photos.length)} />}
    </>
  );
}

