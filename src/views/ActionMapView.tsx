import { ACTION_KIND, ACTION_LINK_KIND } from '../model/source';
// アクションのマップ。「領域ごと」では領域の枠の中に課題の枠を置き、その中にアクションを並べる。
// 「まとめない」では枠を外し、つながるアクションを左から右へ、つながらないものを行に詰めて並べる。
// 座標はビルドのときに決めてある（map.flow）。絞り込みで外れたアクションは薄くするだけで、位置は動かさない。
// アクションを押すかポインターを重ねると、前に要るものと後に続くものを、間接のものまで含めて強調する。

import { useCallback, type CSSProperties } from 'react';
import { FileText } from 'lucide-react';
import { useStore } from '../state';
import { col } from '../model/color';
import type { FlowFrame } from '../../schema/flow';
import { AiMark, Badge, CodePill, cx, Dot } from '../components/ui';
import { FramedGraph, type GraphEdge } from '../components/graph/FramedGraph';
import { GraphHelp, Line } from '../components/graph/GraphHelp';
import type { Action } from '../../schema/types';

export function ActionMapView() {
  const { m, sel, select, hover, setHover, keepAction, visible, grouped, setGrouped } = useStore();
  const layout = grouped.actions ? m.d.flow?.actionsGrouped : m.d.flow?.actionsFlat;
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
      const cross = m.actionById.get(l.from)!.problem !== m.actionById.get(l.to)!.problem;
      return { from: l.from, to: l.to, kind: l.kind, title: `${l.from} → ${l.to}（${ACTION_LINK_KIND[l.kind]}${cross ? '、課題をまたぐ' : ''}）: ${l.reason}` };
    });
  const areaCi = new Map(m.d.problemAreas.map((a, i) => [a.id, i]));

  const renderFrame = (f: FlowFrame) => {
    if (f.kind === 'area') {
      const a = m.d.problemAreas.find((x) => x.id === f.id);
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
        <button type="button" onClick={() => select({ k: 'problem', id: f.id })} title={`${r.p.id} ${r.p.name}`} className="flex h-[40px] w-full min-w-0 items-center gap-2 px-3 text-left text-[12px] font-semibold text-ink2 hover:text-ink">
          <CodePill code={r.p.id} ci={r.ci} /><span className="truncate">{r.p.name}</span>
        </button>
      </div>
    );
  };

  const renderCard = (id: string, style: CSSProperties) => {
    const a = m.actionById.get(id);
    if (!a) return null;
    const r = m.problems.get(a.problem)!;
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
          active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : focus && chain.has(id) ? 'border-ink' : 'border-axis/70 hover:border-ink',
          dim && !active && (shown ? 'opacity-35' : 'opacity-15'),
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
          <Badge strong={a.kind === 'change'}>{ACTION_KIND[a.kind]}</Badge>
          {a.origin === 'ai' && <AiMark />}
          {a.doc && <span title="詳細あり" aria-label="詳細あり" className="text-ink2"><FileText size={14} strokeWidth={2} /></span>}
          {!grouped.actions && <span className="ml-auto" title={`${r.p.id} ${r.p.name}`}><CodePill code={r.p.id} ci={r.ci} /></span>}
        </span>
        <span className="line-clamp-3 text-[14px] leading-[1.5] [word-break:auto-phrase]" title={a.name}>{a.name}</span>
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
      group={{ on: grouped.actions, toggle: () => setGrouped('actions', !grouped.actions) }}
      help={(
        <GraphHelp
          lines={<><Line label="前に要る（矢印の元を先にやる）" /><Line label="課題をまたいで前に要る" thick /><Line label="どちらか" dash="1 5" arrow={false} /></>}
          text={grouped.actions
            ? '領域の枠の中に課題の枠、その中にアクションを置いている。課題の中のつながりは左から右へ並べ、課題をまたぐつながりは枠を越える線で引く。'
            : '枠を外し、つながるアクションを左から右へ、つながらないものを下に詰めて並べている。右上の ID は主な課題。'}
          focus="アクションを押すかポインターを重ねると、前に要るものと後に続くものを、間接のものまで含めて強調する。"
        />
      )}
    />
  );
}
