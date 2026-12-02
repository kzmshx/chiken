// 詳細の欄・アクションの詳細・セッションの一覧で共通に使う表示。知見の一覧と、課題へのリンク。

import type { ReactNode } from 'react';
import { ExternalLink, LayoutGrid, Lightbulb, ListChecks, Presentation } from 'lucide-react';
import { pageOf, sceneOf, useStore, viewOf, type Page } from '../state';
import { type SourceGroup } from '../model/map';
import { L } from '../model/i18n';
import type { Insight } from '../../schema/types';
import { AiMark, CodePill, cx, ICON, IdPill, Segmented } from './ui';
import { InsightTags, RemoveButton } from './EditControls';

// 場面の中のページの切り替え（ADR-0031）。地図は課題とアクション（表示を引き継ぐ）、ライブラリはインプットと知見。ページのツールバーの先頭に置く
export function PageSwitch() {
  const { p, m, mode, setMode } = useStore();
  const page = pageOf(mode);
  if (sceneOf(mode) === 'map') {
    const view = viewOf(mode) ?? 'board';
    return (
      <Segmented<Page> label={L.nav.pages} value={page} onChange={(v) => setMode(`${v === 'problems' ? 'p' : 'a'}${view}`)} options={[
        { v: 'problems', label: L.noun.problems, title: L.nav.problemsTitle, icon: <LayoutGrid {...ICON} /> },
        { v: 'actions', label: L.noun.actions, title: L.nav.actionsTitle, icon: <ListChecks {...ICON} /> },
      ]} />
    );
  }
  // イベント 1 つに絞ったエクスポートでは、インプットのページをイベントの呼び方（セッション）にする
  const oneEvent = p.collections.length === 1 && p.collections[0].kind === 'event' && m.sources.every((s) => s.collection === p.collections[0].id);
  return (
    <Segmented<Page> label={L.nav.pages} value={page} onChange={(v) => setMode(v as 'sources' | 'insights')} options={[
      { v: 'sources', label: oneEvent ? L.noun.sessions : L.noun.sources, title: L.nav.sourcesTitle, icon: <Presentation {...ICON} /> },
      { v: 'insights', label: L.noun.insights, title: L.nav.insightsTitle, icon: <Lightbulb {...ICON} /> },
    ]} />
  );
}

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

// Goal とアプローチへのリンク。ID は領域の色を持たないので、地の色のバッジにする
export function GLink({ id, children, className }: { id: string; children?: ReactNode; className?: string }) {
  const { m, select } = useStore();
  const g = m.goalById.get(id);
  if (!g) return null;
  return (
    <button type="button" onClick={() => select({ k: 'goal', id })} className={cx('inline-flex max-w-full items-baseline gap-2 text-left hover:underline hover:decoration-axis hover:underline-offset-4', className)}>
      <IdPill code={id} className="relative -top-px" /><span className="min-w-0">{children ?? g.name}</span>
    </button>
  );
}
export function ApLink({ id, children }: { id: string; children?: ReactNode }) {
  const { m, select } = useStore();
  const x = m.approachById.get(id);
  if (!x) return null;
  return (
    <button type="button" onClick={() => select({ k: 'approach', id })} className="inline-flex max-w-full items-baseline gap-2 text-left hover:underline hover:decoration-axis hover:underline-offset-4">
      <IdPill code={id} className="relative -top-px" /><span className="min-w-0">{children ?? x.name}</span>
    </button>
  );
}

