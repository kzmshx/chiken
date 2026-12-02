// 写真を大きく見る重ね表示。矢印のキーで前後に送り、Esc で閉じる。
// 大きい画像が読めないとき（zip の HTML だけを開いたときなど）は、縮小画像に戻す。

import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Photo } from '../../schema/types';
import { cx } from './ui';
import { L } from '../model/i18n';

export function Lightbox({ list, i, title, onClose, onStep }: { list: Photo[]; i: number; title: string; onClose: () => void; onStep: (d: number) => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onStep(-1);
      if (e.key === 'ArrowRight') onStep(1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, onStep]);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => opener?.focus();
  }, []);
  const btn = 'absolute grid size-11 place-items-center rounded-full border border-white/25 bg-black/40 text-white hover:bg-white/15';
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center bg-black/80" onClick={onClose}>
      <figure className="m-0 grid justify-items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
        <img
          key={list[i].f}
          src={list[i].f}
          alt={L.photo.alt(title, i + 1)}
          onError={(e) => { if (e.currentTarget.src !== list[i].t) e.currentTarget.src = list[i].t; }}
          className="max-h-[82vh] max-w-[86vw] rounded-lg shadow-2xl"
        />
        <figcaption className="text-[14px] text-neutral-200">{title}{L.fmt.gap}{i + 1} / {list.length}</figcaption>
      </figure>
      <button ref={closeRef} type="button" aria-label={L.common.close} className={cx(btn, 'right-5 top-5')} onClick={onClose}><X size={22} /></button>
      {list.length > 1 && (
        <>
          <button type="button" aria-label={L.photo.prev} className={cx(btn, 'left-6 top-1/2 -translate-y-1/2')} onClick={(e) => { e.stopPropagation(); onStep(-1); }}><ChevronLeft size={22} /></button>
          <button type="button" aria-label={L.photo.next} className={cx(btn, 'right-6 top-1/2 -translate-y-1/2')} onClick={(e) => { e.stopPropagation(); onStep(1); }}><ChevronRight size={22} /></button>
        </>
      )}
    </div>
  );
}
