// End conditions, what moves them, and where an item came from, on the detail panels (ADR-0087).
// A goal or an approach lists its end conditions, each with what moves it (ADR-0085); an action or an approach lists the conditions it moves;
// a problem, an approach or an action lists the items it came from and the items that came from it (ADR-0084)

import type { ReactNode } from 'react';
import { Lightbulb } from 'lucide-react';
import { useStore } from '../state/state';
import type { Lineage } from '../../domain/types';
import { endOf, type End } from '../../domain/ends';
import { isQuestionId } from '../../domain/levels';
import { L } from '../data/i18n';
import { ApLink, Fold, GLink, PLink } from '../blocks/blocks';
import { IdPill } from '../parts/ui';
import { Markdown } from './Markdown';

// A link to any item by its ID. An ID that no longer exists (an item it came from that was merged or removed) shows as a plain ID
export function ItemLink({ id }: { id: string }) {
  const { m, select } = useStore();
  if (m.goalById.has(id)) return <GLink id={id} />;
  if (m.approachById.has(id)) return <ApLink id={id} />;
  if (m.problems.has(id)) return <PLink id={id} />;
  const a = m.actionById.get(id);
  const q = isQuestionId(id) ? m.questionById.get(id) : undefined;
  if (a || q) {
    return (
      <button type="button" onClick={() => select(a ? { k: 'action', id } : { k: 'question', id })} className="inline-flex max-w-full items-baseline gap-2 text-left hover:underline hover:decoration-axis hover:underline-offset-4">
        <IdPill code={id} className="relative -top-px" /><span className="min-w-0">{(a ?? q)!.name}</span>
      </button>
    );
  }
  return <span className="inline-flex items-baseline gap-2 text-ink2"><IdPill code={id} className="relative -top-px" /><span>{L.lineage.gone}</span></span>;
}

function Note({ children }: { children?: ReactNode }) {
  return children ? <p className="mt-0.5 text-[12px] leading-[1.6] text-ink2">{children}</p> : null;
}

// The "done when" section of a goal or an approach. With numbered items, each condition with what moves it; without, the prose as written
export function EndsFold({ owner, until, ends, fold }: { owner: string; until?: string; ends?: End[]; fold: string }) {
  const { m } = useStore();
  if (!until && !ends?.length) return null;
  return (
    <Fold id={fold} tier="body" title={L.sections.goal.until}>
      {ends?.length ? (
        <ol className="m-0 grid list-none gap-3 p-0">
          {ends.map((c) => {
            const movers = m.movedBy(`${owner}#${c.n}`);
            return (
              <li key={c.n} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
                <span className="text-[14px] font-semibold tabular-nums text-ink2">{c.n}.</span>
                <div className="min-w-0">
                  <p className="m-0 text-[14px] leading-[1.6] [word-break:auto-phrase]">{c.text}</p>
                  {movers.length ? (
                    <ul className="m-0 mt-1 grid list-none gap-1 p-0">
                      {movers.map((l) => <li key={l.from} className="text-[14px]"><span className="mr-1 text-ink2" aria-hidden>←</span><ItemLink id={l.from} /><Note>{l.reason}</Note></li>)}
                    </ul>
                  ) : <p className="m-0 mt-1 text-[12px] text-ink2">{L.ends.none}</p>}
                  <EndGrounds owner={owner} n={c.n} />
                </div>
              </li>
            );
          })}
        </ol>
      ) : <Markdown src={until!} compact />}
    </Fold>
  );
}

// The insights that support one end condition (ADR-0093), under what moves it. Pressing one opens it in its source
function EndGrounds({ owner, n }: { owner: string; n: number }) {
  const { m, setMode, select } = useStore();
  const ls = m.links.ofEnd(owner, n);
  if (!ls.length) return null;
  return (
    <ul className="m-0 mt-1.5 grid list-none gap-1 p-0" aria-label={L.ends.grounds}>
      {ls.map((l) => {
        const i = m.insightById.get(l.insight);
        const s = i && m.sourceById.get(i.source);
        if (!i) return null;
        const open = () => { if (!s) return; setMode('sources'); select(s.session ? { k: 'session', id: s.session, insight: i.id } : { k: 'source', id: s.id, insight: i.id }); };
        return (
          <li key={l.insight} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-1.5 text-[12px] leading-[1.6]">
            <Lightbulb size={13} strokeWidth={2} className="mt-[3px] text-ink2" aria-label={L.ends.grounds} />
            <span className="min-w-0">
              <button type="button" onClick={open} className="line-clamp-2 text-left text-ink [word-break:auto-phrase] hover:underline hover:decoration-axis hover:underline-offset-4">{i.text}</button>
              <Note>{l.reason}</Note>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// The end conditions an action or an approach moves: the condition, whose it is, and the reason
export function ServesList({ id }: { id: string }) {
  const { m, select } = useStore();
  const serves = m.servesOf(id);
  if (!serves.length) return null;
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {serves.map((l) => {
        const at = endOf(l.to);
        const owner = at && (m.goalById.get(at.owner) ?? m.approachById.get(at.owner));
        const text = owner?.ends?.find((c) => c.n === at!.n)?.text;
        return (
          <li key={l.to} className="text-[14px]">
            {/* The ID of the condition opens its goal or approach; the name of the owner is left out, as the panel already shows the parents above */}
            <p className="m-0 leading-[1.6]">
              {at && owner ? <button type="button" onClick={() => select(m.goalById.has(at.owner) ? { k: 'goal', id: at.owner } : { k: 'approach', id: at.owner })} className="mr-1.5 font-semibold tabular-nums text-ink2 hover:underline hover:decoration-axis hover:underline-offset-4">{l.to}</button> : <span className="mr-1.5 font-semibold tabular-nums text-ink2">{l.to}</span>}
              {text}
            </p>
            <Note>{l.reason}</Note>
          </li>
        );
      })}
    </ul>
  );
}

// Where an item came from and what came from it, with the day
export function LineageFold({ id, lineage, fold }: { id: string; lineage?: Lineage; fold: string }) {
  const { m } = useStore();
  const back = lineage ?? [];
  const fwd = m.sprungFrom(id);
  if (!back.length && !fwd.length) return null;
  const row = (key: string, label: string, other: string, date: string) => (
    <li key={key} className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 text-[14px]">
      <span className="text-[12px] tabular-nums text-ink2">{date}</span>
      <span className="min-w-0"><span className="mr-2 text-[12px] font-semibold text-ink2">{label}</span><ItemLink id={other} /></span>
    </li>
  );
  return (
    <Fold id={fold} title={L.lineage.title}>
      <ul className="m-0 grid list-none gap-1.5 p-0">
        {back.map((l, i) => row(`b${i}`, L.lineageHow[l.how], l.id, l.date))}
        {fwd.map((l, i) => row(`f${i}`, L.lineage.into[l.how as keyof typeof L.lineage.into], l.id, l.date))}
      </ul>
    </Fold>
  );
}
