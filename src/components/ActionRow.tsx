// アクションのボードのカード。ID・種類・詳細の有無と、名前（3 行まで）、知見とつながりの数を出し、押すと詳細を開く。

import { FileText, Lightbulb, Link2 } from 'lucide-react';
import { useStore } from '../state';
import type { Action } from '../../schema/types';
import { AiMark, Badge, cx, StatusBadge } from './ui';
import { closed } from '../model/source';
import { L } from '../model/i18n';

export function ActionRow({ a }: { a: Action }) {
  const { m, sel, select } = useStore();
  const active = sel.k === 'action' && sel.id === a.id;
  const nl = m.actionLinksOf(a.id).length;
  return (
    <button
      type="button"
      id={`ar-${a.id}`}
      onClick={() => select({ k: 'action', id: a.id })}
      aria-pressed={active}
      className={cx(
        'grid w-full gap-1 rounded-xl border bg-surface px-4 py-3 text-left transition-colors',
        a.origin === 'ai' ? 'border-dashed' : 'border-solid',
        active ? 'border-ink shadow-[0_0_0_1px_var(--ink)]' : 'border-hair hover:border-axis',
        closed(a.status) && !active && 'opacity-60',
      )}
    >
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
        <Badge strong={a.kind === 'change'}>{L.actionKind[a.kind]}</Badge>
        <StatusBadge status={a.status} />
        {a.origin === 'ai' && <AiMark />}
        {a.groups?.map((g) => <Badge key={g} dashed>{g}</Badge>)}
        {a.doc && <DocMark />}
      </span>
      <span className="line-clamp-3 text-[14px] font-semibold leading-[1.6] [word-break:auto-phrase]" title={a.name}>{a.name}</span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tabular-nums text-ink2">
        <span className="inline-flex items-center gap-1" title={L.action.basisCount}><Lightbulb size={13} strokeWidth={2} />{L.count.insights(a.basis?.length ?? 0)}</span>
        {nl > 0 && <span className="inline-flex items-center gap-1" title={L.action.linkCount}><Link2 size={13} strokeWidth={2} />{L.count.links(nl)}</span>}
      </span>
    </button>
  );
}

// 詳細（手順や構成図を書いた Markdown）があるアクションの目印
export function DocMark() {
  return (
    <span title={L.doc.title} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-ink px-1.5 text-[12px] leading-5 text-ink">
      <FileText size={12} strokeWidth={2} />{L.doc.yes}
    </span>
  );
}
