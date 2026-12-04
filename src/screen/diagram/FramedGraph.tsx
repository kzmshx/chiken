// Draws a map diagram grouped in frames. Uses the coordinates decided at build time (src/screen/payload.ts).
// Links within a frame are ELK polylines with rounded corners; links across frames are curves. Both normally go under the cards.
// Only the cross-frame lines of a path highlighted by press or hover go above the cards, outlined in the background color. Lines on the same side are spread along it.
// Bundled (story S13), each link is hidden but the highlighted path, and one line per pair of outermost frames (areas, goals) carries the count of links between them.
// With levels (the nested map, ADR-0062), what shows changes with zoom: far, the links between frames (levels.frameEdges) and no links between cards;
// middle, the links between frames and the highlighted path; near, the links between cards. Parts marked data-show="far mid near" show only at those levels.
// Lines of "also" (levels.also) are dashed and go above the cards, for what is pressed or pointed at only; drawn always, they would hide the shape of the main tree.
// Also handles the controls inside the diagram (drag, zoom, pressing empty space or Esc to clear the selection).

import { useCallback, useEffect, useMemo, type CSSProperties, type ReactNode } from 'react';
import { FLOW, type FlowFrame, type FlowLayout } from '../payload';
import { cx } from '../parts/ui';
import { L } from '../data/i18n';
import { levelOf, usePanZoom } from './usePanZoom';
import { CanvasControls } from './CanvasControls';
import { Tip } from '../controls/controls';

export type GraphEdge = { from: string; to: string; kind: 'pre' | 'ease' | 'same'; title: string };
// A line of "also" between two boxes of the diagram, named `card:<id>` or `<frame kind>:<id>`
export type AlsoLine = { from: string; to: string; title: string };
// A link between a box inside the focused goal and an item outside it (ADR-0063): drawn to the side of the goal frame, ending in a mark with the ID of the other item.
// in comes from the other item, out goes to it. show is the zoom levels it shows at, on the nested map
export type OutsideLink = { inside: string; other: string; dir: 'in' | 'out'; kind: GraphEdge['kind'] | 'also'; title: string; show?: string; dim?: boolean };

