// アクションのリストとボード。どちらも領域と主な課題ごとにまとめ、押すと詳細の欄に開き、並びはそのまま残る。
// リストは 1 行ずつの表、ボードは課題ごとのカードを段組みで並べる。領域と課題は畳める。

import { useEffect, useState } from 'react';
import { Columns3, FileText, LayoutGrid } from 'lucide-react';
import { useStore } from '../state';
import { ActionRow } from '../components/ActionRow';
import { ViewBar } from '../components/ViewBar';
import { type PRef } from '../model/map';
import { AiMark, Badge, CodePill, cx, Dot, FoldButton, FoldHead, ICON, Segmented, StatusBadge } from '../components/ui';
import { ACTION_STATUS, closed } from '../model/source';
import { L } from '../model/i18n';
import type { Action } from '../../schema/types';

// 表の列。見出しの行と各行で同じ幅にそろえる。英語は見出しの語が長いので、詳細と知見の列を広げる
const cols = () => (L.lang === 'en' ? 'grid grid-cols-[40px_64px_minmax(0,1fr)_48px_56px] items-start gap-x-3' : 'grid grid-cols-[40px_64px_minmax(0,1fr)_32px_32px] items-start gap-x-3');

// 領域 > 主な課題 > アクション の並び。絞り込みで空になった領域と課題は出さない
function useGroups() {
  const { m, visible, keepAction: keep } = useStore();
  return m.d.areas.map((area, ci) => {
    const problems = m.order.filter((r) => r.area.id === area.id && visible(r.p.id)).map((r) => ({ r, actions: m.actionsOf(r.p.id).filter(keep) })).filter((x) => x.actions.length);
    return { area, ci, problems, actions: problems.flatMap((x) => x.actions) };
  }).filter((g) => g.problems.length);
}
// 課題を持たないアクション（維持の Goal の直下。ADR-0029）。領域の並びの後にまとめて出す
function useNoProblem() {
  const { m, keepAction: keep } = useStore();
  return m.d.actions.filter((a) => !m.problemOf(a) && keep(a));
}
function NoProblemHead({ list }: { list: Action[] }) {
  return <h2 className="flex items-center gap-2 text-[16px] font-bold">{L.actions.noProblem}<Counts list={list} /></h2>;
}

