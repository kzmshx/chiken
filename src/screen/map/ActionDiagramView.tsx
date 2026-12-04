// The action map, a nested map (ADR-0062): goal or area frames hold problem frames, which hold approach frames with their actions and then the actions directly under the problem.
// It follows the grouping of the map scene (by goal or by area, ADR-0051). The frames are how it is read, so it has no ungrouped layout.
// Coordinates are decided at build time (map.flow). Actions filtered out are only dimmed, not moved.
// Pressing or hovering an action highlights what it needs first and what follows it, including indirect ones.

import { useCallback, type CSSProperties } from 'react';
import { FileText } from 'lucide-react';
import { useStore } from '../state/state';
import { col } from '../data/color';
import { FLOW, type FlowFrame } from '../payload';
import { AiMark, Badge, CodePill, cx, IdPill } from '../parts/ui';
import { notChosen } from '../blocks/QuestionBlocks';
import { FramedGraph, type GraphEdge } from '../diagram/FramedGraph';
import { GraphHelp, Line } from '../diagram/GraphHelp';
import type { Action } from '../../domain/types';
import { L } from '../data/i18n';
import { AreaFrame, GoalFrame, frameName } from './groups';
import { SpSum } from './ActionsView';
import { Tip } from '../controls/controls';

export function ActionDiagramView() {
  const { m, sel, select, hover, setHover, keepAction, visible, groupBy, lines, setLines } = useStore();
  const byGoal = groupBy === 'goal' && !!m.d.flow?.actionsByGoal;
  const layout = byGoal ? m.d.flow?.actionsByGoal : m.d.flow?.actionsGrouped;
  const clear = useCallback(() => select({ k: 'root' }), [select]);
  if (!layout) return null;
  const keep = (a?: Action) => !!a && keepAction(a);
  const focus = sel.k === 'action' ? sel.id : hover && m.actionById.has(hover) ? hover : null;
  const chain = new Set<string>();
  if (focus) {
    chain.add(focus);
    for (const id of m.actionAbove(focus)) chain.add(id);
    for (const id of m.actionBelow(focus)) chain.add(id);
  }
  const edges: GraphEdge[] = m.d.actionLinks
    .filter((l) => keep(m.actionById.get(l.from)) && keep(m.actionById.get(l.to)))
    .map((l) => {
      const cross = m.problemOf(m.actionById.get(l.from)!) !== m.problemOf(m.actionById.get(l.to)!);
      return { from: l.from, to: l.to, kind: l.kind, title: L.graph.actionEdge(l.from, l.to, L.actionLinkKind[l.kind], cross, l.reason) };
    });

  const renderFrame = (f: FlowFrame) => {
    if (f.kind === 'goal') return <GoalFrame id={f.id} w={f.w} />;
    if (f.kind === 'area') return <AreaFrame id={f.id} w={f.w} />;
    if (f.kind === 'approach') return <ApproachFrame id={f.id} keep={keep} />;
    const r = m.problems.get(f.id);
    if (!r) return null;
    return (
      <div className={cx('fl-prob size-full rounded-xl border', r.p.origin === 'ai' && 'border-dashed', !visible(f.id) && 'opacity-40')} style={{ '--c': col(r.ci) } as CSSProperties}>
        <Tip text={`${r.p.id} ${r.p.name}`}><button type="button" onClick={() => select({ k: 'problem', id: f.id })} className="flex h-[40px] w-full min-w-0 items-center gap-2 px-3 text-left text-[12px] font-semibold text-ink2 hover:text-ink">
          <CodePill code={r.p.id} ci={r.ci} /><span className="truncate">{r.p.name}</span>
        </button></Tip>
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
      <button
        key={id}
        type="button"
        onClick={() => select({ k: 'action', id })}
        onMouseEnter={() => setHover(id)}
        onMouseLeave={() => setHover(null)}
        aria-pressed={active}
        tabIndex={shown ? 0 : -1}
        style={style}
        className={cx(
          'grid grid-rows-[auto_1fr] content-start gap-1.5 rounded-xl border bg-surface px-3 py-2.5 text-left transition-[opacity,border-color,box-shadow]',
          a.origin === 'ai' ? 'border-dashed' : 'border-solid',
          active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : focus && chain.has(id) ? 'border-ink' : a.origin === 'ai' ? 'border-ai hover:border-ink' : 'border-axis/70 hover:border-ink',
          dim && !active && (shown ? 'opacity-35' : 'opacity-15'),
          !dim && !active && notChosen(m, id) && 'opacity-60',
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
          <Badge strong={a.kind === 'change'}>{L.actionKind[a.kind]}</Badge>
          {a.origin === 'ai' && <AiMark />}
          {a.doc && <Tip text={L.doc.yes}><span aria-label={L.doc.yes} className="text-ink2"><FileText size={14} strokeWidth={2} /></span></Tip>}
        </span>
        <Tip text={a.name} full><span className="line-clamp-3 text-[14px] leading-[1.5] [word-break:auto-phrase]">{a.name}</span></Tip>
      </button>
    );
  };

  return (
    <FramedGraph
      layout={layout}
      edges={edges}
      focus={focus}
      chain={chain}
      reveal={sel.k === 'action' ? sel.id : null}
      onClear={clear}
      renderCard={renderCard}
      renderFrame={renderFrame}
      bundle={{ on: lines === 'frames', toggle: () => setLines(lines === 'frames' ? 'each' : 'frames'), nameOf: (f) => frameName(m, f) }}
      help={(
        <GraphHelp
          lines={<><Line label={L.graph.actionNeeds} /><Line label={L.graph.actionCross} thick /></>}
          text={byGoal ? L.graph.actionsByGoal : L.graph.actionsGrouped}
          focus={L.graph.actionsFocus}
          note={lines === 'frames' ? L.graph.bundled : undefined}
        />
      )}
    />
  );
}

// The frame of an approach inside a problem frame: its ID and name (opens the approach) and the sum of SP of the actions in it, as the heading of the action list
function ApproachFrame({ id, keep }: { id: string; keep: (a?: Action) => boolean }) {
  const { m, select } = useStore();
  const x = m.approachById.get(id);
  if (!x) return null;
  const list = m.d.actions.filter((a) => a.approach === id);
  return (
    <div className={cx('size-full rounded-lg border bg-surface/60', x.origin === 'ai' ? 'border-dashed border-ai' : 'border-axis/60', !list.some((a) => keep(a)) && 'opacity-40')}>
      <Tip text={`${x.id} ${x.name}`}><button type="button" onClick={() => select({ k: 'approach', id })} className="flex w-full min-w-0 items-center gap-2 px-2.5 text-left text-[12px] font-semibold text-ink2 hover:text-ink" style={{ height: FLOW.approach.padTop }}>
        <IdPill code={x.id} /><span className="min-w-0 truncate">{x.name}</span><span className="ml-auto flex"><SpSum list={list} /></span>
      </button></Tip>
    </div>
  );
}
