// The action list and board. Both go group (goal or area, ADR-0051) > main problem > approach > action; pressing opens the detail panel and the order stays.
// Headings of problems and approaches show the sum of SP of the actions shown under them, and an approach its "why it may work", to weigh a problem (story S04).
// The list is a table of rows, the board lays out the cards of each problem or approach in a lane across the width (or in status columns). Groups and problems can be folded.

import { useEffect, useState } from 'react';
import { Columns3, FileText, LayoutGrid } from 'lucide-react';
import { useStore } from '../state/state';
import { ActionRow } from '../blocks/ActionRow';
import { ItemPill } from '../blocks/blocks';
import { notChosen, OptionMark } from '../blocks/QuestionBlocks';
import { ViewBar } from './ViewBar';
import { type PRef } from '../data/map';
import { useProblemGroups } from './groups';
import { AiMark, Badge, CodePill, cx, FoldButton, FoldHead, ICON, reveal, ROW_ON, Segmented, StatusBadge } from '../parts/ui';
import { ACTION_STATUS, closed } from '../data/source';
import { L } from '../data/i18n';
import type { Action, Approach } from '../../domain/types';
import { Tip } from '../controls/controls';

// Table columns, the same widths in the header row and each row. English headings are long, so the details and insights columns are wider
const cols = () => (L.lang === 'en' ? 'grid grid-cols-[40px_64px_minmax(0,1fr)_40px_48px_56px] items-start gap-x-3' : 'grid grid-cols-[40px_64px_minmax(0,1fr)_40px_32px_32px] items-start gap-x-3');

// The actions of a problem: those under each approach (approaches in their order), then those directly under the problem
interface ProblemActions { r: PRef; approaches: { x: Approach; actions: Action[] }[]; direct: Action[]; actions: Action[] }

// Order of group (goal or area) > main problem > approach > action. Groups, problems and approaches left empty by filters are not shown
function useGroups() {
  const { m, keepAction: keep } = useStore();
  const of = (r: PRef): ProblemActions => {
    const actions = m.actionsOf(r.p.id).filter(keep);
    const approaches = m.approachesOf(r.p.id).map((x) => ({ x, actions: actions.filter((a) => a.approach === x.id) })).filter((y) => y.actions.length);
    const under = new Set(approaches.flatMap((y) => y.actions.map((a) => a.id)));
    return { r, approaches, direct: actions.filter((a) => !under.has(a.id)), actions: [...approaches.flatMap((y) => y.actions), ...actions.filter((a) => !under.has(a.id))] };
  };
  return useProblemGroups({ goal: 'g:', area: 'a:' }).map((g) => {
    const problems = g.list.map(of).filter((x) => x.actions.length);
    return { ...g, problems, actions: problems.flatMap((x) => x.actions) };
  }).filter((g) => g.problems.length);
}
// Actions without a problem (directly under a keep goal. ADR-0029). Shown together after the areas
function useNoProblem() {
  const { m, keepAction: keep } = useStore();
  return m.d.actions.filter((a) => !m.problemOf(a) && keep(a));
}
function NoProblemHead({ list }: { list: Action[] }) {
  return <h2 className="flex items-center gap-2 text-[16px] font-bold">{L.actions.noProblem}<Counts list={list} /></h2>;
}

// When the detail panel moves to another action, scroll it into view
function useReveal() {
  const { sel } = useStore();
  useEffect(() => {
    if (sel.k === 'action') reveal(document.getElementById(`ar-${sel.id}`));
  }, [sel]);
}

function Bar({ all, extra, fold = true }: { all: Action[]; extra?: React.ReactNode; fold?: boolean }) {
  const { m, setFolded } = useStore();
  return (
    <ViewBar
      count={<Counts list={all} />}
      onFold={fold ? () => { setFolded('a:', []); setFolded('g:', []); setFolded('p:', m.order.map((r) => `p:${r.p.id}`)); } : undefined}
      onOpen={fold ? () => { setFolded('a:', []); setFolded('g:', []); setFolded('p:', []); } : undefined}
      foldLabel={L.fold.byProblem}
      extra={extra}
    />
  );
}

