// The action map, a nested map (ADR-0062): goal or area frames hold problem frames, which hold approach frames with their actions and then the actions directly under the problem.
// It follows the grouping of the map scene (by goal or by area, ADR-0051). The frames are how it is read, so it has no ungrouped layout.
// What shows changes with zoom: far, problem titles, actions as blocks of their status and the order between problems; middle, approach titles, actions as one line,
// the order between problems and the path of a pressed action; near, action cards and the order between actions. Labels keep a readable size (--zk).
// Coordinates are decided at build time (map.flow). Actions filtered out are only dimmed, not moved.
// Pressing or hovering an action highlights what it needs first and what follows it, including indirect ones.
// Pressing or hovering an action, an approach or a problem draws its lines of "also": to the problems an action or approach also moves, and to the other goals of a problem.

import { useCallback, type CSSProperties } from 'react';
import { FileText } from 'lucide-react';
import { useStore } from '../state/state';
import { col } from '../data/color';
import { FLOW, type FlowFrame } from '../payload';
import { AiMark, Badge, CodePill, cx, IdPill } from '../parts/ui';
import { notChosen } from '../blocks/QuestionBlocks';
import { FramedGraph, type AlsoLine, type GraphEdge, type OutsideLink } from '../diagram/FramedGraph';
import { GraphHelp, Line } from '../diagram/GraphHelp';
import type { Action } from '../../domain/types';
import { L } from '../data/i18n';
import { AreaFrame, FocusEmpty, GoalFrame, frameName, useFocusedLayout } from './groups';
import { SpSum } from './ActionsView';
import { Tip } from '../controls/controls';

