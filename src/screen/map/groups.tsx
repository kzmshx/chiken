// The groups of the lists and boards of the map scene (ADR-0051): by goal (the default) or by area.
// By goal, goals come in ID order and a problem is under its main goal only; problems bundled into no goal come last.
// Shared by the problem list, the action list and board (each with its own fold keys), and the goal frames of the diagrams

import type { CSSProperties, ReactNode } from 'react';
import { useStore } from '../state/state';
import { cx, Dot } from '../parts/ui';
import { GoalPill } from '../blocks/blocks';
import { col } from '../data/color';
import { goalColorIndex } from '../../domain/fixed-values';
import { FLOW, type FlowFrame, type FlowLayout } from '../payload';
import { L } from '../data/i18n';
import type { Model, PRef } from '../data/map';

// The main goal of a problem: the link marked main, else the first (ADR-0029)
export const mainGoal = (m: Model, pid: string) => { const ls = m.goalLinksOf(pid); return (ls.find((l) => l.main) ?? ls[0])?.goal; };

// The title of an outermost frame of a diagram (an area or a goal). It is the headline of the diagram, so it is larger than the names on the cards.
// On a diagram whose content changes with zoom (ADR-0062), it grows as the diagram is zoomed out (--zk), up to what the title row holds.
// note is a smaller line with the counts in the frame. In a wide frame it follows the name, which wraps to two lines before it is cut.
// A frame about one card wide (w) has no room for both on a line, so the name takes one line and the note goes under it
const NARROW = 400;
function FrameTitle({ mark, name, note, w, muted }: { mark?: ReactNode; name: string; note?: string; w: number; muted?: boolean }) {
  const noteEl = note && <span className="shrink-0 whitespace-nowrap text-[14px] font-medium tabular-nums text-ink2">{note}</span>;
  const stacked = !!note && w < NARROW;
  return (
    <div className={cx('flex min-w-0 gap-x-2.5 px-5 font-bold leading-tight', stacked ? 'flex-col justify-center gap-y-0.5' : 'items-center')} style={{ height: FLOW.area.padTop, fontSize: 'calc(20px * clamp(1, var(--zk, 1), 2.4))' }}>
      <div className="flex min-w-0 items-center gap-2.5">
        {mark}
        <span className={cx('ft-name min-w-0', stacked ? 'truncate' : 'line-clamp-2 break-words', muted && 'text-ink2')}>{name}</span>
        {!stacked && noteEl && <span className="ml-1 flex">{noteEl}</span>}
      </div>
      {stacked && noteEl}
    </div>
  );
}

// The name of an outermost frame, for the titles of the lines between frames
export function frameName(m: Model, f: FlowFrame): string {
  if (f.kind === 'area') return m.d.areas.find((a) => a.id === f.id)?.name ?? f.id;
  const g = m.goalById.get(f.id);
  return g ? `${g.id} ${g.name}` : L.group.noGoal;
}

// The cards whose centers are in a frame
export function cardsIn(layout: FlowLayout, f: FlowFrame): string[] {
  const { w, h } = layout.card;
  return Object.entries(layout.cards).filter(([, c]) => c.x + w / 2 >= f.x && c.x + w / 2 <= f.x + f.w && c.y + h / 2 >= f.y && c.y + h / 2 <= f.y + f.h).map(([id]) => id);
}

// The frame of a goal in a diagram, with the goal ID and name at the top ('-' is the frame of problems bundled into no goal)
export function GoalFrame({ id, note, w }: { id: string; note?: string; w: number }) {
  const { m } = useStore();
  const g = m.goalById.get(id);
  // A goal frame takes the color of the goal (ADR-0055); the frame of problems bundled into no goal stays plain
  return (
    <div className={cx('size-full rounded-2xl border', g ? 'fl-area' : 'border-hair bg-sunken/40')} style={g ? ({ '--c': col(goalColorIndex(g)) } as CSSProperties) : undefined}>
      {g ? <FrameTitle mark={<GoalPill g={g} className="px-2 text-[16px]" />} name={g.name} note={note} w={w} /> : <FrameTitle name={L.group.noGoal} note={note} w={w} muted />}
    </div>
  );
}

// The frame of an area in a diagram, in the color of the area, with its name at the top
export function AreaFrame({ id, note, w }: { id: string; note?: string; w: number }) {
  const { m } = useStore();
  const ci = m.d.areas.findIndex((a) => a.id === id);
  return (
    <div className="fl-area size-full rounded-2xl border" style={{ '--c': col(Math.max(0, ci)) } as CSSProperties}>
      <FrameTitle mark={<Dot ci={Math.max(0, ci)} className="size-4 rounded-[5px]" />} name={m.d.areas[ci]?.name ?? id} note={note} w={w} />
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
    key: `${fold.goal}${g.id}`, label: `${g.id} ${g.name}`, head: <><GoalPill g={g} />{g.name}</>,
    list: rows.filter((r) => mainGoal(m, r.p.id) === g.id),
  }));
  const none: ProblemGroup = {
    key: `${fold.goal}-`, label: L.group.noGoal, head: <>{L.group.noGoal}</>, note: L.group.noGoalNote,
    list: rows.filter((r) => { const g = mainGoal(m, r.p.id); return !g || !known.has(g); }),
  };
  return [...byGoal, none].filter((g) => g.list.length);
}
