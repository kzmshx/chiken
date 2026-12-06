// The control bar at the bottom left of the map diagram (legend and help, zoom out, zoom level, zoom in, fit to width).

import { useState, type ReactNode } from 'react';
import { Info, Maximize, Minus, Plus, Route, Waypoints } from 'lucide-react';
import { IconButton } from '../parts/ui';
import { L } from '../data/i18n';

// With lines, also the switch for bundling links (story S13); with cross, the switch for drawing the links across focused goals alone (ADR-0082).
// Frames on the problem map are chosen in the toolbar, beside by goal and by area
export function CanvasControls({ k, zoomBy, fit, help, lines, cross }: {
  k: number; zoomBy: (f: number) => void; fit: () => void; help: ReactNode;
  lines?: { on: boolean; toggle: () => void; label: string };
  cross?: { on: boolean; toggle: () => void; label: string };
}) {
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
        {lines && <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-hair" />}
        {lines && <IconButton label={lines.label} pressed={lines.on} onClick={lines.toggle}><Waypoints size={16} /></IconButton>}
        {cross && <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-hair" />}
        {cross && <IconButton label={cross.label} pressed={cross.on} onClick={cross.toggle}><Route size={16} /></IconButton>}
      </div>
    </>
  );
}
