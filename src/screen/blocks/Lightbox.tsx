// An overlay to view photos large. Arrow keys go back and forth, Esc closes.
// When the large image cannot be read (such as when opening only the HTML of a zip), fall back to the thumbnail.

import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Photo } from '../../domain/types';
import { cx } from '../parts/ui';
import { Overlay } from '../controls/controls';
import { L } from '../data/i18n';

export function Lightbox({ list, i, title, onClose, onStep }: { list: Photo[]; i: number; title: string; onClose: () => void; onStep: (d: number) => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') onStep(-1);
      if (e.key === 'ArrowRight') onStep(1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, onStep]);
  const btn = 'absolute grid size-11 place-items-center rounded-full border border-white/25 bg-black/40 text-white hover:bg-white/15';
  return (
    // Overlay handles closing with Esc and trapping focus inside and restoring it on close. Pressing outside (the dark area) closes
    <Overlay label={L.photo.alt(title, i + 1)} onClose={onClose}>
    <div className="grid size-full place-items-center bg-black/80" onClick={onClose}>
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
      <button autoFocus type="button" aria-label={L.common.close} className={cx(btn, 'right-5 top-5')} onClick={onClose}><X size={22} /></button>
      {list.length > 1 && (
        <>
          <button type="button" aria-label={L.photo.prev} className={cx(btn, 'left-6 top-1/2 -translate-y-1/2')} onClick={(e) => { e.stopPropagation(); onStep(-1); }}><ChevronLeft size={22} /></button>
          <button type="button" aria-label={L.photo.next} className={cx(btn, 'right-6 top-1/2 -translate-y-1/2')} onClick={(e) => { e.stopPropagation(); onStep(1); }}><ChevronRight size={22} /></button>
        </>
      )}
    </div>
    </Overlay>
  );
}
