// 課題のマップ。前にある課題ほど左に、後に続く課題ほど右に置き、つながりを線で引く。
// 「領域ごと」では領域の枠の中に課題を置く（座標はビルドのときに決めたもの）。
// 「まとめない」では枠を外し、課題を層に並べる。ほかとつながらない課題は下にまとめる。座標はどちらもビルドのときに決めたもの（node/export/flow.ts）。
// どちらも描くのは FramedGraph。絞り込みで外れた課題は薄くするだけで、位置は動かさない。

import { useCallback, type CSSProperties } from 'react';
import { useStore } from '../state';
import { L } from '../model/i18n';
import { type FlowFrame } from '../../schema/flow';
import { col } from '../model/color';
import { ProblemCard } from '../components/ProblemCard';
import { cx, Dot } from '../components/ui';
import { FramedGraph, type GraphEdge } from '../components/graph/FramedGraph';
import { GraphHelp, Line } from '../components/graph/GraphHelp';

export function ProblemMapView() {
  const { m, sel, select, hover, visible, grouped, setGrouped } = useStore();
  const layout = grouped.problems ? m.d.flow?.problemsGrouped : m.d.flow?.problemsFlat;
  const clear = useCallback(() => select({ k: 'root' }), [select]);
  if (!layout) return null;

  const focus = sel.k === 'problem' ? sel.id : sel.k === 'cell' ? sel.p : hover && m.problems.has(hover) ? hover : null;
  // 選んだ課題の前と後を、間接のものまで含めてたどる。直接つながるものだけを強調すると、経路の途中で切れて見えるため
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
      group={{ on: grouped.problems, toggle: () => setGrouped('problems', !grouped.problems) }}
      over={grouped.problems}
      renderFrame={renderFrame}
      renderCard={renderCard}
      help={(
        <GraphHelp
          lines={<Legend />}
          text={grouped.problems ? L.graph.problemsGrouped : L.graph.problemsFlat}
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
