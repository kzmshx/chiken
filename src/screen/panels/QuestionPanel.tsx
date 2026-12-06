// Question details (ADR-0053, story S14). The status, the parent, the criteria and the answer, the options and where each stands,
// what has to be finished before deciding, the questions, actions and approaches waiting for this one (ADR-0081), and the insights behind it.
// In edit mode the status is picked from its badge, and an option is chosen or unchosen from its row (choosing settles the question)

import { useStore } from '../state/state';
import type { Question } from '../../domain/types';
import { L } from '../data/i18n';
import { ActionLine } from '../blocks/ActionRow';
import { ApLink, Fold, GLink, InsightsBehind, ProblemLine } from '../blocks/blocks';
import { nameOf, QuestionLine } from '../blocks/QuestionBlocks';
import { Markdown } from './Markdown';
import { EditableTitle, GroupsPick, OpenFile, OptionAdder, OriginPick, ParentPick, Pick, QuestionNeedsAdder, RemoveButton } from '../edit/EditControls';
import { levelOf } from '../../domain/levels';
import { useEdit } from '../edit/edit';
import { Badge, cx, IdPill, StatusBadge } from '../parts/ui';
import { ItemMenu } from '../edit/ItemMenu';
import { PanelHead, TITLE } from './parts';

export function QuestionPanel({ q }: { q: Question }) {
  const { m, select } = useStore();
  const edit = useEdit();
  const options = m.tree.optionsOf(q.id);
  const needs = m.needsOf(q.id);
  const waiting = m.waitedBy(q.id).map((l) => ({ l, x: m.questionById.get(l.to) })).filter((w) => !!w.x);
  // An approach waiting for it stands for all its actions (ADR-0081)
  const itemsWaiting = m.waitersOf(q.id).filter((l) => m.actionById.has(l.to) || m.approachById.has(l.to));
  const chosen = new Set(q.chosen ?? []);
  // Choosing settles the question; unchoosing the last one opens it again
  const toggle = (id: string) => {
    const next = chosen.has(id) ? [...chosen].filter((x) => x !== id) : [...chosen, id];
    void edit?.run(next.length ? ['question', 'set', q.id, 'chosen', next.join(',')] : ['question', 'set', q.id, 'status', 'open']);
  };
  const finished = (id: string) => m.questionById.get(id)?.status === 'settled' || m.actionById.get(id)?.status === 'done';
  return (
    <>
      <PanelHead actions={<><OpenFile id={q.id} /><ItemMenu id={q.id} /></>}>
        <IdPill code={q.id} />
        <Pick label={L.edit.status} value={q.status} options={Object.entries(L.questionStatus) as [Question['status'], string][]} onChange={(v) => void edit?.run(['question', 'set', q.id, 'status', v])}>
          <StatusBadge status={q.status} question />
        </Pick>
        <OriginPick id={q.id} kind="question" origin={q.origin} />
        <GroupsPick id={q.id} kind="question" groups={q.groups} />
      </PanelHead>
      <EditableTitle id={q.id} name={q.name} className={TITLE} />
      <div className="mb-3 flex items-start gap-1 rounded-xl bg-sunken px-4 py-2.5">
        <div className="min-w-0 flex-1">
          {q.goal && <GLink id={q.goal} />}
          {q.approach && <ApLink id={q.approach} />}
          {q.problem && <ul className="m-0 -mx-2 list-none p-0"><ProblemLine id={q.problem} /></ul>}
        </div>
        <ParentPick id={q.id} kind="question" parent={q.goal ?? q.problem ?? q.approach} />
      </div>
      {q.criteria && <Fold id="question-criteria" tier="body" title={L.sections.question.criteria}><Markdown src={q.criteria} compact /></Fold>}
      {q.answer && <Fold id="question-answer" tier="body" title={L.sections.question.answer}><Markdown src={q.answer} compact /></Fold>}
      <Fold id="question-options" title={L.fmt.withCount(L.question.options, options.length + (q.statusQuo ? 1 : 0))}>
        {/* Keeping things as they are, as one of the ways (ADR-0090) */}
        {q.statusQuo && <p className="m-0 mb-1 px-0 text-[14px]"><span className="mr-2 text-[12px] font-semibold text-ink2">{L.question.statusQuo}</span>{q.statusQuo}</p>}
        {options.length ? (
          <ul className="m-0 -mx-2 grid list-none gap-0.5 p-0">
            {options.map((id) => {
              const state = m.tree.optionState(id);
              const a = m.actionById.get(id);
              const badge = state && <Badge strong={state === 'chosen'} dashed={state === 'notChosen'}>{L.question.option[state]}</Badge>;
              return (
                <li key={id} className={cx('grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2', state === 'notChosen' && !a && 'opacity-60')}>
                  {a ? <ActionLine a={a} option={false} note={badge} /> : (
                    <span className="flex flex-wrap items-baseline gap-2 px-2 py-1.5"><ApLink id={id} /><StatusBadge status={m.tree.approachStatus(id)} />{badge}</span>
                  )}
                  {edit && (
                    <span className="mr-2 mt-1.5 inline-flex items-center">
                      {q.status !== 'dropped' && (
                        <button type="button" onClick={() => toggle(id)} className="whitespace-nowrap rounded-md border border-axis px-2 text-[12px] leading-5 text-ink2 hover:border-ink hover:text-ink">
                          {chosen.has(id) ? L.question.unchoose : L.question.choose}
                        </button>
                      )}
                      <RemoveButton label={L.edit.removeOption} onClick={() => void edit.run([levelOf(id) ?? 'action', 'set', id, 'option', ''])} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : <p className="text-[14px] text-ink2">{L.question.fact}</p>}
        {edit && <div className="mt-1"><OptionAdder id={q.id} /></div>}
      </Fold>
      {(needs.length > 0 || edit) && (
        <Fold id="question-needs" title={L.fmt.withCount(L.question.needs, needs.length)}>
          <ul className="m-0 grid list-none gap-2 p-0">
            {needs.map((l) => {
              const q2 = m.questionById.get(l.from);
              return (
                <li key={l.from} className={cx('rounded-xl border border-hair px-4 py-3', finished(l.from) && 'opacity-60')}>
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => select(q2 ? { k: 'question', id: l.from } : { k: 'action', id: l.from })} className="inline-flex max-w-full flex-wrap items-baseline gap-2 text-left hover:underline hover:decoration-axis hover:underline-offset-4">
                      <IdPill code={l.from} className="relative -top-px" /><span className="min-w-0 font-semibold">{nameOf(m, l.from)}</span>
                      {q2 ? <StatusBadge status={q2.status} question /> : <StatusBadge status={m.actionById.get(l.from)?.status ?? 'idea'} />}
                    </button>
                    <RemoveButton label={L.edit.removeNeeds} onClick={() => void edit?.run(['unlink', '--from', l.from, '--to', q.id])} />
                  </div>
                  <p className="mt-1 text-[12px] leading-[1.7] text-ink2">{l.reason}</p>
                </li>
              );
            })}
          </ul>
          <QuestionNeedsAdder id={q.id} />
        </Fold>
      )}
      {waiting.length > 0 && (
        <Fold id="question-waited" title={L.fmt.withCount(L.question.waitedBy, waiting.length)}>
          <ul className="m-0 -mx-2 grid list-none gap-0.5 p-0">{waiting.map(({ l, x }) => <QuestionLine key={x!.id} q={x!} note={l.reason} />)}</ul>
        </Fold>
      )}
      {itemsWaiting.length > 0 && (
        <Fold id="question-waiting-actions" title={L.fmt.withCount(L.question.itemsWaiting, itemsWaiting.length)}>
          <ul className="m-0 -mx-2 grid list-none gap-0.5 p-0">
            {itemsWaiting.map((l) => {
              const a = m.actionById.get(l.to);
              return (
                <li key={l.to} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2">
                  {a ? <ActionLine a={a} note={l.reason} /> : (
                    <span className="block px-2 py-1.5">
                      <span className="flex flex-wrap items-baseline gap-2"><ApLink id={l.to} /><StatusBadge status={m.tree.approachStatus(l.to)} /></span>
                      <span className="block text-[12px] leading-[1.6] text-ink2">{l.reason}</span>
                    </span>
                  )}
                  {edit && <span className="mr-2 mt-1.5 inline-flex items-center"><RemoveButton label={L.edit.unlink} onClick={() => void edit.run(['unlink', '--from', q.id, '--to', l.to])} /></span>}
                </li>
              );
            })}
          </ul>
        </Fold>
      )}
      <InsightsBehind target={q.id} to="Question" />
    </>
  );
}
