// The action map (ADR-0062): goal or area frames hold problem frames, which hold approach frames with their actions and then the actions directly under the problem.
// It follows the grouping of the map scene (by goal or by area, ADR-0051). Grouped by goal, it opens at the list of goals and draws the goals chosen (ADR-0072). The frames are how it is read, so it has no ungrouped layout.
// Coordinates are decided at build time (map.flow). With a milestone filter it draws the layout of that milestone, with what the filter keeps alone (ADR-0068); other filters only dim.
// Pressing or hovering an action highlights what it needs first and what follows it, including indirect ones.
// Pressing or hovering an action, an approach or a problem draws its lines of "also": to the problems an action or approach also moves, and to the other goals of a problem.

import { useCallback, type CSSProperties } from 'react';
import { FileText } from 'lucide-react';
import { useStore } from '../state/state';
import { col } from '../data/color';
import { actionLinesOf, FLOW, frameHead, type FlowFrame } from '../payload';
import { Badge, CodePill, cx, IdPill, keepNumbers, StatusBadge } from '../parts/ui';
import { notChosen } from '../blocks/QuestionBlocks';
import { FramedGraph, type AlsoLine, type GraphEdge, type OutsideLink } from '../diagram/FramedGraph';
import { GraphHelp, Line } from '../diagram/GraphHelp';
import type { Action } from '../../domain/types';
import { L } from '../data/i18n';
import { AreaFrame, FocusEmpty, GoalFrame, MilestoneEmpty, frameGoalOf, frameName, mainGoal, useFlowSet, useFocusedLayout } from './groups';
import { chainLayout, NO_GOAL } from '../state/focus';
import { SpSum } from './ActionsView';
import { Tip } from '../controls/controls';
import { GoalIndex } from './GoalIndex';
import { AddActionButton, CardHandle, DiagramEdit } from '../edit/DiagramEdit';
import { dropProps } from '../edit/GoalEdit';

// The entry to add an action shows on the heading of the frame pointed at, and stays while it has the focus
const ADD = 'flex opacity-0 transition-opacity focus-within:opacity-100 group-hover/frame:opacity-100';

