// Problem details. Bundling goals, priority inputs, review summary, now, own view, earlier and later problems, actions (approaches with the actions under them and actions with no approach, in one list), and insights that help

import { useState, type ReactNode } from 'react';
import { ArrowRightFromLine, ChevronDown, ChevronRight, Circle, CircleCheck, CircleDot, Compass } from 'lucide-react';
import { useStore } from '../state/state';
import { type PRef } from '../data/map';
import { L } from '../data/i18n';
import type { ProblemLink } from '../../domain/types';
import { useEdit } from '../edit/edit';
import { ActionLine } from '../blocks/ActionRow';
import { ChildAdder } from '../edit/Drafts';
import { ApLink, Bullets, Fold, GLink, InsightsBehind } from '../blocks/blocks';
import { LineageFold } from './EndBlocks';
import { notChosen, OptionMark, QuestionsUnder } from '../blocks/QuestionBlocks';
import { ColorPick, EditableText, EditableTitle, GroupsPick, OpenFile, OriginPick, Pick, ProblemLinkAdder, ProblemStatusPick } from '../edit/EditControls';
import { AiMark, Badge, CodePill, cx, Dot, SectionTitle, StatusBadge } from '../parts/ui';
import { ItemMenu } from '../edit/ItemMenu';
import { PanelHead, TITLE } from './parts';
import { LinkDiagram, type DiagramNode } from './LinkDiagram';
import { Tip } from '../controls/controls';

// Earlier and later problems and those of the same shape, as a small diagram (LinkDiagram)
function Links({ pid }: { pid: string }) {
  const { m, select } = useStore();
  const edit = useEdit();
  const r = m.problems.get(pid);
  const ups = m.ups(pid);
  const downs = m.downs(pid);
  const sames = m.sames(pid);
  if (!r || (!ups.length && !downs.length && !sames.length && !edit)) return null;
  const node = (e: ProblemLink, other: string): DiagramNode[] => {
    const o = m.problems.get(other);
    return o ? [{
      id: other, head: <CodePill code={other} ci={o.ci} />, name: o.p.name, kind: L.linkKind[e.kind], dashed: e.kind !== 'pre', reason: e.reason,
      onRemove: edit ? () => void edit.run(['unlink', '--from', e.up, '--to', e.down]) : undefined,
    }] : [];
  };
  return (
    <Fold id="problem-links" title={L.problem.links}>
      <LinkDiagram
        center={{ head: <CodePill code={pid} ci={r.ci} />, name: r.p.name }}
        left={ups.flatMap((e) => node(e, e.up))}
        right={downs.flatMap((e) => node(e, e.down))}
        below={sames.flatMap((e) => node(e, e.up === pid ? e.down : e.up))}
        labels={{ left: L.problem.before, right: L.problem.after, below: L.linkKind.same }}
        onOpen={(id) => select({ k: 'problem', id })}
        adder={__EDIT__ ? <ProblemLinkAdder id={pid} /> : undefined}
      />
    </Fold>
  );
}

