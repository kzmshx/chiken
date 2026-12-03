// A thin bar above lists and boards. The count on the left, "Fold all" and "Unfold all" on the right.
// Filters work across pages, so they sit in the header; this bar holds controls that work only inside the view.

import type { ReactNode } from 'react';
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { ICON, IconButton } from '../parts/ui';
import { L } from '../data/i18n';

export function ViewBar({ count, onFold, onOpen, foldLabel, extra }: { count: ReactNode; onFold?: () => void; onOpen?: () => void; foldLabel: string; extra?: ReactNode }) {
  return (
    <div className="flex h-8 items-center gap-2">
      {count}
      <span className="ml-auto flex items-center gap-1.5">
        {extra}
        {onFold && <IconButton label={foldLabel} onClick={onFold}><ChevronsDownUp {...ICON} /></IconButton>}
        {onOpen && <IconButton label={L.fold.openAll} onClick={onOpen}><ChevronsUpDown {...ICON} /></IconButton>}
      </span>
    </div>
  );
}