export function FramedGraph({
  layout, edges, focus, chain, reveal: revealId, onClear, renderCard, renderFrame, help, group, bundle, over = true, levels, outside,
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
  group?: { on: boolean; toggle: () => void; label?: string };
  bundle?: { on: boolean; toggle: () => void; nameOf: (f: FlowFrame) => string }; // Whether links are bundled between the outermost frames, and the frame names for the line titles
  over?: boolean; // Whether cross-frame lines of the highlighted path go above the cards. Diagrams without frames keep them under
  levels?: { frameEdges: GraphEdge[]; focus: string | null; chain: Set<string>; also?: AlsoLine[] };
  outside?: { links: OutsideLink[]; pick: (id: string) => void }; // Links leaving the focused goal, and what pressing the mark of the other item does // Content that changes with zoom, with the links between frames, their highlighted path and the lines of "also" to draw
}) {
  const { w: W, h: H } = layout.card;
  const { box, stage, transform, zoom, view, fit, zoomBy, reveal, handlers, clearOn, useEsc } = usePanZoom(layout.width);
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
  // Line layers. inner is polylines within a frame, under is cross-frame curves (below cards), over is cross-frame curves of the highlighted path (above cards, outlined).
  // Always drawing cross-frame lines above cards would hide the card titles, so only the highlighted path goes above
  const lit = (e: GraphEdge) => !!focus && chain.has(e.from) && chain.has(e.to);
  const bundled = !!bundle?.on;
  const pairs = useMemo(() => (bundled ? framePairs(layout, [...inner, ...outer], W, H) : []), [bundled, layout, inner, outer, W, H]);
  const layer = (list: GraphEdge[], kind: 'inner' | 'under' | 'over', show?: string) => (
    <svg data-show={show} className={cx('pointer-events-none absolute left-0 top-0', kind === 'over' ? 'z-[3]' : 'z-[1]')} width={layout.width} height={layout.height} aria-hidden="true">
      <defs>
        <marker id={`fg-arrow-${kind}${show ? `-${show.replace(' ', '')}` : ''}`} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M0,1L10,5L0,9z" fill="var(--ink)" />
        </marker>
      </defs>
      {list.map((e, i) => {
        const key = `${e.from}>${e.to}`;
        const d = kind === 'inner' ? rounded(layout.routes[key]) : ports.get(key)!;
        const on = !focus || lit(e);
        const arrow = e.kind === 'pre' || e.kind === 'ease';
        return (
          <g key={i} className={cx('tp', `tp-${e.kind}`, kind !== 'inner' && 'tp-cross', !on && 'dim', focus && on && 'hl')}>
            {kind === 'over' && <path d={d} className="tp-halo" />}
            <path d={d} className="tp-line" markerEnd={arrow ? `url(#fg-arrow-${kind}${show ? `-${show.replace(' ', '')}` : ''})` : undefined} />
            <path d={d} className="tp-hit pointer-events-auto"><title>{e.title}</title></path>
          </g>
        );
      })}
    </svg>
  );

  return (
    <div className="absolute inset-0">
      <div ref={box} className="absolute inset-0 cursor-grab select-none overflow-hidden active:cursor-grabbing" {...handlers} {...clearOn(clear)}>
        <div ref={stage} data-level={levels ? levelOf(zoom()) : undefined} className={cx('absolute left-0 top-0 origin-top-left will-change-transform', levels && 'lvs')} style={{ width: layout.width, height: layout.height, transform: transform(), ...(levels ? { '--zk': String(1 / zoom()) } : {}) } as CSSProperties}>
          {layout.frames.map((f) => <div key={f.id} data-zoom={`${f.x},${f.y},${f.w},${f.h}`} className="absolute" style={{ left: f.x, top: f.y, width: f.w, height: f.h }}>{renderFrame(f)}</div>)}
          {bundled && <FrameLines pairs={pairs} width={layout.width} height={layout.height} nameOf={bundle!.nameOf} dim={!!focus} />}
          {levels && <FrameEdges layout={layout} edges={levels.frameEdges} focus={levels.focus} chain={levels.chain} />}
          {levels ? (
            <>
              {layer((bundled ? inner.filter(lit) : inner).filter((e) => !lit(e)), 'inner', 'near')}
              {layer(inner.filter(lit), 'inner', 'mid near')}
            </>
          ) : layer(bundled ? inner.filter(lit) : inner, 'inner')}
          {layer(outer.filter((e) => (bundled ? !over && lit(e) : !(over && lit(e)))), 'under', levels ? 'near' : undefined)}
          {Object.entries(layout.cards).map(([id, p]) => (
            <div key={id} data-zoom={`${p.x},${p.y},${W},${H}`} className="absolute z-[2]" style={{ left: p.x, top: p.y, width: W, height: H }}>{renderCard(id, { width: '100%', height: '100%' })}</div>
          ))}
          {over && layer(outer.filter(lit), 'over', levels ? 'mid near' : undefined)}
          {levels?.also && levels.also.length > 0 && <AlsoLines layout={layout} lines={levels.also} />}
          {outside && outside.links.length > 0 && <OutsideLinks layout={layout} links={outside.links} pick={outside.pick} />}
        </div>
        <CanvasControls
          k={view.k} zoomBy={zoomBy} fit={fit} help={help} group={group}
          lines={bundle && { on: bundle.on, toggle: bundle.toggle, label: bundle.on ? L.graph.unbundle : layout.frames.some(isOuter) ? L.graph.bundle : L.graph.bundleFlat }}
        />
      </div>
    </div>
  );
}

const isOuter = (f: FlowFrame) => f.kind === 'area' || f.kind === 'goal';

interface FramePair { a: FlowFrame; b: FlowFrame; n: number; p: { x: number; y: number }; q: { x: number; y: number }; at: { x: number; y: number } }

