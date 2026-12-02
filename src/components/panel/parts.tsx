// 詳細の欄の中で共通に使う部品。題、要点の一覧、外へのリンクの一覧

import { useState, type ReactNode } from 'react';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { cx } from '../ui';

export const TITLE = 'mb-3 mt-1 text-[20px] font-bold leading-snug [text-wrap:balance] [word-break:auto-phrase]';
export function Title({ children }: { children: ReactNode }) {
  return <h2 className={TITLE}>{children}</h2>;
}


// 資料の要点。「**見出し** : 本文」の形は、見出しを太字にする
export function PointList({ list }: { list: string[] }) {
  return (
    <ul className="m-0 grid list-disc gap-1.5 pl-5 marker:text-axis">
      {list.map((t, i) => {
        const mm = /^\*\*(.+?)\*\*\s*[:：]?\s*(.*)$/.exec(t);
        return <li key={i}>{mm ? (<><b className="font-semibold">{mm[1]}</b>{mm[2] ? `${mm[2].startsWith('（') ? '' : ': '}${mm[2]}` : ''}</>) : t}</li>;
      })}
    </ul>
  );
}

// 外へのリンクの一覧（元の記事、資料など）。ホスト名があれば同じ行の後ろに小さく添える
export function ExternalLinks({ links }: { links: { label: string; url: string; host?: string }[] }) {
  if (!links.length) return null;
  return (
    <ul className="mt-3 grid gap-1.5">
      {links.map((x) => (
        <li key={x.url}>
          <a href={x.url} target="_blank" rel="noreferrer" className="group grid grid-cols-[16px_1fr] gap-x-2 text-[14px] leading-[1.6]">
            <ExternalLink size={14} strokeWidth={2} className="mt-[5px] text-ink2" />
            <span className="min-w-0"><span className="underline decoration-axis underline-offset-4 group-hover:decoration-ink">{x.label}</span>{x.host && <span className="ml-2 whitespace-nowrap text-[12px] text-ink2">{x.host}</span>}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

// 詳細の欄の節。見出し（16px の太字と上の線）で境目を示し、見出しを押すとたためる。
// 開き閉じはブラウザに覚えておき、ほかのものを開いても同じにする（読み終えた節を閉じておける）。extra は閉じているときだけ見出しの右に出す
export function Section({ id, title, count, open: initial = true, extra, children }: { id: string; title: string; count?: number; open?: boolean; extra?: ReactNode; children: ReactNode }) {
  const key = `chiken.section.${id}`;
  const [open, setOpenRaw] = useState(() => { try { const v = localStorage.getItem(key); return v ? v === '1' : initial; } catch { return initial; } });
  const setOpen = (o: boolean) => { setOpenRaw(o); try { localStorage.setItem(key, o ? '1' : '0'); } catch { /* 覚えられなくても開き閉じはする */ } };
  return (
    <section className="mt-7 border-t border-hair pt-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="group flex w-full items-center gap-2 py-1 text-left">
        <ChevronRight size={16} strokeWidth={2} aria-hidden className={cx('shrink-0 text-ink2 transition-transform group-hover:text-ink', open && 'rotate-90')} />
        <h3 className="m-0 text-[16px] font-bold text-ink">{title}</h3>
        {count != null && <span className="text-[12px] tabular-nums text-ink2">{count}</span>}
        {extra && !open && <span className="ml-auto flex items-center gap-1">{extra}</span>}
      </button>
      {open && <div className="mt-2 pl-6 text-[15px] leading-[1.8]">{children}</div>}
    </section>
  );
}