export function ActionDiagramView() {
  const { m, sel, select, hover, setHover, keepAction, visible, groupBy, lines, setLines, mapGoals, addMapGoal, crossOnly, setCrossOnly } = useStore();
  const focused = mapGoals.length > 0;
  const { flow, milestone } = useFlowSet();
  const byGoal = groupBy === 'goal' && !!flow?.actionsByGoal;
  // Focused on goals, the frames of those goals alone (ADR-0063, ADR-0065)
  const { layout: focusedLayout, empty } = useFocusedLayout(byGoal ? flow?.actionsByGoal : flow?.actionsGrouped);
  // Focused on two goals or more, the links across them can be drawn alone (ADR-0082)
  const crossLayout = focused && mapGoals.length > 1 && focusedLayout ? chainLayout(focusedLayout, m.d.actionLinks, (id, w) => frameHead(m.goalById.get(id)?.name ?? '', w, false)) : null;
  const cross = crossOnly && !!crossLayout;
  const layout = cross ? crossLayout : focusedLayout;
  const clear = useCallback(() => select({ k: 'root' }), [select]);
  // Grouped by goal with no goal chosen, the map opens at the list of goals, not at every frame fitted to the screen (ADR-0072)
  if (byGoal && !focused) return <GoalIndex />;
  if (empty) return <FocusEmpty />;
  if (!layout) return null;
  if (milestone && !Object.keys(layout.cards).length) return <MilestoneEmpty milestone={milestone} />;
  const keep = (a?: Action) => !!a && keepAction(a);
  const focus = sel.k === 'action' ? sel.id : hover && m.actionById.has(hover) ? hover : null;
  const chain = new Set<string>();
  if (focus) {
    chain.add(focus);
    for (const id of m.actionAbove(focus)) chain.add(id);
    for (const id of m.actionBelow(focus)) chain.add(id);
  }
  // Lines of "also", for what is pressed and what is pointed at. Goals of a problem have frames only when grouped by goal
  const also: AlsoLine[] = [...new Set([sel.k === 'action' || sel.k === 'approach' || sel.k === 'problem' ? sel.id : null, hover].filter((x): x is string => !!x))].flatMap((id) => {
    const a = m.actionById.get(id);
    if (a) return (a.also ?? []).map((p) => ({ from: `card:${id}`, to: `problem:${p}`, title: L.graph.alsoMoves(id, p) }));
    const x = m.approachById.get(id);
    if (x) return (x.also ?? []).map((p) => ({ from: `approach:${id}`, to: `problem:${p}`, title: L.graph.alsoMoves(id, p) }));
    if (byGoal && m.problems.has(id)) return m.goalLinksOf(id).filter((l) => !l.main).map((l) => ({ from: `problem:${id}`, to: `goal:${l.goal}`, title: L.graph.alsoGoal(id, l.goal) }));
    return [];
  });
  const point = (id: string) => ({ onMouseEnter: () => setHover(id), onMouseLeave: () => setHover(null) });
  const edges: GraphEdge[] = m.d.actionLinks
    .filter((l) => keep(m.actionById.get(l.from)) && keep(m.actionById.get(l.to)))
    .map((l) => {
      const cross = m.problemOf(m.actionById.get(l.from)!) !== m.problemOf(m.actionById.get(l.to)!);
      return { from: l.from, to: l.to, kind: l.kind, title: L.graph.actionEdge(l.from, l.to, L.actionLinkKind[l.kind], cross, l.reason) };
    });

  // Focused on goals (ADR-0063), links whose other end is in a goal not shown end at the side of the frame, with the ID of the other item.
  // Links between the goals shown are drawn as lines between their frames (ADR-0065)
  const outside: OutsideLink[] = [];
  if (focused && !cross) {
    const inFrame = (kind: string, id: string) => layout.frames.some((f) => f.kind === kind && f.id === id);
    for (const e of edges) {
      const [a, b] = [!!layout.cards[e.from], !!layout.cards[e.to]];
      if (a !== b) outside.push({ inside: `card:${a ? e.from : e.to}`, other: a ? e.to : e.from, dir: a ? 'out' : 'in', kind: e.kind, title: e.title, dim: !!focus && !(chain.has(e.from) && chain.has(e.to)) });
    }
    for (const l of also) {
      const [kind, id] = [l.to.slice(0, l.to.indexOf(':')), l.to.slice(l.to.indexOf(':') + 1)];
      // A problem of this goal without actions has no frame; it is not outside
      if (!inFrame(kind, id) && !(kind === 'problem' && mapGoals.includes(mainGoal(m, id) ?? NO_GOAL))) outside.push({ inside: l.from, other: id, dir: 'out', kind: 'also', title: l.title });
    }
  }
  // Pressing a mark adds the goal of the other item to the right and selects the item (ADR-0065)
  const pick = (id: string) => {
    const g = frameGoalOf(m, id);
    if (g) addMapGoal(g);
    select(m.actionById.has(id) ? { k: 'action', id } : m.problems.has(id) ? { k: 'problem', id } : m.goalById.has(id) ? { k: 'goal', id } : { k: 'root' });
  };

  const renderFrame = (f: FlowFrame) => {
    if (f.kind === 'goal') return <GoalFrame id={f.id} w={f.w} head={f.head} />;
    if (f.kind === 'area') return <AreaFrame id={f.id} w={f.w} head={f.head} />;
    if (f.kind === 'approach') return <ApproachFrame id={f.id} keep={keep} point={point} />;
    const r = m.problems.get(f.id);
    if (!r) return null;
    const active = sel.k === 'problem' && sel.id === f.id;
    return (
      <div className={cx('fl-prob group/frame size-full rounded-xl border', r.p.origin === 'ai' && 'border-dashed', !visible(f.id) && 'opacity-40', active && 'shadow-[0_0_0_3px_var(--ink)]')} style={{ '--c': col(r.ci) } as CSSProperties}>
        <div className="flex h-[40px] min-w-0 items-center gap-2 pr-2">
          <Tip text={`${r.p.id} ${r.p.name}`}><button type="button" onClick={() => select({ k: 'problem', id: f.id })} {...point(f.id)} className="flex h-full min-w-0 flex-1 items-center gap-2 pl-3 text-left text-[12px] font-semibold text-ink2 hover:text-ink">
            <CodePill code={r.p.id} ci={r.ci} /><span className="truncate">{r.p.name}</span>
          </button></Tip>
          <span className={ADD}><AddActionButton parent={f.id} /></span>
        </div>
      </div>
    );
  };

  const renderCard = (id: string, style: CSSProperties) => {
    const a = m.actionById.get(id);
    if (!a) return null;
    const shown = keep(a);
    const active = sel.k === 'action' && sel.id === id;
    const dim = !shown || (!!focus && !chain.has(id));
    return (
      <div key={id} className="group relative" style={style}>
      <button
        type="button"
        onClick={() => select({ k: 'action', id })}
        {...point(id)}
        {...dropProps(id, 'needs')}
        aria-pressed={active}
        tabIndex={shown ? 0 : -1}
        className={cx(
          'grid size-full grid-rows-[auto_1fr] content-start gap-1.5 rounded-xl border bg-surface px-3 py-2.5 text-left transition-[opacity,border-color,box-shadow]',
          a.origin === 'ai' ? 'border-dashed' : 'border-solid',
          active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : focus && chain.has(id) ? 'border-ink' : a.origin === 'ai' ? 'border-ai hover:border-ink' : 'border-axis/70 hover:border-ink',
          dim && !active && (shown ? 'opacity-35' : 'opacity-15'),
          !dim && !active && notChosen(m, id) && 'opacity-60',
        )}
      >
        {/* The head row (ADR-0078): ID, kind, status when started (the icon), details, and at the right what a plan reads off a card when set (milestone, SP. ADR-0077).
            An action by AI is told by the dashed border alone */}
        <span className="flex h-[22px] min-w-0 items-center gap-1.5 whitespace-nowrap text-[12px] tabular-nums">
          <span className="shrink-0 font-semibold text-ink2">{a.id}</span>
          <Badge strong={a.kind === 'change'}>{L.actionKind[a.kind]}</Badge>
          {a.status !== 'idea' && <Tip text={L.actionStatus[a.status]}><span className="shrink-0"><StatusBadge status={a.status} compact /></span></Tip>}
          {a.doc && <Tip text={L.doc.yes}><span aria-label={L.doc.yes} className="shrink-0 text-ink2"><FileText size={14} strokeWidth={2} /></span></Tip>}
          <span className="ml-auto flex min-w-0 items-center gap-2">
            {a.milestone && <span className="min-w-0 truncate text-ink2">{a.milestone}</span>}
            {a.sp !== undefined && <span className="shrink-0 font-semibold text-ink">{L.plan.sp(a.sp)}</span>}
          </span>
        </span>
        <Tip text={a.name} full><span className="self-start overflow-hidden text-[14px] leading-[1.5] [display:-webkit-box] [-webkit-box-orient:vertical] [word-break:auto-phrase]" style={{ WebkitLineClamp: actionLinesOf(layout?.cards[id]?.h ?? FLOW.action.h) }}>{keepNumbers(a.name)}</span></Tip>
      </button>
      {shown && <CardHandle id={id} />}
      </div>
    );
  };

  return (
    <DiagramEdit>
    <FramedGraph
      layout={layout}
      edges={edges}
      focus={focus}
      chain={chain}
      reveal={sel.k === 'action' ? sel.id : null}
      onClear={clear}
      renderCard={renderCard}
      renderFrame={renderFrame}
      also={also}
      outside={focused ? { links: outside, pick, tip: L.focus.pick } : undefined}
      cross={crossLayout ? { on: cross, toggle: () => setCrossOnly(!cross), label: cross ? L.graph.crossAll : L.graph.crossOnly } : undefined}
      view={`${cross ? 'cross' : ''}|${milestone ?? ''}`}
      bundle={focused ? undefined : { on: lines === 'frames', toggle: () => setLines(lines === 'frames' ? 'each' : 'frames'), nameOf: (f) => frameName(m, f) }}
      help={(
        <GraphHelp
          lines={<><Line label={L.graph.actionNeeds} /><Line label={L.graph.actionCross} thick /><Line label={L.graph.also} dash="8 4" /></>}
          text={byGoal ? L.graph.actionsByGoal : L.graph.actionsGrouped}
          focus={`${L.graph.actionsFocus} ${L.graph.alsoFocus}`}
          note={[cross ? L.graph.crossNote : '', L.graph.aiCards, lines === 'frames' && !focused ? L.graph.bundled : '', milestone ? L.graph.milestoneLaidOut : ''].filter(Boolean).join(' ')}
        />
      )}
    />
    </DiagramEdit>
  );
}

