// The now scene (ADR-0031). In the current milestone: what can start now, what cannot start yet, the questions that can be decided (ADR-0053), in progress, and done without a result record.
// Which bucket is decided by nowOf in src/domain/levels.ts. A draft milestone (ADR-0071) offers nothing, and says so. Cards show which problem or goal they are under, and the prerequisites they wait for

import type { ReactNode } from 'react';
import { useStore } from '../state/state';
import type { Action, Question } from '../../domain/types';
import { nowOf } from '../../domain/levels';
import { L } from '../data/i18n';
import { ActionRow } from '../blocks/ActionRow';
import { nameOf, QuestionLine } from '../blocks/QuestionBlocks';

export function NowView() {
  const { m, today } = useStore();
  const n = nowOf(m.d, today, m.tree);
  const ms = n.milestone && L.plan.on(n.milestone.milestone.id, n.milestone.when);
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-6">
      <div className="mx-auto grid max-w-[1200px] gap-8">
        {ms && n.milestone?.milestone.draft ? (
          <p className="rounded-xl border border-dashed border-ai p-6 text-center text-[14px] text-ink2">{L.now.draft(n.milestone.milestone.id)}</p>
        ) : ms ? (
          <>
            <Group title={L.now.ready} note={L.now.readyNote(ms)} list={n.ready} />
            <Group title={L.now.blocked} note={L.now.blockedNote(ms)} list={n.blocked} waiting />
            {m.d.questions.length > 0 && <Settleable note={L.now.settleableNote(ms)} list={n.settleable} />}
          </>
        ) : <p className="rounded-xl border border-dashed border-axis p-6 text-center text-[14px] text-ink2">{L.now.noMilestone}</p>}
        <Group title={L.now.doing} note={L.now.doingNote} list={n.doing} />
        <Group title={L.now.unrecorded} note={L.now.unrecordedNote} list={n.unrecorded} />
      </div>
    </div>
  );
}

function Group({ title, note, list, waiting }: { title: string; note: string; list: Action[]; waiting?: boolean }) {
  return (
    <section>
      <h2 className="text-[16px] font-bold">{title}<span className="ml-2 text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(list.length)}</span></h2>
      <p className="mb-3 mt-1 text-[12px] text-ink2">{note}</p>
      {list.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] items-start gap-4">
          {list.map((a) => <ActionRow key={a.id} a={a} note={<Where a={a} waiting={waiting} />} />)}
        </div>
      ) : <p className="rounded-xl border border-dashed border-axis px-4 py-3 text-[14px] text-ink2">{L.now.none}</p>}
    </section>
  );
}

// Open questions that can be decided now, under the parent they hang on
function Settleable({ note, list }: { note: string; list: Question[] }) {
  const { m } = useStore();
  return (
    <section>
      <h2 className="text-[16px] font-bold">{L.now.settleable}<span className="ml-2 text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(list.length)}</span></h2>
      <p className="mb-3 mt-1 text-[12px] text-ink2">{note}</p>
      {list.length ? (
        <ul className="m-0 grid max-w-[720px] list-none gap-0.5 rounded-xl border border-hair bg-surface p-2">
          {list.map((q) => { const p = q.goal ?? q.problem ?? q.approach; return <QuestionLine key={q.id} q={q} note={p && `${p} ${nameOf(m, p)}`} />; })}
        </ul>
      ) : <p className="rounded-xl border border-dashed border-axis px-4 py-3 text-[14px] text-ink2">{L.now.none}</p>}
    </section>
  );
}

// Which goal or problem it is under. Items that cannot start yet also show the prerequisites not done (pressing opens the card, so text only)
function Where({ a, waiting }: { a: Action; waiting?: boolean }) {
  const { m } = useStore();
  const g = m.tree.goalOf(a.id);
  const pid = m.problemOf(a);
  const parts: ReactNode[] = [];
  if (g) parts.push(`${g} ${m.goalById.get(g)?.name ?? ''}`);
  if (pid) parts.push(`${pid} ${m.problems.get(pid)?.p.name ?? ''}`);
  const pending = waiting ? [
    ...m.actionLinksOf(a.id).filter((l) => l.kind === 'pre' && l.to === a.id && m.actionById.get(l.from)?.status !== 'done').map((l) => l.from),
    ...(a.approach ? m.approachLinksOf(a.approach).filter((l) => l.kind === 'pre' && l.to === a.approach && m.tree.approachStatus(l.from) !== 'done').map((l) => l.from) : []),
  ] : [];
  const undecided = waiting && m.tree.optionState(a.id) === 'open' ? (a.option ?? (a.approach ? m.approachById.get(a.approach)?.option : undefined)) : undefined;
  return (
    <>
      {parts.map((p, i) => <span key={i} className="block truncate">{p}</span>)}
      {undecided && <span className="block font-semibold text-ink">{L.now.undecided(undecided)}</span>}
      {pending.length > 0 && <span className="block font-semibold text-ink">{L.now.waiting(pending.join(L.fmt.sep))}</span>}
      {waiting && a.sp === undefined && <span className="block font-semibold text-ink">{L.plan.unsized}</span>}
    </>
  );
}
