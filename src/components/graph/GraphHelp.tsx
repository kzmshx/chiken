// マップの図の凡例と使い方。線の見本と、並べ方・強調のしかた・操作の説明を並べる。

import type { ReactNode } from 'react';

export function GraphHelp({ lines, text, focus }: { lines: ReactNode; text: string; focus: string }) {
  return (
    <>
      <div className="grid gap-1.5">{lines}</div>
      <p className="m-0">{text}</p>
      <p className="m-0">{focus}何もないところを押すか Esc で外す。</p>
      <p className="m-0">図はドラッグで動かし、2 本指のスクロールかピンチで拡大縮小する。領域・課題の枠やカードをダブルクリックすると、そこに寄る。</p>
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