// The links between each pair of outermost frames: which frame each card is in, the count per pair, and a straight line between the frame borders
function framePairs(layout: FlowLayout, edges: GraphEdge[], W: number, H: number): FramePair[] {
  const outer = layout.frames.filter(isOuter);
  const frameOf = (id: string) => {
    const c = layout.cards[id];
    return c && outer.find((f) => c.x + W / 2 >= f.x && c.x + W / 2 <= f.x + f.w && c.y + H / 2 >= f.y && c.y + H / 2 <= f.y + f.h);
  };
  const count = new Map<string, { a: FlowFrame; b: FlowFrame; n: number }>();
  for (const e of edges) {
    const fa = frameOf(e.from);
    const fb = frameOf(e.to);
    if (!fa || !fb || fa === fb) continue;
    const [a, b] = outer.indexOf(fa) < outer.indexOf(fb) ? [fa, fb] : [fb, fa];
    const key = `${a.kind}:${a.id}|${b.kind}:${b.id}`;
    const cur = count.get(key) ?? { a, b, n: 0 };
    cur.n += 1;
    count.set(key, cur);
  }
  // Where the line from the center of f toward (tx, ty) leaves f
  const edgeOf = (f: FlowFrame, tx: number, ty: number) => {
    const cx0 = f.x + f.w / 2;
    const cy0 = f.y + f.h / 2;
    const dx = tx - cx0;
    const dy = ty - cy0;
    const t = Math.min(dx ? f.w / 2 / Math.abs(dx) : Infinity, dy ? f.h / 2 / Math.abs(dy) : Infinity);
    return { x: cx0 + dx * t, y: cy0 + dy * t };
  };
  // The count goes at the middle of the line, or the nearest point along it that is off the cards and frame titles, so it covers no name
  const cards = Object.values(layout.cards);
  const onCard = (x: number, y: number) => cards.some((c) => x > c.x - 20 && x < c.x + W + 20 && y > c.y - 14 && y < c.y + H + 14)
    || outer.some((f) => x > f.x && x < f.x + f.w && y > f.y - 14 && y < f.y + FLOW.area.padTop + 14); // Nor on a frame title
  const labelAt = (p: { x: number; y: number }, q: { x: number; y: number }) => {
    for (const t of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9]) {
      const x = p.x + (q.x - p.x) * t;
      const y = p.y + (q.y - p.y) * t;
      if (!onCard(x, y)) return { x, y };
    }
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  };
  return [...count.values()].map(({ a, b, n }) => {
    const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
    const cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const p = edgeOf(a, cb.x, cb.y);
    const q = edgeOf(b, ca.x, ca.y);
    return { a, b, n, p, q, at: labelAt(p, q) };
  });
}

// The bundled lines between frames. The lines go under the cards; the counts go above them so a card in the way does not hide them
function FrameLines({ pairs, width, height, nameOf, dim }: { pairs: FramePair[]; width: number; height: number; nameOf: (f: FlowFrame) => string; dim: boolean }) {
  const svg = (z: string, body: (x: FramePair) => ReactNode) => (
    <svg className={cx('pointer-events-none absolute left-0 top-0', z, dim && 'opacity-30')} width={width} height={height} aria-hidden="true">
      {pairs.map((x) => <g key={`${x.a.id}|${x.b.id}`}>{body(x)}</g>)}
    </svg>
  );
  return (
    <>
      {svg('z-[1]', (x) => <line x1={x.p.x} y1={x.p.y} x2={x.q.x} y2={x.q.y} stroke="var(--ink2)" strokeOpacity={0.55} strokeWidth={2 + Math.log2(x.n) * 2} strokeLinecap="round" />)}
      {svg('z-[3]', (x) => {
        const { x: mx, y: my } = x.at;
        const label = String(x.n);
        const w = 20 + label.length * 9;
        return (
          <g className="pointer-events-auto">
            <title>{L.graph.framePair(nameOf(x.a), nameOf(x.b), x.n)}</title>
            <rect x={mx - w / 2} y={my - 14} width={w} height={28} rx={14} fill="var(--surface)" stroke="var(--ink2)" strokeOpacity={0.55} strokeWidth={1.5} />
            <text x={mx} y={my + 6} textAnchor="middle" fontSize={16} fontWeight={700} fill="var(--ink)" className="tabular-nums">{label}</text>
          </g>
        );
      })}
    </>
  );
}

