// リストとボードの上に置く細いバー。左に件数、右に「すべて畳む」「すべて開く」を出す。
// 絞り込みはページをまたいで効くのでヘッダーに置き、ここには表示の中だけで効く操作を置く。

import type { ReactNode } from 'react';
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { ICON, IconButton } from './ui';
import { L } from '../model/i18n';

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