// What the problem costs (ADR-0071, ADR-0073), next to why it is a problem, where its grounds are written: the hours a week the team loses, the hours others lose
// (never added to the team's) and the risk of the incidents it lets happen. Not filled in is shown as such, never as 0. In edit mode each is written in place
const rangeText = (c?: number | [number, number] | 'none') => (c === undefined ? undefined : Array.isArray(c) ? c.join('-') : String(c));
const rangeShown = (c?: number | [number, number]) => (c === undefined ? undefined : Array.isArray(c) ? L.plan.span(c[0], c[1]) : L.plan.span(c, c));
function Costs({ pid }: { pid: string }) {
  const { m } = useStore();
  const edit = useEdit();
  const p = m.problems.get(pid)?.p;
  if (!p) return null;
  const hours = (field: 'cost' | 'outsideCost', label: string) => {
    const c = p[field];
    // Hours lost always shows, as not set when empty (ADR-0077); the hours lost outside the team only when set or editing
    if (c === undefined && field === 'outsideCost' && !edit) return null;
    return (
      <span className="grid justify-items-start gap-0.5">
        <span className="text-[12px] font-semibold text-ink2 [word-break:auto-phrase]">{label}</span>
        <EditableText value={rangeText(c)} label={label} entryText={L.problem.noCost} hint={L.problem.costHint} fail={L.problem.costFail} onSave={(v) => (edit ? edit.run(['problem', 'set', pid, field, v.trim()]) : Promise.resolve(false))}>
          {c === 'none' ? <span className="text-ink2">{L.problem.uncounted}</span> : c !== undefined ? L.problem.costValue(rangeShown(c)!) : <span className="text-ink2">{L.problem.noCost}</span>}
        </EditableText>
      </span>
    );
  };
  return (
    <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-4 gap-y-2 text-[14px] tabular-nums">
      {hours('cost', L.problem.cost)}
      {hours('outsideCost', L.problem.outsideCost)}
      <span className="grid justify-items-start gap-0.5">
        <span className="text-[12px] font-semibold text-ink2">{L.problem.risk}</span>
        <Pick label={L.problem.risk} value={p.risk ?? NO_RISK} options={[[NO_RISK, L.problem.noCost], ...(Object.entries(L.risk) as [string, string][])]} onChange={(v) => void edit?.run(['problem', 'set', pid, 'risk', v === NO_RISK ? '' : v])} caret={!p.risk}>
          {p.risk ? <Badge strong={p.risk === 'high'}>{L.risk[p.risk]}</Badge> : <span className="text-ink2">{L.problem.noCost}</span>}
        </Pick>
      </span>
    </div>
  );
}
const NO_RISK = '-';