// The links between frames (the order between problems on the nested map, ADR-0062): a curve from the right side of the earlier frame to the left side of the later one.
// The width of the line and of the arrow follows the inverse of the zoom (--zk), so they read the same at every zoom
function FrameEdges({ layout, edges, focus, chain }: { layout: FlowLayout; edges: GraphEdge[]; focus: string | null; chain: Set<string> }) {
  const at = new Map(layout.frames.filter((f) => f.kind === 'problem').map((f) => [f.id, f]));
  const shown = edges.filter((e) => at.has(e.from) && at.has(e.to) && e.from !== e.to);
  return (
    <svg data-show="far mid" className="pointer-events-none absolute left-0 top-0 z-[1]" width={layout.width} height={layout.height} aria-hidden="true">
      <defs>
        <marker id="fg-arrow-frame" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="4.5" markerHeight="4.5" markerUnits="strokeWidth" orient="auto-start-reverse">
          <path d="M0,1L10,5L0,9z" fill="var(--ink)" />
        </marker>
      </defs>
      {shown.map((e) => {
        const a = at.get(e.from)!;
        const b = at.get(e.to)!;
        const p = { x: a.x + a.w, y: a.y + a.h / 2 };
        const q = { x: b.x, y: b.y + b.h / 2 };
        const k = Math.max(80, Math.abs(q.x - p.x) / 2);
        const d = `M${p.x},${p.y} C${p.x + k},${p.y} ${q.x - k},${q.y} ${q.x},${q.y}`;
        const on = !focus || (chain.has(e.from) && chain.has(e.to));
        return (
          <g key={`${e.from}>${e.to}`} className={cx('tp tp-frame', `tp-${e.kind}`, !on && 'dim', focus && on && 'hl')}>
            <path d={d} className="tp-line" markerEnd={e.kind === 'same' ? undefined : 'url(#fg-arrow-frame)'} />
            <path d={d} className="tp-hit pointer-events-auto"><title>{e.title}</title></path>
          </g>
        );
      })}
    </svg>
  );
}

// Lines of "also": a slightly bent dashed curve from the border of one box to the border of the other, with an arrow, above the cards.
// Widths follow the inverse of the zoom (--zk), so they read the same at every zoom. Boxes that overlap (one inside the other) get no line
// The box named `card:<id>` or `<frame kind>:<id>`
function boxOf(layout: FlowLayout, key: string): { x: number; y: number; w: number; h: number } | undefined {
  const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (kind === 'card') { const c = layout.cards[id]; return c && { x: c.x, y: c.y, w: layout.card.w, h: layout.card.h }; }
  return layout.frames.find((f) => f.kind === kind && f.id === id);
}

// Links leaving the focused goal (ADR-0063). A curve from the box to the left side of the goal frame (in) or to its right side (out), where a mark with the ID of the other item sits.
// Marks for one box on one side are spread up and down. The curves go under the cards like other links between frames; the marks go above them, and pressing one selects the other item
function OutsideLinks({ layout, links, pick }: { layout: FlowLayout; links: OutsideLink[]; pick: (id: string) => void }) {
  const g = layout.frames.find((f) => f.kind === 'goal');
  if (!g) return null;
  // Marks grow as the nested map is zoomed out, so marks shown from far are spread wider
  const gap = (l: OutsideLink) => (!l.show ? 26 : l.show.includes('far') ? 46 : 34);
  const groups = new Map<string, OutsideLink[]>();
  for (const l of links) { const k = `${l.inside}|${l.dir}`; groups.set(k, [...(groups.get(k) ?? []), l]); }
  const placed = [...groups.values()].flatMap((list) => list.flatMap((l, i) => {
    const b = boxOf(layout, l.inside);
    if (!b) return [];
    const cy = b.y + b.h / 2;
    const y = cy + (i - (list.length - 1) / 2) * gap(l);
    const [p, q] = l.dir === 'in' ? [{ x: g.x - 6, y }, { x: b.x, y: cy }] : [{ x: b.x + b.w, y: cy }, { x: g.x + g.w + 6, y }];
    const k = Math.max(40, Math.abs(q.x - p.x) / 2);
    return [{ l, y, d: `M${p.x},${p.y} C${p.x + k},${p.y} ${q.x - k},${q.y} ${q.x},${q.y}` }];
  }));
  const arrow = (l: OutsideLink) => l.kind !== 'same';
  return (
    <>
      <svg className="pointer-events-none absolute left-0 top-0 z-[1]" width={layout.width} height={layout.height} aria-hidden="true">
        <defs>
          <marker id="fg-arrow-outside" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
            <path d="M0,1L10,5L0,9z" fill="var(--ink)" />
          </marker>
        </defs>
        {placed.map(({ l, d }) => (
          <g key={`${l.inside}|${l.dir}|${l.other}|${l.kind}`} data-show={l.show} className={cx('tp tp-cross', l.kind === 'also' ? 'tp-also' : `tp-${l.kind}`, l.dim && 'dim')}>
            <path d={d} className="tp-line" markerEnd={arrow(l) ? 'url(#fg-arrow-outside)' : undefined} />
          </g>
        ))}
      </svg>
      {placed.map(({ l, y }) => (
        <div key={`m|${l.inside}|${l.dir}|${l.other}|${l.kind}`} data-show={l.show} className={cx('absolute z-[3] flex -translate-y-1/2', l.dir === 'in' ? '-translate-x-full justify-end' : 'justify-start', l.dim && 'opacity-30')} style={{ left: l.dir === 'in' ? g.x - 8 : g.x + g.w + 8, top: y }}>
          <Tip text={l.title}><button type="button" onClick={() => pick(l.other)} className={cx('whitespace-nowrap rounded-md border bg-surface px-[0.4em] py-[0.1em] font-semibold tabular-nums text-ink2 hover:border-ink hover:text-ink', l.kind === 'also' ? 'border-dashed border-ink' : 'border-axis')} style={{ fontSize: 'calc(12px * clamp(1, var(--zk, 1), 2.4))' }}>
            {l.dir === 'in' ? `${l.other} →` : `→ ${l.other}`}
          </button></Tip>
        </div>
      ))}
    </>
  );
}

