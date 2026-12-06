// Goal and approach details (ADR-0029, ADR-0031).
// Goal: kind, status, target state, end conditions with what moves each (ADR-0087), bundled problems and reasons, the questions under it, budget and SP per milestone, and actions directly under a keep goal.
// Approach: the question it is an option of, main problem, why it may work, its end conditions and the ones above it moves, its history, the questions under it, the status decided by the actions under it, those actions, links to other approaches
// and the questions it waits for (ADR-0081), and basis insights

import { Map as MapIcon } from 'lucide-react';
import { sceneOf, useStore } from '../state/state';
import type { Approach, Goal } from '../../domain/types';
import { ledgerOf } from '../../domain/levels';
import { L } from '../data/i18n';
import { ActionLine } from '../blocks/ActionRow';
import { Fold, GoalPill, InsightsBehind, ItemPill, ProblemLine } from '../blocks/blocks';
import { OptionMark, QuestionsUnder } from '../blocks/QuestionBlocks';
import { Markdown } from './Markdown';
import { EndsFold, LineageFold, ServesList } from './EndBlocks';
import { AlsoAdder, ColorPick, EditableText, EditableTitle, GroupsPick, OpenFile, OriginPick, ParentPick, Pick, RemoveButton } from '../edit/EditControls';
import { useEdit } from '../edit/edit';
import { ChildAdder } from '../edit/Drafts';
import { Badge, StatusBadge } from '../parts/ui';
import { ItemMenu } from '../edit/ItemMenu';
import { PanelHead, TITLE } from './parts';
import { Tip } from '../controls/controls';