// Priority inputs (ADR-0035). Counts in one row; strategy insights with their reasons, later problems by ID
function Weigh({ pid }: { pid: string }) {
  const { m, select } = useStore();
  const w = m.weight(pid);
  const cells: [string, ReactNode][] = [
    [L.problem.weighStrategy, w.strategy.length],
    [L.problem.weighDown, w.downstream.length],
    [L.problem.weighUp, w.upstream.length],
    [L.problem.weighSp, <span>{w.sp}{w.unsized > 0 && <span className="ml-1.5 text-[12px] font-normal text-ink2">{L.problem.unsized(w.unsized)}</span>}</span>],
  ];
  return (
    <section aria-label={L.problem.weigh}>
      <SectionTitle>{L.problem.weigh}</SectionTitle>
      <div className="grid grid-cols-4 gap-x-3 rounded-xl bg-sunken px-4 py-3">
        {cells.map(([label, v]) => (
          <div key={label} className="min-w-0">
            <b className="block text-[18px] leading-tight tabular-nums">{v}</b>
            <span className="block text-[12px] leading-[1.5] text-ink2">{label}</span>
          </div>
        ))}
      </div>
      {w.strategy.length > 0 && (
        <ul className="m-0 mt-3 grid list-none gap-2 p-0">
          {w.strategy.map((l) => (
            <li key={l.insight} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-[14px] leading-[1.7]">
              <Compass size={14} className="mt-[5px] text-ink2" aria-hidden />
              <span>
                <Tip text={m.insightById.get(l.insight)?.text} full><span className="line-clamp-2">{m.insightById.get(l.insight)?.text ?? l.insight}</span></Tip>
                {l.reason && <span className="block text-ink2">{l.reason}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {w.downstream.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px] text-ink2">
          <ArrowRightFromLine size={13} aria-hidden />{L.problem.weighDown}
          {w.downstream.map((id) => { const r = m.problems.get(id); return r && <Tip key={id} text={r.p.name}><button type="button" onClick={() => select({ k: 'problem', id })} className="hover:opacity-80"><CodePill code={id} ci={r.ci} /></button></Tip>; })}
        </p>
      )}
      <p className="mt-2 text-[12px] leading-[1.6] text-ink2">{L.problem.weighNote}</p>
    </section>
  );
}

// Review summary (ADR-0038). Three things to check; done ones get a green mark and a strikethrough.
// If the grounds' reasons are all by AI, show a mark waiting for the user to check. When all three are done, fold into one line (press to open)
type Check = 'ok' | 'wait' | 'todo';
const CHECK_ICON = { ok: CircleCheck, wait: CircleDot, todo: Circle } as const;
const CHECK_COLOR = { ok: 'text-ok', wait: 'text-wait', todo: 'text-ink2' } as const;
function Review({ pid }: { pid: string }) {
  const { m } = useStore();
  const rv = m.review(pid);
  const ai = rv.grounds.filter((l) => l.by === 'ai').length;
  const all = rv.grounds.length + rv.loose.length;
  const rows: { state: Check; text: string; detail?: ReactNode }[] = [
    { state: rv.goals.length ? 'ok' : 'todo', text: L.problem.checkGoal, detail: rv.goals.length > 0 && rv.goals.map((l) => l.goal).join(', ') },
    { state: rv.why ? 'ok' : 'todo', text: L.problem.checkWhy },
    {
      state: rv.grounds.length > ai ? 'ok' : ai ? 'wait' : 'todo',
      text: L.problem.checkGrounds,
      detail: <>{L.problem.groundsOf(rv.grounds.length, all)}{ai > 0 && <span className="ml-2 inline-flex items-center gap-1"><AiMark />{L.problem.reviewAi(ai)}</span>}</>,
    },
  ];
  const done = rows.filter((r) => r.state === 'ok').length;
  const allDone = done === rows.length;
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = !allDone || openFor === pid;
  const Head = allDone ? CircleCheck : CircleDot;
  return (
    <section aria-label={L.problem.review} className="mt-6 overflow-hidden rounded-xl border border-hair">
      <button type="button" aria-expanded={open} onClick={() => setOpenFor(open ? null : pid)} className={cx('flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-sunken', open && 'border-b border-hair')}>
        <Head size={16} className={cx('shrink-0', allDone ? 'text-ok' : 'text-wait')} aria-hidden />
        <span className="text-[14px] font-semibold">{allDone ? L.problem.reviewDone : L.problem.review}</span>
        <span className="text-[12px] tabular-nums text-ink2">{L.problem.reviewCount(done, rows.length)}</span>
        {open ? <ChevronDown size={14} className="ml-auto text-ink2" aria-hidden /> : <ChevronRight size={14} className="ml-auto text-ink2" aria-hidden />}
      </button>
      {open && (
        <div className="px-4 py-3">
          <ul className="m-0 grid list-none gap-2 p-0 text-[14px] leading-[1.6]">
            {rows.map((r) => {
              const Icon = CHECK_ICON[r.state];
              return (
                <li key={r.text} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
                  <Icon size={16} className={cx('mt-[3px]', CHECK_COLOR[r.state])} aria-label={L.problem.checkState[r.state]} role="img" />
                  <span className="min-w-0">
                    <span className={cx(r.state === 'ok' && 'text-ink2 line-through decoration-axis')}>{r.text}</span>
                    {r.detail && <span className="ml-2 text-[12px] tabular-nums text-ink2">{r.detail}</span>}
                    {r.state === 'wait' && <span className="block text-[12px] leading-[1.6] text-wait">{L.problem.checkAiOnly}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          {all > 0 && (
            <button type="button" onClick={() => document.getElementById(`ib-${pid}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="mt-3 text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.problem.toGrounds}</button>
          )}
          <p className="mt-2 text-[12px] leading-[1.6] text-ink2">{L.problem.reviewNote}</p>
        </div>
      )}
    </section>
  );
}

export function ProblemPanel({ r, focus }: { r: PRef; focus?: string }) {
  const { m, scene, setMode } = useStore();
  const edit = useEdit();
  const pr = r.p;
  const goals = m.goalLinksOf(pr.id);
  const aps = m.approachesOf(pr.id);
  // Actions under an approach are shown inside the approach
  const own = m.actionsOf(pr.id).filter((a) => !a.approach);
  const also = m.actionsAlso(pr.id);
  const kids = aps.map((x) => m.tree.childrenOf(x.id).map((id) => m.actionById.get(id)).filter((a) => !!a));
  return (
    <>
      <PanelHead actions={<><OpenFile id={pr.id} /><ItemMenu id={pr.id} /></>}>
        <ColorPick id={pr.id} kind="problem" color={pr.color} fallback={L.edit.colorOfArea}><CodePill code={pr.id} ci={r.ci} /></ColorPick>
        <Pick label={L.edit.area} value={r.area.id} options={m.d.areas.map((a) => [a.id, a.name])} onChange={(v) => void edit?.run(['problem', 'set', pr.id, 'area', v])}>
          <span className="inline-flex items-center gap-1.5"><Dot ci={r.ai} className="size-2.5 rounded-[3px]" />{r.area.name}</span>
        </Pick>
        <OriginPick id={pr.id} kind="problem" origin={pr.origin} />
        <ProblemStatusPick id={pr.id} status={pr.status}><StatusBadge status={pr.status} always={!!edit} /></ProblemStatusPick>
        <GroupsPick id={pr.id} kind="problem" groups={pr.groups} />
      </PanelHead>
      <EditableTitle id={pr.id} name={pr.name} className={TITLE} />
      {scene !== 'map' && (
        <button type="button" onClick={() => setMode('plist')} className="-mt-2 mb-3 text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.problem.openList}</button>
      )}
      {goals.length > 0 && (
        <ul className="m-0 mb-3 grid list-none gap-2 p-0" aria-label={L.noun.goals}>
          {goals.map((l) => (
            <li key={l.goal} className="rounded-xl bg-sunken px-4 py-2.5">
              <span className="flex flex-wrap items-baseline gap-2"><GLink id={l.goal} />{l.main && goals.length > 1 && <Badge>{L.goal.main}</Badge>}</span>
              <p className="mt-1 text-[14px] leading-[1.75] text-ink2">{l.reason}</p>
            </li>
          ))}
        </ul>
      )}
      {pr.why && <p className="mt-2 whitespace-pre-line rounded-lg border border-dashed border-axis px-3 py-2 text-[14px] leading-[1.75]">{pr.why}</p>}
      <Costs pid={pr.id} />
      <Fold id="problem-now" tier="body" title={L.problem.now}><Bullets list={pr.now} /></Fold>
      {pr.concern?.length ? <Fold id="problem-concern" tier="body" title={L.problem.concern}><Bullets list={pr.concern} /></Fold> : null}
      {pr.own?.length ? <Fold id="problem-own" tier="body" title={L.problem.own}><Bullets list={pr.own} /></Fold> : null}
      <Weigh pid={pr.id} />
      <Review pid={pr.id} />
      <Links pid={pr.id} />
      <QuestionsUnder parent={pr.id} fold="problem-questions" />
      {/* Approaches (with the actions under them) and actions with no approach in one list, side by side: an approach is only the parent of its actions */}
      <Fold id="problem-actions" title={L.fmt.withCount(L.noun.actions, kids.reduce((n, k) => n + k.length, 0) + own.length + also.length)}>
      {aps.length + own.length + also.length ? (
        <div className="-mx-2 grid gap-0.5">
          {aps.map((x, i) => (
            <div key={x.id} className={cx('grid gap-0.5', i > 0 && 'mt-2', notChosen(m, x.id) && 'opacity-60')}>
              <span className="flex flex-wrap items-baseline gap-2 px-2 py-1 font-semibold"><ApLink id={x.id} /><StatusBadge status={m.tree.approachStatus(x.id)} /><OptionMark id={x.id} link /></span>
              {kids[i].length > 0 && <div className="ml-2 grid gap-0.5 border-l-2 border-hair pl-1">{kids[i].map((a) => <ActionLine key={a.id} a={a} />)}</div>}
            </div>
          ))}
          {aps.length > 0 && own.length > 0 && <span className="mt-2" aria-hidden />}
          {own.map((a) => <ActionLine key={a.id} a={a} />)}
          {also.length > 0 && <p className="mx-2 mb-1 mt-3 text-[12px] font-semibold text-ink2">{L.problem.alsoNote}</p>}
          {also.map((a) => <ActionLine key={a.id} a={a} />)}
        </div>
      ) : <p className="text-[14px] text-ink2">{L.common.noneYet}</p>}
      <ChildAdder parent={pr.id} kinds={['approach', 'action']} />
      </Fold>
      <LineageFold id={pr.id} lineage={pr.lineage} fold="problem-lineage" />
      <InsightsBehind target={pr.id} to="Problem" focus={focus} />
    </>
  );
}

