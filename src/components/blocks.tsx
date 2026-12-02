// 詳細の欄・アクションの詳細・セッションの一覧で共通に使う表示。知見の一覧と、課題へのリンク。

import { useState, type ReactNode } from 'react';
import { CalendarRange, ChevronDown, ChevronRight, ExternalLink, Flag, LayoutGrid, Lightbulb, ListChecks, Presentation } from 'lucide-react';
import { pageOf, sceneOf, useStore, viewOf, type Page } from '../state';
import { type SourceGroup } from '../model/map';
import { L } from '../model/i18n';
import type { Insight, InsightLink } from '../../schema/types';
import { INSIGHT_TO } from '../../schema/vocab';
import { AiMark, CodePill, cx, ICON, IdPill, ReasonLine, SectionTitle, Segmented } from './ui';
import { useEdit } from '../edit';
import type { InsightTo } from '../../schema/vocab';
import { InsightReason, InsightTags, RemoveButton } from './EditControls';

// 場面の中のページの切り替え（ADR-0031）。計画は Goal を立てるページとマイルストーン（ADR-0036）、地図は課題とアクション（表示を引き継ぐ）、ライブラリはインプットと知見。ページのツールバーの先頭に置く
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
  // 計画は Goal を立てるページとマイルストーンのページ（ADR-0036）
  if (sceneOf(mode) === 'plan') {
    return (
      <Segmented<Page> label={L.nav.pages} value={page} onChange={(v) => setMode(v as 'goals' | 'plan')} options={[
        { v: 'goals', label: L.nav.goals, title: L.nav.goalsTitle, icon: <Flag {...ICON} /> },
        { v: 'plan', label: L.nav.milestones, title: L.nav.planTitle, icon: <CalendarRange {...ICON} /> },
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

// Goal・課題・アプローチ・アクションの詳細の、その項目を支える知見の節（ADR-0034）。見出しは行き先のモデルで決め、各カードに理由を添える。
// 理由のある知見（手がかり、ADR-0038）を先に、本人の理由・AI の理由の順に平らに並べ、理由のない知見はその後にインプットの種類ごとに並べる。
// 課題では、理由のない知見を「理由のない知見 N 件」として畳む。選んだ知見が畳んだ中にあれば開いておく。
// 編集モードでは、つながりを外せ、理由を書ける
export function InsightsBehind({ target, to, focus }: { target: string; to: InsightTo; focus?: string }) {
  const { m } = useStore();
  const edit = useEdit();
  const [openFor, setOpenFor] = useState<string | null>(null);
  const links = m.links.to(target);
  const pick = (ls: InsightLink[]) => ls.map((l) => m.insightById.get(l.insight)).filter((i): i is Insight => !!i);
  const grounds = pick(links.filter((l) => l.reason).sort((a, b) => Number(a.by === 'ai') - Number(b.by === 'ai')));
  const loose = pick(links.filter((l) => !l.reason));
  const fold = to === 'Problem' && loose.length > 0;
  const open = !fold || openFor === target || loose.some((i) => i.id === focus);
  const onRemove = edit ? (id: string) => void edit.run(['untag', id, target]) : undefined;
  return (
    <>
      <div id={`ib-${target}`} className="scroll-mt-4" />
      <SectionTitle>{L.fmt.withCount(L.insightTo[to], grounds.length + loose.length)}</SectionTitle>
      {grounds.length > 0 && <InsightList list={grounds} focus={focus} target={target} onRemove={onRemove} keepOrder />}
      {fold && (
        <button type="button" aria-expanded={open} onClick={() => setOpenFor(open ? null : target)} title={L.insight.looseTitle} className={cx('inline-flex items-center gap-1 text-[13px] text-ink2 hover:text-ink', grounds.length > 0 && 'mt-4')}>
          {open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}{L.insight.loose(loose.length)}
        </button>
      )}
      {open && (loose.length > 0 || !grounds.length) && <InsightList list={loose} focus={focus} target={target} onRemove={onRemove} className={grounds.length > 0 || fold ? 'mt-4' : undefined} />}
    </>
  );
}

// target は、その項目を支える知見の一覧（Goal・課題・アプローチ・アクションの詳細）。各カードに、つながりの理由を添える（ADR-0034）
// withTargets は、知見が支えるもの（結ぶ先）を各カードに出す。onRemove は編集モードで、一覧から外すボタンを付ける
// inSource は、1 つのインプットの中の一覧（インプットの名前を各カードに繰り返さない）。keepOrder は、渡した順のまま 1 列に並べる
export function InsightList({ list, focus, flat, withTargets, inSource, target, onRemove, keepOrder, className }: { list: Insight[]; focus?: string; flat?: boolean; withTargets?: boolean; inSource?: boolean; target?: string; onRemove?: (id: string) => void; keepOrder?: boolean; className?: string }) {
  const { m } = useStore();
  if (!list.length) return <p className={cx('text-[14px] text-ink2', className)}>{L.insight.none}</p>;
  const gOf = (i: Insight): SourceGroup => { const s = m.sourceById.get(i.source); return s ? m.groupOf(s) : 'article'; };
  const order = (i: Insight) => m.sources.findIndex((s) => s.id === i.source);
  const item = (i: Insight) => <InsightItem key={i.id} i={i} on={focus === i.id} withTargets={withTargets} inSource={inSource} target={target} link={target ? m.links.from(i.id).find((l) => l.to === target) : undefined} onRemove={onRemove} />;
  const ul = (is: Insight[]) => <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0">{is.map(item)}</ul>;
  if (keepOrder) return <div className={cx('min-w-0', className)}>{ul(list)}</div>;
  return (
    <div className={cx('grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5', className)}>
      {m.groups.filter((g) => list.some((i) => gOf(i) === g)).map((g) => {
        const is = list.filter((i) => gOf(i) === g).sort((a, b) => order(a) - order(b));
        return (
          <div key={g}>
            {!flat && <div className="mb-2 text-[12px] font-semibold tracking-wide text-ink2">{L.fmt.withCount(L.sourceGroup[g], is.length)}</div>}
            {ul(is)}
          </div>
        );
      })}
    </div>
  );
}

// 知見のカード。主役は本文なので先頭に大きく置き、誰の言葉か・どこで拾ったか・種類は本文の下に小さく添える。
// 理由・結ぶ先・前提・確かめられることは、本文より目立たない書き方にする
function InsightItem({ i, on, withTargets, inSource, target, link, onRemove }: { i: Insight; on?: boolean; withTargets?: boolean; inSource?: boolean; target?: string; link?: InsightLink; onRemove?: (id: string) => void }) {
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
        {i.cite && <span className="whitespace-nowrap">{i.cite}</span>}
        {onRemove && <span className="ml-auto"><RemoveButton label={L.edit.removeLink} onClick={() => onRemove(i.id)} /></span>}
      </div>
      {__EDIT__ && target ? <InsightReason insight={i.id} target={target} now={link?.reason} ai={link?.by === 'ai'} /> : link?.reason && <ReasonLine reason={link.reason} ai={link.by === 'ai'} />}
      {i.scope && <p className="mt-2 border-l-2 border-hair pl-3 text-[12px] leading-[1.7] text-ink2">{L.insight.scopeLine(i.scope)}</p>}
      {i.verify && (
        <p className="mt-2 border-l-2 border-hair pl-3 text-[12px] leading-[1.7] text-ink2">{L.insight.verifyLine(i.verify)}</p>
      )}
      {withTargets && <InsightTargets i={i} />}
      {__EDIT__ && <InsightTags id={i.id} targets={m.links.targets(i.id)} />}
    </li>
  );
}

// 知見が支えるもの（結ぶ先）。行き先のモデルごとに 1 行にし、見出しはモデルで決める（ADR-0034）。理由はポインターを重ねると出す
function InsightTargets({ i }: { i: Insight }) {
  const { m, select } = useStore();
  const rows = INSIGHT_TO.map((to) => [to, m.links.from(i.id, to)] as const).filter(([, ls]) => ls.length);
  if (!rows.length) return null;
  const name = (id: string) => m.goalById.get(id)?.name ?? m.problems.get(id)?.p.name ?? m.approachById.get(id)?.name ?? m.actionById.get(id)?.name ?? '';
  const kOf = { Goal: 'goal', Problem: 'problem', Approach: 'approach', Action: 'action' } as const;
  return (
    <div className="mt-3 grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1.5 border-t border-hair pt-3">
      {rows.map(([to, ls]) => (
        <div key={to} className="contents">
          <span className="text-[12px] text-ink2">{L.insightFrom[to]}</span>
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5" aria-label={L.insightFrom[to]}>
          {ls.map((l) => { const r = m.problems.get(l.to); return (
            <button key={l.to} type="button" title={l.reason ?? name(l.to)} onClick={() => select(to === 'Problem' || to === 'Action' ? { k: kOf[to], id: l.to, insight: i.id } : { k: kOf[to], id: l.to })} className="inline-flex max-w-full items-center gap-1.5 text-left text-[12px] text-ink2 hover:text-ink hover:underline hover:decoration-axis hover:underline-offset-4">
              {r ? <CodePill code={l.to} ci={r.ci} /> : <IdPill code={l.to} />}<span className="truncate">{name(l.to)}</span>
            </button>
          ); })}
          </div>
        </div>
      ))}
    </div>
  );
}
