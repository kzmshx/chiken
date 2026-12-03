// Goal and approach details (ADR-0029, ADR-0031).
// Goal: kind, status, target state, still unknown, bundled problems and reasons, budget and SP per milestone, and actions directly under a keep goal.
// Approach: main problem, why it may work, the status decided by the actions under it, those actions, links to other approaches, and basis insights

import { useStore } from '../state/state';
import type { Approach, Goal } from '../../domain/types';
import { ledgerOf } from '../../domain/levels';
import { L } from '../data/i18n';
import { ActionRow } from '../blocks/ActionRow';
import { InsightsBehind, PLink } from '../blocks/blocks';
import { Markdown } from './Markdown';
import { EditableTitle, OpenFile, Pick, RemoveButton } from '../edit/EditControls';
import { useEdit } from '../edit/edit';
import { AiMark, Badge, IdPill, SectionTitle, StatusBadge } from '../parts/ui';
import { TITLE } from './parts';
import { Tip } from '../controls/controls';

function Origin({ origin }: { origin: 'self' | 'ai' }) {
  return origin === 'ai' ? <AiMark withLabel /> : <Badge>{L.origin[origin]}</Badge>;
}

export function GoalPanel({ g }: { g: Goal }) {
  const { m } = useStore();
  const edit = useEdit();
  const links = m.goalLinksTo(g.id);
  const main = links.filter((l) => l.main);
  const also = links.filter((l) => !l.main);
  const direct = m.d.actions.filter((a) => a.goal === g.id);
  // List only milestones with a budget or with actions in them
  const rows = m.d.milestones.map((ms) => ({ ms, row: ledgerOf(m.d, ms.id, m.tree).goals.find((x) => x.id === g.id) })).filter((x) => x.row);
  return (
    <>
      <div className="mb-1 flex flex-wrap items-center gap-2 text-[12px] text-ink2">
        <IdPill code={g.id} />
        <Pick label={L.edit.kind} value={g.kind} options={Object.entries(L.goalKind)} onChange={(v) => void edit?.run(['goal', 'set', g.id, 'kind', v])}>
          <Badge strong={g.kind === 'improve'}>{L.goalKind[g.kind]}</Badge>
        </Pick>
        <Pick label={L.edit.status} value={g.status} options={Object.entries(L.goalStatus)} onChange={(v) => void edit?.run(['goal', 'set', g.id, 'status', v === 'idea' ? '' : v])}>
          <StatusBadge status={g.status} goal always={!!edit} />
        </Pick>
        <Origin origin={g.origin} />
        {g.groups?.map((x) => <Badge key={x} dashed>{x}</Badge>)}
        <OpenFile id={g.id} />
      </div>
      <EditableTitle id={g.id} name={g.name} className={TITLE} />
      {g.state && (<><SectionTitle>{L.sections.goal.state}</SectionTitle><Markdown src={g.state} compact /></>)}
      {g.unknown && (<><SectionTitle>{L.sections.goal.unknown}</SectionTitle><Markdown src={g.unknown} compact /></>)}
      {(main.length > 0 || also.length > 0) && (
        <>
          <SectionTitle>{L.fmt.withCount(L.goal.problems, links.length)}</SectionTitle>
          <ul className="m-0 grid list-none gap-3 p-0">
            {main.map((l) => (
              <li key={l.problem}>
                <span className="inline-flex max-w-full items-start"><PLink id={l.problem} /><RemoveButton label={L.edit.unbind} onClick={() => void edit?.run(['unlink', '--from', g.id, '--to', l.problem])} /></span>
                <p className="mt-1 text-[14px] leading-[1.75] text-ink2">{l.reason}</p>
              </li>
            ))}
          </ul>
          {also.length > 0 && (
            <>
              <p className="mb-2 mt-4 text-[12px] font-semibold text-ink2">{L.goal.alsoNote}</p>
              <ul className="m-0 grid list-none gap-3 p-0">
                {also.map((l) => (
                  <li key={l.problem}>
                    <span className="inline-flex max-w-full items-start"><PLink id={l.problem} /><RemoveButton label={L.edit.unbind} onClick={() => void edit?.run(['unlink', '--from', g.id, '--to', l.problem])} /></span>
                    <p className="mt-1 text-[14px] leading-[1.75] text-ink2">{l.reason}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {rows.length > 0 && (
        <>
          <SectionTitle>{L.goal.plan}</SectionTitle>
          <table className="w-full border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="whitespace-nowrap text-left text-[12px] text-ink2">
                <th className="py-1 pr-3 font-semibold">{L.plan.milestone}</th>
                <th className="py-1 pr-3 text-right font-semibold">{L.plan.budget}</th>
                <th className="py-1 pr-3 text-right font-semibold">{L.plan.planned}</th>
                <th className="py-1 pr-3 text-right font-semibold">{L.plan.done}</th>
                <th className="py-1 text-right font-semibold">{L.plan.hours}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ ms, row }) => (
                <tr key={ms.id} className="border-t border-hair">
                  <td className="py-1.5 pr-3">{ms.id}</td>
                  <td className="py-1.5 pr-3 text-right">{row!.budget ?? '-'}</td>
                  <td className="py-1.5 pr-3 text-right">{row!.sp}</td>
                  <td className="py-1.5 pr-3 text-right">{row!.doneSp}</td>
                  <td className="py-1.5 text-right">{row!.hours}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {direct.length > 0 && (
        <>
          <SectionTitle>{L.fmt.withCount(L.goal.actions, direct.length)}</SectionTitle>
          <div className="grid gap-3">{direct.map((a) => <ActionRow key={a.id} a={a} />)}</div>
        </>
      )}
      {!links.length && !direct.length && <p className="mt-6 text-[14px] text-ink2">{L.goal.none}</p>}
      <InsightsBehind target={g.id} to="Goal" />
    </>
  );
}

export function ApproachPanel({ x }: { x: Approach }) {
  const { m, select } = useStore();
  const children = m.tree.childrenOf(x.id).map((id) => m.actionById.get(id)).filter((a) => !!a);
  const links = m.approachLinksOf(x.id);
  const status = m.tree.approachStatus(x.id);
  return (
    <>
      <div className="mb-1 flex flex-wrap items-center gap-2 text-[12px] text-ink2">
        <IdPill code={x.id} />
        <Tip text={L.approach.status}><span><StatusBadge status={status} /></span></Tip>
        <Origin origin={x.origin} />
        {x.groups?.map((g) => <Badge key={g} dashed>{g}</Badge>)}
        <OpenFile id={x.id} />
      </div>
      <EditableTitle id={x.id} name={x.name} className={TITLE} />
      <dl className="m-0 grid grid-cols-[minmax(0,1fr)] gap-y-1 rounded-xl bg-sunken px-4 py-3 [&>dd]:mb-2 [&>dd:last-child]:mb-0">
        <dt className="text-[12px] font-semibold text-ink2">{L.approach.problem}</dt>
        <dd className="m-0"><PLink id={x.problem} /></dd>
        {x.also?.length ? (
          <>
            <dt className="text-[12px] font-semibold text-ink2">{L.approach.also}</dt>
            <dd className="m-0 grid gap-1">{x.also.map((id) => <span key={id}><PLink id={id} /></span>)}</dd>
          </>
        ) : null}
      </dl>
      {x.why && (<><SectionTitle>{L.sections.approach.why}</SectionTitle><Markdown src={x.why} compact /></>)}
      <SectionTitle>{L.fmt.withCount(L.approach.actions, children.length)}</SectionTitle>
      {children.length ? <div className="grid gap-3">{children.map((a) => <ActionRow key={a.id} a={a} />)}</div> : <p className="text-[14px] text-ink2">{L.common.noneYet}</p>}
      {links.length > 0 && (
        <>
          <SectionTitle>{L.approach.links}</SectionTitle>
          <ul className="m-0 grid list-none gap-2 p-0">
            {links.map((l, i) => {
              const other = l.from === x.id ? l.to : l.from;
              const label = l.kind === 'alt' ? L.actionLinkKind.alt : l.from === x.id ? L.action.linkAfter : L.action.linkBefore;
              return (
                <li key={i} className="rounded-xl border border-hair px-4 py-3">
                  <button type="button" onClick={() => select({ k: 'approach', id: other })} className="text-left hover:underline hover:decoration-axis hover:underline-offset-4">
                    <Badge dashed={l.kind === 'alt'}>{label}</Badge> <span className="font-semibold">{m.approachById.get(other)?.name ?? other}</span>
                  </button>
                  <p className="mt-1 text-[12px] leading-[1.7] text-ink2">{l.reason}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <InsightsBehind target={x.id} to="Approach" />
    </>
  );
}
