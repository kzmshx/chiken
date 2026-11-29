// 詳細の欄・アクションの詳細・セッションの一覧で共通に使う表示。知見の一覧と、課題へのリンク。

import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { useStore } from '../state';
import { authorLabels, SOURCE_GROUP, type SourceGroup } from '../model/map';
import type { Insight } from '../types';
import { AiMark, CodePill, cx } from './ui';
import { InsightTags, RemoveButton } from './EditControls';

export function Bullets({ list }: { list: string[] }) {
  return <ul className="m-0 grid list-disc gap-1.5 pl-5 marker:text-axis">{list.map((t, i) => <li key={i}>{t}</li>)}</ul>;
}

export function PLink({ id, children }: { id: string; children?: ReactNode }) {
  const { m, select } = useStore();
  const r = m.problems.get(id);
  if (!r) return null;
  return (
    <button type="button" onClick={() => select({ k: 'problem', id })} className="inline-flex max-w-full items-baseline gap-2 text-left hover:underline hover:decoration-axis hover:underline-offset-4">
      <CodePill code={id} ci={r.ci} className="relative -top-px" /><span className="min-w-0">{children ?? r.p.name}</span>
    </button>
  );
}

// onRemove は編集モードで、一覧から外すボタンを付ける（アクションの根拠から外すなど）
export function InsightList({ list, focus, flat, withProblems, onRemove }: { list: Insight[]; focus?: string; flat?: boolean; withProblems?: boolean; onRemove?: (id: string) => void }) {
  const { m } = useStore();
  if (!list.length) return <p className="text-[14px] text-ink2">取り込んだインプットには見つからなかった。</p>;
  const gOf = (i: Insight): SourceGroup => { const s = m.sourceById.get(i.source); return s ? m.groupOf(s) : 'article'; };
  const order = (i: Insight) => m.sources.findIndex((s) => s.id === i.source);
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
      {m.groups.filter((g) => list.some((i) => gOf(i) === g)).map((g) => {
        const is = list.filter((i) => gOf(i) === g).sort((a, b) => order(a) - order(b));
        return (
          <div key={g}>
            {!flat && <div className="mb-2 text-[12px] font-semibold tracking-wide text-ink2">{SOURCE_GROUP[g]}（{is.length}）</div>}
            <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0">{is.map((i) => <InsightItem key={i.id} i={i} on={focus === i.id} withProblems={withProblems} onRemove={onRemove} />)}</ul>
          </div>
        );
      })}
    </div>
  );
}

function InsightItem({ i, on, withProblems, onRemove }: { i: Insight; on?: boolean; withProblems?: boolean; onRemove?: (id: string) => void }) {
  const { m, p, mode, setMode, select } = useStore();
  const al = authorLabels(p.audience);
  const s = m.sourceById.get(i.source);
  const href = s?.url;
  const label = s?.label ?? '';
  const who = i.who && i.who !== label ? (i.who.startsWith(label) ? i.who.slice(label.length).replace(/^\s*\/\s*/, '') : i.who) : '';
  const tags = [i.kind === 'impression' ? '所感' : null, i.author === 'ai' ? null : al[i.author]].filter(Boolean).join('・');
  return (
    <li id={`in-${i.id}`} className={cx('min-w-0 rounded-xl border bg-surface px-5 py-4', on ? 'border-ink' : 'border-hair')}>
      <div className="mb-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[12px] leading-5 text-ink2">
        {s && mode !== 'sources' ? (
          <button type="button" title="このインプットを開く" onClick={() => { setMode('sources'); select(s.session ? { k: 'session', id: s.session } : { k: 'source', id: s.id }); }} className="max-w-full truncate font-semibold text-ink hover:underline hover:decoration-axis hover:underline-offset-4">{label}</button>
        ) : <span className="max-w-full truncate font-semibold text-ink">{label}</span>}
        {who && <span className="min-w-0 truncate">{who}</span>}
        {tags && <span className="whitespace-nowrap">{tags}</span>}
        {i.author === 'ai' && <AiMark />}
        {href && (
          <a href={href} target="_blank" rel="noreferrer" className="ml-auto inline-flex shrink-0 items-center gap-1 hover:text-ink" title={s?.title ?? href}>
            <ExternalLink size={12} />元を開く
          </a>
        )}
        {onRemove && <RemoveButton label="根拠から外す" onClick={() => onRemove(i.id)} />}
      </div>
      <p className="m-0 text-[14px] leading-[1.85] text-ink">{i.text}</p>
      {i.verify && (
        <p className="mt-2 rounded-lg border border-hair bg-page px-3 py-2 text-[12px] leading-[1.7] text-ink2"><span className="mr-2 font-semibold text-ink">確かめられること</span>{i.verify}</p>
      )}
      {withProblems && i.problems.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="手がかりになる課題">
          {i.problems.map((id) => { const r = m.problems.get(id); return r ? (
            <button key={id} type="button" title={`手がかりになる課題: ${r.p.name}`} onClick={() => select({ k: 'problem', id, insight: i.id })} className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-lg border border-hair bg-page pl-1 pr-2.5 text-[12px] text-ink hover:border-axis">
              <CodePill code={id} ci={r.ci} /><span className="truncate">{r.p.name}</span>
            </button>
          ) : null; })}
        </div>
      )}
      {__EDIT__ && <InsightTags id={i.id} problems={i.problems} />}
    </li>
  );
}