export function GoalPanel({ g }: { g: Goal }) {
  const { m, mode, setMode, mapGoals, setMapGoal } = useStore();
  const onMap = sceneOf(mode) === 'map';
  const edit = useEdit();
  const links = m.goalLinksTo(g.id);
  const main = links.filter((l) => l.main);
  const also = links.filter((l) => !l.main);
  const direct = m.d.actions.filter((a) => a.goal === g.id);
  // List only milestones with a budget or with actions in them. Edit mode lists every milestone, so a budget can be given to one with neither
  const rows = m.d.milestones.map((ms) => ({ ms, row: ledgerOf(m.d, ms.id, m.tree).goals.find((x) => x.id === g.id) })).filter((x) => x.row || edit);
  return (
    <>
      <PanelHead actions={<>
        {/* Focuses the map scene on this goal (ADR-0063). From another scene, it opens the action map */}
        {!(onMap && mapGoals.length === 1 && mapGoals[0] === g.id) && (
          <Tip text={L.focus.openTitle}><button type="button" onClick={() => { setMapGoal(g.id); if (!onMap) setMode('adiagram'); }} className="inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md border border-hair px-2 text-[12px] text-ink2 hover:border-axis hover:text-ink">
            <MapIcon size={12} aria-hidden />{L.focus.open}
          </button></Tip>
        )}
        <OpenFile id={g.id} />
        <ItemMenu id={g.id} />
      </>}>
        <ColorPick id={g.id} kind="goal" color={g.color} fallback={L.edit.colorOfId}><GoalPill g={g} /></ColorPick>
        {/* The kind shows only for keep; improve is the usual one (ADR-0074). Edit mode shows it always, to change it */}
        {(g.kind === 'keep' || edit) && (
          <Pick label={L.edit.kind} value={g.kind} options={Object.entries(L.goalKind)} onChange={(v) => void edit?.run(['goal', 'set', g.id, 'kind', v])}>
            <Badge>{L.goalKind[g.kind]}</Badge>
          </Pick>
        )}
        <Pick label={L.edit.status} value={g.status} options={Object.entries(L.goalStatus)} onChange={(v) => void edit?.run(['goal', 'set', g.id, 'status', v === 'open' ? '' : v])}>
          <StatusBadge status={g.status} goal always={!!edit} />
        </Pick>
        <OriginPick id={g.id} kind="goal" origin={g.origin} />
        <GroupsPick id={g.id} kind="goal" groups={g.groups} />
      </PanelHead>
      <EditableTitle id={g.id} name={g.name} className={TITLE} />
      {g.state && <Fold id="goal-state" tier="body" title={L.sections.goal.state}><Markdown src={g.state} compact /></Fold>}
      <EndsFold owner={g.id} until={g.until} ends={g.ends} fold="goal-ends" />
      {(main.length > 0 || also.length > 0) && (
        <>
          <Fold id="goal-problems" title={L.fmt.withCount(L.noun.problems, links.length)}>
          <ul className="m-0 -mx-2 grid list-none gap-0.5 p-0">
            {main.map((l) => <ProblemLine key={l.problem} id={l.problem} note={l.reason} end={<RemoveButton label={L.edit.unbind} onClick={() => void edit?.run(['unlink', '--from', g.id, '--to', l.problem])} />} />)}
          </ul>
          {also.length > 0 && (
            <>
              <p className="mb-1 mt-3 text-[12px] font-semibold text-ink2">{L.goal.alsoNote}</p>
              <ul className="m-0 -mx-2 grid list-none gap-0.5 p-0">
                {also.map((l) => <ProblemLine key={l.problem} id={l.problem} note={l.reason} end={<RemoveButton label={L.edit.unbind} onClick={() => void edit?.run(['unlink', '--from', g.id, '--to', l.problem])} />} />)}
              </ul>
            </>
          )}
          </Fold>
        </>
      )}
      <QuestionsUnder parent={g.id} fold="goal-questions" />
      {rows.length > 0 && (
        <>
          <Fold id="goal-budget" title={L.goal.plan}>
          <table className="w-full border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="text-left align-bottom text-[12px] leading-[1.4] text-ink2">
                <th className="py-1 pr-3 font-semibold">{L.plan.milestone}</th>
                <th className="py-1 pr-3 text-right font-semibold">{L.plan.budget}</th>
                <th className="py-1 pr-3 text-right font-semibold">{L.plan.planned}</th>
                <th className="py-1 text-right font-semibold">{L.plan.done}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ ms, row }) => (
                <tr key={ms.id} className="border-t border-hair">
                  <td className="py-1.5 pr-3">{ms.id}</td>
                  <td className="py-1.5 pr-3 text-right">
                    <EditableText value={row?.budget === undefined ? undefined : String(row.budget)} label={`${L.plan.budget} ${ms.id}`} entry={<span className="inline-flex h-6 items-center rounded-md border border-dashed border-axis px-2 text-ink2">{L.unset}</span>} onSave={(v) => edit ? edit.run(['goal', 'set', g.id, 'budget', Object.entries({ ...g.budget, [ms.id]: v }).map(([k, n]) => `${k}:${n}`).join(',')]) : Promise.resolve(false)}>{row?.budget ?? <span className="text-ink2">{L.unset}</span>}</EditableText>
                  </td>
                  <td className="py-1.5 pr-3 text-right">{row?.sp ?? 0}</td>
                  <td className="py-1.5 text-right">{row?.doneSp ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </Fold>
        </>
      )}
      {/* Actions directly under a goal are allowed only under a keep goal (ADR-0029), so only a keep goal offers to add one */}
      {(direct.length > 0 || (edit && g.kind === 'keep')) && (
        <>
          <Fold id="goal-actions" title={L.fmt.withCount(L.noun.actions, direct.length)}>
          {direct.length > 0 && <div className="-mx-2 grid gap-0.5">{direct.map((a) => <ActionLine key={a.id} a={a} />)}</div>}
          {g.kind === 'keep' && <ChildAdder parent={g.id} kinds={['action']} />}
          </Fold>
        </>
      )}
      {!links.length && !direct.length && <p className="mt-6 text-[14px] text-ink2">{L.goal.none}</p>}
      <InsightsBehind target={g.id} to="Goal" />
    </>
  );
}

