// The groups of the lists and boards of the map scene (ADR-0051): by goal (the default) or by area.
// By goal, goals come in ID order and a problem is under its main goal only; problems bundled into no goal come last.
// Shared by the problem list, the action list and board (each with its own fold keys), and the goal frames of the diagrams

import type { CSSProperties, ReactNode } from 'react';
import { useStore } from '../state/state';
import { Dot, IdPill } from '../parts/ui';
import { col } from '../data/color';
import { FLOW } from '../payload';
import { L } from '../data/i18n';
import type { Model, PRef } from '../data/map';

// The main goal of a problem: the link marked main, else the first (ADR-0029)
export const mainGoal = (m: Model, pid: string) => { const ls = m.goalLinksOf(pid); return (ls.find((l) => l.main) ?? ls[0])?.goal; };

// The title of an outermost frame of a diagram (an area or a goal). It is the headline of the diagram, so it is larger than the names on the cards.
// A frame one card wide is narrow for it, so the name wraps to two lines before it is cut
function FrameTitle({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 items-center gap-2.5 px-5 text-[20px] font-bold leading-tight" style={{ height: FLOW.area.padTop }}>{children}</div>;
}

// The frame of a goal in a diagram, with the goal ID and name at the top ('-' is the frame of problems bundled into no goal)
export function GoalFrame({ id }: { id: string }) {
  const { m } = useStore();
  const g = m.goalById.get(id);
  return (
    <div className="size-full rounded-2xl border border-hair bg-sunken/40">
      <FrameTitle>{g ? <><IdPill code={g.id} className="px-2 text-[16px]" /><span className="line-clamp-2 min-w-0 break-words">{g.name}</span></> : <span className="text-ink2">{L.group.noGoal}</span>}</FrameTitle>
    </div>
  );
}

// The frame of an area in a diagram, in the color of the area, with its name at the top
export function AreaFrame({ id }: { id: string }) {
  const { m } = useStore();
  const ci = m.d.areas.findIndex((a) => a.id === id);
  return (
    <div className="fl-area size-full rounded-2xl border" style={{ '--c': col(Math.max(0, ci)) } as CSSProperties}>
      <FrameTitle><Dot ci={Math.max(0, ci)} className="size-4 rounded-[5px]" /><span className="line-clamp-2 min-w-0 break-words">{m.d.areas[ci]?.name}</span></FrameTitle>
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
