// 課題のマップ。前にある課題ほど左に、後に続く課題ほど右に置き、つながりを線で引く。
// 「領域ごと」では領域の枠の中に課題を置く（座標はビルドのときに決めたもの）。
// 「まとめない」では枠を外し、課題を層に並べる（座標は画面で model/map.ts の layoutOf から決める）。ほかとつながらない課題は下にまとめる。
// どちらも描くのは FramedGraph。絞り込みで外れた課題は薄くするだけで、位置は動かさない。

import { useCallback, useMemo, type CSSProperties } from 'react';
import { useStore } from '../state';
import { LINK_KIND, originLabels, type Model } from '../model/map';
import { FLOW, type FlowFrame, type FlowLayout } from '../model/flow';
import { col } from '../model/color';
import { ProblemCard } from '../components/ProblemCard';
import { cx, Dot } from '../components/ui';
import { FramedGraph, type GraphEdge } from '../components/graph/FramedGraph';
import { GraphHelp, Line } from '../components/graph/GraphHelp';

const GX = 64;
const GY = 20;
const PAD = 32;

// 層に並べた課題の座標。つながらない課題は、層の図の下に行で詰め、見出し（note の枠）を付ける
function flatLayout(m: Model): FlowLayout {
  const { w: W, h: H } = FLOW.problem;
  const cards: FlowLayout['cards'] = {};
  m.layout.cols.forEach((c, ci) => c.forEach((id, i) => { cards[id] = { x: PAD + ci * (W + GX), y: PAD + i * (H + GY) }; }));
  const ncols = Math.max(1, m.layout.cols.length);
  const width = PAD * 2 + ncols * W + (ncols - 1) * GX;
  const graphH = PAD + Math.max(0, ...m.layout.cols.map((c) => c.length)) * (H + GY);
  const frames: FlowFrame[] = [];
  let height = graphH + PAD;
  const alone = m.layout.alone;
  if (alone.length) {
    const perRow = Math.max(1, Math.floor((width - PAD * 2 + GX) / (W + GX)));
    const top = graphH + 48;
    alone.forEach((id, i) => { cards[id] = { x: PAD + (i % perRow) * (W + GX), y: top + Math.floor(i / perRow) * (H + GY) }; });
    const rows = Math.ceil(alone.length / perRow);
    frames.push({ id: 'alone', kind: 'note', x: PAD, y: top - 32, w: width - PAD * 2, h: 32 + rows * (H + GY) });
    height = top + rows * (H + GY) + PAD;
  }
  return { width, height, card: { w: W, h: H }, frames, cards, routes: {} };
}

export function ProblemMapView() {
  const { m, sel, select, hover, visible, grouped, setGrouped } = useStore();
  const flat = useMemo(() => flatLayout(m), [m]);
  const layout = grouped.problems ? m.d.flow?.problemsGrouped : flat;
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
    .map((e) => ({ from: e.up, to: e.down, kind: e.kind, title: `${e.up} → ${e.down}（${LINK_KIND[e.kind]}）: ${e.reason}` }));
  const areaCi = new Map(m.d.problemAreas.map((a, i) => [a.id, i]));

  const renderFrame = (f: FlowFrame) => {
    if (f.kind === 'note') return <div className="text-[12px] font-semibold tracking-wide text-ink2">ほかの課題とつながらない課題</div>;
    const a = m.d.problemAreas.find((x) => x.id === f.id);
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
          text={grouped.problems
            ? '領域の枠の中に課題を置き、領域の中では前にある課題ほど左に並べている。領域をまたぐつながりは枠を越える線で引く。'
            : '前にある課題ほど左に、後に続く課題ほど右に置いている。ほかとつながらない課題は下にまとめている。'}
          focus="課題を押すかポインターを重ねると、前にある課題と後に続く課題を、間接のものまで含めて強調する。"
        />
      )}
    />
  );
}

function Legend() {
  const { p } = useStore();
  const ol = originLabels(p.audience);
  return (
    <>
      <Line label={LINK_KIND.pre} />
      <Line label={LINK_KIND.ease} dash="6 4" />
      <Line label={LINK_KIND.same} dash="1 5" arrow={false} />
      <span>実線の枠は{ol.self}課題、破線の枠は AI が提案した課題</span>
    </>
  );
}