export function ApproachPanel({ x }: { x: Approach }) {
  const { m, select } = useStore();
  const edit = useEdit();
  const children = m.tree.childrenOf(x.id).map((id) => m.actionById.get(id)).filter((a) => !!a);
  const links = m.approachLinksOf(x.id);
  // The questions it waits for (ADR-0081) stand with the approaches needed before it: both are what has to come first, for every action under it
  const waits = m.waitsFor(x.id).filter((l) => m.questionById.has(l.from));
  const status = m.tree.approachStatus(x.id);
  return (
    <>
      <PanelHead actions={<><OpenFile id={x.id} /><ItemMenu id={x.id} /></>}>
        <ItemPill id={x.id} />
        <Tip text={L.approach.status}><span><StatusBadge status={status} /></span></Tip>
        <OptionMark id={x.id} link />
        <OriginPick id={x.id} kind="approach" origin={x.origin} />
        <GroupsPick id={x.id} kind="approach" groups={x.groups} />
      </PanelHead>
      <EditableTitle id={x.id} name={x.name} className={TITLE} />
      {/* Where it belongs first, in the grey box, as on the other panels: its problem and the problems it also moves */}
      <div className="mb-3 rounded-xl bg-sunken px-2 py-1.5">
        <ul className="m-0 grid list-none gap-0.5 p-0">
          <ProblemLine id={x.problem} badge={x.also?.length ? <Badge>{L.goal.main}</Badge> : undefined} end={<ParentPick id={x.id} kind="approach" parent={x.problem} />} />
          {(x.also ?? []).map((id) => <ProblemLine key={id} id={id} end={<RemoveButton label={L.edit.removeAlso} onClick={() => void edit?.run(['approach', 'set', x.id, 'also', id, '--remove'])} />} />)}
        </ul>
        {edit && <div className="mt-1 px-2"><AlsoAdder id={x.id} kind="approach" /></div>}
      </div>
      {x.why && <Fold id="approach-why" tier="body" title={L.sections.approach.why}><Markdown src={x.why} compact /></Fold>}
      <EndsFold owner={x.id} until={x.until} ends={x.ends} fold="approach-ends" />
      {m.servesOf(x.id).length > 0 && <Fold id="approach-serves" title={L.serves.title}><ServesList id={x.id} /></Fold>}
      <QuestionsUnder parent={x.id} fold="approach-questions" />
      <Fold id="approach-actions" title={L.fmt.withCount(L.noun.actions, children.length)}>
      {children.length ? <div className="-mx-2 grid gap-0.5">{children.map((a) => <ActionLine key={a.id} a={a} />)}</div> : <p className="text-[14px] text-ink2">{L.common.noneYet}</p>}
      <ChildAdder parent={x.id} kinds={['action']} />
      </Fold>
      {(links.length > 0 || waits.length > 0) && (
        <>
          <Fold id="approach-links" title={L.approach.links}>
          <ul className="m-0 grid list-none gap-2 p-0">
            {waits.map((l) => (
              <li key={l.from} className="rounded-xl border border-hair px-4 py-3">
                <button type="button" onClick={() => select({ k: 'question', id: l.from })} className="text-left hover:underline hover:decoration-axis hover:underline-offset-4">
                  <Badge>{L.action.linkWaits}</Badge> <span className="font-semibold">{m.questionById.get(l.from)!.name}</span>
                </button>
                <p className="mt-1 text-[12px] leading-[1.7] text-ink2">{l.reason}</p>
              </li>
            ))}
            {links.map((l, i) => {
              const other = l.from === x.id ? l.to : l.from;
              const label = l.from === x.id ? L.action.linkAfter : L.action.linkBefore;
              return (
                <li key={i} className="rounded-xl border border-hair px-4 py-3">
                  <button type="button" onClick={() => select({ k: 'approach', id: other })} className="text-left hover:underline hover:decoration-axis hover:underline-offset-4">
                    <Badge>{label}</Badge> <span className="font-semibold">{m.approachById.get(other)?.name ?? other}</span>
                  </button>
                  <p className="mt-1 text-[12px] leading-[1.7] text-ink2">{l.reason}</p>
                </li>
              );
            })}
          </ul>
          </Fold>
        </>
      )}
      <LineageFold id={x.id} lineage={x.lineage} fold="approach-lineage" />
      <InsightsBehind target={x.id} to="Approach" />
    </>
  );
}
