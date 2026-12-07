// Draws a map diagram grouped in frames. Uses the coordinates decided at build time (src/screen/payload.ts).
// Every link is one orthogonal line routed on the screen around the cards and the title rows of the frames (ADR-0100), under the cards. Lines of a path highlighted by press or hover
// are drawn last, outlined in the background color where they cross other lines. Lines on the same side of a card are spread along it.
// Bundled (story S13), each link is hidden but the highlighted path, and one line per pair of outermost frames (areas, goals) carries the count of links between them.
// Lines of "also" (also) are dashed and go above the cards, for what is pressed or pointed at only; drawn always, they would hide the shape of the main tree.
// Also handles the controls inside the diagram (drag, zoom, pressing empty space or Esc to clear the selection).

import { useCallback, useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { cardBox, FLOW, type FlowFrame, type FlowLayout } from '../payload';
import { routeLinks, type RouteLink } from '../data/route';
import { cx } from '../parts/ui';
import { L } from '../data/i18n';
import { usePanZoom } from './usePanZoom';
import { CanvasControls } from './CanvasControls';
import { Tip } from '../controls/controls';

export type GraphEdge = { from: string; to: string; kind: 'pre' | 'ease' | 'same'; title: string };
// A line of "also" between two boxes of the diagram, named `card:<id>` or `<frame kind>:<id>`
export type AlsoLine = { from: string; to: string; title: string };
// A link between a box inside a focused goal and an item in a goal not shown (ADR-0063, ADR-0065): drawn to the side of the goal frame holding the box, ending in a mark with the ID of the other item.
// in comes from the other item, out goes to it
export type OutsideLink = { inside: string; other: string; dir: 'in' | 'out'; kind: GraphEdge['kind'] | 'also'; title: string; dim?: boolean };

export function FramedGraph({
  layout, edges, focus, chain, reveal: revealId, onClear, renderCard, renderFrame, help, bundle, also, outside, cross, view: viewName = '',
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
  bundle?: { on: boolean; toggle: () => void; nameOf: (f: FlowFrame) => string }; // Whether links are bundled between the outermost frames, and the frame names for the line titles
  also?: AlsoLine[]; // Lines of "also" to draw, for what is pressed or pointed at
  outside?: { links: OutsideLink[]; pick: (id: string) => void; tip?: (id: string) => string }; // Links leaving the focused goals, what pressing the mark of the other item does, and what the mark says on hover
  cross?: { on: boolean; toggle: () => void; label: string }; // The switch for drawing the links across focused goals alone (ADR-0082)
  view?: string; // The name of the way it is drawn. Switching it fits the diagram again, as frames added to a focus do
}) {
  const { w: W, h: H } = layout.card;
  // Focused on goals (outside is given), the diagram is read card by card: it is not fitted below FLOW.readable, where the 14px names would be under 10px
  // What is drawn: the outer frames, or the width when there are none. A write in edit mode makes a new layout with the same frames, and the view stays where it was (ADR-0080)
  // The view name carries what changes the drawing but not its frames (the milestone filter, the links across goals alone), so those fit again too
  const shape = `${viewName}|${layout.frames.filter(isOuter).map((f) => `${f.kind}:${f.id}`).join(',') || String(layout.width)}`;
  const { box, stage, transform, view, fit, zoomBy, reveal, handlers, clearOn, useEsc } = usePanZoom(layout.width, outside ? FLOW.readable : undefined, shape);
  const clear = useCallback(() => onClear(), [onClear]);
  useEsc(!!revealId, clear);
  // A new shape fits first, then reveals the selected item (when a goal was just added for it, at the zoom before the fit)
  const fitted = useRef<string | null>(null);
  useEffect(() => {
    if (fitted.current !== shape) { fitted.current = shape; fit(); }
    if (revealId) reveal(layout.cards[revealId], W, layout.cards[revealId]?.h ?? H);
  }, [revealId, layout]); // eslint-disable-line react-hooks/exhaustive-deps

  const edgeKey = edges.map((e) => `${e.from}>${e.to}`).join(',');
  const shown = useMemo(() => edges.filter((e) => layout.cards[e.from] && layout.cards[e.to]), [layout, edgeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // The marks of links leaving the focused goals, and the routes of every line: the links between cards, and from a card to the mark of the item outside
  // Routing takes a while on a large diagram, so it runs again only when the layout, the links or the marks change, not on every hover (which only dims)
  const outKey = (outside?.links ?? []).map(markKey).join(',');
  const marks = useMemo(() => (outside ? placeMarks(layout, outside.links) : []), [layout, outKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const markNow = new Map((outside?.links ?? []).map((l) => [markKey(l), l]));
  const routes = useMemo(() => {
    const box = (id: string) => cardBox(layout, id)!;
    const links: RouteLink[] = shown.map((e) => ({ key: `${e.from}>${e.to}`, from: { id: e.from, box: box(e.from) }, to: { id: e.to, box: box(e.to) } }));
    for (const m of marks) {
      const inside = { id: m.l.inside, box: m.b };
      links.push(m.l.dir === 'in' ? { key: m.key, from: { at: m.at, side: 'r' }, to: inside } : { key: m.key, from: inside, to: { at: m.at, side: 'l' } });
    }
    return routeLinks(layout, links);
  }, [layout, shown, marks]);
  // Links across frames are drawn a little stronger than links inside a frame
  const frameOf = useMemo(() => innermostFrames(layout), [layout]);
  const lit = (e: GraphEdge) => !!focus && chain.has(e.from) && chain.has(e.to);
  const bundled = !!bundle?.on;
  const pairs = useMemo(() => (bundled ? framePairs(layout, shown, W, H) : []), [bundled, layout, shown, W, H]);
  const drawn = bundled ? shown.filter(lit) : shown;
  // The highlighted path goes last, so it is on top where lines cross
  const order = [...drawn.filter((e) => !lit(e)), ...drawn.filter(lit)];
  const lines = (
    <svg className="pointer-events-none absolute left-0 top-0 z-[1]" width={layout.width} height={layout.height} aria-hidden="true">
      <defs>
        <marker id="fg-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M0,1L10,5L0,9z" fill="var(--ink)" />
        </marker>
      </defs>
      {order.map((e) => {
        const key = `${e.from}>${e.to}`;
        const d = rounded(routes.get(key) ?? []);
        const on = !focus || lit(e);
        const arrow = e.kind === 'pre' || e.kind === 'ease';
        return (
          <g key={key} className={cx('tp', `tp-${e.kind}`, frameOf(e.from) !== frameOf(e.to) && 'tp-cross', !on && 'dim', focus && on && 'hl')}>
            {focus && on && <path d={d} className="tp-halo" />}
            <path d={d} className="tp-line" markerEnd={arrow ? 'url(#fg-arrow)' : undefined} />
            <path d={d} className="tp-hit pointer-events-auto"><title>{e.title}</title></path>
          </g>
        );
      })}
      {marks.map((m) => {
        const d = rounded(routes.get(m.key) ?? []);
        const l = markNow.get(m.key) ?? m.l;
        return (
          <g key={m.key} className={cx('tp tp-cross', l.kind === 'also' ? 'tp-also' : `tp-${l.kind}`, l.dim && 'dim')}>
            <path d={d} className="tp-line" markerEnd={l.kind !== 'same' ? 'url(#fg-arrow)' : undefined} />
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
          {bundled && <FrameLines pairs={pairs} width={layout.width} height={layout.height} nameOf={bundle!.nameOf} dim={!!focus} />}
          {lines}
          {Object.entries(layout.cards).map(([id, p]) => (
            <div key={id} data-zoom={`${p.x},${p.y},${W},${p.h ?? H}`} className="absolute z-[2]" style={{ left: p.x, top: p.y, width: W, height: p.h ?? H }}>{renderCard(id, { width: '100%', height: '100%' })}</div>
          ))}
          {also && also.length > 0 && <AlsoLines layout={layout} lines={also} />}
          {outside && marks.length > 0 && <OutsideMarks marks={marks.map((m) => ({ ...m, l: markNow.get(m.key) ?? m.l }))} pick={outside.pick} tip={outside.tip} />}
        </div>
        <CanvasControls
          k={view.k} zoomBy={zoomBy} fit={fit} help={help}
          lines={bundle && { on: bundle.on, toggle: bundle.toggle, label: bundle.on ? L.graph.unbundle : layout.frames.some(isOuter) ? L.graph.bundle : L.graph.bundleFlat }}
          cross={cross}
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
    return c && outer.find((f) => c.x + W / 2 >= f.x && c.x + W / 2 <= f.x + f.w && c.y + (c.h ?? H) / 2 >= f.y && c.y + (c.h ?? H) / 2 <= f.y + f.h);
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
  const onCard = (x: number, y: number) => cards.some((c) => x > c.x - 20 && x < c.x + W + 20 && y > c.y - 14 && y < c.y + (c.h ?? H) + 14)
    || outer.some((f) => x > f.x && x < f.x + f.w && y > f.y - 14 && y < f.y + (f.head ?? FLOW.area.padTop) + 14); // Nor on a frame title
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

// Lines of "also": a slightly bent dashed curve from the border of one box to the border of the other, with an arrow, above the cards.
// Boxes that overlap (one inside the other) get no line
// The box named `card:<id>` or `<frame kind>:<id>`
function boxOf(layout: FlowLayout, key: string): { x: number; y: number; w: number; h: number } | undefined {
  const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (kind === 'card') return cardBox(layout, id);
  return layout.frames.find((f) => f.kind === kind && f.id === id);
}

// Links leaving the focused goals (ADR-0063, ADR-0065). A mark with the ID of the other item sits beside the goal frame holding the box: at its left side for a link coming in, at its right for one going out.
// Marks for one box on one side are spread up and down. The line from the box to the mark is routed like the other links (ADR-0100); the marks go above the cards, and pressing one selects the other item
const markKey = (l: OutsideLink) => `m|${l.inside}|${l.dir}|${l.other}|${l.kind}`;
type Mark = { key: string; l: OutsideLink; g: FlowFrame; b: { x: number; y: number; w: number; h: number }; at: { x: number; y: number } };
function placeMarks(layout: FlowLayout, links: OutsideLink[]): Mark[] {
  const goals = layout.frames.filter((f) => f.kind === 'goal');
  const goalOf = (b: { x: number; y: number }) => goals.find((f) => b.x >= f.x && b.x <= f.x + f.w && b.y >= f.y && b.y <= f.y + f.h);
  const groups = new Map<string, OutsideLink[]>();
  for (const l of links) { const k = `${l.inside}|${l.dir}`; groups.set(k, [...(groups.get(k) ?? []), l]); }
  return [...groups.values()].flatMap((list) => list.flatMap((l, i) => {
    const b = boxOf(layout, l.inside);
    const g = b && goalOf(b);
    if (!b || !g) return [];
    const y = b.y + b.h / 2 + (i - (list.length - 1) / 2) * 26;
    return [{ key: markKey(l), l, g, b, at: { x: l.dir === 'in' ? g.x - 6 : g.x + g.w + 6, y } }];
  }));
}

function OutsideMarks({ marks, pick, tip }: { marks: Mark[]; pick: (id: string) => void; tip?: (id: string) => string }) {
  return (
    <>
      {marks.map(({ key, l, g, at }) => (
        <div key={key} className={cx('absolute z-[3] flex -translate-y-1/2', l.dir === 'in' ? '-translate-x-full justify-end' : 'justify-start', l.dim && 'opacity-30')} style={{ left: l.dir === 'in' ? g.x - 8 : g.x + g.w + 8, top: at.y }}>
          <Tip text={tip ? `${l.title}\n${tip(l.other)}` : l.title}><button type="button" onClick={() => pick(l.other)} className={cx('whitespace-nowrap rounded-md border bg-surface px-[0.4em] py-[0.1em] text-[12px] font-semibold tabular-nums text-ink2 hover:border-ink hover:text-ink', l.kind === 'also' ? 'border-dashed border-ink' : 'border-axis')}>
            {l.dir === 'in' ? `${l.other} →` : `→ ${l.other}`}
          </button></Tip>
        </div>
      ))}
    </>
  );
}

// The innermost frame holding each card (by its middle), to tell links across frames from links inside one
function innermostFrames(layout: FlowLayout): (id: string) => string | undefined {
  const { w: W, h: H } = layout.card;
  const at = new Map<string, string>();
  for (const [id, c] of Object.entries(layout.cards)) {
    const [x, y] = [c.x + W / 2, c.y + (c.h ?? H) / 2];
    let best: FlowFrame | undefined;
    for (const f of layout.frames) if (x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h && (!best || f.w * f.h < best.w * best.h)) best = f;
    if (best) at.set(id, `${best.kind}:${best.id}`);
  }
  return (id) => at.get(id);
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
