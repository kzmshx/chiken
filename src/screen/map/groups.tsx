// The groups of the lists and boards of the map scene (ADR-0051): by goal (the default) or by area.
// By goal, goals come in ID order and a problem is under its main goal only; problems bundled into no goal come last.
// Shared by the problem list, the action list and board (each with its own fold keys), and the goal frames of the diagrams

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useStore } from '../state/state';
import { cx, Dot } from '../parts/ui';
import { GoalPill } from '../blocks/blocks';
import { col } from '../data/color';
import { goalColorIndex } from '../../domain/fixed-values';
import { FLOW, FRAME_NARROW, NO_MILESTONE, type FlowFrame, type FlowLayout, type FlowSet } from '../payload';
import { L } from '../data/i18n';
import type { Model, PRef } from '../data/map';
import { focusLayout, NO_GOAL } from '../state/focus';
import { Tip } from '../controls/controls';
import { X } from 'lucide-react';

// The main goal of a problem: the link marked main, else the first (ADR-0029)
export const mainGoal = (m: Model, pid: string) => { const ls = m.goalLinksOf(pid); return (ls.find((l) => l.main) ?? ls[0])?.goal; };

// The goal frame an item is drawn in on the diagrams grouped by goal: a goal itself, the main goal of a problem or of the problem of an action, NO_GOAL for a problem bundled into no known goal.
// undefined for an action without a problem, which has no goal frame
export const frameGoalOf = (m: Model, id: string): string | undefined => {
  if (m.goalById.has(id)) return id;
  const a = m.actionById.get(id);
  const pid = a ? m.problemOf(a) : m.problems.has(id) ? id : undefined;
  if (!pid) return undefined;
  const g = mainGoal(m, pid);
  return g && m.goalById.has(g) ? g : NO_GOAL;
};

