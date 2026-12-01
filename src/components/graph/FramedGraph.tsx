// 枠でまとめたマップの図を描く。座標はビルドのときに決めたもの（schema/flow.ts）を使う。
// 同じ枠の中のつながりは ELK の折れ線を角を丸めて描き、枠をまたぐつながりは曲線で描く。どちらもふだんはカードの下に置く。
// 押すかポインターを重ねて強調した経路の、枠をまたぐ線だけ、下地の色の縁取りを付けてカードの上に出す。同じ辺につく線は辺に沿ってずらす。
// 図の中の操作（ドラッグ、拡大縮小、何もないところを押すか Esc で選択を外す）もここで持つ。

import { useCallback, useEffect, useMemo, type CSSProperties, type ReactNode } from 'react';
import type { FlowFrame, FlowLayout } from '../../../schema/flow';
import { cx } from '../ui';
import { usePanZoom } from './usePanZoom';
import { CanvasControls } from './CanvasControls';

export type GraphEdge = { from: string; to: string; kind: 'pre' | 'ease' | 'alt' | 'same'; title: string };

export function FramedGraph({
  layout, edges, focus, chain, reveal: revealId, onClear, renderCard, renderFrame, help, group, over = true,
}: {
  layout: FlowLayout;
  edges: GraphEdge[];
  focus: string | null;
  chain: Set<string>;
  reveal: string | null;
  onClear: () => void;
  renderCard: (id: string, style: CSSProperties) => ReactNode;
  renderFrame: (f: FlowFrame) => ReactNode;
  help: ReactNode;
  group?: { on: boolean; toggle: () => void };
  over?: boolean; // 強調した経路の、枠をまたぐ線をカードの上に出すか。枠のない図では出さず、いつも下にくぐらせる
}) {
  const { w: W, h: H } = layout.card;
  const { box, stage, transform, view, fit, zoomBy, reveal, handlers, clearOn, useEsc } = usePanZoom(layout.width);
  const clear = useCallback(() => onClear(), [onClear]);
  useEsc(!!revealId, clear);
  useEffect(() => { if (revealId) reveal(layout.cards[revealId], W, H); }, [revealId, layout]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fit(); }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps

  const edgeKey = edges.map((e) => `${e.from}>${e.to}`).join(',');
  const { inner, outer, ports } = useMemo(() => {
    const shown = edges.filter((e) => layout.cards[e.from] && layout.cards[e.to]);
    const outer = shown.filter((e) => !layout.routes[`${e.from}>${e.to}`]);
    return { inner: shown.filter((e) => layout.routes[`${e.from}>${e.to}`]), outer, ports: crossPorts(outer, layout.cards, W, H) };
  }, [layout, edgeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // 線の層。inner は同じ枠の中の折れ線、under は枠をまたぐ曲線（カードの下）、over は強調した経路の枠をまたぐ曲線（カードの上、縁取り付き）。
  // 枠をまたぐ線をいつもカードの上に重ねると、カードの題が読めなくなるため、上に出すのは強調した経路だけにする
  const lit = (e: GraphEdge) => !!focus && chain.has(e.from) && chain.has(e.to);
  const layer = (list: GraphEdge[], kind: 'inner' | 'under' | 'over') => (
    <svg className={cx('pointer-events-none absolute left-0 top-0', kind === 'over' ? 'z-[3]' : 'z-[1]')} width={layout.width} height={layout.height} aria-hidden="true">
      <defs>
        <marker id={`fg-arrow-${kind}`} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M0,1L10,5L0,9z" fill="var(--ink)" />
        </marker>
      </defs>
      {list.map((e, i) => {
        const key = `${e.from}>${e.to}`;
        const d = kind === 'inner' ? rounded(layout.routes[key]) : ports.get(key)!;
        const on = !focus || lit(e);
        const arrow = e.kind === 'pre' || e.kind === 'ease';
        return (
          <g key={i} className={cx('tp', `tp-${e.kind === 'alt' ? 'same' : e.kind}`, kind !== 'inner' && 'tp-cross', !on && 'dim', focus && on && 'hl')}>
            {kind === 'over' && <path d={d} className="tp-halo" />}
            <path d={d} className="tp-line" markerEnd={arrow ? `url(#fg-arrow-${kind})` : undefined} />
            <path d={d} className="tp-hit pointer-events-auto"><title>{e.title}</title></path>
          </g>
        );
      })}
    </svg>
  );

  return (
    <div className="absolute inset-0">
      <div ref={box} className="absolute inset-0 cursor-grab select-none overflow-hidden active:cursor-grabbing" {...handlers} {...clearOn(clear)}>
        <div ref={stage} className="absolute left-0 top-0 origin-top-left will-change-transform" style={{ width: layout.width, height: layout.height, transform: transform() }}>
          {layout.frames.map((f) => <div key={f.id} data-zoom={`${f.x},${f.y},${f.w},${f.h}`} className="absolute" style={{ left: f.x, top: f.y, width: f.w, height: f.h }}>{renderFrame(f)}</div>)}
          {layer(inner, 'inner')}
          {layer(outer.filter((e) => !(over && lit(e))), 'under')}
          {Object.entries(layout.cards).map(([id, p]) => (
            <div key={id} data-zoom={`${p.x},${p.y},${W},${H}`} className="absolute z-[2]" style={{ left: p.x, top: p.y, width: W, height: H }}>{renderCard(id, { width: '100%', height: '100%' })}</div>
          ))}
          {over && layer(outer.filter(lit), 'over')}
        </div>
        <CanvasControls k={view.k} zoomBy={zoomBy} fit={fit} help={help} group={group} />
      </div>
    </div>
  );
}

// 折れ線の角を丸める
function rounded(pts: { x: number; y: number }[], r = 10): string {
  if (pts.length < 3) return `M${pts.map((p) => `${p.x},${p.y}`).join(' L')}`;
  let d = `M${pts[0].x},${pts[0].y}`;
  const toward = (p: { x: number; y: number }, q: { x: number; y: number }, k: number) => { const L = Math.hypot(q.x - p.x, q.y - p.y) || 1; return { x: p.x + ((q.x - p.x) * k) / L, y: p.y + ((q.y - p.y) * k) / L }; };
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const p1 = toward(b, a, Math.min(r, Math.hypot(b.x - a.x, b.y - a.y) / 2));
    const p2 = toward(b, c, Math.min(r, Math.hypot(c.x - b.x, c.y - b.y) / 2));
    d += ` L${p1.x},${p1.y} Q${b.x},${b.y} ${p2.x},${p2.y}`;
  }
  const z = pts[pts.length - 1];
  return `${d} L${z.x},${z.y}`;
}

// 枠をまたぐ線の出入りの位置。左右に離れていれば横の辺、重なっていれば上下の辺から出し、同じ辺の線は辺に沿ってずらす
function crossPorts(list: { from: string; to: string }[], cards: Record<string, { x: number; y: number }>, W: number, H: number): Map<string, string> {
  type Side = 'l' | 'r' | 't' | 'b';
  const sideOf = (a: { x: number; y: number }, b: { x: number; y: number }): [Side, Side] => {
    if (a.x + W <= b.x) return ['r', 'l'];
    if (b.x + W <= a.x) return ['l', 'r'];
    return a.y < b.y ? ['b', 't'] : ['t', 'b'];
  };
  const slots = new Map<string, string[]>();
  const add = (k: string, v: string) => slots.set(k, [...(slots.get(k) ?? []), v]);
  const plan = list.map((e) => {
    const key = `${e.from}>${e.to}`;
    const [s1, s2] = sideOf(cards[e.from], cards[e.to]);
    add(`${e.from}:${s1}`, key);
    add(`${e.to}:${s2}`, key);
    return { e, key, s1, s2 };
  });
  // 辺の上の並びは、相手のカードの位置の順にして、線どうしが出入り口で交わらないようにする
  for (const [k, keys] of slots) {
    const [id, side] = k.split(':');
    const other = (key: string) => { const [f, t] = key.split('>'); return cards[f === id ? t : f]; };
    keys.sort((a, b) => (side === 'l' || side === 'r' ? other(a).y - other(b).y : other(a).x - other(b).x));
  }
  const at = (id: string, side: Side, key: string, gap: number) => {
    const c = cards[id];
    const keys = slots.get(`${id}:${side}`)!;
    const t = (keys.indexOf(key) + 1) / (keys.length + 1);
    if (side === 'l') return { x: c.x - gap, y: c.y + H * t };
    if (side === 'r') return { x: c.x + W + gap, y: c.y + H * t };
    if (side === 't') return { x: c.x + W * t, y: c.y - gap };
    return { x: c.x + W * t, y: c.y + H + gap };
  };
  const out = new Map<string, string>();
  for (const { e, key, s1, s2 } of plan) {
    const p = at(e.from, s1, key, 0);
    const q = at(e.to, s2, key, 2);
    const horiz = s1 === 'l' || s1 === 'r';
    const k = Math.max(48, (horiz ? Math.abs(q.x - p.x) : Math.abs(q.y - p.y)) / 2);
    const v = (side: Side) => (side === 'l' ? [-k, 0] : side === 'r' ? [k, 0] : side === 't' ? [0, -k] : [0, k]);
    const [ax, ay] = v(s1);
    const [bx, by] = v(s2);
    out.set(key, `M${p.x},${p.y} C${p.x + ax},${p.y + ay} ${q.x + bx},${q.y + by} ${q.x},${q.y}`);
  }
  return out;
}
