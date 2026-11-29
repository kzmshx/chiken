// 詳細の欄の中で共通に使う部品。題、要点の一覧、外へのリンクの一覧

import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';

export function Title({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 mt-1 text-[20px] font-bold leading-snug [text-wrap:balance] [word-break:auto-phrase]">{children}</h2>;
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
