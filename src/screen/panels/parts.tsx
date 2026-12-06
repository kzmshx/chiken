// Parts shared inside the detail panel: its head and title

import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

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
