// The chains of prerequisites of a milestone, by hands (ADR-0073). The actions in the milestone that need others first, and those they need, in columns by how many steps
// not done come before them (the depth shape gives). Your actions are drawn solid and team members' dashed, so the hands are not told by color alone.
// A team action that waits for one of yours is marked as a handoff: you finish yours first so members can start in the milestone. An option of a question not decided yet says so.
// Each card names what it needs first, so the chain is read from the cards without lines crossing the columns

import { useStore } from '../state/state';
import type { Action } from '../../domain/types';
import { heldBy, isTeam, prerequisites } from '../../domain/levels';
import { L } from '../data/i18n';
import { cx, StatusBadge } from '../parts/ui';
import { Tip } from '../controls/controls';

export function Chains({ msId }: { msId: string }) {
  const { m, sel, select } = useStore();
  const pre = prerequisites(m.d, m.tree);
  const held = heldBy(m.d, m.tree);
  const live = (a: Action) => (a.status === 'idea' || a.status === 'doing') && m.tree.optionState(a.id) !== 'notChosen';
  const inMs = m.d.actions.filter((a) => a.milestone === msId && live(a) && pre.undone(a.id).length > 0);
  if (!inMs.length) return null;
  const ids = new Set(inMs.flatMap((a) => [a.id, ...pre.undone(a.id)]));
  const nodes = [...ids].map((id) => m.actionById.get(id)).filter((a): a is Action => !!a);
  const depth = new Map(nodes.map((a) => [a.id, pre.depth(a.id)]));
  const cols = [...new Set(depth.values())].sort((a, b) => a - b);
  const goalOrder = (a: Action) => m.tree.goalOf(a.id) ?? '~';
  const needs = (a: Action) => pre.direct(a.id).filter((x) => ids.has(x) && m.actionById.get(x)?.status !== 'done');
  return (
    <section>
      <h2 className="mb-1 text-[16px] font-bold">{L.plan.chains}</h2>
      <p className="mb-3 max-w-[860px] text-[12px] text-ink2">{L.plan.chainsNote}</p>
      <div className="overflow-x-auto rounded-2xl border border-hair bg-surface p-3">
        <div className="grid auto-cols-[minmax(220px,1fr)] grid-flow-col gap-3">
          {cols.map((d) => (
            <div key={d} className="grid content-start gap-2">
              <h3 className="px-1 text-[12px] font-semibold text-ink2">{L.plan.step(d)}</h3>
              {nodes.filter((a) => depth.get(a.id) === d).sort((a, b) => goalOrder(a).localeCompare(goalOrder(b)) || a.id.localeCompare(b.id)).map((a) => {
                const team = isTeam(a);
                const mine = needs(a).filter((x) => !isTeam(m.actionById.get(x)!));
                const handoff = team ? mine : [];
                const q = held(a).find((r) => r.kind === 'question');
                const active = sel.k === 'action' && sel.id === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => select({ k: 'action', id: a.id })}
                    aria-pressed={active}
                    className={cx('grid gap-1 rounded-lg border-2 px-2.5 py-2 text-left hover:bg-sunken', team ? 'border-dashed border-axis' : 'border-ink2', active && 'bg-sunken shadow-[0_0_0_1px_var(--ink)]', handoff.length > 0 && 'border-ink')}
                  >
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] tabular-nums text-ink2">
                      <b className="text-ink">{a.id}</b>
                      <span>{L.action.hands[team ? 'team' : 'self']}</span>
                      {a.milestone !== msId && <span>{a.milestone ?? L.action.noMilestone}</span>}
                      <StatusBadge status={a.status} />
                      <span className="ml-auto">{a.sp !== undefined ? L.plan.sp(a.sp) : L.plan.unsized}</span>
                    </span>
                    <Tip text={a.name} full><span className="line-clamp-2 text-[13px] leading-[1.5] [word-break:auto-phrase]">{a.name}</span></Tip>
                    {handoff.length > 0 && <span className="text-[12px] font-semibold">{L.plan.handoff(handoff.join(', '))}</span>}
                    {q && <span className="text-[12px] font-semibold">{L.plan.heldQuestion(q.id)}</span>}
                    {needs(a).length > 0 && handoff.length === 0 && <span className="text-[12px] text-ink2">{L.plan.needs(needs(a).join(', '))}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