// 詳細の欄で別のアクションに移ったら、そのアクションが見えるところまで寄せる
function useReveal() {
  const { sel } = useStore();
  useEffect(() => {
    if (sel.k === 'action') document.getElementById(`ar-${sel.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]);
}

function Bar({ all, extra, fold = true }: { all: Action[]; extra?: React.ReactNode; fold?: boolean }) {
  const { m, setFolded } = useStore();
  return (
    <ViewBar
      count={<Counts list={all} />}
      onFold={fold ? () => { setFolded('a:', []); setFolded('p:', m.order.map((r) => `p:${r.p.id}`)); } : undefined}
      onOpen={fold ? () => { setFolded('a:', []); setFolded('p:', []); } : undefined}
      foldLabel={L.fold.byProblem}
      extra={extra}
    />
  );
}

// ボードの列の分け方。課題ごと（領域の段組み）か、状態ごと（候補・進行中・済み・やめた の列）か
type BoardBy = 'problem' | 'status';
const BY_KEY = 'chiken.actionBoardBy';
const readBy = (): BoardBy => { try { return localStorage.getItem(BY_KEY) === 'status' ? 'status' : 'problem'; } catch { return 'problem'; } };

function Empty() {
  return <p className="rounded-xl border border-dashed border-axis p-6 text-center text-ink2">{L.actions.empty}</p>;
}

function ProblemHead({ r, list, open }: { r: PRef; list: Action[]; open: boolean }) {
  const { select, toggleFold } = useStore();
  return (
    <div className="flex items-center gap-2">
      <FoldButton open={open} label={r.p.name} onToggle={() => toggleFold(`p:${r.p.id}`)} />
      <button type="button" onClick={() => select({ k: 'problem', id: r.p.id })} className="inline-flex min-w-0 items-center gap-2 text-left text-[14px] font-semibold leading-[1.5] hover:underline hover:decoration-axis hover:underline-offset-4">
        <CodePill code={r.p.id} ci={r.ci} /><span className="min-w-0">{r.p.name}</span>
      </button>
      <Counts list={list} />
    </div>
  );
}

export function ActionListView() {
  const { folded, toggleFold } = useStore();
  const groups = useGroups();
  const loose = useNoProblem();
  useReveal();
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-4">
      <div className="mx-auto grid max-w-[980px] gap-8">
        <Bar all={[...groups.flatMap((g) => g.actions), ...loose]} />
        {!groups.length && !loose.length && <Empty />}
        {groups.map(({ area, ci, problems, actions }) => {
          const open = !folded.has(`a:${area.id}`);
          return (
            <section key={area.id}>
              <FoldHead open={open} onToggle={() => toggleFold(`a:${area.id}`)} label={area.name} count={<Counts list={actions} />} className="text-[16px] font-bold">
                <Dot ci={ci} className="size-3 rounded-[4px]" />{area.name}
              </FoldHead>
              {open && (
                <div className="mt-4 grid gap-4">
                  {problems.map(({ r, actions: as }) => {
                    const pOpen = !folded.has(`p:${r.p.id}`);
                    return (
                      <div key={r.p.id}>
                        <ProblemHead r={r} list={as} open={pOpen} />
                        {pOpen && <ActionTable list={as} />}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
        {loose.length > 0 && <section><NoProblemHead list={loose} /><ActionTable list={loose} /></section>}
      </div>
    </div>
  );
}

export function ActionBoardView() {
  const { folded, toggleFold } = useStore();
  const groups = useGroups();
  const [by, setByRaw] = useState<BoardBy>(readBy);
  const setBy = (v: BoardBy) => { setByRaw(v); try { localStorage.setItem(BY_KEY, v); } catch { /* 保存できなくても表示は切り替える */ } };
  const loose = useNoProblem();
  useReveal();
  const all = [...groups.flatMap((g) => g.actions), ...loose];
  const switcher = (
    <Segmented<BoardBy> label={L.actions.boardBy} value={by} onChange={setBy} options={[
      { v: 'problem', label: L.actions.byProblem, icon: <LayoutGrid {...ICON} />, title: L.actions.byProblemTitle },
      { v: 'status', label: L.actions.byStatus, icon: <Columns3 {...ICON} />, title: L.actions.byStatusTitle },
    ]} />
  );
  if (by === 'status') return <StatusBoard all={all} bar={<Bar all={all} extra={switcher} fold={false} />} />;
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-4">
      <div className="mx-auto grid max-w-[1440px] gap-8">
        <Bar all={all} extra={switcher} />
        {!all.length && <Empty />}
        {groups.map(({ area, ci, problems, actions }) => {
          const open = !folded.has(`a:${area.id}`);
          return (
            <section key={area.id}>
              <FoldHead open={open} onToggle={() => toggleFold(`a:${area.id}`)} label={area.name} count={<Counts list={actions} />} className="text-[16px] font-bold">
                <Dot ci={ci} className="size-3 rounded-[4px]" />{area.name}
              </FoldHead>
              {open && (
                <div className="mt-3" style={{ columnWidth: 320, columnGap: 24 }}>
                  {problems.map(({ r, actions: as }) => {
                    const pOpen = !folded.has(`p:${r.p.id}`);
                    return (
                      <div key={r.p.id} className="mb-6 break-inside-avoid">
                        <ProblemHead r={r} list={as} open={pOpen} />
                        {pOpen && <div className="mt-2 grid gap-3 pl-9">{as.map((a) => <ActionRow key={a.id} a={a} />)}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
        {loose.length > 0 && <section><NoProblemHead list={loose} /><div className="mt-3" style={{ columnWidth: 320, columnGap: 24 }}><div className="mb-6 grid break-inside-avoid gap-3 pl-9">{loose.map((a) => <ActionRow key={a.id} a={a} />)}</div></div></section>}
      </div>
    </div>
  );
}

// 状態ごとの列。列の中は領域と課題の並び（useGroups の順）のまま。絞り込みで外した状態の列は出さない
function StatusBoard({ all, bar }: { all: Action[]; bar: React.ReactNode }) {
  const { astatus } = useStore();
  const cols = ACTION_STATUS.filter((s) => astatus.has(s));
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-4">
      <div className="mx-auto grid max-w-[1440px] gap-6">
        {bar}
        {!all.length && <Empty />}
        <div className="grid items-start gap-6" style={{ gridTemplateColumns: `repeat(${cols.length || 1}, minmax(0, 1fr))` }}>
          {cols.map((s) => {
            const list = all.filter((a) => a.status === s);
            return (
              <section key={s} aria-label={L.actionStatus[s]} className="grid gap-3">
                <h3 className="flex items-center gap-2 border-b border-hair pb-2 text-[14px] font-bold">
                  {L.actionStatus[s]}
                  <span className="text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(list.length)}</span>
                </h3>
                {list.length ? list.map((a) => <ActionRow key={a.id} a={a} />) : <p className="text-[12px] text-ink2">{L.common.none}</p>}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Counts({ list }: { list: Action[] }) {
  const nd = list.filter((a) => a.doc).length;
  return (
    <span className="shrink-0 whitespace-nowrap text-[12px] font-normal tabular-nums text-ink2">
      {L.fmt.count(list.length)}{nd > 0 && `${L.fmt.sep}${L.count.docs(nd)}`}
    </span>
  );
}

function ActionTable({ list }: { list: Action[] }) {
  const { m, sel, select } = useStore();
  return (
    <div className="ml-10 mt-2 overflow-hidden rounded-xl border border-hair bg-surface">
      <div className={cx(cols(), 'border-b border-hair bg-sunken px-4 py-1.5 text-[12px] font-semibold text-ink2')}>
        <span>ID</span><span>{L.actions.kind}</span><span>{L.noun.actions}</span><span className="text-center" title={L.doc.has}>{L.doc.short}</span><span className="text-right" title={L.action.basisCount}>{L.noun.insights}</span>
      </div>
      {list.map((a) => {
        const active = sel.k === 'action' && sel.id === a.id;
        return (
          <button
            key={a.id}
            id={`ar-${a.id}`}
            type="button"
            aria-pressed={active}
            onClick={() => select({ k: 'action', id: a.id })}
            className={cx(cols(), 'w-full border-b border-hair px-4 py-2.5 text-left transition-colors last:border-b-0', active ? 'bg-sunken' : 'hover:bg-sunken', closed(a.status) && !active && 'opacity-60')}
          >
            <span className="flex h-[22px] items-center text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
            <span className="flex h-[22px] items-center"><Badge strong={a.kind === 'change'}>{L.actionKind[a.kind]}</Badge></span>
            <span className={cx('min-w-0 text-[14px] leading-[22px]', active && 'font-semibold')}>
              {a.name}{a.origin === 'ai' && <AiMark className="ml-1.5 align-[-2px]" />}{a.status !== 'idea' && <span className="ml-1.5 inline-block align-[-1px]"><StatusBadge status={a.status} /></span>}
            </span>
            <span className="flex h-[22px] items-center justify-center">{a.doc && <FileText size={16} strokeWidth={2} aria-label={L.doc.yes} />}</span>
            <span className="flex h-[22px] items-center justify-end text-[12px] tabular-nums text-ink2">{m.links.insights(a.id).length}</span>
          </button>
        );
      })}
    </div>
  );
}
