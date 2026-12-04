// The problem map. Earlier problems to the left, later ones to the right, with lines for the links.
// Grouped, problems sit inside goal frames or area frames, following the grouping of the map scene (ADR-0051).
// A problem is in the frame of its main goal; problems bundled into no goal are in the last frame.
// "Ungrouped" removes the frames and lays problems in layers, with unlinked problems gathered below. Both use coordinates decided at build time (src/export/flow.ts).
// Both are drawn by FramedGraph. With a milestone filter they draw the layout of that milestone, with the problems it keeps alone (ADR-0068); other filters only dim.

import { useCallback, type CSSProperties } from 'react';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { type FlowFrame } from '../payload';
import { ProblemCard } from './ProblemCard';
import { cx } from '../parts/ui';
import { AreaFrame, FocusEmpty, GoalFrame, MilestoneEmpty, cardsIn, frameGoalOf, frameName, useFlowSet, useFocusedLayout } from './groups';
import { FramedGraph, type GraphEdge, type OutsideLink } from '../diagram/FramedGraph';
import { GraphHelp, Line } from '../diagram/GraphHelp';

export function ProblemDiagramView() {
  const { m, sel, select, hover, visible, grouped, setGrouped, groupBy, lines, setLines, mapGoals, addMapGoal } = useStore();
  const focused = mapGoals.length > 0;
  const { flow, milestone } = useFlowSet();
  const byGoal = groupBy === 'goal' && !!flow?.problemsByGoal;
  // Focused on goals, the frames of those goals alone (ADR-0063, ADR-0065), always grouped
  const framed = grouped.problems || focused;
  const { layout, empty } = useFocusedLayout(framed ? (byGoal ? flow?.problemsByGoal : flow?.problemsGrouped) : flow?.problemsFlat);
  const clear = useCallback(() => select({ k: 'root' }), [select]);
  if (empty) return <FocusEmpty />;
  if (!layout) return null;
  if (milestone && !Object.keys(layout.cards).length) return <MilestoneEmpty milestone={milestone} />;

  const focus = sel.k === 'problem' ? sel.id : sel.k === 'cell' ? sel.p : hover && m.problems.has(hover) ? hover : null;
  // Follow what comes before and after the selected problem, including indirect ones. Highlighting only direct links would look broken mid-path
  const chain = new Set<string>();
  if (focus) {
    chain.add(focus);
    for (const id of m.above(focus)) chain.add(id);
    for (const id of m.below(focus)) chain.add(id);
    for (const e of m.d.problemLinks) if (e.kind === 'same' && (e.up === focus || e.down === focus)) { chain.add(e.up); chain.add(e.down); }
  }
  const edges: GraphEdge[] = m.d.problemLinks
    .filter((e) => visible(e.up) && visible(e.down))
    .map((e) => ({ from: e.up, to: e.down, kind: e.kind, title: L.graph.edge(e.up, e.down, L.linkKind[e.kind], e.reason) }));

  // Focused on goals (ADR-0063), links whose other problem is in a goal not shown end at the side of the frame, with the ID of that problem.
  // Links between the goals shown are drawn as lines between their frames (ADR-0065)
  const outside: OutsideLink[] = [];
  if (focused) for (const e of edges) {
    const [a, b] = [!!layout.cards[e.from], !!layout.cards[e.to]];
    if (a !== b) outside.push({ inside: `card:${a ? e.from : e.to}`, other: a ? e.to : e.from, dir: a ? 'out' : 'in', kind: e.kind, title: e.title, dim: !!focus && !(chain.has(e.from) && chain.has(e.to)) });
  }

  const renderFrame = (f: FlowFrame) => {
    if (f.kind === 'note') return <div className="text-[12px] font-semibold tracking-wide text-ink2">{L.graph.loose}</div>;
    // The counts in the frame (story S13): problems, and by area also the insights that support them, each counted once
    const ids = cardsIn(layout, f);
    if (f.kind === 'goal') return <GoalFrame id={f.id} w={f.w} note={L.graph.frameCounts(ids.length)} />;
    return <AreaFrame id={f.id} w={f.w} note={L.graph.frameCounts(ids.length, new Set(ids.flatMap((id) => m.insightsOf(id).map((i) => i.id))).size)} />;
  };
  const renderCard = (id: string, style: CSSProperties) => (
    <div className={cx('rounded-xl bg-page', !visible(id) && 'opacity-15')} style={style}>
      <ProblemCard r={m.problems.get(id)!} compact dim={!!focus && !chain.has(id)} ring={!!focus && chain.has(id) && id !== focus} />
    </div>
  );

  return (
    <FramedGraph
      layout={layout}
      edges={edges}
      focus={focus}
      chain={chain}
      reveal={sel.k === 'problem' || sel.k === 'cell' ? focus : null}
      onClear={clear}
      group={focused ? undefined : { on: grouped.problems, toggle: () => setGrouped('problems', !grouped.problems), label: byGoal ? L.graph.groupGoal : undefined }}
      over={framed}
      outside={focused ? { links: outside, pick: (id) => { const g = frameGoalOf(m, id); if (g) addMapGoal(g); select({ k: 'problem', id }); }, tip: L.focus.pick } : undefined}
      bundle={focused ? undefined : { on: lines === 'frames', toggle: () => setLines(lines === 'frames' ? 'each' : 'frames'), nameOf: (f) => frameName(m, f) }}
      renderFrame={renderFrame}
      renderCard={renderCard}
      help={(
        <GraphHelp
          lines={<Legend />}
          text={framed ? (byGoal ? L.graph.problemsByGoal : L.graph.problemsGrouped) : L.graph.problemsFlat}
          focus={L.graph.problemsFocus}
          note={[lines === 'frames' && !focused ? (grouped.problems ? L.graph.bundled : L.graph.bundledFlat) : '', milestone ? L.graph.milestoneLaidOut : ''].filter(Boolean).join(' ') || undefined}
        />
      )}
    />
  );
}

function Legend() {
  return (
    <>
      <Line label={L.linkKind.pre} />
      <Line label={L.linkKind.ease} dash="6 4" />
      <Line label={L.linkKind.same} dash="1 5" arrow={false} />
      <span>{L.graph.problemFrames}</span>
    </>
  );
}
