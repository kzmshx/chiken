// アクションのリストとボード。どちらも領域と主な課題ごとにまとめ、押すと詳細の欄に開き、並びはそのまま残る。
// リストは 1 行ずつの表、ボードは課題ごとのカードを段組みで並べる。領域と課題は畳める。

import { useEffect } from 'react';
import { FileText } from 'lucide-react';
import { useStore } from '../state';
import { ActionRow } from '../components/ActionRow';
import { ViewBar } from '../components/ViewBar';
import { ACTION_KIND, type PRef } from '../model/map';
import { AiMark, Badge, CodePill, cx, Dot, FoldButton, FoldHead } from '../components/ui';
import type { Action } from '../types';

// 表の列。見出しの行と各行で同じ幅にそろえる
const COLS = 'grid grid-cols-[40px_64px_minmax(0,1fr)_32px_32px] items-start gap-x-3';

// 領域 > 主な課題 > アクション の並び。絞り込みで空になった領域と課題は出さない
function useGroups() {
  const { m, visible, keepAction: keep } = useStore();
  return m.d.problemAreas.map((area, ci) => {
    const problems = m.order.filter((r) => r.area.id === area.id && visible(r.p.id)).map((r) => ({ r, actions: m.actionsOf(r.p.id).filter(keep) })).filter((x) => x.actions.length);
    return { area, ci, problems, actions: problems.flatMap((x) => x.actions) };
  }).filter((g) => g.problems.length);
}

// 詳細の欄で別のアクションに移ったら、そのアクションが見えるところまで寄せる
function useReveal() {
  const { sel } = useStore();
  useEffect(() => {
    if (sel.k === 'action') document.getElementById(`ar-${sel.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]);
}

function Bar({ all }: { all: Action[] }) {
  const { m, setFolded } = useStore();
  return (
    <ViewBar
      count={<Counts list={all} />}
      onFold={() => { setFolded('a:', []); setFolded('p:', m.order.map((r) => `p:${r.p.id}`)); }}
      onOpen={() => { setFolded('a:', []); setFolded('p:', []); }}
      foldLabel="課題ごとにすべて畳む"
    />
  );
}

function Empty() {
  return <p className="rounded-xl border border-dashed border-axis p-6 text-center text-ink2">この絞り込みに当てはまるアクションはない。上の絞り込みを戻すと出る。</p>;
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
  useReveal();
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-4">
      <div className="mx-auto grid max-w-[980px] gap-8">
        <Bar all={groups.flatMap((g) => g.actions)} />
        {!groups.length && <Empty />}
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
      </div>
    </div>
  );
}

export function ActionBoardView() {
  const { folded, toggleFold } = useStore();
  const groups = useGroups();
  useReveal();
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-4">
      <div className="mx-auto grid max-w-[1440px] gap-8">
        <Bar all={groups.flatMap((g) => g.actions)} />
        {!groups.length && <Empty />}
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
      </div>
    </div>
  );
}

function Counts({ list }: { list: Action[] }) {
  const nd = list.filter((a) => a.doc).length;
  return (
    <span className="shrink-0 whitespace-nowrap text-[12px] font-normal tabular-nums text-ink2">
      {list.length} 件{nd > 0 && `・詳細あり ${nd}`}
    </span>
  );
}

function ActionTable({ list }: { list: Action[] }) {
  const { sel, select } = useStore();
  return (
    <div className="ml-10 mt-2 overflow-hidden rounded-xl border border-hair bg-surface">
      <div className={cx(COLS, 'border-b border-hair bg-sunken px-4 py-1.5 text-[12px] font-semibold text-ink2')}>
        <span>ID</span><span>種類</span><span>アクション</span><span className="text-center" title="詳細の有無">詳細</span><span className="text-right" title="根拠の知見の数">知見</span>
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
            className={cx(COLS, 'w-full border-b border-hair px-4 py-2.5 text-left transition-colors last:border-b-0', active ? 'bg-sunken' : 'hover:bg-sunken')}
          >
            <span className="flex h-[22px] items-center text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
            <span className="flex h-[22px] items-center"><Badge strong={a.kind === 'change'}>{ACTION_KIND[a.kind]}</Badge></span>
            <span className={cx('min-w-0 text-[14px] leading-[22px]', active && 'font-semibold')}>
              {a.name}{a.origin === 'ai' && <AiMark className="ml-1.5 align-[-2px]" />}
            </span>
            <span className="flex h-[22px] items-center justify-center">{a.doc && <FileText size={16} strokeWidth={2} aria-label="詳細あり" />}</span>
            <span className="flex h-[22px] items-center justify-end text-[12px] tabular-nums text-ink2">{a.basis?.length ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}
