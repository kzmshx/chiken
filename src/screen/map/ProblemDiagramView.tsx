// The problem map. Earlier problems to the left, later ones to the right, with lines for the links.
// Grouped, problems sit inside goal frames or area frames, following the grouping of the map scene (ADR-0051).
// A problem is in the frame of its main goal; problems bundled into no goal are in the last frame.
// "Ungrouped" removes the frames and lays problems in layers, with unlinked problems gathered below. Both use coordinates decided at build time (src/export/flow.ts).
// Both are drawn by FramedGraph. Problems filtered out are only dimmed, not moved.

import { useCallback, type CSSProperties } from 'react';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { type FlowFrame } from '../payload';
import { col } from '../data/color';
import { ProblemCard } from './ProblemCard';
import { cx, Dot } from '../parts/ui';
import { GoalFrame } from './groups';
import { FramedGraph, type GraphEdge } from '../diagram/FramedGraph';
import { GraphHelp, Line } from '../diagram/GraphHelp';

export function ProblemDiagramView() {
  const { m, sel, select, hover, visible, grouped, setGrouped, groupBy } = useStore();
  const byGoal = groupBy === 'goal' && !!m.d.flow?.problemsByGoal;
  const layout = grouped.problems ? (byGoal ? m.d.flow?.problemsByGoal : m.d.flow?.problemsGrouped) : m.d.flow?.problemsFlat;
  const clear = useCallback(() => select({ k: 'root' }), [select]);
  if (!layout) return null;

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
  const areaCi = new Map(m.d.areas.map((a, i) => [a.id, i]));

  const renderFrame = (f: FlowFrame) => {
    if (f.kind === 'note') return <div className="text-[12px] font-semibold tracking-wide text-ink2">{L.graph.loose}</div>;
    if (f.kind === 'goal') return <GoalFrame id={f.id} />;
    const a = m.d.areas.find((x) => x.id === f.id);
    return (
      <div className="fl-area size-full rounded-2xl border" style={{ '--c': col(areaCi.get(f.id) ?? 0) } as CSSProperties}>
        <div className="flex h-[44px] items-center gap-2 px-4 text-[14px] font-bold"><Dot ci={areaCi.get(f.id) ?? 0} className="size-3 rounded-[4px]" />{a?.name}</div>
      </div>
    );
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
      group={{ on: grouped.problems, toggle: () => setGrouped('problems', !grouped.problems), label: byGoal ? L.graph.groupGoal : undefined }}
      over={grouped.problems}
      renderFrame={renderFrame}
      renderCard={renderCard}
      help={(
        <GraphHelp
          lines={<Legend />}
          text={grouped.problems ? (byGoal ? L.graph.problemsByGoal : L.graph.problemsGrouped) : L.graph.problemsFlat}
          focus={L.graph.problemsFocus}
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