// On the board by problem, each problem is a lane across the width, and its action cards fill the lane
const LANE = 'grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] items-start gap-3';

// How the board splits into columns. By problem (area columns) or by status (idea, in progress, done, dropped columns)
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
      <SpSum list={list} />
    </div>
  );
}

// The heading of an approach under a problem: its ID and name (opens the approach), the counts and the sum of SP, and its "why it may work" on one line
function ApproachHead({ x, list }: { x: Approach; list: Action[] }) {
  const { m, select } = useStore();
  return (
    <div className={cx('grid gap-0.5', notChosen(m, x.id) && 'opacity-60')}>
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={() => select({ k: 'approach', id: x.id })} className="inline-flex min-w-0 items-center gap-2 text-left text-[14px] font-semibold leading-[1.5] hover:underline hover:decoration-axis hover:underline-offset-4">
          <ItemPill id={x.id} /><span className="min-w-0">{x.name}</span>
        </button>
        <OptionMark id={x.id} />
        <Counts list={list} />
        <SpSum list={list} />
      </div>
      {x.why && <Tip text={x.why} full><p className="m-0 line-clamp-1 text-[12px] leading-[1.6] text-ink2">{x.why}</p></Tip>}
    </div>
  );
}

// The heading of the actions directly under a problem, shown after its approaches, so they do not read as part of the last approach
function DirectHead({ list }: { list: Action[] }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-[14px] font-semibold leading-[1.5] text-ink2">
      <span>{L.actions.direct}</span>
      <Counts list={list} />
      <SpSum list={list} />
    </div>
  );
}