export function ActionDiagramView() {
  const { m, sel, select, hover, setHover, keepAction, visible, groupBy, lines, setLines, mapGoal } = useStore();
  const byGoal = groupBy === 'goal' && !!m.d.flow?.actionsByGoal;
  // Focused on a goal, the frame of that goal alone (ADR-0063)
  const { layout, empty } = useFocusedLayout(byGoal ? m.d.flow?.actionsByGoal : m.d.flow?.actionsGrouped);
  const clear = useCallback(() => select({ k: 'root' }), [select]);
  if (empty) return <FocusEmpty />;
  if (!layout) return null;
  const keep = (a?: Action) => !!a && keepAction(a);
  const focus = sel.k === 'action' ? sel.id : hover && m.actionById.has(hover) ? hover : null;
  const chain = new Set<string>();
  if (focus) {
    chain.add(focus);
    for (const id of m.actionAbove(focus)) chain.add(id);
    for (const id of m.actionBelow(focus)) chain.add(id);
  }
  // The order between problems, drawn between problem frames when zoomed out. A pressed problem lights its path
  const pfocus = sel.k === 'problem' ? sel.id : null;
  const pchain = new Set<string>(pfocus ? [pfocus, ...m.above(pfocus), ...m.below(pfocus)] : []);
  const frameEdges: GraphEdge[] = m.d.problemLinks
    .filter((e) => e.kind !== 'same' && visible(e.up) && visible(e.down))
    .map((e) => ({ from: e.up, to: e.down, kind: e.kind, title: L.graph.edge(e.up, e.down, L.linkKind[e.kind], e.reason) }));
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

  // Focused on a goal (ADR-0063), links whose other end is in another goal end at the side of the frame, with the ID of the other item.
  // The order between problems shows from far, the order between actions from middle, like the links they stand for
  const outside: OutsideLink[] = [];
  if (mapGoal) {
    const inFrame = (kind: string, id: string) => layout.frames.some((f) => f.kind === kind && f.id === id);
    for (const e of frameEdges) {
      const [a, b] = [inFrame('problem', e.from), inFrame('problem', e.to)];
      if (a !== b) outside.push({ inside: `problem:${a ? e.from : e.to}`, other: a ? e.to : e.from, dir: a ? 'out' : 'in', kind: e.kind, title: e.title, show: 'far mid', dim: !!pfocus && !(pchain.has(e.from) && pchain.has(e.to)) });
    }
    for (const e of edges) {
      const [a, b] = [!!layout.cards[e.from], !!layout.cards[e.to]];
      if (a !== b) outside.push({ inside: `card:${a ? e.from : e.to}`, other: a ? e.to : e.from, dir: a ? 'out' : 'in', kind: e.kind, title: e.title, show: 'mid near', dim: !!focus && !(chain.has(e.from) && chain.has(e.to)) });
    }
    for (const l of also) {
      const [kind, id] = [l.to.slice(0, l.to.indexOf(':')), l.to.slice(l.to.indexOf(':') + 1)];
      if (!inFrame(kind, id)) outside.push({ inside: l.from, other: id, dir: 'out', kind: 'also', title: l.title });
    }
  }
  const pick = (id: string) => select(m.actionById.has(id) ? { k: 'action', id } : m.problems.has(id) ? { k: 'problem', id } : m.goalById.has(id) ? { k: 'goal', id } : { k: 'root' });

  const renderFrame = (f: FlowFrame) => {
    if (f.kind === 'goal') return <GoalFrame id={f.id} w={f.w} />;
    if (f.kind === 'area') return <AreaFrame id={f.id} w={f.w} />;
    if (f.kind === 'approach') return <ApproachFrame id={f.id} keep={keep} point={point} />;
    const r = m.problems.get(f.id);
    if (!r) return null;
    // Dimming goes on the parts, not on the frame: opacity on the frame would keep the far label under the cards
    const dim = !visible(f.id) || (!!pfocus && !pchain.has(f.id));
    return (
      <div className="relative size-full" style={{ '--c': col(r.ci) } as CSSProperties}>
        <div className={cx('fl-prob absolute inset-0 rounded-xl border', r.p.origin === 'ai' && 'border-dashed', dim && 'opacity-40', pfocus === f.id && 'shadow-[0_0_0_3px_var(--ink)]')} />
        <Tip text={`${r.p.id} ${r.p.name}`}><button data-show="mid near" type="button" onClick={() => select({ k: 'problem', id: f.id })} {...point(f.id)} className={cx('relative flex h-[40px] w-full min-w-0 items-center gap-2 px-3 text-left font-semibold text-ink2 hover:text-ink', dim && 'opacity-40')} style={{ fontSize: 'calc(12px * clamp(1, var(--zk, 1), 2.6))' }}>
          <CodePill code={r.p.id} ci={r.ci} /><span className="truncate">{r.p.name}</span>
        </button></Tip>
        {/* Seen from far, the name of the problem goes over its actions, at a size that reads at that zoom */}
        <button data-show="far" type="button" onClick={() => select({ k: 'problem', id: f.id })} {...point(f.id)} className={cx('absolute inset-0 z-[4] grid place-items-center p-[4%]', dim && 'opacity-50')}>
          <span className="line-clamp-3 rounded-lg bg-surface/90 px-[0.4em] py-[0.15em] text-center font-bold leading-tight text-ink shadow-sm" style={{ fontSize: `min(calc(13px * var(--zk, 1)), ${Math.round(Math.min(f.h / 3.8, f.w / 7))}px)` }}>{r.p.id} {r.p.name}</span>
        </button>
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
        {...point(id)}
        aria-pressed={active}
        tabIndex={shown ? 0 : -1}
        style={style}
        className={cx(
          'relative grid grid-rows-[auto_1fr] content-start gap-1.5 rounded-xl border bg-surface px-3 py-2.5 text-left transition-[opacity,border-color,box-shadow]',
          a.origin === 'ai' ? 'border-dashed' : 'border-solid',
          active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : focus && chain.has(id) ? 'border-ink' : a.origin === 'ai' ? 'border-ai hover:border-ink' : 'border-axis/70 hover:border-ink',
          dim && !active && (shown ? 'opacity-35' : 'opacity-15'),
          !dim && !active && notChosen(m, id) && 'opacity-60',
        )}
      >
        {/* Far: a block in the tone of its status. Middle: the same mark, the ID and SP on one line, at a size that reads at that zoom */}
        <span data-show="far" className={cx('st-block absolute inset-0', `st-${a.status}`)} />
        <span data-show="mid" className="absolute inset-0 flex min-w-0 items-center gap-[0.4em] overflow-hidden whitespace-nowrap rounded-xl bg-surface px-[0.6em] font-semibold" style={{ fontSize: 'calc(14px * min(var(--zk, 1), 2.6))' }}>
          <Tip text={L.actionStatus[a.status]}><span aria-label={L.actionStatus[a.status]} className={cx('st-block size-[0.8em] shrink-0 rounded-[0.2em]', `st-${a.status}`)} /></Tip>
          <span className="tabular-nums">{a.id}</span>
          {a.sp !== undefined && <span className="font-normal tabular-nums text-ink2">{L.plan.sp(a.sp)}</span>}
        </span>
        <span data-show="near" className="flex min-w-0 items-center gap-1.5">
          <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
          <Badge strong={a.kind === 'change'}>{L.actionKind[a.kind]}</Badge>
          {a.origin === 'ai' && <AiMark />}
          {a.doc && <Tip text={L.doc.yes}><span aria-label={L.doc.yes} className="text-ink2"><FileText size={14} strokeWidth={2} /></span></Tip>}
        </span>
        <Tip text={a.name} full><span data-show="near" className="line-clamp-3 text-[14px] leading-[1.5] [word-break:auto-phrase]">{a.name}</span></Tip>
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
      levels={{ frameEdges, focus: pfocus, chain: pchain, also }}
      outside={mapGoal ? { links: outside, pick } : undefined}
      bundle={mapGoal ? undefined : { on: lines === 'frames', toggle: () => setLines(lines === 'frames' ? 'each' : 'frames'), nameOf: (f) => frameName(m, f) }}
      help={(
        <GraphHelp
          lines={<><Line label={L.graph.actionNeeds} /><Line label={L.graph.actionCross} thick /><Line label={L.graph.problemOrder} thick /><Line label={L.graph.also} dash="8 4" /></>}
          text={`${byGoal ? L.graph.actionsByGoal : L.graph.actionsGrouped} ${L.graph.zoomLevels}`}
          focus={`${L.graph.actionsFocus} ${L.graph.alsoFocus}`}
          note={lines === 'frames' && !mapGoal ? L.graph.bundled : undefined}
        />
      )}
    />
  );
}

// The frame of an approach inside a problem frame: its ID and name (opens the approach) and the sum of SP of the actions in it, as the heading of the action list
function ApproachFrame({ id, keep, point }: { id: string; keep: (a?: Action) => boolean; point: (id: string) => { onMouseEnter: () => void; onMouseLeave: () => void } }) {
  const { m, select } = useStore();
  const x = m.approachById.get(id);
  if (!x) return null;
  const list = m.d.actions.filter((a) => a.approach === id);
  return (
    <div className={cx('size-full rounded-lg border bg-surface/60', x.origin === 'ai' ? 'border-dashed border-ai' : 'border-axis/60', !list.some((a) => keep(a)) && 'opacity-40')}>
      <Tip text={`${x.id} ${x.name}`}><button data-show="mid near" type="button" onClick={() => select({ k: 'approach', id })} {...point(id)} className="flex w-full min-w-0 items-center gap-2 px-2.5 text-left font-semibold text-ink2 hover:text-ink" style={{ height: FLOW.approach.padTop, fontSize: 'calc(12px * clamp(1, var(--zk, 1), 2.4))' }}>
        <IdPill code={x.id} /><span className="min-w-0 truncate">{x.name}</span><span className="ml-auto flex"><SpSum list={list} /></span>
      </button></Tip>
    </div>
  );
}
