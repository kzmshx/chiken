// The chains of prerequisites of a milestone, by hands (ADR-0073). The actions in the milestone that need others first, and those they need, one row per chain
// (actions joined by prerequisites), so one chain reads along one line. In a row, columns go by how many steps not done come before (the depth shape gives).
// Rows are ordered by the goal of the chain, longer chains first. Your actions are drawn solid and team members' dashed, so the hands are not told by color alone.
// A team action that waits for one of yours is marked as a handoff: you finish yours first so members can start in the milestone. One of yours that waits for the team's
// is marked the other way, since it stops if the team's room runs short. An option of a question not decided yet says so.
// Each card names what it needs first, which reads where a chain branches

import { useStore } from '../state/state';
import type { Action } from '../../domain/types';
import { heldBy, isTeam, prerequisites } from '../../domain/levels';
import { L } from '../data/i18n';
import { cx, IdPill, StatusBadge } from '../parts/ui';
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
  const goalOrder = (a: Action) => m.tree.goalOf(a.id) ?? '~';
  const needs = (a: Action) => pre.direct(a.id).filter((x) => ids.has(x) && m.actionById.get(x)?.status !== 'done');
  // What an action needs first, less what its handoff marks already name
  const rest = (a: Action, named: string[]) => needs(a).filter((x) => !named.includes(x));
  // Chains: the actions joined by a prerequisite in either direction
  const next = new Map<string, Set<string>>(nodes.map((a) => [a.id, new Set<string>()]));
  for (const a of nodes) for (const x of needs(a)) { next.get(a.id)?.add(x); next.get(x)?.add(a.id); }
  const seen = new Set<string>();
  const chains: Action[][] = [];
  for (const a of nodes) {
    if (seen.has(a.id)) continue;
    const todo = [a.id]; const got: Action[] = [];
    seen.add(a.id);
    while (todo.length) { const id = todo.pop()!; got.push(m.actionById.get(id)!); for (const x of next.get(id) ?? []) if (!seen.has(x)) { seen.add(x); todo.push(x); } }
    chains.push(got);
  }
  const lead = (c: Action[]) => [...c].sort((x, y) => (depth.get(y.id) ?? 0) - (depth.get(x.id) ?? 0) || x.id.localeCompare(y.id))[0];
  chains.sort((x, y) => goalOrder(lead(x)).localeCompare(goalOrder(lead(y))) || y.length - x.length || lead(x).id.localeCompare(lead(y).id));
  const width = Math.max(...nodes.map((a) => depth.get(a.id) ?? 0)) + 1;
  return (
    <section>
      <h2 className="mb-1 text-[16px] font-bold">{L.plan.chains}</h2>
      <p className="mb-3 max-w-[860px] text-[12px] text-ink2">{L.plan.chainsNote}</p>
      <div className="overflow-x-auto rounded-2xl border border-hair bg-surface p-3">
        <div className="grid gap-3" style={{ gridTemplateColumns: `minmax(48px,auto) repeat(${width}, minmax(220px,1fr))` }}>
          <span aria-hidden />
          {Array.from({ length: width }, (_, d) => <h3 key={d} className="px-1 text-[12px] font-semibold text-ink2">{L.plan.step(d)}</h3>)}
          {chains.map((c) => {
            const g = m.tree.goalOf(lead(c).id);
            return (
              <div key={lead(c).id} role="group" aria-label={L.plan.chainOf(lead(c).id)} className="col-span-full grid grid-cols-subgrid gap-3 border-t border-hair pt-3">
                <span className="pt-2">{g ? <IdPill code={g} className="font-semibold text-ink2" /> : null}</span>
                {Array.from({ length: width }, (_, d) => (
                  <div key={d} className="grid content-start gap-2">
                    {c.filter((a) => depth.get(a.id) === d).sort((x, y) => x.id.localeCompare(y.id)).map((a) => {
                const team = isTeam(a);
                      const mine = needs(a).filter((x) => !isTeam(m.actionById.get(x)!));
                      const handoff = team ? mine : [];
                      // The other way: your action waits for team members' not done. If the team's room runs short and those are dropped, yours stops too
                      const fromTeam = team ? [] : needs(a).filter((x) => isTeam(m.actionById.get(x)!));
                      const q = held(a).find((r) => r.kind === 'question');
                      const active = sel.k === 'action' && sel.id === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => select({ k: 'action', id: a.id })}
                          aria-pressed={active}
                          className={cx('grid gap-1 rounded-lg border-2 px-2.5 py-2 text-left hover:bg-sunken', team ? 'border-dashed border-axis' : 'border-ink2', active && 'bg-sunken shadow-[0_0_0_1px_var(--ink)]', (handoff.length > 0 || fromTeam.length > 0) && 'border-ink')}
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
                    {fromTeam.length > 0 && <span className="text-[12px] font-semibold">{L.plan.waitsTeam(fromTeam.join(', '))}</span>}
                          {q && <span className="text-[12px] font-semibold">{L.plan.heldQuestion(q.id)}</span>}
                          {rest(a, [...handoff, ...fromTeam]).length > 0 && <span className="text-[12px] text-ink2">{L.plan.needs(rest(a, [...handoff, ...fromTeam]).join(', '))}</span>}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
