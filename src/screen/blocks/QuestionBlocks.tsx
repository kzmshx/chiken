// Questions in the detail panels and on cards (ADR-0053). The rows of the questions under a goal, problem or approach,
// and the mark of an option: which question it belongs to and where it stands (undecided, chosen, not chosen)

import type { ReactNode } from 'react';
import { Split } from 'lucide-react';
import { useStore } from '../state/state';
import type { Model } from '../data/map';
import type { Question } from '../../domain/types';
import type { OptionState } from '../../domain/levels';
import { L } from '../data/i18n';
import { AiMark, cx, IdPill, StatusBadge } from '../parts/ui';
import { Tip } from '../controls/controls';
import { Fold } from './blocks';
import { useEdit } from '../edit/edit';
import { ChildAdder } from '../edit/Drafts';

// One row of a question. The ID, status and name, with what was chosen or how many options are open below
export function QuestionLine({ q, note, end }: { q: Question; note?: ReactNode; end?: ReactNode }) {
  const { m, sel, select } = useStore();
  const active = sel.k === 'question' && sel.id === q.id;
  const options = m.tree.optionsOf(q.id);
  const sub = note ?? (q.status === 'settled' && q.chosen?.length
    ? `${L.question.option.chosen}: ${q.chosen.map((id) => `${id} ${nameOf(m, id)}`).join(L.fmt.sep)}`
    : options.length ? L.fmt.withCount(L.question.options, options.length) : undefined);
  return (
    <li className={cx('grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 rounded-lg px-2 py-1.5 transition-colors', active ? 'bg-sunken shadow-[0_0_0_1px_var(--ink)]' : 'hover:bg-sunken', q.status === 'dropped' && !active && 'opacity-60')}>
      <button type="button" onClick={() => select({ k: 'question', id: q.id })} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2 text-left">
        <IdPill code={q.id} className="relative -top-px" />
        <span className="min-w-0">
          <span className="text-[14px] leading-[1.55] [word-break:auto-phrase]">{q.name}</span>
          <span className="ml-2 inline-flex items-center gap-1.5 align-middle"><StatusBadge status={q.status} question />{q.origin === 'ai' && <AiMark />}</span>
          {sub && <span className="mt-0.5 block text-[12px] leading-[1.6] text-ink2">{sub}</span>}
        </span>
      </button>
      {end}
    </li>
  );
}

// The questions whose parent is this goal, problem or approach. Nothing when there are none
export function QuestionsUnder({ parent, fold }: { parent: string; fold: string }) {
  const { m } = useStore();
  const edit = useEdit();
  const list = m.tree.questionsOf(parent);
  if (!list.length && !edit) return null;
  return (
    <Fold id={fold} title={L.fmt.withCount(L.noun.questions, list.length)}>
      {list.length > 0 && <ul className="m-0 -mx-2 grid list-none gap-0.5 p-0">{list.map((q) => <QuestionLine key={q.id} q={q} />)}</ul>}
      <ChildAdder parent={parent} kinds={['question']} />
    </Fold>
  );
}

// The name of a goal, problem, approach, action or question
export function nameOf(m: Model, id: string): string {
  return m.goalById.get(id)?.name ?? m.problems.get(id)?.p.name ?? m.approachById.get(id)?.name ?? m.actionById.get(id)?.name ?? m.questionById.get(id)?.name ?? '';
}

// The question an approach or action is an option of: its own, or that of its approach (inherited)
function questionOf(m: Model, id: string): { q: string; own: boolean } | undefined {
  const own = m.approachById.get(id)?.option ?? m.actionById.get(id)?.option;
  if (own) return { q: own, own: true };
  const ap = m.actionById.get(id)?.approach;
  const up = ap ? m.approachById.get(ap)?.option : undefined;
  return up ? { q: up, own: false } : undefined;
}

// The mark of an option. On a card it is text only (the card itself is a button) and only on the option itself, since its approach carries the mark for the actions under it.
// In a detail panel it opens the question, and an action under an approach not chosen shows it too, to say why it is faded
export function OptionMark({ id, link }: { id: string; link?: boolean }) {
  const { m, select } = useStore();
  const state: OptionState | undefined = m.tree.optionState(id);
  const of = questionOf(m, id);
  if (!state || !of || (!of.own && !(link && state === 'notChosen'))) return null;
  const qid = of.q;
  const body = (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 text-[12px] leading-5', state === 'notChosen' ? 'border-dashed border-axis text-ink2' : 'border-ink text-ink')}>
      <Split size={12} strokeWidth={2} aria-hidden />{qid} {L.question.option[state]}
    </span>
  );
  const tip = L.question.optionOf(qid, m.questionById.get(qid)?.name ?? '');
  if (!link) return <Tip text={tip}>{body}</Tip>;
  return <Tip text={tip}><button type="button" onClick={() => select({ k: 'question', id: qid })} className="hover:opacity-80">{body}</button></Tip>;
}

// Whether a card is faded because its question chose something else
export const notChosen = (m: Model, id: string) => m.tree.optionState(id) === 'notChosen';