// The title of an outermost frame of a diagram (an area or a goal). It is the headline of the diagram, so it is larger than the names on the cards.
// note is a smaller line with the counts in the frame. In a wide frame it follows the name. The name wraps to as many lines as it takes and is never cut:
// the layout gives the row the height it needs (head, ADR-0098).
// A frame about one card wide (w) has no room for both on a line: the note goes under the mark, and the name, a step smaller, wraps beside them
function FrameTitle({ mark, name, note, w, head = FLOW.area.padTop, muted }: { mark?: ReactNode; name: string; note?: string; w: number; head?: number; muted?: boolean }) {
  const noteEl = note && <span className="shrink-0 whitespace-nowrap text-[14px] font-medium tabular-nums text-ink2">{note}</span>;
  if (note && w < FRAME_NARROW) return (
    <div className="flex min-w-0 items-center gap-x-2.5 px-5 font-bold" style={{ height: head }}>
      <div className="grid shrink-0 justify-items-start gap-0.5">{mark}<span className="whitespace-nowrap text-[12px] font-medium tabular-nums text-ink2">{note}</span></div>
      <span className={cx('min-w-0 break-words text-[16px] leading-[1.25] [word-break:auto-phrase]', muted && 'text-ink2')}>{name}</span>
    </div>
  );
  return (
    <div className="flex min-w-0 items-center gap-x-2.5 px-5 text-[20px] font-bold leading-tight" style={{ height: head }}>
      <div className={cx('flex min-w-0 gap-2.5', head > FLOW.area.padTop ? 'items-start' : 'items-center')}>
        {mark}
        <span className={cx('min-w-0 break-words', muted && 'text-ink2')}>{name}</span>
        {noteEl && <span className="ml-1 flex">{noteEl}</span>}
      </div>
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
  return Object.entries(layout.cards).filter(([, c]) => c.x + w / 2 >= f.x && c.x + w / 2 <= f.x + f.w && c.y + (c.h ?? h) / 2 >= f.y && c.y + (c.h ?? h) / 2 <= f.y + f.h).map(([id]) => id);
}

// The frame of a goal in a diagram, with the goal ID and name at the top ('-' is the frame of problems bundled into no goal)
export function GoalFrame({ id, note, w, head }: { id: string; note?: string; w: number; head?: number }) {
  const { m, mapGoals, setMapGoal, dropMapGoal } = useStore();
  const g = m.goalById.get(id);
  const title = g ? <FrameTitle mark={<GoalPill g={g} className="px-2 text-[16px]" />} name={g.name} note={note} w={w} head={head} /> : <FrameTitle name={L.group.noGoal} note={note} w={w} head={head} muted />;
  // A goal frame takes the color of the goal (ADR-0055); the frame of problems bundled into no goal stays plain.
  // Pressing the title focuses the map scene on the goal (ADR-0063). With several goals focused, × takes this one off (ADR-0065)
  const shown = mapGoals.includes(id);
  const drop = shown && mapGoals.length > 1;
  return (
    <div className={cx('relative size-full rounded-2xl border', g ? 'fl-area' : 'border-hair bg-sunken/40')} style={g ? ({ '--c': col(goalColorIndex(g)) } as CSSProperties) : undefined}>
      {drop && (
        <Tip text={L.focus.drop(g ? g.id : L.group.noGoal)}><button type="button" aria-label={L.focus.drop(g ? g.id : L.group.noGoal)} onClick={() => dropMapGoal(id)} className="absolute right-3 top-3 z-[1] grid size-8 place-items-center rounded-lg text-ink2 hover:bg-ink/5 hover:text-ink"><X size={18} /></button></Tip>
      )}
      {shown ? <div className={drop ? 'pr-11' : undefined}>{title}</div> : (
        <Tip text={L.focus.enter(g ? g.id : L.group.noGoal)}><button type="button" onClick={() => setMapGoal(id)} className="block w-full min-w-0 rounded-t-2xl text-left hover:bg-ink/5">{title}</button></Tip>
      )}
    </div>
  );
}

// The diagrams a page draws: the whole map, or with a milestone filter, the diagrams laid out again with what it keeps (ADR-0068).
// An export made before 0.28.0 has no layouts per milestone, and dims what the filter leaves out as before
export function useFlowSet(): { flow: FlowSet | undefined; milestone: string | null } {
  const { m, mapMilestone } = useStore();
  const own = mapMilestone ? m.d.flow?.byMilestone?.[mapMilestone] : undefined;
  return { flow: own ?? m.d.flow, milestone: own ? mapMilestone : null };
}

// What a diagram shows in place of the map when the milestone filter keeps nothing on it
export function MilestoneEmpty({ milestone }: { milestone: string }) {
  return <div className="grid h-full place-items-center text-[14px] text-ink2">{L.graph.milestoneEmpty(milestone === NO_MILESTONE ? L.filter.noMilestone : milestone)}</div>;
}

// The width the diagram is fitted to (the window less the margins the fit leaves), rounded down to steps of 80px so a resize lays the frames out again only now and then.
// The detail panel narrows the diagram, but opening it does not move the frames under the item just pressed
const useScreenWidth = () => {
  const of = () => Math.floor((window.innerWidth - 16) / 80) * 80;
  const [w, setW] = useState(of);
  useEffect(() => {
    const on = () => setW(of());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
};

// The layout a diagram draws: the whole, or the frames of the focused goals alone (ADR-0063, ADR-0065), in rows that fit the screen
// at the readable zoom, placed so the frames that links join sit near each other (ADR-0075). empty when none of them has a frame (nothing bundled into them yet)
export function useFocusedLayout(base: FlowLayout | undefined): { layout: FlowLayout | undefined; empty: boolean } {
  const { m, mapGoals } = useStore();
  const screen = useScreenWidth();
  // The links drawn between cards: of actions, and the order links of problems (similar structure has no line)
  const links = useMemo(() => [...m.d.actionLinks.map((l) => ({ from: l.from, to: l.to })), ...m.d.problemLinks.filter((l) => l.kind !== 'same').map((l) => ({ from: l.up, to: l.down }))], [m]);
  return useMemo(() => {
    if (!base || !mapGoals.length) return { layout: base, empty: false };
    const f = focusLayout(base, mapGoals, links, screen);
    return f ? { layout: f, empty: false } : { layout: undefined, empty: true };
  }, [base, mapGoals, links, screen]);
}

// What a diagram shows in place of the map when the focused goal has nothing in it
export function FocusEmpty() {
  const { mapGoals } = useStore();
  const name = mapGoals.map((g) => (g === NO_GOAL ? L.group.noGoal : g)).join(', ');
  return <div className="grid h-full place-items-center text-[14px] text-ink2">{L.focus.empty(name)}</div>;
}

// The frame of an area in a diagram, in the color of the area, with its name at the top
export function AreaFrame({ id, note, w, head }: { id: string; note?: string; w: number; head?: number }) {
  const { m } = useStore();
  const ci = m.d.areas.findIndex((a) => a.id === id);
  return (
    <div className="fl-area size-full rounded-2xl border" style={{ '--c': col(Math.max(0, ci)) } as CSSProperties}>
      <FrameTitle mark={<Dot ci={Math.max(0, ci)} className="size-4 rounded-[5px]" />} name={m.d.areas[ci]?.name ?? id} note={note} w={w} head={head} />
    </div>
  );
}

export interface ProblemGroup { key: string; label: string; head: ReactNode; note?: string; list: PRef[] }

// fold is the prefix of the fold keys of this view: `${fold.goal}<goal id>` (`${fold.goal}-` for no goal) or `${fold.area}<area id>`
// Focused on goals (ADR-0063, ADR-0065), only their groups in the order they were added, then the problems bound to one of them whose main goal is not focused,
// under their own heading (as in the goal panel)
export function useProblemGroups(fold: { goal: string; area: string }, keep: (r: PRef) => boolean = () => true): ProblemGroup[] {
  const { m, visible, groupBy, mapGoals } = useStore();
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
  if (mapGoals.length) {
    const all = [...byGoal, none];
    const shown = new Set(mapGoals);
    const also: ProblemGroup = {
      key: `${fold.goal}also:${mapGoals.join(',')}`, label: L.goal.alsoNote, head: <span className="text-ink2">{L.goal.alsoNote}</span>,
      list: rows.filter((r) => m.goalLinksOf(r.p.id).some((l) => shown.has(l.goal)) && !shown.has(mainGoal(m, r.p.id) ?? NO_GOAL)),
    };
    return [...mapGoals.map((g) => all.find((x) => x.key === `${fold.goal}${g}`)).filter((x): x is ProblemGroup => !!x), also].filter((x) => x.list.length);
  }
  return [...byGoal, none].filter((g) => g.list.length);
}
