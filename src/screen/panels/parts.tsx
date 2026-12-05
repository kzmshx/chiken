// Parts shared inside the detail panel. Title, key point list, external link list

import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink } from 'lucide-react';

// The head of every detail panel: the labels of the item, wrapping as the panel narrows. The actions on the item (open the file, the menu, focus the map)
// go to the bar at the top of the panel, beside close, so they sit in the same place for every kind and leave the labels the whole width
export const PanelActionsSlot = createContext<HTMLElement | null>(null);
export function PanelHead({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  const slot = useContext(PanelActionsSlot);
  return (
    <>
      {actions && slot && createPortal(actions, slot)}
      <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px] text-ink2">{children}</div>
    </>
  );
}

export const TITLE = 'mb-3 mt-1 text-[20px] font-bold leading-snug [text-wrap:balance] [word-break:auto-phrase]';
export function Title({ children }: { children: ReactNode }) {
  return <h2 className={TITLE}>{children}</h2>;
}


// Key points of the material. In the form "**Heading** : body", the heading is bold
export function PointList({ list }: { list: string[] }) {
  return (
    <ul className="m-0 grid list-disc gap-1.5 pl-5 marker:text-axis">
      {list.map((t, i) => {
        const mm = /^\*\*(.+?)\*\*\s*[:\uFF1A]?\s*(.*)$/.exec(t);
        return <li key={i}>{mm ? (<><b className="font-semibold">{mm[1]}</b>{mm[2] ? `${mm[2].startsWith('\uFF08') ? '' : ': '}${mm[2]}` : ''}</>) : t}</li>;
      })}
    </ul>
  );
}

// List of external links (the original article, slides, etc.). The host name, if any, goes small at the end of the same line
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

