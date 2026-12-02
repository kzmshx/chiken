// マップの図の左下に置く操作のバー（凡例と使い方、縮小、倍率、拡大、幅に合わせる）。

import { useState, type ReactNode } from 'react';
import { Group, Info, Maximize, Minus, Plus } from 'lucide-react';
import { IconButton } from '../ui';
import { L } from '../../model/i18n';

// group を渡すと、領域の枠でまとめるかの切り替えも並べる
export function CanvasControls({ k, zoomBy, fit, help, group }: { k: number; zoomBy: (f: number) => void; fit: () => void; help: ReactNode; group?: { on: boolean; toggle: () => void } }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && (
        <div data-controls className="absolute bottom-16 left-4 z-10 grid max-w-[360px] gap-2 rounded-xl border border-hair bg-surface p-4 text-[12px] leading-[1.7] text-ink2 shadow-md" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
          {help}
        </div>
      )}
      <div data-controls className="absolute bottom-4 left-4 z-10 flex items-center gap-1 rounded-xl border border-hair bg-surface p-1 shadow-[0_4px_16px_var(--ring)]" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
        <IconButton label={open ? L.graph.helpClose : L.graph.help} onClick={() => setOpen(!open)} className={open ? 'border-ink text-ink' : undefined}><Info size={16} /></IconButton>
        <IconButton label={L.graph.zoomOut} onClick={() => zoomBy(1 / 1.25)}><Minus size={16} /></IconButton>
        <span className="w-12 text-center text-[12px] tabular-nums text-ink2">{Math.round(k * 100)}%</span>
        <IconButton label={L.graph.zoomIn} onClick={() => zoomBy(1.25)}><Plus size={16} /></IconButton>
        <IconButton label={L.graph.fit} onClick={fit}><Maximize size={16} /></IconButton>
        {group && (
          <>
            <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-hair" />
            <IconButton label={group.on ? L.graph.ungroup : L.graph.group} pressed={group.on} onClick={group.toggle}><Group size={16} /></IconButton>
          </>
        )}
      </div>
    </>
  );
}
