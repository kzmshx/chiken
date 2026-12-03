// The groups of the lists and boards of the map scene (ADR-0051): by goal (the default) or by area.
// By goal, goals come in ID order and a problem is under its main goal only; problems bundled into no goal come last.
// Shared by the problem list, the action list and board (each with its own fold keys), and the goal frames of the diagrams

import type { ReactNode } from 'react';
import { useStore } from '../state/state';
import { Dot, IdPill } from '../parts/ui';
import { L } from '../data/i18n';
import type { Model, PRef } from '../data/map';

// The main goal of a problem: the link marked main, else the first (ADR-0029)
export const mainGoal = (m: Model, pid: string) => { const ls = m.goalLinksOf(pid); return (ls.find((l) => l.main) ?? ls[0])?.goal; };

// The frame of a goal in a diagram, with the goal ID and name at the top ('-' is the frame of problems bundled into no goal)
export function GoalFrame({ id, head = 44 }: { id: string; head?: number }) {
  const { m } = useStore();
  const g = m.goalById.get(id);
  return (
    <div className="size-full rounded-2xl border border-hair bg-sunken/40">
      <div className="flex min-w-0 items-center gap-2 px-4 text-[14px] font-bold" style={{ height: head }}>{g ? <><IdPill code={g.id} /><span className="truncate">{g.name}</span></> : <span className="text-ink2">{L.group.noGoal}</span>}</div>
    </div>
  );
}

export interface ProblemGroup { key: string; label: string; head: ReactNode; note?: string; list: PRef[] }

// fold is the prefix of the fold keys of this view: `${fold.goal}<goal id>` (`${fold.goal}-` for no goal) or `${fold.area}<area id>`
export function useProblemGroups(fold: { goal: string; area: string }, keep: (r: PRef) => boolean = () => true): ProblemGroup[] {
  const { m, visible, groupBy } = useStore();
  const rows = m.order.filter((r) => visible(r.p.id) && keep(r));
  if (groupBy === 'area') {
    return m.d.areas.map((area, ci): ProblemGroup => ({
      key: `${fold.area}${area.id}`, label: area.name, head: <><Dot ci={ci} className="size-3 rounded-[4px]" />{area.name}</>,
      list: rows.filter((r) => r.area.id === area.id),
    })).filter((g) => g.list.length);
  }
  const goals = [...m.d.goals].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  const known = new Set(goals.map((g) => g.id));
  const byGoal = goals.map((g): ProblemGroup => ({
    key: `${fold.goal}${g.id}`, label: `${g.id} ${g.name}`, head: <><IdPill code={g.id} />{g.name}</>,
    list: rows.filter((r) => mainGoal(m, r.p.id) === g.id),
  }));
  const none: ProblemGroup = {
    key: `${fold.goal}-`, label: L.group.noGoal, head: <>{L.group.noGoal}</>, note: L.group.noGoalNote,
    list: rows.filter((r) => { const g = mainGoal(m, r.p.id); return !g || !known.has(g); }),
  };
  return [...byGoal, none].filter((g) => g.list.length);
}
