// アクションのボードのカード。ID・種類・SP・詳細の有無と、名前（3 行まで）、知見とつながりの数を出し、押すと詳細を開く。
// note は場面ごとに添える一行（着手の場面の「前に要る」、どの課題・Goal の下か など）

import type { ReactNode } from 'react';
import { FileText, Lightbulb, Link2 } from 'lucide-react';
import { useStore } from '../state';
import type { Action } from '../../schema/types';
import { AiMark, Badge, cx, StatusBadge } from './ui';
import { closed } from '../model/source';
import { L } from '../model/i18n';

export function ActionRow({ a, note }: { a: Action; note?: ReactNode }) {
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
        {a.sp !== undefined && <SpBadge sp={a.sp} />}
        {a.origin === 'ai' && <AiMark />}
        {a.groups?.map((g) => <Badge key={g} dashed>{g}</Badge>)}
        {a.doc && <DocMark />}
      </span>
      <span className="line-clamp-3 text-[14px] font-semibold leading-[1.6] [word-break:auto-phrase]" title={a.name}>{a.name}</span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tabular-nums text-ink2">
        <span className="inline-flex items-center gap-1" title={L.action.basisCount}><Lightbulb size={13} strokeWidth={2} />{L.count.insights(m.links.insights(a.id).length)}</span>
        {nl > 0 && <span className="inline-flex items-center gap-1" title={L.action.linkCount}><Link2 size={13} strokeWidth={2} />{L.count.links(nl)}</span>}
      </span>
      {note && <span className="min-w-0 text-[12px] leading-[1.6] text-ink2">{note}</span>}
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

// 見積もり（SP）のバッジ。数字だけにし、何の数かはツールチップで読ませる
export function SpBadge({ sp }: { sp: number }) {
  return <span title={L.action.sp} className="inline-block whitespace-nowrap rounded-md bg-sunken px-1.5 text-[12px] font-semibold leading-5 tabular-nums text-ink">{L.plan.sp(sp)}</span>;
}

// アクションの 1 行（計画の場面とホーム）。状態・ID・名前（2 行まで）・SP を並べ、押すと詳細を開く
// onOpen は、詳細の欄のない場所（ホーム）から、場面を移って開くとき
export function ActionLine({ a, note, onOpen }: { a: Action; note?: ReactNode; onOpen?: () => void }) {
  const { sel, select } = useStore();
  const active = sel.k === 'action' && sel.id === a.id;
  return (
    <button
      type="button"
      onClick={() => { onOpen?.(); select({ k: 'action', id: a.id }); }}
      aria-pressed={active}
      className={cx('grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 rounded-lg px-2 py-1.5 text-left transition-colors', active ? 'bg-sunken shadow-[0_0_0_1px_var(--ink)]' : 'hover:bg-sunken', closed(a.status) && !active && 'opacity-60')}
    >
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
          <StatusBadge status={a.status} />
          {a.origin === 'ai' && <AiMark />}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-[14px] leading-[1.55] [word-break:auto-phrase]" title={a.name}>{a.name}</span>
        {note && <span className="block text-[12px] leading-[1.6] text-ink2">{note}</span>}
      </span>
      {a.sp !== undefined ? <SpBadge sp={a.sp} /> : <span title={L.action.sp} className="inline-block whitespace-nowrap rounded-md border border-dashed border-axis px-1.5 text-[12px] leading-[18px] text-ink2">{L.plan.unsized}</span>}
    </button>
  );
}