// The sum of SP of the actions shown, with done SP and the number without SP. Options a settled question did not choose add none (ADR-0053)
export function SpSum({ list }: { list: Action[] }) {
  const { m } = useStore();
  const sized = list.filter((a) => a.sp !== undefined && !notChosen(m, a.id));
  if (!list.length) return null;
  const sp = sized.reduce((n, a) => n + a.sp!, 0);
  const done = sized.filter((a) => a.status === 'done').reduce((n, a) => n + a.sp!, 0);
  return <Tip text={L.actions.spSumTitle}><span className="shrink-0 whitespace-nowrap text-[12px] font-normal tabular-nums text-ink2">{L.actions.spSum(sized.length ? sp : null, done, list.length - sized.length)}</span></Tip>;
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
        {groups.map(({ key, label, head, note, problems, actions }) => {
          const open = !folded.has(key);
          return (
            <section key={key}>
              <FoldHead open={open} onToggle={() => toggleFold(key)} label={label} count={<span className="inline-flex items-center gap-2"><Counts list={actions} /><SpSum list={actions} /></span>} className="text-[16px] font-bold">
                {head}
              </FoldHead>
              {open && note && <p className="ml-10 mt-1 text-[12px] text-ink2">{note}</p>}
              {open && (
                <div className="mt-4 grid gap-4">
                  {problems.map((pa) => {
                    const pOpen = !folded.has(`p:${pa.r.p.id}`);
                    return (
                      <div key={pa.r.p.id}>
                        <ProblemHead r={pa.r} list={pa.actions} open={pOpen} />
                        {pOpen && (
                          <div className="ml-10 mt-2 grid gap-3">
                            {pa.approaches.map(({ x, actions: as }) => (
                              <div key={x.id} className="grid gap-1.5"><ApproachHead x={x} list={as} /><ActionTable list={as} /></div>
                            ))}
                            {pa.direct.length > 0 && <div className="grid gap-1.5">{pa.approaches.length > 0 && <DirectHead list={pa.direct} />}<ActionTable list={pa.direct} /></div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
        {loose.length > 0 && <section><NoProblemHead list={loose} /><ActionTable list={loose} className="ml-10 mt-2" /></section>}
      </div>
    </div>
  );
}

export function ActionBoardView() {
  const { folded, toggleFold } = useStore();
  const groups = useGroups();
  const [by, setByRaw] = useState<BoardBy>(readBy);
  const setBy = (v: BoardBy) => { setByRaw(v); try { localStorage.setItem(BY_KEY, v); } catch { /* Switch the view even if it cannot be saved */ } };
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
        {groups.map(({ key, label, head, note, problems, actions }) => {
          const open = !folded.has(key);
          return (
            <section key={key}>
              <FoldHead open={open} onToggle={() => toggleFold(key)} label={label} count={<span className="inline-flex items-center gap-2"><Counts list={actions} /><SpSum list={actions} /></span>} className="text-[16px] font-bold">
                {head}
              </FoldHead>
              {open && note && <p className="ml-10 mt-1 text-[12px] text-ink2">{note}</p>}
              {open && (
                <div className="mt-3 grid gap-6">
                  {problems.map((pa) => {
                    const pOpen = !folded.has(`p:${pa.r.p.id}`);
                    return (
                      <div key={pa.r.p.id}>
                        <ProblemHead r={pa.r} list={pa.actions} open={pOpen} />
                        {pOpen && (
                          <div className="mt-2 grid gap-4 pl-9">
                            {pa.approaches.map(({ x, actions: as }) => (
                              <div key={x.id} className="grid gap-2"><ApproachHead x={x} list={as} /><div className={LANE}>{as.map((a) => <ActionRow key={a.id} a={a} />)}</div></div>
                            ))}
                            {pa.direct.length > 0 && <div className="grid gap-2">{pa.approaches.length > 0 && <DirectHead list={pa.direct} />}<div className={LANE}>{pa.direct.map((a) => <ActionRow key={a.id} a={a} />)}</div></div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
        {loose.length > 0 && <section><NoProblemHead list={loose} /><div className={cx('mt-3 pl-9', LANE)}>{loose.map((a) => <ActionRow key={a.id} a={a} />)}</div></section>}
      </div>
    </div>
  );
}

// Columns by status. Inside a column, the area and problem order (from useGroups) stays. Columns of statuses filtered out are not shown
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

function ActionTable({ list, className }: { list: Action[]; className?: string }) {
  const { m, sel, select } = useStore();
  return (
    <div className={cx('overflow-hidden rounded-xl border border-hair bg-surface', className)}>
      <div className={cx(cols(), 'border-b border-hair bg-sunken px-4 py-1.5 text-[12px] font-semibold text-ink2')}>
        <span>ID</span><span>{L.actions.kind}</span><span>{L.noun.actions}</span><Tip text={L.action.sp}><span className="text-right">SP</span></Tip><Tip text={L.doc.has}><span className="text-center">{L.doc.short}</span></Tip><Tip text={L.action.basisCount}><span className="text-right">{L.noun.insights}</span></Tip>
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
            className={cx(cols(), 'w-full border-b border-hair px-4 py-2.5 text-left transition-colors last:border-b-0', active ? ROW_ON : 'hover:bg-sunken', (closed(a.status) || notChosen(m, a.id)) && !active && 'opacity-60')}
          >
            <span className="flex h-[22px] items-center"><ItemPill id={a.id} /></span>
            <span className="flex h-[22px] items-center"><Badge strong={a.kind === 'change'}>{L.actionKind[a.kind]}</Badge></span>
            <span className={cx('min-w-0 text-[14px] leading-[22px]', active && 'font-semibold')}>
              {a.name}{a.origin === 'ai' && <AiMark className="ml-1.5 align-[-2px]" />}{a.status !== 'idea' && <span className="ml-1.5 inline-block align-[-1px]"><StatusBadge status={a.status} /></span>}
            </span>
            <span className={cx('flex h-[22px] items-center justify-end text-[12px] tabular-nums', a.sp !== undefined ? 'text-ink' : 'text-ink2')}>{a.sp ?? '-'}</span>
            <span className="flex h-[22px] items-center justify-center">{a.doc && <FileText size={16} strokeWidth={2} aria-label={L.doc.yes} />}</span>
            <span className="flex h-[22px] items-center justify-end text-[12px] tabular-nums text-ink2">{m.links.insights(a.id).length}</span>
          </button>
        );
      })}
    </div>
  );
}
