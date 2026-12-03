// The legend and help of the map diagram. Line samples, and how items are laid out, highlighted and controlled.

import type { ReactNode } from 'react';
import { L } from '../data/i18n';

export function GraphHelp({ lines, text, focus, note }: { lines: ReactNode; text: string; focus: string; note?: string }) {
  return (
    <>
      <div className="grid gap-1.5">{lines}</div>
      <p className="m-0">{text}</p>
      {note && <p className="m-0">{note}</p>}
      <p className="m-0">{L.graph.focusClear(focus)}</p>
      <p className="m-0">{L.graph.controls}</p>
    </>
  );
}

export function Line({ label, dash, arrow = true, thick }: { label: string; dash?: string; arrow?: boolean; thick?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <svg viewBox="0 0 34 12" className="h-3 w-[34px]">
        <line x1="2" y1="6" x2={arrow ? 25 : 32} y2="6" stroke="currentColor" strokeWidth={thick ? 2.75 : 1.75} strokeDasharray={dash} strokeLinecap="round" />
        {arrow && <path d="M25,2L32,6L25,10z" fill="currentColor" />}
      </svg>
      {label}
    </span>
  );
}
