// The action map. "By area" puts problem frames inside area frames, with actions inside them.
// "Ungrouped" removes the frames, laying linked actions left to right and packing unlinked ones into rows.
// Coordinates are decided at build time (map.flow). Actions filtered out are only dimmed, not moved.
// Pressing or hovering an action highlights what it needs first and what follows it, including indirect ones.

import { useCallback, type CSSProperties } from 'react';
import { FileText } from 'lucide-react';
import { useStore } from '../state/state';
import { col } from '../data/color';
import type { FlowFrame } from '../payload';
import { AiMark, Badge, CodePill, cx, Dot } from '../parts/ui';
import { FramedGraph, type GraphEdge } from '../diagram/FramedGraph';
import { GraphHelp, Line } from '../diagram/GraphHelp';
import type { Action } from '../../domain/types';
import { L } from '../data/i18n';
import { GoalFrame } from './groups';
import { Tip } from '../controls/controls';

export function ActionDiagramView() {
  const { m, sel, select, hover, setHover, keepAction, visible, grouped, setGrouped, groupBy } = useStore();
  const byGoal = groupBy === 'goal' && !!m.d.flow?.actionsByGoal;
  const layout = grouped.actions ? (byGoal ? m.d.flow?.actionsByGoal : m.d.flow?.actionsGrouped) : m.d.flow?.actionsFlat;
  const clear = useCallback(() => select({ k: 'root' }), [select]);
  if (!layout) return null;
  const keep = (a?: Action) => !!a && keepAction(a);
  const focus = sel.k === 'action' ? sel.id : hover && m.actionById.has(hover) ? hover : null;
  const chain = new Set<string>();
  if (focus) {
    chain.add(focus);
    for (const id of m.actionAbove(focus)) chain.add(id);
    for (const id of m.actionBelow(focus)) chain.add(id);
    for (const l of m.d.actionLinks) if (l.kind === 'alt' && (l.from === focus || l.to === focus)) { chain.add(l.from); chain.add(l.to); }
  }
  const edges: GraphEdge[] = m.d.actionLinks
    .filter((l) => keep(m.actionById.get(l.from)) && keep(m.actionById.get(l.to)))
    .map((l) => {
      const cross = m.problemOf(m.actionById.get(l.from)!) !== m.problemOf(m.actionById.get(l.to)!);
      return { from: l.from, to: l.to, kind: l.kind, title: L.graph.actionEdge(l.from, l.to, L.actionLinkKind[l.kind], cross, l.reason) };
    });
  const areaCi = new Map(m.d.areas.map((a, i) => [a.id, i]));

  const renderFrame = (f: FlowFrame) => {
    if (f.kind === 'goal') return <GoalFrame id={f.id} />;
    if (f.kind === 'area') {
      const a = m.d.areas.find((x) => x.id === f.id);
      return (
        <div className="fl-area size-full rounded-2xl border" style={{ '--c': col(areaCi.get(f.id) ?? 0) } as CSSProperties}>
          <div className="flex h-[44px] items-center gap-2 px-4 text-[14px] font-bold"><Dot ci={areaCi.get(f.id) ?? 0} className="size-3 rounded-[4px]" />{a?.name}</div>
        </div>
      );
    }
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
    const pid = m.problemOf(a);
    const r = pid ? m.problems.get(pid) : undefined;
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
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
          <Badge strong={a.kind === 'change'}>{L.actionKind[a.kind]}</Badge>
          {a.origin === 'ai' && <AiMark />}
          {a.doc && <Tip text={L.doc.yes}><span aria-label={L.doc.yes} className="text-ink2"><FileText size={14} strokeWidth={2} /></span></Tip>}
          {!grouped.actions && r && <Tip text={`${r.p.id} ${r.p.name}`}><span className="ml-auto"><CodePill code={r.p.id} ci={r.ci} /></span></Tip>}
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
      group={{ on: grouped.actions, toggle: () => setGrouped('actions', !grouped.actions), label: byGoal ? L.graph.groupGoal : undefined }}
      help={(
        <GraphHelp
          lines={<><Line label={L.graph.actionNeeds} /><Line label={L.graph.actionCross} thick /><Line label={L.actionLinkKind.alt} dash="1 5" arrow={false} /></>}
          text={grouped.actions ? (byGoal ? L.graph.actionsByGoal : L.graph.actionsGrouped) : L.graph.actionsFlat}
          focus={L.graph.actionsFocus}
        />
      )}
    />
  );
}