function AlsoLines({ layout, lines }: { layout: FlowLayout; lines: AlsoLine[] }) {
  const box = (key: string) => boxOf(layout, key);
  const edgeOf = (b: { x: number; y: number; w: number; h: number }, tx: number, ty: number) => {
    const cx0 = b.x + b.w / 2;
    const cy0 = b.y + b.h / 2;
    const dx = tx - cx0;
    const dy = ty - cy0;
    const t = Math.min(dx ? b.w / 2 / Math.abs(dx) : Infinity, dy ? b.h / 2 / Math.abs(dy) : Infinity);
    return { x: cx0 + dx * t, y: cy0 + dy * t };
  };
  const paths = lines.flatMap((l) => {
    const a = box(l.from);
    const b = box(l.to);
    if (!a || !b) return [];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) return [];
    const p = edgeOf(a, b.x + b.w / 2, b.y + b.h / 2);
    const q = edgeOf(b, a.x + a.w / 2, a.y + a.h / 2);
    // Bent to one side by an eighth of its length, so it is not taken for a bundled line or a line between frames
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const c = { x: (p.x + q.x) / 2 + ((q.y - p.y) / len) * len / 8, y: (p.y + q.y) / 2 - ((q.x - p.x) / len) * len / 8 };
    return [{ key: `${l.from}>${l.to}`, d: `M${p.x},${p.y} Q${c.x},${c.y} ${q.x},${q.y}`, title: l.title }];
  });
  return (
    <svg className="pointer-events-none absolute left-0 top-0 z-[5]" width={layout.width} height={layout.height} aria-hidden="true">
      <defs>
        <marker id="fg-arrow-also" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="4.5" markerHeight="4.5" markerUnits="strokeWidth" orient="auto-start-reverse">
          <path d="M0,1L10,5L0,9z" fill="var(--ink)" />
        </marker>
      </defs>
      {paths.map((x) => (
        <g key={x.key} className="tp tp-also">
          <path d={x.d} className="tp-halo" />
          <path d={x.d} className="tp-line" markerEnd="url(#fg-arrow-also)" />
          <path d={x.d} className="tp-hit pointer-events-auto"><title>{x.title}</title></path>
        </g>
      ))}
    </svg>
  );
}

// Round the corners of a polyline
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

// Where a cross-frame line leaves and enters. Side edges if apart horizontally, top or bottom if overlapping; lines on the same side are spread along it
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
  // Order on a side follows the position of the card at the other end, so lines do not cross at the ports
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