// onRemove は編集モードで、一覧から外すボタンを付ける（アクションの根拠から外すなど）
// inSource は、1 つのインプットの中の一覧（インプットの名前を各カードに繰り返さない）
export function InsightList({ list, focus, flat, withProblems, inSource, onRemove }: { list: Insight[]; focus?: string; flat?: boolean; withProblems?: boolean; inSource?: boolean; onRemove?: (id: string) => void }) {
  const { m } = useStore();
  if (!list.length) return <p className="text-[14px] text-ink2">{L.insight.none}</p>;
  const gOf = (i: Insight): SourceGroup => { const s = m.sourceById.get(i.source); return s ? m.groupOf(s) : 'article'; };
  const order = (i: Insight) => m.sources.findIndex((s) => s.id === i.source);
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
      {m.groups.filter((g) => list.some((i) => gOf(i) === g)).map((g) => {
        const is = list.filter((i) => gOf(i) === g).sort((a, b) => order(a) - order(b));
        return (
          <div key={g}>
            {!flat && <div className="mb-2 text-[12px] font-semibold tracking-wide text-ink2">{L.fmt.withCount(L.sourceGroup[g], is.length)}</div>}
            <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0">{is.map((i) => <InsightItem key={i.id} i={i} on={focus === i.id} withProblems={withProblems} inSource={inSource} onRemove={onRemove} />)}</ul>
          </div>
        );
      })}
    </div>
  );
}

// 知見のカード。主役は本文なので先頭に大きく置き、誰の言葉か・どこで拾ったか・種類は本文の下に小さく添える。
// 手がかりになる課題と確かめられることは、本文より目立たない書き方にする
function InsightItem({ i, on, withProblems, inSource, onRemove }: { i: Insight; on?: boolean; withProblems?: boolean; inSource?: boolean; onRemove?: (id: string) => void }) {
  const { m, mode, setMode, select } = useStore();
  const s = m.sourceById.get(i.source);
  const href = s?.url;
  const label = s?.label ?? '';
  const who = i.who && i.who !== label ? (i.who.startsWith(label) ? i.who.slice(label.length).replace(/^\s*\/\s*/, '') : i.who) : '';
  const meta = [L.insightKind[i.kind], i.author === 'ai' ? null : L.author[i.author]].filter(Boolean).join(L.fmt.sep);
  const openSource = () => { if (!s) return; setMode('sources'); select(s.session ? { k: 'session', id: s.session, insight: i.id } : { k: 'source', id: s.id, insight: i.id }); };
  return (
    <li id={`in-${i.id}`} className={cx('min-w-0 rounded-xl border bg-surface px-5 py-4', on ? 'border-ink' : 'border-hair')}>
      <p className={'m-0 text-[15px] leading-[1.85] text-ink'}>{i.text}</p>
      <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[12px] leading-5 text-ink2">
        {!inSource && label && (s && mode !== 'sources'
          ? <button type="button" title={L.insight.openSource} onClick={openSource} className="max-w-full truncate hover:text-ink hover:underline hover:decoration-axis hover:underline-offset-4">{label}</button>
          : <span className="max-w-full truncate">{label}</span>)}
        {who && <span className="min-w-0 truncate">{who}</span>}
        <span className="whitespace-nowrap">{meta}</span>
        {i.author === 'ai' && <AiMark />}
        {href && !inSource && (
          <a href={href} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 hover:text-ink" title={s?.title ?? href}>
            <ExternalLink size={12} />{L.insight.openOriginal}
          </a>
        )}
        {onRemove && <span className="ml-auto"><RemoveButton label={L.edit.removeBasis} onClick={() => onRemove(i.id)} /></span>}
      </div>
      {i.verify && (
        <p className="mt-2 border-l-2 border-hair pl-3 text-[12px] leading-[1.7] text-ink2">{L.insight.verifyLine(i.verify)}</p>
      )}
      {withProblems && i.problems.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-hair pt-3" aria-label={L.insight.problems}>
          {i.problems.map((id) => { const r = m.problems.get(id); return r ? (
            <button key={id} type="button" title={L.insight.problemTitle(r.p.name)} onClick={() => select({ k: 'problem', id, insight: i.id })} className="inline-flex max-w-full items-center gap-1.5 text-left text-[12px] text-ink2 hover:text-ink hover:underline hover:decoration-axis hover:underline-offset-4">
              <CodePill code={id} ci={r.ci} /><span className="truncate">{r.p.name}</span>
            </button>
          ) : null; })}
        </div>
      )}
      {__EDIT__ && <InsightTags id={i.id} problems={i.problems} />}
    </li>
  );
}