// The frame of an approach inside a problem frame: its ID and name (opens the approach) and the sum of SP of the actions in it the filters keep (the milestone picked, say), as the heading of the action list
function ApproachFrame({ id, keep, point }: { id: string; keep: (a?: Action) => boolean; point: (id: string) => { onMouseEnter: () => void; onMouseLeave: () => void } }) {
  const { m, select } = useStore();
  const x = m.approachById.get(id);
  if (!x) return null;
  const list = m.d.actions.filter((a) => a.approach === id);
  return (
    <div className={cx('group/frame size-full rounded-lg border bg-surface/60', x.origin === 'ai' ? 'border-dashed border-ai' : 'border-axis/60', !list.some((a) => keep(a)) && 'opacity-40')}>
      <div className="flex min-w-0 items-center gap-2 pr-1.5" style={{ height: FLOW.approach.padTop }}>
        <Tip text={`${x.id} ${x.name}`}><button type="button" onClick={() => select({ k: 'approach', id })} {...point(id)} className="flex h-full min-w-0 flex-1 items-center gap-2 pl-2.5 text-left text-[12px] font-semibold text-ink2 hover:text-ink">
          <IdPill code={x.id} /><span className="min-w-0 truncate">{x.name}</span><span className="ml-auto flex"><SpSum list={list.filter((a) => keep(a))} /></span>
        </button></Tip>
        <span className={ADD}><AddActionButton parent={id} /></span>
      </div>
    </div>
  );
}
